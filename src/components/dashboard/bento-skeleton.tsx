'use client'

/**
 * Bento-shaped loading skeleton for the dashboard.
 * UX AUDIT: mirrors the real bento grid structure so the layout does not
 * shift when data arrives (layout-shift prevention, skeleton-first pattern).
 */

import { Skeleton } from '@/components/ui/skeleton'

export function StatTilesSkeleton() {
  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="space-y-1.5">
        <Skeleton className="h-7 w-52 bg-white/[0.04]" />
        <Skeleton className="h-3.5 w-64 bg-white/[0.04]" />
      </div>

      {/* Bento tiles */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-12 gap-3">
        {/* Revenue hero */}
        <Skeleton className="col-span-2 md:col-span-2 lg:col-span-6 h-44 bg-nebula rounded-2xl" />
        {/* Transaksi + Profit (owner) */}
        <Skeleton className="col-span-1 md:col-span-1 lg:col-span-3 h-28 bg-nebula rounded-2xl" />
        <Skeleton className="col-span-1 md:col-span-1 lg:col-span-3 h-28 bg-nebula rounded-2xl" />
        {/* Stok menipis + Produk */}
        <Skeleton className="col-span-1 md:col-span-2 lg:col-span-3 h-28 bg-nebula rounded-2xl" />
        <Skeleton className="col-span-1 md:col-span-2 lg:col-span-3 h-28 bg-nebula rounded-2xl" />
        {/* Aksi cepat + Kesehatan / CTA kasir */}
        <Skeleton className="col-span-2 md:col-span-2 lg:col-span-3 h-28 bg-nebula rounded-2xl" />
        <Skeleton className="col-span-2 md:col-span-2 lg:col-span-3 h-28 bg-nebula rounded-2xl" />
        {/* Sales & products card */}
        <Skeleton className="col-span-2 md:col-span-4 lg:col-span-12 h-64 bg-nebula rounded-2xl" />
        {/* Freshness + heatmap */}
        <Skeleton className="col-span-2 md:col-span-2 lg:col-span-6 h-40 bg-nebula rounded-2xl" />
        <Skeleton className="col-span-2 md:col-span-2 lg:col-span-6 h-40 bg-nebula rounded-2xl" />
      </div>
    </div>
  )
}
