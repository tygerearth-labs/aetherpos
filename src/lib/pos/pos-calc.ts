/**
 * pos-calc.ts — Shared calculation engine for POS (online + offline).
 *
 * RECOVERY 2026-07-24: service-charge/rounding FOLDING REMOVED.
 *   The locked server contract is `total = subtotal − discount + taxAmount`
 *   where discount = manualDiscount + promoDiscount + pointsDiscount.
 *   Service charge and rounding were POS-local features with no server field.
 *   Folding them into `discount` (as negative) broke calculation integrity
 *   (negative discounts, wrong audit trail, wrong reports). They are now
 *   REMOVED so the client total == server total == grandTotal exactly.
 *
 * Pipeline (matches LOCKED server formula exactly):
 *   subtotal          = Σ(item.price × qty)            [original price]
 *   manualDiscount    = Σ((origPrice − effPrice) × qty) [per-item customPrice]
 *   promoDiscount     = promo applied to (subtotal − manualDiscount)
 *                       supported types: PERCENTAGE, NOMINAL, BUY_X_GET_DISCOUNT
 *                       (BUY_X: qty/count threshold with optional category filter —
 *                        FIX 2026-12-12: previously only PERCENTAGE/NOMINAL were
 *                        handled, so "Beli 2 Diskon 20%" silently gave Rp 0 off)
 *   pointsDiscount    = pointsToUse × loyaltyPointValue
 *   taxAmount         = ppnEnabled ? round((subtotal − manualDiscount − promoDiscount − pointsDiscount) × ppnRate / 100) : 0
 *   grandTotal        = subtotal − manualDiscount − promoDiscount − pointsDiscount + taxAmount
 *
 *   discount (sent to server) = manualDiscount + promoDiscount + pointsDiscount
 *   server check: total = subtotal − discount + taxAmount = grandTotal  ✓
 *
 * Snapshots are persisted in the transactionOutbox for audit/receipt parity.
 *
 * @boundary COCKPIT only — pure calculation, no engine imports.
 */

// ════════════════════════════════════════════════════════════
// Input types
// ════════════════════════════════════════════════════════════

export interface CalcCartItem {
  product: {
    id: string
    name: string
    price: number
    hpp: number
    stock: number
    sku?: string | null
    barcode?: string | null
  }
  /** Category of the product — required for category-scoped promos (BUY_X_GET_DISCOUNT etc.). */
  categoryId?: string | null
  variant: {
    id: string
    name: string
    price: number
    hpp: number
    stock: number
    sku?: string | null
    barcode?: string | null
  } | null
  qty: number
  customPrice: number | null // override unit price (null = use original)
}

export interface CalcSettings {
  ppnEnabled: boolean
  ppnRate: number
  loyaltyPointValue: number
}

export interface CalcPromo {
  id: string | null
  type: string // 'PERCENTAGE' | 'NOMINAL' | 'BUY_X_GET_DISCOUNT'
  value: number
  minPurchase?: number | null
  maxDiscount?: number | null
  // ── BUY_X_GET_DISCOUNT fields ──
  /** Minimum item qty to qualify (defaults to 2 when type = BUY_X_GET_DISCOUNT). */
  buyMinQty?: number | null
  /** How the BUY_X discount is computed: 'PERCENTAGE' (value = %) or 'NOMINAL' (value = Rp). */
  discountType?: string | null
  /** Restrict the promo to one category (null = whole cart). */
  categoryId?: string | null
}

// ════════════════════════════════════════════════════════════
// Output types
// ════════════════════════════════════════════════════════════

export interface CalcResult {
  subtotal: number
  manualDiscountTotal: number
  pointsDiscount: number
  promoDiscount: number
  taxAmount: number
  grandTotal: number
  /** discount value sent to the LOCKED server (= manual + promo + points). */
  discount: number
  /** max loyalty points the customer can spend. */
  maxPointsToUse: number
  /** change for CASH payment (0 for non-cash). */
  change: (paidAmount: number, paymentMethod: string) => number
  /** persisted snapshot for audit/receipt. */
  snapshot: {
    itemPrices: Array<{
      productId: string
      variantId: string | null
      price: number
      qty: number
      customPrice: number | null
      effectivePrice: number
      itemDiscount: number
    }>
    manualDiscount: number
    promoDiscount: number
    pointsDiscount: number
    taxAmount: number
    grandTotal: number
    promoId: string | null
    pointsUsed: number
    ppnRate: number
  }
}

