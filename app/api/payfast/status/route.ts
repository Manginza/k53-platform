/**
 * POST /api/payfast/status
 *
 * The return page asks whether the ITN has already granted this order.
 * It does not grant access and it does not call Yoco. PayFast's return URL
 * is not proof of payment.
 *
 * Body: { paymentId: string }
 */
import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase-admin'
import { findCodeForCheckout } from '@/lib/access-codes'
import { allow, clientIp } from '@/lib/rate-limit'
import { isPayFastCheckoutId } from '@/lib/payfast-id'
import { PAYFAST_LEDGER_EVENT, isPayfastEnabled } from '@/lib/payfast'

export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  if (!isPayfastEnabled()) {
    return NextResponse.json({ error: 'Not found.' }, { status: 404 })
  }
  if (!allow(`payfast-status-ip:${clientIp(req.headers)}`, 60, 10 * 60 * 1000)) {
    return NextResponse.json({ error: 'Too many requests. Please wait a few minutes and try again.' }, { status: 429 })
  }

  let paymentId = ''
  try {
    const body = await req.json()
    if (typeof body?.paymentId === 'string') paymentId = body.paymentId.trim()
  } catch { /* pending below */ }

  if (!isPayFastCheckoutId(paymentId)) {
    return NextResponse.json({ paid: false, pending: true })
  }

  const db = createAdminClient()
  const [sessionRes, ledgerRes] = await Promise.all([
    db.from('checkout_sessions').select('user_id').eq('checkout_id', paymentId).maybeSingle(),
    db.from('payment_history')
      .select('yoco_checkout_id')
      .eq('yoco_checkout_id', paymentId)
      .eq('status', 'succeeded')
      .eq('yoco_event_type', PAYFAST_LEDGER_EVENT)
      .maybeSingle(),
  ])
  if (sessionRes.error || ledgerRes.error) {
    console.error('[payfast/status] lookup failed', {
      paymentId,
      session: sessionRes.error?.message,
      ledger: ledgerRes.error?.message,
    })
    return NextResponse.json({ error: 'We could not check that payment. Please try again in a moment.' }, { status: 500 })
  }
  if (!sessionRes.data?.user_id || !ledgerRes.data) {
    return NextResponse.json({ paid: false, pending: true })
  }

  const minted = await findCodeForCheckout(db, paymentId)
  return NextResponse.json({
    paid: true,
    pending: false,
    code: minted?.code ?? null,
    durationDays: minted?.durationDays ?? null,
  })
}
