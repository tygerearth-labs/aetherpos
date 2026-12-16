'use client'

import { useEffect, useState } from 'react'
import { useSession } from 'next-auth/react'

/**
 * UX AUDIT FIX (S5 + C2-2) — ONE permission/outlet/inventory probe shared by
 * Sidebar, MobileBottomNav and AppReadyGate.
 *
 * Previously each component fetched `/api/settings/permissions/my`,
 * `/api/outlet-group` and `/api/inventory/items?limit=1` independently on
 * mount — 3 duplicated requests per device, doubling the chance of a silent
 * failure on slow POS networks (audit S5). Failures were swallowed by empty
 * catch blocks (audit C2-2).
 *
 * Now a module-level promise caches the result for the session; consumers
 * subscribe to the same data. Failures degrade safely (POS-only fallback for
 * crew permissions, conservative defaults) and are logged via console.warn so
 * support can diagnose, without spamming the user with toasts for background
 * navigation metadata.
 */

export interface NavPermissions {
  /** Pages crew may open; null = owner (everything) or not yet resolved. */
  allowedPages: string[] | null
  /** True once the probe finished (or owner short-circuited). */
  loaded: boolean
  hasOutletGroup: boolean
  /** null = probe failed/unknown; false = definitely no inventory items. */
  hasInventoryItems: boolean | null
}

let cachedResult: NavPermissions | null = null
let inflight: Promise<NavPermissions> | null = null

async function probeNavPermissions(): Promise<NavPermissions> {
  if (cachedResult) return cachedResult
  if (!inflight) {
    inflight = (async () => {
      const result: NavPermissions = {
        allowedPages: null,
        loaded: true,
        hasOutletGroup: false,
        hasInventoryItems: null,
      }

      // Crew permission pages — on failure fall back to POS-only (same safe
      // default the old per-component code used, but now logged).
      try {
        const res = await fetch('/api/settings/permissions/my')
        if (res.ok) {
          const data = await res.json()
          result.allowedPages = (data.pages as string).split(',').filter(Boolean)
        } else {
          console.warn('[nav-permissions] /permissions/my', res.status, '→ fallback POS-only')
          result.allowedPages = ['pos']
        }
      } catch {
        console.warn('[nav-permissions] /permissions/my gagal (offline?) → fallback POS-only')
        result.allowedPages = ['pos']
      }

      // Outlet group — failure means "no group" (feature simply stays hidden)
      try {
        const res = await fetch('/api/outlet-group')
        if (res.ok) {
          const data = await res.json()
          result.hasOutletGroup = !!data.hasGroup || !!data.group
        }
      } catch {
        console.warn('[nav-permissions] /outlet-group gagal → anggap tanpa grup')
      }

      // Inventory items existence — null (unknown) on failure so Stock Opname
      // stays visible rather than disappearing silently.
      try {
        const res = await fetch('/api/inventory/items?limit=1')
        if (res.ok) {
          const data = await res.json()
          result.hasInventoryItems = Array.isArray(data.items) && data.items.length > 0
        }
      } catch {
        console.warn('[nav-permissions] /inventory/items gagal → biarkan tak diketahui')
      }

      cachedResult = result
      return result
    })()
  }
  return inflight
}

export function useNavPermissions() {
  const { data: session, status } = useSession()
  const isOwner = session?.user?.role === 'OWNER'
  const [state, setState] = useState<NavPermissions>(
    cachedResult ?? { allowedPages: null, loaded: false, hasOutletGroup: false, hasInventoryItems: null },
  )

  useEffect(() => {
    if (status !== 'authenticated' || isOwner) return
    let cancelled = false
    probeNavPermissions().then((p) => {
      if (!cancelled) setState(p)
    })
    return () => {
      cancelled = true
    }
  }, [status, isOwner])

  // OWNER short-circuits synchronously (no effect/state churn needed):
  // everything is visible and the gate counts as loaded on first render.
  return {
    ...state,
    allowedPages: isOwner ? null : state.allowedPages,
    loaded: isOwner || state.loaded,
    isOwner,
  }
}