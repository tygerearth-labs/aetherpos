export function formatCurrency(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || typeof amount !== 'number' || isNaN(amount)) {
    return 'Rp0'
  }
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount)
}

export function formatDate(date: Date | string | null | undefined): string {
  if (!date) return '-'
  const d = new Date(date)
  if (isNaN(d.getTime())) return '-'
  const dd = String(d.getDate()).padStart(2, '0')
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const yyyy = d.getFullYear()
  const hh = String(d.getHours()).padStart(2, '0')
  const min = String(d.getMinutes()).padStart(2, '0')
  return `${dd}-${mm}-${yyyy} ${hh}:${min}`
}

export function formatNumber(num: number | null | undefined): string {
  if (num === null || num === undefined || typeof num !== 'number' || isNaN(num)) {
    return '0'
  }
  return new Intl.NumberFormat('id-ID').format(num)
}

// ═════════════════════════════════════════════════════════════
// UX AUDIT FIX (W3-a): official date formatters.
// These are the ONLY sanctioned date formatters for UI code —
// inline `toLocaleDateString(...)` calls in components are banned
// (see download/audit-ui-ux-aetherpos.md, checklist Bab 10).
// Server-side notification modules may keep their own formatting.
// ═════════════════════════════════════════════════════════════

const MONTHS_SHORT_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'] as const

function toDate(date: Date | string | number | null | undefined): Date | null {
  if (date === null || date === undefined) return null
  const d = date instanceof Date ? date : new Date(date)
  return isNaN(d.getTime()) ? null : d
}

/** "15 Des 2025" — canonical UI date (unambiguous day/month order for id-ID). */
export function formatDateID(date: Date | string | number | null | undefined): string {
  const d = toDate(date)
  if (!d) return '-'
  return `${d.getDate()} ${MONTHS_SHORT_ID[d.getMonth()]} ${d.getFullYear()}`
}

/** "15 Des 2025, 14:32" — canonical UI date+time. */
export function formatDateTimeID(date: Date | string | number | null | undefined): string {
  const d = toDate(date)
  if (!d) return '-'
  return `${formatDateID(d)}, ${formatTimeID(d)}`
}

/** "15 Des" — chips, chart axes, compact rows. */
export function formatDateShortID(date: Date | string | number | null | undefined): string {
  const d = toDate(date)
  if (!d) return '-'
  return `${d.getDate()} ${MONTHS_SHORT_ID[d.getMonth()]}`
}

const WEEKDAYS_SHORT_ID = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'] as const

/** "Sen, 15 Des" — clock bars, headers where the weekday matters. */
export function formatWeekdayShortID(date: Date | string | number | null | undefined): string {
  const d = toDate(date)
  if (!d) return '-'
  return `${WEEKDAYS_SHORT_ID[d.getDay()]}, ${formatDateShortID(d)}`
}

/** "14:32" — clocks, lists. */
export function formatTimeID(date: Date | string | number | null | undefined): string {
  const d = toDate(date)
  if (!d) return '-'
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  return `${hh}:${mm}`
}

/** "15 Des 2025, 14:32:07" — receipts & audit trails where seconds matter. */
export function formatTimestampID(date: Date | string | number | null | undefined): string {
  const d = toDate(date)
  if (!d) return '-'
  const ss = String(d.getSeconds()).padStart(2, '0')
  return `${formatDateTimeID(d)}:${ss}`
}
