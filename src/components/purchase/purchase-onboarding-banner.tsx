'use client'

/**
 * PURCHASE-ONBOARDING: Banner on the Produk page for outlets that have never
 * used the Pembelian & Inventori page (0 purchase orders AND 0 inventory
 * items — founder request).
 *
 * Goal, in user language (no engine jargon):
 *   - HPP dihitung otomatis dari harga beli asli (backend weighted average)
 *   - Stok masuk tercatat otomatis setiap pembelian disimpan
 *   - Pencatatan lebih akurat (batch, kadaluarsa, riwayat barang masuk)
 *
 * Detection lives in the parent (products-page) via ONE lightweight
 * GET /api/purchases/summary aggregate call (totalPurchaseCount +
 * totalInventoryItems). Fail-safe: any fetch error hides the banner — it
 * must never nag on top of a broken state.
 *
 * Dismiss is local-only via the `purchaseOnboardingBannerDismissed`
 * localStorage flag — same pattern as the MIG-PARTIAL partial-migration-card.
 * The Pembelian & Inventori page itself stays reachable from the sidebar at
 * all times regardless of dismissal.
 *
 * OWNER-only (gated by parent): matches the dashboard Migration Banner
 * precedent and avoids promoting a page that a permission-restricted crew
 * member cannot open.
 */

import { motion } from 'framer-motion'
import {
  ArrowRight,
  Calculator,
  ClipboardList,
  PackagePlus,
  X,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { usePageStore } from '@/hooks/use-page-store'

interface PurchaseOnboardingBannerProps {
  /** Called when the user dismisses the banner. The parent wires this to the
   *  `purchaseOnboardingBannerDismissed` localStorage flag + local state. */
  onDismiss: () => void
}

const BENEFIT_PILLS = [
  { icon: Calculator, label: 'HPP otomatis dari harga beli' },
  { icon: PackagePlus, label: 'Stok masuk tercatat sendiri' },
  { icon: ClipboardList, label: 'Riwayat & batch lengkap' },
] as const

export function PurchaseOnboardingBanner({ onDismiss }: PurchaseOnboardingBannerProps) {
  const setCurrentPage = usePageStore((s) => s.setCurrentPage)

  return (
    <motion.div
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8, transition: { duration: 0.2 } }}
      transition={{ duration: 0.3, ease: [0.25, 0.46, 0.45, 0.94] }}
    >
      <div className="relative overflow-hidden rounded-xl border border-white/[0.06]">
        {/* Calm emerald gradient — onboarding emphasis, deliberately softer
            than the dashboard Migration Banner (State 1) */}
        <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/[0.07] via-transparent to-sky-500/[0.05]" />
        <div className="absolute inset-y-0 left-0 w-0.5 bg-gradient-to-b from-emerald-500/60 to-emerald-500/10" />

        {/* Dismiss button */}
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Tutup saran Pembelian & Inventori"
          className="absolute top-2.5 right-2.5 z-10 inline-flex h-6 w-6 items-center justify-center rounded-md text-slate-500 hover:text-white hover:bg-white/[0.06] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white/20"
        >
          <X className="h-3.5 w-3.5" />
        </button>

        <div className="relative flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:pr-12">
          {/* Left: icon + copy */}
          <div className="flex items-start gap-3 flex-1 min-w-0">
            <div className="flex items-center justify-center h-9 w-9 rounded-xl bg-emerald-500/15 border border-emerald-500/20 shrink-0">
              <PackagePlus className="h-4.5 w-4.5 text-emerald-400" />
            </div>

            <div className="flex-1 min-w-0 space-y-1">
              <h3 className="text-sm font-semibold text-white tracking-tight">
                Catat pembelian supaya HPP &amp; stok lebih akurat
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Kamu belum memakai halaman{' '}
                <span className="text-slate-200 font-medium">Pembelian &amp; Inventori</span>. Catat
                barang masuk dari supplier di sana — HPP dihitung otomatis dari harga beli, stok
                bertambah sendiri, dan pencatatan jauh lebih akurat.
              </p>

              {/* Benefit pills */}
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {BENEFIT_PILLS.map(({ icon: Icon, label }) => (
                  <span
                    key={label}
                    className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-medium text-emerald-300/80 bg-emerald-500/10 border border-emerald-500/15 rounded-md"
                  >
                    <Icon className="h-3 w-3" />
                    {label}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Right: CTA — full-width on mobile, auto on desktop */}
          <div className="sm:shrink-0">
            <Button
              onClick={() => setCurrentPage('purchase')}
              className="w-full sm:w-auto bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold h-9 px-4 gap-2 shadow-lg shadow-emerald-500/20 transition-all hover:shadow-emerald-500/30"
            >
              Lihat Pembelian &amp; Inventori
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </div>
    </motion.div>
  )
}
