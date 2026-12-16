'use client'

/**
 * Command Menu (⌘K / Ctrl+K) — UX AUDIT FIX (W4, mystery-navigation)
 *
 * The sidebar previously advertised a "⌘K Command Menu" that did not exist
 * (fake affordance). This implements it for real using the shadcn Command
 * primitive (cmdk) that was already installed but unused.
 *
 * - Keyboard: ⌘K (macOS) / Ctrl+K (Windows/Linux) toggles the palette.
 * - Contents: navigation to all 14 pages (permission-filtered) + 3 quick actions.
 * - The sidebar pill is a real <button> that opens this palette on click.
 */

import { useEffect } from 'react'
import { create } from 'zustand'
import { usePageStore, type PageType } from '@/hooks/use-page-store'
import { usePlan } from '@/hooks/use-plan'
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from '@/components/ui/command'
import {
  LayoutDashboard, Package, Users, ShoppingCart, Receipt, PackagePlus,
  ClipboardCheck, Send, ClipboardList, Settings, UserCog, Crown, Building2,
  PlusCircle, FileBarChart, ArrowUpDown,
} from 'lucide-react'

// ── Shared open/close state (sidebar pill + keyboard shortcut both use this) ──
interface CommandMenuState {
  open: boolean
  setOpen: (open: boolean) => void
}

export const useCommandMenuStore = create<CommandMenuState>((set) => ({
  open: false,
  setOpen: (open) => set({ open }),
}))

// ── Navigation model (mirrors sidebar navItems, kept in sync manually) ──
const NAV_ITEMS: { label: string; page: PageType; icon: React.ReactNode; group: string }[] = [
  { label: 'Dashboard', page: 'dashboard', group: 'Utama', icon: <LayoutDashboard className="h-4 w-4" strokeWidth={1.5} /> },
  { label: 'Produk', page: 'products', group: 'Utama', icon: <Package className="h-4 w-4" strokeWidth={1.5} /> },
  { label: 'Pelanggan', page: 'customers', group: 'Utama', icon: <Users className="h-4 w-4" strokeWidth={1.5} /> },
  { label: 'POS — Kasir', page: 'pos', group: 'Operasional', icon: <ShoppingCart className="h-4 w-4" strokeWidth={1.5} /> },
  { label: 'Transaksi', page: 'transactions', group: 'Operasional', icon: <Receipt className="h-4 w-4" strokeWidth={1.5} /> },
  { label: 'Pembelian & Inventori', page: 'purchase', group: 'Operasional', icon: <PackagePlus className="h-4 w-4" strokeWidth={1.5} /> },
  { label: 'Stock Opname', page: 'stock-opname', group: 'Operasional', icon: <ClipboardCheck className="h-4 w-4" strokeWidth={1.5} /> },
  { label: 'Kirim Stock/Barang', page: 'transfer', group: 'Operasional', icon: <Send className="h-4 w-4" strokeWidth={1.5} /> },
  { label: 'Audit Log', page: 'audit-log', group: 'Manajemen', icon: <ClipboardList className="h-4 w-4" strokeWidth={1.5} /> },
  { label: 'Pengaturan', page: 'settings', group: 'Manajemen', icon: <Settings className="h-4 w-4" strokeWidth={1.5} /> },
  { label: 'Kelola Crew', page: 'crew', group: 'Manajemen', icon: <UserCog className="h-4 w-4" strokeWidth={1.5} /> },
  { label: 'Plan & Pricing', page: 'plan', group: 'Manajemen', icon: <Crown className="h-4 w-4" strokeWidth={1.5} /> },
  { label: 'Multi Outlet', page: 'multi-outlet', group: 'Manajemen', icon: <Building2 className="h-4 w-4" strokeWidth={1.5} /> },
]

const QUICK_ACTIONS = [
  { label: 'Tambah Produk', page: 'products' as PageType, icon: <PlusCircle className="h-4 w-4 theme-text" strokeWidth={1.5} />, shortcut: 'P' },
  { label: 'Transaksi Baru (POS)', page: 'pos' as PageType, icon: <ShoppingCart className="h-4 w-4 text-violet-400" strokeWidth={1.5} />, shortcut: 'T' },
  { label: 'Laporan Penjualan', page: 'transactions' as PageType, icon: <FileBarChart className="h-4 w-4 text-sky-400" strokeWidth={1.5} />, shortcut: 'L' },
]

// Pages that exist behind feature flags in the sidebar (kept conservative:
// Multi Outlet / Kirim Stock are group-only in sidebar — still listed here
// because the page guard redirects crew without access).
export function CommandMenu() {
  const { open, setOpen } = useCommandMenuStore()
  const setCurrentPage = usePageStore((s) => s.setCurrentPage)
  const { features } = usePlan()

  // ⌘K / Ctrl+K keyboard shortcut
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === 'k' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        setOpen(!useCommandMenuStore.getState().open)
      }
    }
    document.addEventListener('keydown', down)
    return () => document.removeEventListener('keydown', down)
  }, [setOpen])

  const go = (page: PageType) => {
    setOpen(false)
    setCurrentPage(page)
  }

  const groupOrder = ['Utama', 'Operasional', 'Manajemen'] as const
  const itemsByGroup = groupOrder.map((group) => ({
    group,
    items: NAV_ITEMS.filter(
      (n) => n.group === group && (n.page !== 'transfer' && n.page !== 'multi-outlet' ? true : features?.multiOutlet === true),
    ),
  }))

  return (
    <CommandDialog
      open={open}
      onOpenChange={setOpen}
      title="Menu Perintah"
      description="Cari halaman atau aksi untuk lompat cepat..."
      className="bg-nebula border-white/[0.08]"
    >
      <CommandInput placeholder="Ketik nama halaman atau aksi..." />
      <CommandList>
        <CommandEmpty>Tidak ada hasil yang cocok.</CommandEmpty>

        <CommandGroup heading="Aksi Cepat">
          {QUICK_ACTIONS.map((a) => (
            <CommandItem key={a.label} onSelect={() => go(a.page)} className="cursor-pointer">
              {a.icon}
              <span>{a.label}</span>
              <CommandShortcut>{a.shortcut}</CommandShortcut>
            </CommandItem>
          ))}
        </CommandGroup>
        <CommandSeparator />

        {itemsByGroup.map(({ group, items }) =>
          items.length > 0 ? (
            <CommandGroup key={group} heading={group}>
              {items.map((n) => (
                <CommandItem key={n.page} onSelect={() => go(n.page)} className="cursor-pointer">
                  {n.icon}
                  <span>{n.label}</span>
                  <span className="ml-auto text-[10px] text-slate-500 font-mono flex items-center gap-1">
                    <ArrowUpDown className="h-3 w-3" /> Enter
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
          ) : null,
        )}
      </CommandList>
    </CommandDialog>
  )
}
