'use client'

import { useState, useRef, useEffect, useCallback } from 'react'
import { useSession } from 'next-auth/react'
import { usePlan } from '@/hooks/use-plan'
import { usePageStore } from '@/hooks/use-page-store'
import { useDashboard, useInsights, useForecast } from '@/hooks/use-dashboard'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { motion, AnimatePresence } from 'framer-motion'
import { Sparkles, Crown } from 'lucide-react'
import { StatTilesSkeleton } from '@/components/dashboard/bento-skeleton'
import {
  RevenueTile, TransactionsTile, ProfitTile, LowStockTile, ProductsTile,
  PosCtaTile, QuickActionsTile, HealthTile,
} from '@/components/dashboard/bento-tiles'
import { AnalyticsTabs } from '@/components/dashboard/analytics-tabs'
import { SalesProductsCard, InventoryAlertsSection, ScoreExplanationDialog, InventoryFreshnessWidget, ExpiryHeatmapWidget, ExpiryAlertBanner, InsightsSection } from '@/components/dashboard/dashboard-sections'
import { EnterpriseBubbleChart, PendingTransfersSection, InventoryPredictionSection } from '@/components/dashboard/enterprise-sections'
import { ErrorState } from '@/components/shared/state-components'
import { MigrationBanner } from '@/components/migration/migration-banner'
import { PartialMigrationCard } from '@/components/migration/partial-migration-card'

// MIG-PARTIAL: localStorage flag for dismissing the State 2 partial card.
// Deliberately NOT `migrationCompleted` — dismissing only hides the dashboard
// card; the Migration Wizard stays permanently reachable from Products → Import Excel (Wizard).
const PARTIAL_MIGRATION_DISMISSED_KEY = 'partialMigrationCardDismissed'

// ── Animation variants ──
const containerVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.04 } },
}

const itemVariants = {
  hidden: { opacity: 0, y: 12 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.35, ease: [0.25, 0.46, 0.45, 0.94] } },
}

// ── Helpers ──
function getGreeting(): string {
  const h = new Date().getHours()
  if (h < 12) return 'Selamat Pagi'
  if (h < 15) return 'Selamat Siang'
  if (h < 18) return 'Selamat Sore'
  return 'Selamat Malam'
}

function formatDateNow(): string {
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
  }).format(new Date())
}

