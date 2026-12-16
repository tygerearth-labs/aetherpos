import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireWebmaster, webmasterUnauthorized } from '@/lib/api/webmaster-auth'

/**
 * GET /api/webmaster/settings
 *
 * Webmaster-only (COMMAND_SECRET Bearer). Returns platform-global settings.
 * Response: { settings: { whatsapp_number: string | null, updatedAt: string | null } }
 */
export async function GET(request: NextRequest) {
  if (!requireWebmaster(request)) return webmasterUnauthorized()

  try {
    const rows = await db.webmasterSetting.findMany()
    const map: Record<string, string> = {}
    let updatedAt: string | null = null
    for (const row of rows) {
      map[row.key] = row.value
      if (!updatedAt || row.updatedAt > new Date(updatedAt)) {
        updatedAt = row.updatedAt.toISOString()
      }
    }
    return NextResponse.json({
      settings: {
        whatsapp_number: map['whatsapp_number'] ?? null,
        updatedAt,
      },
    })
  } catch (error) {
    console.error('[GET /api/webmaster/settings]', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

/**
 * POST /api/webmaster/settings
 *
 * Webmaster-only (COMMAND_SECRET Bearer). Set the WhatsApp number used by
 * the "Lupa Password" feature (wa.me click-to-chat target).
 *
 * Body: { whatsappNumber: string }
 *   - Accepts: +62 812-3456-7890 | 081234567890 | 6281234567890
 *   - Stored normalized as 62xxxxxxxxxx.
 *   - Empty string / null clears the number (feature reports "not configured").
 *
 * Response: { success: true, whatsapp_number: "62xxxxxxxxxx" | null }
 */
export async function POST(request: NextRequest) {
  if (!requireWebmaster(request)) return webmasterUnauthorized()

  try {
    const body = await request.json()
    const raw = body?.whatsappNumber

    // Clear mode
    if (raw === null || raw === '') {
      await db.webmasterSetting.deleteMany({ where: { key: 'whatsapp_number' } })
      return NextResponse.json({ success: true, whatsapp_number: null, cleared: true })
    }

    if (typeof raw !== 'string') {
      return NextResponse.json({ error: 'whatsappNumber wajib berupa string' }, { status: 400 })
    }

    const digits = raw.replace(/[^0-9]/g, '')
    let normalized = digits
    if (normalized.startsWith('0')) normalized = '62' + normalized.slice(1)
    else if (normalized.startsWith('8')) normalized = '62' + normalized

    if (!normalized.startsWith('62') || normalized.length < 10 || normalized.length > 15) {
      return NextResponse.json(
        { error: 'Format nomor tidak valid. Contoh: 081234567890 atau +62 812-3456-7890' },
        { status: 400 }
      )
    }

    const saved = await db.webmasterSetting.upsert({
      where: { key: 'whatsapp_number' },
      create: { key: 'whatsapp_number', value: normalized },
      update: { value: normalized },
    })

    return NextResponse.json({ success: true, whatsapp_number: saved.value })
  } catch (error) {
    console.error('[POST /api/webmaster/settings]', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
