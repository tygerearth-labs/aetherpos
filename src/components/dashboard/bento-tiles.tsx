'use client'

/**
 * Bento Grid tiles — UX AUDIT REDESIGN
 *
 * Replaces the old uniform 4-up StatCards row with an asymmetric bento layout:
 *   - Revenue becomes a hero tile (6 cols) with an hourly sparkline.
 *   - Every tile is a DOOR, not a dead end (audit W1): clicking the tile opens
 *     the detail popover (kept from the old design), and an explicit "Lihat"
 *     action navigates to the relevant page.
 *   - Emoji-free, semantic color tokens, slate-400+ text only (audit C1).
 *
 * Tiles export col-span classes; the parent (dashboard-page) owns the grid.
 */

import { Card, CardContent } from '@/components/ui/card'
import { Popover, PopoverTrigger, PopoverContent } from '@/components/ui/popover'
import { Button } from '@/components/ui/button'
import { motion } from 'framer-motion'
import {
  DollarSign, Receipt, AlertTriangle, TrendingUp, Package,
  ArrowUpRight, ArrowDownRight, Layers, FlaskConical,
  Info, ShoppingCart, Clock, PackageX, Zap, PlusCircle, FileBarChart,
  ChevronRight, Activity,
} from 'lucide-react'
import { formatCurrency, formatNumber } from '@/lib/format'
import { usePageStore, type PageType } from '@/hooks/use-page-store'
import { HealthRing, Sparkline } from '@/components/dashboard/dashboard-charts'
import type { DashboardStats, InsightEngineData } from '@/hooks/use-dashboard'

// ════════════════════════════════════════════════════════════
// Shared bits
// ════════════════════════════════════════════════════════════

const tileVariants = {
  hidden: { opacity: 0, y: 12 },
  visible: {
    opacity: 1, y: 0,
    transition: { duration: 0.35, ease: [0.25, 0.46, 0.45, 0.94] as const },
  },
} as const

function cn(...classes: (string | boolean | undefined | null)[]) {
  return classes.filter(Boolean).join(' ')
}

/** Small "go to page" action — stops propagation so the popover doesn't open. */
function TileAction({ page, label, stopPropagation = true }: { page: PageType; label: string; stopPropagation?: boolean }) {
  const setCurrentPage = usePageStore((s) => s.setCurrentPage)
  return (
    <button
      onClick={(e) => {
        if (stopPropagation) e.stopPropagation()
        setCurrentPage(page)
      }}
      className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-slate-500 hover:theme-text transition-colors cursor-pointer"
      aria-label={label}
    >
      {label}
      <ChevronRight className="h-3 w-3" />
    </button>
  )
}

const popoverClasses = 'w-auto bg-nebula border-white/[0.08] p-4 shadow-2xl shadow-black/50'

// ════════════════════════════════════════════════════════════
// Detail popovers (carried over from the previous StatCards design)
// ════════════════════════════════════════════════════════════