// ════════════════════════════════════════════════════════════
// Main Component
// ════════════════════════════════════════════════════════════
export default function DashboardPage() {
  const { data: session } = useSession()
  const { setCurrentPage } = usePageStore()
  const { plan, features, isLoading: planLoading } = usePlan()
  const isOwner = session?.user?.role === 'OWNER'
  const isPro = plan?.type === 'pro' || plan?.type === 'enterprise'
  const isEnterprise = plan?.type === 'enterprise'
  const hasForecasting = features?.forecasting === true
  const hasAiInsights = features?.aiInsights === true
  const hasMultiOutlet = features?.multiOutlet === true
  const showEnterprise = isOwner && isEnterprise && hasMultiOutlet

  // ── TanStack Query data ──
  // UX AUDIT FIX (C2): isError + refetch are now consumed — a failed fetch
  // renders an actionable ErrorState instead of an eternal skeleton.
  const { data: stats, isLoading, isError, refetch } = useDashboard()
  const { data: insightData, isLoading: insightLoading, refetch: refetchInsights } = useInsights(!!isOwner && !!hasAiInsights)
  const { data: forecastData, isLoading: forecastLoading } = useForecast(!!isOwner && !!hasForecasting)
  const [scoreDialogOpen, setScoreDialogOpen] = useState(false)
  const expiryHeatmapRef = useRef<HTMLDivElement>(null)

  // ── Migration Banner: show only for OWNER when 0 products ──
  // IMPORTANT: Always render <MigrationBanner /> so its internal dialog state
  // survives dashboard refetches (refetchInterval / refetchOnWindowFocus).
  // The component itself decides when to show the banner card vs dialogs.
  const productCount = stats?.totalProducts ?? 0
  const showMigrationBanner = isOwner && productCount === 0

  // MIG-PARTIAL — State 2: when the outlet already operates in Aether
  // (productCount > 0) it may still have remaining data in an old POS. Show a
  // compact partial-migration card (lower emphasis than State 1). Dismiss is
  // local-only via `partialMigrationCardDismissed`; the wizard stays
  // permanently accessible from Products → Import Excel (Wizard).
  const [partialMigrationDismissed, setPartialMigrationDismissed] = useState(false)
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPartialMigrationDismissed(
      typeof window !== 'undefined' &&
        window.localStorage.getItem(PARTIAL_MIGRATION_DISMISSED_KEY) === '1',
    )
  }, [])
  const dismissPartialMigrationCard = useCallback(() => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(PARTIAL_MIGRATION_DISMISSED_KEY, '1')
    }
    setPartialMigrationDismissed(true)
  }, [])
  const showPartialMigrationCard =
    isOwner && productCount > 0 && !partialMigrationDismissed

  // ── UX AUDIT FIX (C2): error state — never leave the user on an eternal skeleton ──
  if (isError) {
    return (
      <ErrorState
        title="Data dashboard tidak termuat"
        message="Periksa koneksi internet Anda, lalu coba lagi. Bila masalah berlanjut, data terakhir tetap tersimpan di perangkat."
        retryAction={{ label: 'Coba Lagi', onClick: () => refetch() }}
      />
    )
  }

  // ── Loading Skeleton ──
  if (isLoading || !stats) {
    return <StatTilesSkeleton />
  }

  return (
    <motion.div className="space-y-4" variants={containerVariants} initial="hidden" animate="visible">

      {/* ═══════════════════════════════════════════════════
          HEADER — greeting & date (health ring moved into the bento)
          ═══════════════════════════════════════════════════ */}
      <motion.div variants={itemVariants} className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-xl font-bold text-white tracking-tight">
            {getGreeting()}, {session?.user?.name?.split(' ')[0] ?? 'User'}
          </h1>
          <p className="text-sm text-slate-400">{formatDateNow()}</p>
        </div>
      </motion.div>

      {/* Migration Banner (New User: 0 Products) */}
      <motion.div variants={itemVariants}>
        <MigrationBanner showBanner={showMigrationBanner} />
      </motion.div>

      {/* MIG-PARTIAL — State 2: Partial Migration Card (productCount > 0). */}
      <AnimatePresence>
        {showPartialMigrationCard && (
          <PartialMigrationCard onDismiss={dismissPartialMigrationCard} />
        )}
      </AnimatePresence>

      {/* Upgrade Banner (FREE only) */}
      {!planLoading && plan?.type === 'free' && (
        <motion.div variants={itemVariants}>
          <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-gradient-to-r from-violet-500/[0.06] theme-gradient-subtle border border-white/[0.04]">
            <div className="flex items-center gap-2.5">
              <Sparkles className="h-4 w-4 text-violet-400 shrink-0" />
              <p className="text-xs text-slate-400">
                Buka fitur <span className="font-medium text-slate-200">Forecasting & Prediksi</span> — upgrade ke Pro atau Enterprise
              </p>
            </div>
            <Button size="sm" className="shrink-0 theme-bg hover:theme-hover-light text-white text-xs font-medium h-7 px-3 rounded-lg gap-1.5" onClick={() => setCurrentPage('plan')}>
              <Crown className="h-3 w-3" />Upgrade
            </Button>
          </div>
        </motion.div>
      )}

      {/* ═══════════════════════════════════════════════════
          BENTO GRID — one asymmetric canvas instead of stacked sections
          (uxui-evaluator: progressive disclosure + visual hierarchy;
           tasteful-ui: every tile is a door with an explicit next action)
          ═══════════════════════════════════════════════════ */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-12 gap-3">
        {/* Row 1 — hero metrics (owner: 6+3+3=12; crew: 6+6=12 — tanpa lubang) */}
        <RevenueTile stats={stats} />
        <TransactionsTile stats={stats} span={isOwner ? 3 : 6} />
        {isOwner && <ProfitTile stats={stats} />}

        {/* Row 2 — alerts + actions: semua tile 3 kolom (lg) / 2 kolom (md) sehingga
            setiap baris penuh 12 di semua kombinasi role × device */}
        <LowStockTile stats={stats} />
        <ProductsTile stats={stats} />
        {!isOwner && <PosCtaTile />}
        <QuickActionsTile />
        {/* Health tile saat insight engine aktif; CTA kasir mengisi sisanya */}
        {isOwner && insightData && (
          <HealthTile score={insightData.healthScore} onExplain={() => setScoreDialogOpen(true)} />
        )}
        {isOwner && !insightData && <PosCtaTile />}

        {/* Penjualan & Produk — span penuh */}
        <motion.div variants={itemVariants} className="col-span-2 md:col-span-4 lg:col-span-12">
          <SalesProductsCard
            lowStockList={stats.lowStockList}
            lowStockVariantList={stats.lowStockVariantList}
            lowStockVariants={stats.lowStockVariants}
            fallbackCustomers={stats.topCustomers}
          />
        </motion.div>

        {/* Analitik & Prediksi — owner only */}
        {isOwner && (
          <motion.div variants={itemVariants} className="col-span-2 md:col-span-4 lg:col-span-12">
            <AnalyticsTabs
              stats={stats}
              forecastData={forecastData ?? null}
              forecastLoading={forecastLoading}
              hasForecasting={!!hasForecasting}
              isOwner={isOwner}
              isPro={isPro}
            />
          </motion.div>
        )}

        {/* Expiry alert banner — auto-hides if no alerts */}
        <motion.div variants={itemVariants} className="col-span-2 md:col-span-4 lg:col-span-12">
          <ExpiryAlertBanner
            onShowDetail={() => {
              expiryHeatmapRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
            }}
          />
        </motion.div>

        {/* Freshness Score + Expiry Heatmap (2 bento tiles) */}
        <motion.div variants={itemVariants} className="col-span-2 md:col-span-2 lg:col-span-6">
          <InventoryFreshnessWidget />
        </motion.div>
        <motion.div variants={itemVariants} ref={expiryHeatmapRef} className="col-span-2 md:col-span-2 lg:col-span-6">
          <ExpiryHeatmapWidget />
        </motion.div>

        {/* Stock endurance alerts — auto-hides if no critical/warning */}
        <motion.div variants={itemVariants} className="col-span-2 md:col-span-4 lg:col-span-12">
          <InventoryAlertsSection stats={stats} />
        </motion.div>

        {/* Multi-Outlet Intelligence (Enterprise) */}
        {showEnterprise && (
          <>
            <motion.div variants={itemVariants} className="col-span-2 md:col-span-4 lg:col-span-7">
              <EnterpriseBubbleChart />
            </motion.div>
            <motion.div variants={itemVariants} className="col-span-2 md:col-span-4 lg:col-span-5">
              <PendingTransfersSection />
            </motion.div>
            <motion.div variants={itemVariants} className="col-span-2 md:col-span-4 lg:col-span-12">
              <InventoryPredictionSection />
            </motion.div>
          </>
        )}
      </div>

      {/* Score Explanation Dialog */}
      {isOwner && insightData && (
        <ScoreExplanationDialog
          open={scoreDialogOpen}
          onOpenChange={setScoreDialogOpen}
          score={insightData.healthScore}
          insights={insightData.insights}
        />
      )}

      {/* ═══════════════════════════════════════════════════
          FLOATING — AI Brain Button
          ═══════════════════════════════════════════════════ */}
      {isOwner && hasAiInsights && (
        <InsightsSection insightData={insightData ?? null} isLoading={insightLoading} onRefresh={() => refetchInsights()} />
      )}
    </motion.div>
  )
}