// ════════════════════════════════════════════════════════════
// Helpers
// ════════════════════════════════════════════════════════════

/** Round to nearest integer (Rp). */
function rp(n: number): number {
  return Math.round(n)
}

/** Get the original unit price for an item (variant or product). */
export function getItemPrice(item: CalcCartItem): number {
  return item.variant ? item.variant.price : item.product.price
}

/** Get the effective unit price (customPrice override or original). */
export function getEffectivePrice(item: CalcCartItem): number {
  return item.customPrice != null ? item.customPrice : getItemPrice(item)
}

/** Get stock for an item (variant or product). */
export function getItemStock(item: CalcCartItem): number {
  return item.variant ? item.variant.stock : item.product.stock
}

/** Get HPP for an item (variant or product). */
export function getItemHpp(item: CalcCartItem): number {
  return item.variant ? item.variant.hpp : item.product.hpp
}

/** Get display name for an item. */
export function getItemDisplayName(item: CalcCartItem): string {
  return item.variant ? `${item.product.name} - ${item.variant.name}` : item.product.name
}

/** Composite cart key for dedup. */
export function getCartKey(productId: string, variantId: string | null): string {
  return variantId ? `${productId}_${variantId}` : productId
}

// ════════════════════════════════════════════════════════════
// Auto-select best promo (POS auto-pilot)
// ════════════════════════════════════════════════════════════

/**
 * Minimal promo shape the auto-picker needs (superset-safe: extra fields on
 * PromoInfo are ignored). `active` / `validUntil` are checked defensively —
 * the API already filters active=true, but the offline posDB cache does not
 * re-filter, so a cached inactive promo must never be auto-applied.
 */
export interface PromoCandidate {
  id: string
  name: string
  type: string
  value: number
  active: boolean
  minPurchase?: number | null
  maxDiscount?: number | null
  buyMinQty?: number | null
  discountType?: string | null
  categoryId?: string | null
  validUntil?: string | null
}

/**
 * Pick the ACTIVE promo that gives the largest real discount for the current
 * cart ("selalu otomatis pilih diskon yang aktif").
 *
 * Eligibility is evaluated by running the SAME calcTotals engine the POS uses
 * — so min-purchase thresholds, BUY_X qty rules, category scoping and
 * maxDiscount caps are honoured identically (zero logic duplication). A promo
 * that yields Rp 0 off (conditions unmet) is never auto-selected.
 *
 * @returns the best promo, or null when no active promo gives a discount.
 */
export function pickBestPromo(
  promos: PromoCandidate[],
  cart: CalcCartItem[],
  settings: CalcSettings,
  now: Date = new Date(),
): PromoCandidate | null {
  let best: PromoCandidate | null = null
  let bestDiscount = 0
  for (const p of promos) {
    if (!p.active) continue
    // Defensive expiry check (validUntil is not yet in the schema, but the
    // field exists on cached rows — if it ever appears, expired = ineligible).
    if (p.validUntil && new Date(p.validUntil).getTime() < now.getTime()) continue
    const result = calcTotals(cart, settings, null, 0, {
      id: p.id,
      type: p.type,
      value: p.value,
      minPurchase: p.minPurchase ?? null,
      maxDiscount: p.maxDiscount ?? null,
      buyMinQty: p.buyMinQty ?? null,
      discountType: p.discountType ?? null,
      categoryId: p.categoryId ?? null,
    })
    // Strictly greater → first (newest) promo wins ties deterministically.
    if (result.promoDiscount > bestDiscount) {
      bestDiscount = result.promoDiscount
      best = p
    }
  }
  return best
}

