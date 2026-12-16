import { create } from 'zustand'

export type PageType = 'dashboard' | 'products' | 'customers' | 'pos' | 'transactions' | 'audit-log' | 'crew' | 'plan' | 'settings' | 'transfer' | 'multi-outlet' | 'purchase' | 'inventory-movement' | 'stock-opname'

const VALID_PAGES: PageType[] = [
  'dashboard', 'products', 'customers', 'pos', 'transactions', 'audit-log',
  'crew', 'plan', 'settings', 'transfer', 'multi-outlet', 'purchase',
  'inventory-movement', 'stock-opname',
]

/**
 * UX AUDIT FIX (W5, mystery-navigation): the app is a single-route SPA, which
 * killed the browser Back button and made deep links impossible. The current
 * page is now mirrored to the URL as `?page=<type>` so that:
 *   - browser Back/Forward navigate between pages (popstate listener in AppShell)
 *   - refresh keeps the user on the same page
 *   - `?page=products` links can be shared/bookmarked (e.g. via WhatsApp)
 */
function pageFromURL(): PageType | null {
  if (typeof window === 'undefined') return null
  const p = new URLSearchParams(window.location.search).get('page')
  return VALID_PAGES.includes(p as PageType) ? (p as PageType) : null
}

function pushPageToURL(page: PageType, mode: 'push' | 'replace') {
  if (typeof window === 'undefined') return
  const url = new URL(window.location.href)
  if (page === 'dashboard') {
    url.searchParams.delete('page')
  } else {
    url.searchParams.set('page', page)
  }
  const method = mode === 'push' ? 'pushState' : 'replaceState'
  window.history[method]({ page }, '', url.toString())
}

interface PageStore {
  currentPage: PageType
  setCurrentPage: (page: PageType) => void
  /** Apply the page encoded in the current URL (call once on mount). */
  hydrateFromURL: () => void
  /** Called from the popstate listener — updates page WITHOUT pushing history. */
  syncFromPopState: () => void
}

export const usePageStore = create<PageStore>((set, get) => ({
  currentPage: 'dashboard',
  setCurrentPage: (page) => {
    if (get().currentPage === page) return
    set({ currentPage: page })
    pushPageToURL(page, 'push')
  },
  hydrateFromURL: () => {
    const page = pageFromURL()
    if (page && page !== get().currentPage) {
      set({ currentPage: page })
    }
    // Normalize the URL so a stale ?page=unknown doesn't linger
    pushPageToURL(get().currentPage, 'replace')
  },
  syncFromPopState: () => {
    const page = pageFromURL() ?? 'dashboard'
    if (page !== get().currentPage) {
      set({ currentPage: page })
    }
  },
}))
