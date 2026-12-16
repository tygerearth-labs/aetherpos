import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { validateEmail } from '@/lib/api/api-helpers'
import { safeJson, safeJsonError } from '@/lib/api/safe-response'

/**
 * POST /api/auth/forgot-password  (PUBLIC — no auth, used from the login page)
 *
 * Fitur "Lupa Password":
 * 1. Validate + rate-limit the request (max 3 per email per hour).
 * 2. Look up accounts matching the email (email is unique per OUTLET, so
 *    the same email may exist in several outlets).
 * 3. Store a PasswordResetRequest so the webmaster's Command Center can
 *    review + resolve it even if WhatsApp is never pressed.
 * 4. If the webmaster's WhatsApp number is configured (WebmasterSetting
 *    key "whatsapp_number", set via /api/webmaster/settings), build a
 *    wa.me click-to-chat URL pre-filled with the user's email + matched
 *    accounts. The client opens it — one tap sends the message to the
 *    webmaster's WhatsApp. No external WhatsApp API/token needed.
 *
 * Body: { email: string, note?: string }
 * Response: { success, waConfigured, waUrl, message }
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { email, note } = body as { email?: string; note?: string }

    if (!email || typeof email !== 'string') {
      return safeJsonError('Email wajib diisi.', 400)
    }
    const normalizedEmail = email.trim().toLowerCase()
    const emailErr = validateEmail(normalizedEmail)
    if (emailErr) return safeJsonError(emailErr, 400)

    const trimmedNote = typeof note === 'string' ? note.trim().slice(0, 500) : ''
    if (trimmedNote.length === 500 && note && note.trim().length > 500) {
      return safeJsonError('Catatan maksimal 500 karakter.', 400)
    }

    // ── Rate limit: max 3 requests per email in the last hour ──
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000)
    const recentCount = await db.passwordResetRequest.count({
      where: { email: normalizedEmail, createdAt: { gte: oneHourAgo } },
    })
    if (recentCount >= 3) {
      return safeJsonError('Terlalu banyak permintaan. Coba lagi dalam 1 jam.', 429)
    }

    // ── Match accounts (email is unique per outlet, not globally) ──
    const users = await db.user.findMany({
      where: { email: normalizedEmail },
      select: { name: true, role: true, outlet: { select: { name: true } } },
      take: 10,
    })
    const matchedAccounts = users.map((u) => ({
      name: u.name,
      role: u.role,
      outletName: u.outlet.name,
    }))

    // ── Store the request (webmaster Command Center visibility) ──
    await db.passwordResetRequest.create({
      data: {
        email: normalizedEmail,
        note: trimmedNote || null,
        matchedAccounts: JSON.stringify(matchedAccounts),
      },
    })

    // ── Build wa.me click-to-chat link (if webmaster number configured) ──
    const waSetting = await db.webmasterSetting.findUnique({
      where: { key: 'whatsapp_number' },
    })

    let waUrl: string | null = null
    const waNumber = normalizeWaNumber(waSetting?.value || '')
    if (waNumber) {
      const now = new Date()
      const waktu = now.toLocaleString('id-ID', {
        timeZone: 'Asia/Jakarta',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })

      const lines: string[] = [
        '🔑 *Permintaan Lupa Password — AetherPOS*',
        '',
        `📧 Email: ${normalizedEmail}`,
      ]
      if (matchedAccounts.length > 0) {
        lines.push('', '👤 Akun ditemukan:')
        for (const acc of matchedAccounts) {
          lines.push(`• ${acc.name} (${acc.role}) — ${acc.outletName}`)
        }
      } else {
        lines.push('', '⚠️ Tidak ada akun dengan email ini di sistem.')
      }
      if (trimmedNote) {
        lines.push('', `📝 Catatan user: "${trimmedNote}"`)
      }
      lines.push(
        '',
        `⏰ ${waktu} WIB`,
        '',
        'Mohon bantu reset password akun ini. Terima kasih! 🙏'
      )

      waUrl = `https://wa.me/${waNumber}?text=${encodeURIComponent(lines.join('\n'))}`
    }

    return safeJson({
      success: true,
      waConfigured: Boolean(waNumber),
      waUrl,
      message: waNumber
        ? 'Permintaan terkirim. WhatsApp akan dibuka untuk mengirim pesan ke webmaster.'
        : 'Permintaan tersimpan. Nomor WhatsApp webmaster belum diatur — hubungi webmaster secara langsung.',
    })
  } catch (error) {
    console.error('[POST /api/auth/forgot-password]', error)
    return safeJsonError('Gagal memproses permintaan. Coba lagi.', 500)
  }
}

/**
 * Normalize a webmaster-provided WhatsApp number to international digits
 * without "+" (wa.me format): 62xxxxxxxxxx.
 * Accepts: +62 812-3456-7890 | 081234567890 | 6281234567890 | 81234567890
 */
function normalizeWaNumber(raw: string): string | null {
  let digits = raw.replace(/[^0-9]/g, '')
  if (!digits) return null
  if (digits.startsWith('0')) digits = '62' + digits.slice(1)
  else if (digits.startsWith('8')) digits = '62' + digits
  // 62xxxxxxxxxx now; validate length (Indonesian MSISDN ≈ 11–14 digits incl. 62)
  if (!digits.startsWith('62') || digits.length < 10 || digits.length > 15) {
    return null
  }
  return digits
}