// ════════════════════════════════════════════════════════════
// Main calculation
// ════════════════════════════════════════════════════════════

/**
 * Calculate the full POS totals using the shared engine.
 *
 * @param cart              cart items
 * @param settings          outlet settings (ppn, loyalty)
 * @param selectedCustomer  selected customer (for points); null = no customer
 * @param pointsToUse       loyalty points to redeem
 * @param promo             selected promo; null = no promo
 */
export function calcTotals(
  cart: CalcCartItem[],
  settings: CalcSettings,
  selectedCustomer: { points: number } | null,
  pointsToUse: number,
  promo: CalcPromo | null,
): CalcResult {
  // ── 1. Subtotal + manual discount (per-item customPrice) ──
  let subtotal = 0
  let manualDiscountTotal = 0
  const itemPrices: CalcResult['snapshot']['itemPrices'] = []
  for (const item of cart) {
    const orig = getItemPrice(item)
    const eff = getEffectivePrice(item)
    const lineOrig = orig * item.qty
    const lineEff = eff * item.qty
    subtotal += lineOrig
    manualDiscountTotal += Math.round(lineOrig - lineEff)
    itemPrices.push({
      productId: item.product.id,
      variantId: item.variant?.id || null,
      price: orig,
      qty: item.qty,
      customPrice: item.customPrice,
      effectivePrice: eff,
      itemDiscount: Math.round(lineOrig - lineEff),
    })
  }
  subtotal = rp(subtotal)
  manualDiscountTotal = rp(manualDiscountTotal)

  // ── 2. Promo discount (applied to subtotal after manual discount) ──
  const baseForPromo = Math.max(0, subtotal - manualDiscountTotal)
  let promoDiscount = 0
  if (promo && promo.id) {
    const minPurchase = promo.minPurchase ?? 0
    if (baseForPromo >= minPurchase) {
      if (promo.type === 'PERCENTAGE') {
        const pct = Math.min(100, Math.max(0, promo.value))
        promoDiscount = rp((baseForPromo * pct) / 100)
        if (promo.maxDiscount && promo.maxDiscount > 0) {
          promoDiscount = Math.min(promoDiscount, promo.maxDiscount)
        }
      } else if (promo.type === 'NOMINAL') {
        promoDiscount = Math.max(0, rp(promo.value))
        if (promo.maxDiscount && promo.maxDiscount > 0) {
          promoDiscount = Math.min(promoDiscount, promo.maxDiscount)
        }
      } else if (promo.type === 'BUY_X_GET_DISCOUNT') {
        // "Beli N item → diskon P% / Rp" — parity with /api/promos/calculate.
        // Scope: whole cart, or only items of promo.categoryId when set.
        const scoped = promo.categoryId
          ? cart.filter((item) => item.categoryId === promo.categoryId)
          : cart
        const applicableItemCount = scoped.reduce((sum, item) => sum + item.qty, 0)
        const minQty = promo.buyMinQty && promo.buyMinQty > 0 ? promo.buyMinQty : 2
        if (scoped.length > 0 && applicableItemCount >= minQty) {
          // Base = effective spend of the SAME scoped items (after per-item
          // manual/customPrice discount), so a category promo never discounts
          // items outside its category.
          const scopedBase = Math.max(0, rp(scoped.reduce((sum, item) => sum + getEffectivePrice(item) * item.qty, 0)))
          if (promo.discountType === 'NOMINAL') {
            promoDiscount = Math.max(0, rp(promo.value))
            if (promo.maxDiscount && promo.maxDiscount > 0) {
              promoDiscount = Math.min(promoDiscount, promo.maxDiscount)
            }
            promoDiscount = Math.min(promoDiscount, scopedBase)
          } else {
            // default (and 'PERCENTAGE'): value is a percentage
            const pct = Math.min(100, Math.max(0, promo.value))
            promoDiscount = rp((scopedBase * pct) / 100)
            if (promo.maxDiscount && promo.maxDiscount > 0) {
              promoDiscount = Math.min(promoDiscount, promo.maxDiscount)
            }
            promoDiscount = Math.min(promoDiscount, scopedBase)
          }
        }
      }
      promoDiscount = Math.min(promoDiscount, baseForPromo)
    }
  }

  // ── 3. Loyalty points ──
  const maxPointsToUse = selectedCustomer ? selectedCustomer.points : 0
  const safePoints = Math.min(Math.max(0, pointsToUse), maxPointsToUse)
  const pointsDiscount = rp(safePoints * settings.loyaltyPointValue)

  // ── 4. Tax (PPN) on the discounted base ──
  const baseAfterAllDiscounts = Math.max(0, subtotal - manualDiscountTotal - promoDiscount - pointsDiscount)
  const taxAmount = settings.ppnEnabled
    ? rp((baseAfterAllDiscounts * (settings.ppnRate || 0)) / 100)
    : 0

  // ── 5. Grand total (matches LOCKED server formula exactly) ──
  //   grandTotal = subtotal − discount + taxAmount
  //   discount   = manualDiscount + promoDiscount + pointsDiscount
  const discount = manualDiscountTotal + promoDiscount + pointsDiscount
  const grandTotal = Math.max(0, rp(subtotal - discount + taxAmount))

  return {
    subtotal,
    manualDiscountTotal,
    pointsDiscount,
    promoDiscount,
    taxAmount,
    grandTotal,
    discount,
    maxPointsToUse,
    change: (paidAmount: number, paymentMethod: string) =>
      paymentMethod === 'CASH' ? Math.max(0, rp(paidAmount - grandTotal)) : 0,
    snapshot: {
      itemPrices,
      manualDiscount: manualDiscountTotal,
      promoDiscount,
      pointsDiscount,
      taxAmount,
      grandTotal,
      promoId: promo?.id || null,
      pointsUsed: safePoints,
      ppnRate: settings.ppnRate || 0,
    },
  }
}