function RevenuePopover({ stats }: { stats: DashboardStats }) {
  const changePercent = stats.revenueChangePercent ?? 0
  const isUp = changePercent >= 0
  const discountPct = stats.todayBrutto > 0
    ? ((stats.todayDiscount / stats.todayBrutto) * 100).toFixed(1)
    : '0'

  return (
    <div className="w-72 sm:w-80 max-w-[calc(100vw-2.5rem)] space-y-3.5">
      <div>
        <div className="flex items-center gap-2 mb-1">
          <div className="w-6 h-6 rounded-lg theme-bg-very-light flex items-center justify-center theme-text">
            <DollarSign className="h-3 w-3" />
          </div>
          <h4 className="text-sm font-bold text-white">Detail Revenue</h4>
        </div>
        <p className="text-[10px] text-slate-400 ml-8">Ringkasan pendapatan hari ini</p>
      </div>

      <div className="rounded-lg bg-white/[0.03] border border-white/[0.06] p-3">
        <div className="flex items-center justify-between mb-2">
          <div>
            <p className="text-[9px] text-slate-400 uppercase tracking-wider font-medium">Hari Ini</p>
            <p className="text-lg font-bold text-white">{formatCurrency(stats.todayRevenue)}</p>
          </div>
          <div className="text-right">
            <p className="text-[9px] text-slate-400 uppercase tracking-wider font-medium">Kemarin</p>
            <p className="text-lg font-bold text-slate-300">{formatCurrency(stats.yesterdayRevenue)}</p>
          </div>
        </div>
        {stats.yesterdayRevenue > 0 && (
          <div className="flex items-center gap-1.5 pt-2 border-t border-white/[0.04]">
            <span className={cn('inline-flex items-center gap-0.5 text-[10px] font-semibold px-1.5 py-0.5 rounded-full', isUp ? 'bg-emerald-500/10 text-emerald-400' : 'bg-red-500/10 text-red-400')}>
              {isUp ? <ArrowUpRight className="h-2.5 w-2.5" /> : <ArrowDownRight className="h-2.5 w-2.5" />}
              {Math.abs(changePercent).toFixed(1)}%
            </span>
            <span className="text-[10px] text-slate-400">perubahan pendapatan</span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-lg bg-white/[0.02] border border-white/[0.06] p-2.5">
          <p className="text-[9px] text-slate-400 uppercase tracking-wider mb-0.5">Brutto</p>
          <p className="text-xs font-bold text-white">{formatCurrency(stats.todayBrutto)}</p>
        </div>
        <div className="rounded-lg bg-white/[0.02] border border-white/[0.06] p-2.5">
          <p className="text-[9px] text-slate-400 uppercase tracking-wider mb-0.5">Diskon</p>
          <p className="text-xs font-bold text-amber-400">-{formatCurrency(stats.todayDiscount)}</p>
          <p className="text-[9px] text-slate-500">{discountPct}%</p>
        </div>
        <div className="rounded-lg bg-white/[0.02] border border-white/[0.06] p-2.5">
          <p className="text-[9px] text-slate-400 uppercase tracking-wider mb-0.5">PPN</p>
          <p className="text-xs font-bold text-white">{formatCurrency(stats.todayTax)}</p>
        </div>
      </div>
    </div>
  )
}

function TransactionPopover({ stats }: { stats: DashboardStats }) {
  const txChange = stats.yesterdayTransactions > 0
    ? (((stats.todayTransactions - stats.yesterdayTransactions) / stats.yesterdayTransactions) * 100).toFixed(1)
    : null
  const aov = stats.todayTransactions > 0 ? stats.todayRevenue / stats.todayTransactions : 0
  const now = new Date()
  const hoursOpen = Math.max(now.getHours(), 1)
  const avgPerHour = (stats.todayTransactions / hoursOpen).toFixed(1)

  return (
    <div className="w-72 sm:w-80 max-w-[calc(100vw-2.5rem)] space-y-3.5">
      <div>
        <div className="flex items-center gap-2 mb-1">
          <div className="w-6 h-6 rounded-lg bg-white/[0.04] flex items-center justify-center text-slate-300">
            <Receipt className="h-3 w-3" />
          </div>
          <h4 className="text-sm font-bold text-white">Detail Transaksi</h4>
        </div>
        <p className="text-[10px] text-slate-400 ml-8">Analisis transaksi hari ini</p>
      </div>

      <div className="rounded-lg bg-white/[0.03] border border-white/[0.06] p-3">
        <div className="flex items-center justify-between mb-2">
          <div>
            <p className="text-[9px] text-slate-400 uppercase tracking-wider font-medium">Hari Ini</p>
            <p className="text-lg font-bold text-white">{formatNumber(stats.todayTransactions)}</p>
          </div>
          <div className="text-right">
            <p className="text-[9px] text-slate-400 uppercase tracking-wider font-medium">Kemarin</p>
            <p className="text-lg font-bold text-slate-300">{formatNumber(stats.yesterdayTransactions)}</p>
          </div>
        </div>
        {txChange !== null && (
          <div className="flex items-center gap-1.5 pt-2 border-t border-white/[0.04]">
            {Number(txChange) >= 0 ? (
              <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400">
                <ArrowUpRight className="h-2.5 w-2.5" />
                {Math.abs(Number(txChange)).toFixed(1)}%
              </span>
            ) : (
              <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-red-500/10 text-red-400">
                <ArrowDownRight className="h-2.5 w-2.5" />
                {Math.abs(Number(txChange)).toFixed(1)}%
              </span>
            )}
            <span className="text-[10px] text-slate-400">perubahan jumlah transaksi</span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-lg bg-white/[0.02] border border-white/[0.06] p-2.5">
          <div className="flex items-center gap-1.5 mb-1">
            <ShoppingCart className="h-3 w-3 text-cyan-400" />
            <span className="text-[9px] text-slate-400 uppercase tracking-wider">AOV</span>
          </div>
          <p className="text-xs font-bold text-white">{formatCurrency(aov)}</p>
          <p className="text-[9px] text-slate-500 mt-0.5">Rata-rata per transaksi</p>
        </div>
        <div className="rounded-lg bg-white/[0.02] border border-white/[0.06] p-2.5">
          <div className="flex items-center gap-1.5 mb-1">
            <Clock className="h-3 w-3 text-amber-400" />
            <span className="text-[9px] text-slate-400 uppercase tracking-wider">Per Jam</span>
          </div>
          <p className="text-xs font-bold text-white">{avgPerHour}</p>
          <p className="text-[9px] text-slate-500 mt-0.5">Rata-rata per jam buka</p>
        </div>
      </div>

      <div className="rounded-lg bg-violet-500/[0.06] border border-violet-500/15 p-2.5">
        <div className="flex items-center gap-1.5 mb-1">
          <Zap className="h-3 w-3 text-violet-400" />
          <span className="text-[9px] text-violet-400 uppercase tracking-wider font-semibold">Insight</span>
        </div>
        <p className="text-[10px] text-slate-300 leading-relaxed">
          {Number(avgPerHour) >= 5
            ? `Tingkat transaksi cukup padat dengan rata-rata ${avgPerHour} transaksi per jam. Pastikan stok dan SDM memadai.`
            : `Rata-rata ${avgPerHour} transaksi per jam. Pertimbangkan promosi jam sibuk untuk meningkatkan traffic.`}
        </p>
      </div>
    </div>
  )
}

function ProfitPopover({ stats }: { stats: DashboardStats }) {
  const todayMargin = stats.todayRevenue > 0 && stats.todayProfit !== null
    ? ((stats.todayProfit / stats.todayRevenue) * 100).toFixed(1)
    : '0'
  const totalMargin = stats.totalProfit !== null && stats.totalRevenue > 0
    ? ((stats.totalProfit / stats.totalRevenue) * 100).toFixed(1)
    : '0'

  return (
    <div className="w-72 sm:w-80 max-w-[calc(100vw-2.5rem)] space-y-3.5">
      <div>
        <div className="flex items-center gap-2 mb-1">
          <div className="w-6 h-6 rounded-lg bg-amber-500/10 flex items-center justify-center text-amber-400">
            <TrendingUp className="h-3 w-3" />
          </div>
          <h4 className="text-sm font-bold text-white">Detail Profit</h4>
        </div>
        <p className="text-[10px] text-slate-400 ml-8">Analisis laba bersih</p>
      </div>

      <div className="rounded-lg bg-white/[0.03] border border-white/[0.06] p-3">
        <p className="text-[9px] text-slate-400 uppercase tracking-wider font-medium mb-1">Profit Hari Ini</p>
        <p className="text-lg font-bold text-amber-400">{stats.todayProfit !== null ? formatCurrency(stats.todayProfit) : '-'}</p>
        <p className="text-[10px] text-slate-400 mt-1">
          Margin: <span className="text-amber-400 font-medium">{todayMargin}%</span> dari revenue
        </p>
      </div>

      <div className="rounded-lg bg-white/[0.02] border border-white/[0.06] p-2.5">
        <div className="flex items-center gap-1.5 mb-1">
          <TrendingUp className="h-3 w-3 text-emerald-400" />
          <span className="text-[9px] text-slate-400 uppercase tracking-wider">Total Profit</span>
        </div>
        <p className="text-sm font-bold text-white">{stats.totalProfit !== null ? formatCurrency(stats.totalProfit) : '-'}</p>
        <p className="text-[9px] text-slate-500 mt-0.5">
          Margin keseluruhan: <span className="text-slate-300 font-medium">{totalMargin}%</span>
        </p>
      </div>

      <div className="rounded-lg bg-violet-500/[0.06] border border-violet-500/15 p-2.5">
        <div className="flex items-center gap-1.5 mb-1">
          <Zap className="h-3 w-3 text-violet-400" />
          <span className="text-[9px] text-violet-400 uppercase tracking-wider font-semibold">Insight</span>
        </div>
        <p className="text-[10px] text-slate-300 leading-relaxed">
          {Number(todayMargin) >= 25
            ? 'Margin profit sangat sehat di atas 25%. Terus pantau HPP dan harga jual untuk mempertahankan.'
            : Number(todayMargin) >= 15
              ? 'Margin profit cukup baik. Evaluasi produk dengan margin rendah untuk optimasi.'
              : 'Margin profit perlu perhatian. Cek HPP produk dan pertimbangkan penyesuaian harga.'}
        </p>
      </div>
    </div>
  )
}

function LowStockPopover({ stats }: { stats: DashboardStats }) {
  const lowProducts = stats.lowStockList ?? []
  const lowVariants = stats.lowStockVariantList ?? []
  const lowInventory = stats.lowInventoryList ?? []

  return (
    <div className="w-72 sm:w-80 max-w-[calc(100vw-2.5rem)] space-y-3.5">
      <div>
        <div className="flex items-center gap-2 mb-1">
          <div className="w-6 h-6 rounded-lg bg-red-500/10 flex items-center justify-center text-red-400">
            <AlertTriangle className="h-3 w-3" />
          </div>
          <h4 className="text-sm font-bold text-white">Detail Stok Menipis</h4>
        </div>
        <p className="text-[10px] text-slate-400 ml-8">Produk & inventori yang perlu restok</p>
      </div>

      <div className="grid grid-cols-3 gap-1.5">
        <div className="rounded-lg bg-red-500/[0.06] border border-red-500/15 p-2 text-center">
          <p className="text-base font-bold text-red-400">{stats.lowStockProducts}</p>
          <p className="text-[8px] text-slate-400 mt-0.5">Produk</p>
        </div>
        <div className="rounded-lg bg-violet-500/[0.06] border border-violet-500/15 p-2 text-center">
          <p className="text-base font-bold text-violet-400">{stats.lowStockVariants || 0}</p>
          <p className="text-[8px] text-slate-400 mt-0.5">Varian</p>
        </div>
        <div className="rounded-lg bg-orange-500/[0.06] border border-orange-500/15 p-2 text-center">
          <p className="text-base font-bold text-orange-400">{stats.lowInventoryItems || 0}</p>
          <p className="text-[8px] text-slate-400 mt-0.5">Inventori</p>
        </div>
      </div>

      {lowProducts.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-[9px] text-slate-400 uppercase tracking-wider font-medium">Produk Stok Rendah</p>
          <div className="max-h-36 overflow-y-auto space-y-1 pr-1 theme-scrollbar">
            {lowProducts.slice(0, 8).map((item) => (
              <div key={item.id} className="flex items-center justify-between rounded-lg bg-white/[0.02] border border-white/[0.04] px-2.5 py-1.5">
                <span className="text-[10px] text-slate-300 truncate flex-1 mr-2">{item.name}</span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="text-[10px] font-bold text-red-400">{item.stock}</span>
                  <span className="text-[9px] text-slate-500">/ {item.lowStockAlert}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {lowInventory.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-[9px] text-slate-400 uppercase tracking-wider font-medium">Inventori Menipis</p>
          <div className="max-h-36 overflow-y-auto space-y-1 pr-1 theme-scrollbar">
            {lowInventory.slice(0, 6).map((item) => (
              <div key={item.id} className="rounded-lg bg-white/[0.02] border border-white/[0.04] px-2.5 py-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-slate-300 truncate flex-1 mr-2">{item.name}</span>
                  <span className={cn(
                    'text-[10px] font-bold shrink-0',
                    item.daysUntilEmpty !== null && item.daysUntilEmpty <= 3 ? 'text-red-400' : 'text-amber-400'
                  )}>
                    {item.stock} {item.baseUnit}
                  </span>
                </div>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="text-[9px] text-slate-500">
                    {item.daysUntilEmpty !== null
                      ? `${item.daysUntilEmpty} hari lagi`
                      : `Konsumsi: ${item.dailyConsumption.toFixed(1)}/hari`}
                  </span>
                  <span className="text-[9px] text-slate-500">
                    Rp{formatNumber(item.avgCost)}/{item.baseUnit}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {lowProducts.length === 0 && lowInventory.length === 0 && (
        <div className="rounded-lg bg-emerald-500/[0.06] border border-emerald-500/15 p-3 text-center">
          <PackageX className="h-5 w-5 text-emerald-400 mx-auto mb-1.5" />
          <p className="text-[10px] text-emerald-400 font-medium">Semua stok aman!</p>
          <p className="text-[9px] text-slate-400 mt-0.5">Tidak ada produk atau inventori yang perlu di-restok</p>
        </div>
      )}
    </div>
  )
}

// ════════════════════════════════════════════════════════════
// Bento tiles
// ════════════════════════════════════════════════════════════

/** Hero tile — pendapatan hari ini + sparkline per jam (lg:col-span-6) */
export function RevenueTile({ stats }: { stats: DashboardStats }) {
  const changePercent = stats.revenueChangePercent ?? 0
  const isUp = changePercent >= 0
  const hourly = (stats.peakHours ?? []).map(h => h.revenue)
  const hasHourly = hourly.length >= 2

  return (
    <motion.div variants={tileVariants} className="col-span-2 lg:col-span-6">
      <Popover>
        <PopoverTrigger asChild>
          <Card className="bento-tile bento-tile-clickable group h-full" role="button" aria-label="Detail pendapatan hari ini">
            <div className="absolute inset-0 bg-gradient-to-br theme-gradient-subtle" />
            <CardContent className="p-4 sm:p-5 relative h-full flex flex-col justify-between gap-3">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl theme-bg-very-light flex items-center justify-center theme-text shrink-0">
                    <DollarSign className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Pendapatan Hari Ini</p>
                    <p className="text-2xl sm:text-3xl font-bold text-white tracking-tight leading-tight">
                      {formatCurrency(stats.todayRevenue)}
                    </p>
                  </div>
                </div>
                <Info className="h-3.5 w-3.5 text-slate-500 opacity-0 group-hover:opacity-100 transition-opacity shrink-0 mt-1" />
              </div>

              <div className="flex items-end justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-2 flex-wrap">
                  {stats.yesterdayRevenue > 0 ? (
                    <span className={cn('inline-flex items-center gap-0.5 text-[10px] font-semibold px-1.5 py-1 rounded-full', isUp ? 'theme-bg-very-light theme-text' : 'bg-red-500/10 text-red-400')}>
                      {isUp ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
                      {Math.abs(changePercent).toFixed(1)}% vs kemarin
                    </span>
                  ) : (
                    <span className="text-[10px] text-slate-500">vs kemarin: {formatCurrency(stats.yesterdayRevenue)}</span>
                  )}
                  <span className="inline-flex items-center gap-1 text-[10px] text-slate-400 px-2 py-1 rounded-full bg-white/[0.04] border border-white/[0.06]">
                    Brutto {formatCurrency(stats.todayBrutto)}
                  </span>
                  {stats.todayDiscount > 0 && (
                    <span className="inline-flex items-center gap-1 text-[10px] text-amber-400 px-2 py-1 rounded-full bg-amber-500/[0.06] border border-amber-500/15">
                      Diskon -{formatCurrency(stats.todayDiscount)}
                    </span>
                  )}
                </div>
                <TileAction page="transactions" label="Lihat Laporan" />
              </div>

              {/* Sparkline pendapatan per jam (dari peakHours) */}
              {hasHourly && (
                <div className="hidden sm:block -mb-1">
                  <div className="flex items-center gap-1.5 mb-1">
                    <Activity className="h-3 w-3 text-slate-500" />
                    <span className="text-[9px] text-slate-500 uppercase tracking-wider font-medium">Pendapatan per jam</span>
                  </div>
                  <div className="theme-text/80 max-w-[280px]">
                    <Sparkline data={hourly} height={36} />
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </PopoverTrigger>
        <PopoverContent side="bottom" sideOffset={8} align="start" collisionPadding={16} className={popoverClasses}>
          <RevenuePopover stats={stats} />
        </PopoverContent>
      </Popover>
    </motion.div>
  )
}

/** Tile transaksi — owner lg:col-span-3; crew (tanpa Profit) lg:col-span-6 agar baris tetap penuh */
export function TransactionsTile({ stats, span = 3 }: { stats: DashboardStats; span?: 3 | 6 }) {
  const aov = stats.todayTransactions > 0 ? stats.todayRevenue / stats.todayTransactions : 0
  return (
    <motion.div variants={tileVariants} className={span === 6 ? 'col-span-2 md:col-span-2 lg:col-span-6' : 'lg:col-span-3'}>
      <Popover>
        <PopoverTrigger asChild>
          <Card className="bento-tile bento-tile-clickable group h-full" role="button" aria-label="Detail transaksi hari ini">
            <CardContent className="p-4 h-full flex flex-col justify-between gap-2">
              <div className="flex items-start justify-between">
                <div className="w-8 h-8 rounded-xl bg-white/[0.04] flex items-center justify-center text-slate-300 shrink-0">
                  <Receipt className="h-4 w-4" />
                </div>
                <Info className="h-3 w-3 text-slate-500 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
              </div>
              <div>
                <p className="text-[10px] font-medium text-slate-400 uppercase tracking-wider">Transaksi</p>
                <p className="text-xl font-bold text-white tracking-tight">{formatNumber(stats.todayTransactions)}</p>
              </div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-[10px] text-slate-500 truncate">AOV {formatCurrency(aov)}</span>
                </div>
                <TileAction page="transactions" label="Detail" />
              </div>
            </CardContent>
          </Card>
        </PopoverTrigger>
        <PopoverContent side="bottom" sideOffset={8} align="start" collisionPadding={16} className={popoverClasses}>
          <TransactionPopover stats={stats} />
        </PopoverContent>
      </Popover>
    </motion.div>
  )
}

/** Tile profit — OWNER only (lg:col-span-3) */
export function ProfitTile({ stats }: { stats: DashboardStats }) {
  const todayMargin = stats.todayRevenue > 0 && stats.todayProfit !== null
    ? ((stats.todayProfit / stats.todayRevenue) * 100).toFixed(1)
    : null
  return (
    <motion.div variants={tileVariants} className="lg:col-span-3">
      <Popover>
        <PopoverTrigger asChild>
          <Card className="bg-nebula border border-amber-500/10 rounded-2xl overflow-hidden relative bento-tile-clickable group h-full" role="button" aria-label="Detail profit hari ini">
            <div className="absolute inset-0 bg-gradient-to-br from-amber-500/[0.04] to-transparent" />
            <CardContent className="p-4 h-full flex flex-col justify-between gap-2 relative">
              <div className="flex items-start justify-between">
                <div className="w-8 h-8 rounded-xl bg-amber-500/10 flex items-center justify-center text-amber-400 shrink-0">
                  <TrendingUp className="h-4 w-4" />
                </div>
                <Info className="h-3 w-3 text-slate-500 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
              </div>
              <div>
                <p className="text-[10px] font-medium text-slate-400 uppercase tracking-wider">Profit</p>
                <p className="text-xl font-bold text-amber-400 tracking-tight">
                  {stats.todayProfit !== null ? formatCurrency(stats.todayProfit) : '-'}
                </p>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] text-slate-500 truncate">
                  {todayMargin !== null ? `Margin ${todayMargin}%` : 'Total: -'}
                </span>
                <TileAction page="transactions" label="Laporan" />
              </div>
            </CardContent>
          </Card>
        </PopoverTrigger>
        <PopoverContent side="bottom" sideOffset={8} align="start" collisionPadding={16} className={popoverClasses}>
          <ProfitPopover stats={stats} />
        </PopoverContent>
      </Popover>
    </motion.div>
  )
}

/** Tile stok menipis (lg:col-span-3) */
export function LowStockTile({ stats }: { stats: DashboardStats }) {
  const hasAlert = stats.lowStockProducts > 0 || stats.lowInventoryItems > 0
  const topItems = [...(stats.lowStockList ?? []), ...(stats.lowInventoryList ?? []).map(i => ({ id: i.id, name: i.name, stock: i.stock, lowStockAlert: i.lowStockAlert }))].slice(0, 3)

  return (
    <motion.div variants={tileVariants} className="md:col-span-2 lg:col-span-3">
      <Popover>
        <PopoverTrigger asChild>
          <Card
            className={cn(
              'bento-tile bento-tile-clickable group border h-full',
              hasAlert ? 'border-red-500/20' : 'border-white/[0.06]',
            )}
            role="button"
            aria-label={hasAlert ? 'Ada stok menipis — lihat detail' : 'Semua stok aman — lihat produk'}
          >
            <div className={cn('absolute inset-0', stats.lowStockProducts > 0 ? 'bg-gradient-to-br from-red-500/[0.05] to-transparent' : 'bg-gradient-to-br from-slate-500/[0.02] to-transparent')} />
            <CardContent className="p-4 h-full flex flex-col justify-between gap-2 relative">
              <div className="flex items-start justify-between">
                <div className={cn('w-8 h-8 rounded-xl flex items-center justify-center shrink-0', hasAlert ? 'bg-red-500/10 text-red-400' : 'bg-white/[0.04] text-slate-400')}>
                  <AlertTriangle className="h-4 w-4" />
                </div>
                {hasAlert && (
                  <motion.span
                    className="relative flex h-2 w-2"
                    animate={{ scale: [1, 1.3, 1] }}
                    transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
                  >
                    <span className="absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-40" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500" />
                  </motion.span>
                )}
              </div>
              <div>
                <p className="text-[10px] font-medium text-slate-400 uppercase tracking-wider">Stok Menipis</p>
                <p className={cn('text-xl font-bold tracking-tight', hasAlert ? 'text-red-400' : 'text-white')}>
                  {formatNumber(stats.lowStockProducts)}
                </p>
                {hasAlert && topItems.length > 0 && (
                  <p className="text-[10px] text-slate-400 truncate mt-0.5">
                    {topItems.map(i => i.name).join(', ')}
                  </p>
                )}
                {!hasAlert && (
                  <p className="text-[10px] text-slate-500 mt-0.5">Semua stok aman</p>
                )}
              </div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  {stats.lowStockVariants > 0 && (
                    <span className="inline-flex items-center gap-1 text-[10px] text-violet-400">
                      <Layers className="h-3 w-3" /> {stats.lowStockVariants}
                    </span>
                  )}
                  {stats.lowInventoryItems > 0 && (
                    <span className="inline-flex items-center gap-1 text-[10px] text-orange-400">
                      <FlaskConical className="h-3 w-3" /> {stats.lowInventoryItems}
                    </span>
                  )}
                </div>
                <TileAction page="products" label="Restok" />
              </div>
            </CardContent>
          </Card>
        </PopoverTrigger>
        <PopoverContent side="bottom" sideOffset={8} align="start" collisionPadding={16} className={popoverClasses}>
          <LowStockPopover stats={stats} />
        </PopoverContent>
      </Popover>
    </motion.div>
  )
}

/** Tile produk (pengisi grid — menampilkan jumlah produk, lg:col-span-3) */
export function ProductsTile({ stats }: { stats: DashboardStats }) {
  return (
    <motion.div variants={tileVariants} className="md:col-span-2 lg:col-span-3">
      <Card
        className="bento-tile bento-tile-clickable h-full"
        role="button"
        tabIndex={0}
        aria-label="Kelola produk"
        onClick={() => usePageStore.getState().setCurrentPage('products')}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); usePageStore.getState().setCurrentPage('products') } }}
      >
        <CardContent className="p-4 h-full flex flex-col justify-between gap-2">
          <div className="w-8 h-8 rounded-xl theme-bg-very-light flex items-center justify-center theme-text">
            <Package className="h-4 w-4" />
          </div>
          <div>
            <p className="text-[10px] font-medium text-slate-400 uppercase tracking-wider">Total Produk</p>
            <p className="text-xl font-bold text-white tracking-tight">{formatNumber(stats.totalProducts)}</p>
            <p className="text-[10px] text-slate-500 mt-0.5">Nilai inventori {formatCurrency(stats.totalInventoryValue)}</p>
          </div>
          <div className="flex justify-end">
            <TileAction page="products" label="Kelola" stopPropagation={false} />
          </div>
        </CardContent>
      </Card>
    </motion.div>
  )
}

/** Tile CTA kasir — pengisi grid 3 kolom (mobile penuh 2 kolom) */
export function PosCtaTile() {
  return (
    <motion.div variants={tileVariants} className="col-span-2 md:col-span-2 lg:col-span-3">
      <Card
        className="bento-tile bento-tile-clickable h-full"
        role="button"
        tabIndex={0}
        aria-label="Buka kasir POS"
        onClick={() => usePageStore.getState().setCurrentPage('pos')}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); usePageStore.getState().setCurrentPage('pos') } }}
      >
        <div className="absolute inset-0 bg-gradient-to-br from-violet-500/[0.08] to-transparent" />
        <CardContent className="p-4 h-full flex flex-col justify-between gap-2 relative">
          <div className="w-8 h-8 rounded-xl bg-violet-500/15 flex items-center justify-center text-violet-300">
            <ShoppingCart className="h-4 w-4" />
          </div>
          <div>
            <p className="text-sm font-bold text-white">Buka Kasir</p>
            <p className="text-[10px] text-slate-400 mt-0.5">Mulai transaksi di POS</p>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  )
}

/**
 * Tile aksi cepat.
 * layout="stack" → 1 kolom vertikal (owner, lg:col-span-3)
 * layout="row"   → 3 tombol horizontal (crew, lg:col-span-6)
 */
export function QuickActionsTile({ layout = 'stack' }: { layout?: 'stack' | 'row' }) {
  const setCurrentPage = usePageStore((s) => s.setCurrentPage)
  const actions = [
    { icon: <PlusCircle className="h-4 w-4 theme-text" />, label: 'Tambah Produk', page: 'products' as PageType },
    { icon: <ShoppingCart className="h-4 w-4 text-violet-400" />, label: 'Transaksi Baru', page: 'pos' as PageType },
    { icon: <FileBarChart className="h-4 w-4 text-sky-400" />, label: 'Laporan', page: 'transactions' as PageType },
  ]

  return (
    <motion.div variants={tileVariants} className={layout === 'stack' ? 'col-span-2 md:col-span-2 lg:col-span-3' : 'col-span-2 md:col-span-4 lg:col-span-6'}>
      <Card className="bento-tile h-full">
        <CardContent className="p-4 h-full flex flex-col justify-between gap-3">
          <p className="text-[10px] font-medium text-slate-400 uppercase tracking-wider">Aksi Cepat</p>
          <div className={cn('grid gap-2', layout === 'stack' ? 'grid-cols-1' : 'grid-cols-3')}>
            {actions.map((item) => (
              <Button
                key={item.page}
                variant="outline"
                aria-label={item.label}
                className={cn(
                  'bg-white/[0.03] border-white/[0.06] hover:bg-white/[0.06] hover:border-white/[0.1] text-slate-300 hover:text-white transition-all rounded-xl gap-2 cursor-pointer',
                  layout === 'stack'
                    ? 'h-9 px-3 justify-start text-xs font-medium'
                    : 'h-auto py-3 px-2 justify-center flex-col gap-1.5',
                )}
                onClick={() => setCurrentPage(item.page)}
              >
                {item.icon}
                <span className={layout === 'stack' ? 'text-xs' : 'text-[11px] font-medium'}>{item.label}</span>
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>
    </motion.div>
  )
}

/** Tile kesehatan bisnis — OWNER dengan insight engine (lg:col-span-3) */
export function HealthTile({ score, onExplain }: { score: number; onExplain: () => void }) {
  const status = score >= 75 ? 'Sehat' : score >= 50 ? 'Perhatian' : 'Kritis'
  const statusColor = score >= 75 ? 'text-emerald-400' : score >= 50 ? 'text-amber-400' : 'text-red-400'
  return (
    <motion.div variants={tileVariants} className="col-span-2 md:col-span-2 lg:col-span-3">
      <Card className="bento-tile h-full">
        <CardContent className="p-4 h-full flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between">
            <p className="text-[10px] font-medium text-slate-400 uppercase tracking-wider">Kesehatan Bisnis</p>
            <span className={cn('text-[10px] font-semibold', statusColor)}>{status}</span>
          </div>
          <div className="flex items-center gap-3">
            <HealthRing score={score} onClick={onExplain} />
            <div className="min-w-0">
              <p className="text-2xl font-bold text-white leading-none">{score}</p>
              <p className="text-[10px] text-slate-400 mt-1 leading-snug">Skor gabungan stok, penjualan & inventori</p>
            </div>
          </div>
          <div className="flex justify-end">
            <button
              onClick={onExplain}
              className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-slate-500 hover:theme-text transition-colors cursor-pointer"
              aria-label="Lihat penjelasan skor kesehatan bisnis"
            >
              Lihat Penjelasan
              <ChevronRight className="h-3 w-3" />
            </button>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  )
}
