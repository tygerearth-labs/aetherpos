import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireWebmaster, webmasterUnauthorized } from '@/lib/api/webmaster-auth'

/**
 * GET /api/webmaster/password-requests?status=PENDING|HANDLED|ALL
 *
 * Webmaster-only (COMMAND_SECRET Bearer). Lists "Lupa Password" requests
 * created by the public POST /api/auth/forgot-password endpoint.
 * Newest first, max 100 rows.
 *
 * Each row's matchedAccounts is a JSON string:
 *   [{ name, role, outletName }]
 *
 * After contacting the user on WhatsApp, reset their password via
 * POST /api/webmaster/users/:id/reset-password, then mark the request
 * HANDLED (PATCH this route).
 */
export async function GET(request: NextRequest) {
  if (!requireWebmaster(request)) return webmasterUnauthorized()

  try {
    const { searchParams } = new URL(request.url)
    const status = (searchParams.get('status') || 'ALL').toUpperCase()

    const where =
      status === 'PENDING' || status === 'HANDLED'
        ? { status }
        : {}

    const requests = await db.passwordResetRequest.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: {
        id: true,
        email: true,
        note: true,
        matchedAccounts: true,
        status: true,
        handledAt: true,
        createdAt: true,
      },
    })

    const [pendingCount, handledCount] = await Promise.all([
      db.passwordResetRequest.count({ where: { status: 'PENDING' } }),
      db.passwordResetRequest.count({ where: { status: 'HANDLED' } }),
    ])

    return NextResponse.json({ requests, pendingCount, handledCount })
  } catch (error) {
    console.error('[GET /api/webmaster/password-requests]', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

/**
 * PATCH /api/webmaster/password-requests
 *
 * Webmaster-only (COMMAND_SECRET Bearer). Mark a request resolved.
 * Body: { id: string, status: "HANDLED" }
 */
export async function PATCH(request: NextRequest) {
  if (!requireWebmaster(request)) return webmasterUnauthorized()

  try {
    const body = await request.json()
    const { id, status } = body as { id?: string; status?: string }

    if (!id) return NextResponse.json({ error: 'id wajib diisi' }, { status: 400 })
    if (status !== 'HANDLED') {
      return NextResponse.json({ error: 'status hanya boleh "HANDLED"' }, { status: 400 })
    }

    const existing = await db.passwordResetRequest.findUnique({ where: { id } })
    if (!existing) return NextResponse.json({ error: 'Request not found' }, { status: 404 })

    const updated = await db.passwordResetRequest.update({
      where: { id },
      data: { status: 'HANDLED', handledAt: new Date() },
    })

    return NextResponse.json({ success: true, request: updated })
  } catch (error) {
    console.error('[PATCH /api/webmaster/password-requests]', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