/**
 * Build the checkout payload (shared by online + offline).
 * Uses the LOCKED server-expected shape.
 *
 * RECOVERY: `discount` is now the clean sum (manual + promo + points),
 * no service-charge/rounding folding. Server recomputes
 * `total = subtotal − discount + taxAmount` and it will equal grandTotal.
 */
export function buildCheckoutPayload(
  cart: CalcCartItem[],
  calc: CalcResult,
  opts: {
    customerId: string | null
    customerIsLocal?: boolean
    paymentMethod: string
    paidAmount: number
    promoId?: string | null
    pointsUsed: number
  },
): {
  customerId: string | null
  items: Array<{
    productId: string
    productName: string
    price: number
    qty: number
    subtotal: number
    variantId?: string | null
    variantName?: string | null
    itemDiscount?: number
  }>
  subtotal: number
  discount: number
  pointsUsed: number
  taxAmount: number
  total: number
  paymentMethod: string
  paidAmount: number
  change: number
  promoId?: string | null
  promoDiscount?: number
} {
  const items = cart.map((item) => {
    const price = getItemPrice(item)
    const eff = getEffectivePrice(item)
    const lineOrig = price * item.qty
    const lineEff = eff * item.qty
    return {
      productId: item.product.id,
      productName: item.product.name,
      price,
      qty: item.qty,
      subtotal: rp(lineOrig),
      variantId: item.variant?.id || null,
      variantName: item.variant?.name || null,
      itemDiscount: Math.round(lineOrig - lineEff),
    }
  })

  const change = opts.paymentMethod === 'CASH'
    ? Math.max(0, rp(opts.paidAmount - calc.grandTotal))
    : 0

  return {
    customerId: opts.customerId,
    items,
    subtotal: calc.subtotal,
    discount: calc.discount,
    pointsUsed: opts.pointsUsed,
    taxAmount: calc.taxAmount,
    total: calc.grandTotal,
    paymentMethod: opts.paymentMethod,
    paidAmount: opts.paymentMethod === 'CASH' ? opts.paidAmount : calc.grandTotal,
    change,
    promoId: opts.promoId || null,
    promoDiscount: calc.promoDiscount,
  }
}
