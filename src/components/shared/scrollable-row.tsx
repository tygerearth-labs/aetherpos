'use client'

import React, { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'

/**
 * UX AUDIT FIX (S4) — horizontal filter rails with an honest scroll affordance.
 *
 * Filter chip rows used `overflow-x-auto scrollbar-hide`: on 375px the last
 * chips were invisible and NOTHING told the user more options existed to the
 * right. ScrollableRow adds a right-edge fade + chevron only while there is
 * actually more content off-screen, and removes them when fully scrolled.
 */
export function ScrollableRow({
  children,
  className,
  fadeColor = '#020617',
  'aria-label': ariaLabel,
}: {
  children: React.ReactNode
  className?: string
  /** Background color the fade blends into (page bg). */
  fadeColor?: string
  'aria-label'?: string
}) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const [hasMore, setHasMore] = useState(false)

  const update = useCallback(() => {
    const el = scrollRef.current
    if (!el) return
    // Tolerance of 4px avoids a flickering chevron when the overflow is 1-2px.
    setHasMore(el.scrollLeft + el.clientWidth < el.scrollWidth - 4)
  }, [])

  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    update()
    el.addEventListener('scroll', update, { passive: true })
    // Re-measure when children resize (chips load async) or viewport rotates.
    const ro = new ResizeObserver(update)
    ro.observe(el)
    if (el.firstElementChild) ro.observe(el.firstElementChild)
    return () => {
      el.removeEventListener('scroll', update)
      ro.disconnect()
    }
  }, [update])

  return (
    <div className="relative">
      <div
        ref={scrollRef}
        role="group"
        aria-label={ariaLabel ?? 'Filter yang dapat digulir ke samping'}
        className={cn('overflow-x-auto scrollbar-hide', className)}
      >
        {children}
      </div>
      {hasMore && (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 w-8"
            style={{ background: `linear-gradient(to left, ${fadeColor}, transparent)` }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute right-0 top-1/2 -translate-y-1/2 flex h-5 w-5 items-center justify-center rounded-full bg-white/[0.08] border border-white/[0.1]"
          >
            <ChevronRight className="h-3 w-3 text-slate-300" />
          </div>
        </>
      )}
    </div>
  )
}