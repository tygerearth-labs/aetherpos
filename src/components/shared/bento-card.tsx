'use client'

import React from 'react'
import { cn } from '@/lib/utils'

/**
 * Shared Bento Grid primitives — UX AUDIT "Bento Grid" rollout.
 *
 * The dashboard bento (bento-tiles.tsx) established the visual language:
 * `.bento-tile` = bg-nebula/80 + rounded-2xl + white/6% border + backdrop
 * blur. These primitives extend that language to every page so the whole app
 * reads as one bento canvas instead of a mix of rounded-lg / rounded-xl /
 * rounded-2xl cards (audit W3-c consistency).
 *
 * Recommended layout pattern (matches dashboard-page.tsx):
 *   <div className="grid grid-cols-2 lg:grid-cols-12 gap-3">
 *     <BentoCard className="col-span-2 lg:col-span-6">…hero…</BentoCard>
 *     <BentoCard className="lg:col-span-2">…</BentoCard>
 *   </div>
 * Spans should vary (asymmetry is the point of bento) — avoid uniform 4-up
 * rows where every cell is equally wide.
 */

export interface BentoCardProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Adds hover border lift + cursor. Only for tiles that ARE clickable. */
  interactive?: boolean
  /** Padding preset: none (own padding), sm (p-3.5), md (p-4), lg (p-5). */
  pad?: 'none' | 'sm' | 'md' | 'lg'
}

const PAD = {
  none: '',
  sm: 'p-3.5',
  md: 'p-4',
  lg: 'p-4 sm:p-5',
} as const

export function BentoCard({ className, interactive = false, pad = 'md', children, onClick, ...rest }: BentoCardProps) {
  return (
    <div
      onClick={onClick}
      className={cn(
        'bento-tile',
        PAD[pad],
        interactive && 'bento-tile-clickable',
        className,
      )}
      {...(interactive ? { role: onClick ? 'button' : undefined, tabIndex: onClick ? 0 : undefined, onKeyDown: onClick ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick(e as unknown as React.MouseEvent<HTMLDivElement>) } } : undefined } : {})}
      {...rest}
    >
      {children}
    </div>
  )
}

/** Icon chip used in stat tile headers — keeps accent colors consistent. */
export function BentoIconChip({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <div className={cn('h-9 w-9 rounded-lg border flex items-center justify-center shrink-0', className)}>
      {children}
    </div>
  )
}

/** Standard stat-tile text: label (micro) + value (big). */
export function BentoStatText({
  label,
  value,
  sub,
  valueClassName,
  className,
}: {
  label: React.ReactNode
  value: React.ReactNode
  sub?: React.ReactNode
  valueClassName?: string
  className?: string
}) {
  return (
    <div className={cn('min-w-0', className)}>
      <p className="text-[11px] font-medium text-slate-400 truncate">{label}</p>
      <p className={cn('text-lg font-bold text-white leading-tight tracking-tight', valueClassName)}>{value}</p>
      {sub != null && <p className="text-[10px] text-slate-400 mt-0.5">{sub}</p>}
    </div>
  )
}