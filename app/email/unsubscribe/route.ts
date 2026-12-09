/**
 * Opt out of abandoned-checkout reminders.
 *
 * GET shows a confirmation button and does not change anything, so a mail
 * scanner that prefetches the link cannot unsubscribe someone. POST records
 * the opt-out. Gmail's one-click header POSTs List-Unsubscribe=One-Click
 * to the same URL and receives an empty 200.
 */
import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase-admin'

export const dynamic = 'force-dynamic'

function page(title: string, body: string, token?: string): NextResponse {
  const form = token
    ? `<form method="post" action="/email/unsubscribe?token=${encodeURIComponent(token)}" style="margin-top:20px">
        <button type="submit" style="background:#1d4ed8;color:#fff;border:0;border-radius:12px;padding:12px 18px;font-weight:700;cursor:pointer">
          Unsubscribe
        </button>
      </form>`
    : ''
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${title}</title></head>
<body style="font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;max-width:32rem;margin:48px auto;padding:0 16px;color:#1f2937">
  <h1 style="font-size:22px">${title}</h1>
  <p style="line-height:1.6">${body}</p>
  ${form}
</body></html>`
  return new NextResponse(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } })
}

export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get('token') ?? ''
  if (!token) return page('Unsubscribe', 'This unsubscribe link is missing its token.')
  return page(
    'Unsubscribe from checkout reminders',
    'This stops the email we send when a card checkout is left unfinished. It does not affect your account, your access, or payment receipts.',
    token,
  )
}

export async function POST(req: NextRequest) {
  const raw = await req.text().catch(() => '')
  const form = new URLSearchParams(raw)
  const token = req.nextUrl.searchParams.get('token') || form.get('token') || ''
  const oneClick = raw.includes('List-Unsubscribe=One-Click')
  if (!token) {
    return oneClick
      ? new NextResponse('ok', { status: 200 })
      : page('Unsubscribe', 'This unsubscribe link is missing its token.')
  }

  const { data, error } = await createAdminClient()
    .from('marketing_preferences')
    .update({ opted_out_at: new Date().toISOString(), updated_at: new Date().toISOString() })
    .eq('unsubscribe_token', token)
    .select('user_id')

  if (oneClick) return new NextResponse('ok', { status: 200 })
  if (error || !data?.length) {
    return page('Unsubscribe', 'This unsubscribe link is not valid. If you still get a reminder, reply to it and we will stop them.')
  }
  return page(
    'You are unsubscribed',
    'You will not get another checkout reminder. If you later want full access, you can still pay from the pricing page.',
  )
}
