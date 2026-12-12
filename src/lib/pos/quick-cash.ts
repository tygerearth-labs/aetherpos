/**
 * quick-cash.ts — Smart quick-cash (Nominal Cepat) options for the POS payment dialog.
 *
 * BUG FIXED (tender UX): the old payment dialog hardcoded its quick cash row as
 * `[total, 50000, 100000, 150000]`, so for a Rp450.000 bill the cashier mostly
 * saw round amounts BELOW the total — every one of those only produced a
 * "Kurang Rp…" warning with a disabled Pay button — and there was no labelled
 * "Uang Pas" (exact amount) choice.
 *
 * Strategy: EVERY returned option is payable (>= total).
 *   1. exact total            → rendered as the amber "Uang Pas" button
 *   2. rounded-up totals      → next 10rb / 50rb / 100rb / 500rb multiples
 *   3. big banknote bundles   → 1jt / 2jt (only when total >= 100rb)
 *   4. fallback               → next 500rb / 1jt multiples for very large totals
 * Results are deduped, sorted ascending and capped at 6 buttons (2 grid rows).
 */

/** Indonesian big-cash bundles commonly handed over by customers. */
const BIG_BUNDLES = [1_000_000, 2_000_000]

/** Rounding steps used to build "pembulatan" options. */
const ROUNDING_STEPS = [10_000, 50_000, 100_000, 500_000]

/**
 * Build the quick cash options for a given bill total.
 * Always includes the exact total (uang pas). Never returns an amount
 * smaller than the total, so a tap can never leave the bill underpaid.
 *
 * @param total amount the customer has to pay (Rp)
 * @returns ascending list of quick cash amounts, max 6 items
 *
 * @example
 * getQuickCashOptions(450_000) // [450000, 500000, 1000000, 2000000]
 * getQuickCashOptions(453_500) // [453500, 460000, 500000, 1000000, 2000000]
 * getQuickCashOptions(45_000)  // [45000, 50000, 100000]
 */
export function getQuickCashOptions(total: number): number[] {
  if (!Number.isFinite(total) || total <= 0) return []

  const options = new Set<number>([total])

  // Rounded-up totals: next 10rb / 50rb / 100rb / 500rb multiple.
  // Steps above Rp100rb are noise on small bills (a Rp45rb sale does not
  // need a Rp500rb button) — same gate as the big bundles below.
  for (const step of ROUNDING_STEPS) {
    if (step > 100_000 && total < 100_000) continue
    const rounded = Math.ceil(total / step) * step
    if (rounded > total) options.add(rounded)
  }

  // Big bundles only make sense from Rp100rb upwards.
  if (total >= 100_000) {
    for (const bundle of BIG_BUNDLES) {
      if (bundle > total) options.add(bundle)
    }
  }

  // Very large totals (e.g. Rp3.000.000): every step/bundle collapses to the
  // exact amount — add the next sensible multiples so there is still a choice.
  if (options.size < 3) {
    options.add(Math.ceil((total + 1) / 500_000) * 500_000)
    options.add(Math.ceil((total + 1) / 1_000_000) * 1_000_000)
  }

  return [...options].sort((a, b) => a - b).slice(0, 6)
}

/**
 * Compact Indonesian nominal for quick-cash buttons.
 * 450000 → "450K", 1000000 → "1jt", 1500000 → "1,5jt",
 * anything else falls back to full currency formatting ("Rp453.500").
 */
export function formatNominalShort(amount: number): string {
  if (!Number.isFinite(amount) || amount <= 0) return 'Rp0'

  if (amount >= 1_000_000 && amount % 100_000 === 0) {
    const jt = amount / 1_000_000
    const label = Number.isInteger(jt) ? String(jt) : jt.toFixed(1).replace('.', ',')
    return `${label}jt`
  }

  if (amount >= 1_000 && amount % 1_000 === 0) {
    return `${amount / 1_000}K`
  }

  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount)
}
