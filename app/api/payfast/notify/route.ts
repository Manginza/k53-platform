/**
 * POST /api/payfast/notify — PayFast Instant Transaction Notification.
 *
 * This is the only path that grants access for a PayFast payment. The buyer's
 * browser return carries no proof. The four checks PayFast requires are:
 * signature (with passphrase), source host, amount, and a server post-back
 * that answers VALID. Access then goes through applyPaidCheckout, so a
 * repeated ITN hits the unique ledger row and does not extend access again.
 *
 * Refuses the request when PAYFAST_ENABLED is not exactly "true".
 * Does not call Yoco.
 */
import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase-admin'
import { ACCEPTED_ACCESS_PRICES_CENTS } from '@/lib/contact'
import { recordAffiliateCommission } from '@/lib/affiliate-attribution'
import { applyPaidCheckout, checkoutRejection } from '@/lib/payments'
import type { YocoCheckoutDetail } from '@/lib/yoco'
import {
  PAYFAST_LEDGER_EVENT,
  confirmPayfastItn,
  fieldsBeforeSignature,
  finalizePayfastItn,
  isPayfastEnabled,
  isPayfastSandbox,
  isPayfastSourceIp,
  parsePayfastBody,
  payfastCallerIp,
  payfastCredentials,
  payfastParamString,
  payfastSignatureOk,
  screenPayfastItn,
  type PayfastItnDecision,
} from '@/lib/payfast'

export const dynamic = 'force-dynamic'

function itnResponse(decision: Exclude<PayfastItnDecision, { action: 'grant' }>): NextResponse {
  if (decision.action === 'reject' || decision.action === 'retry') {
    return NextResponse.json({ error: 'Not accepted.' }, { status: decision.status })
  }
  // ignore and duplicate: 200 so PayFast stops retrying a notice we will not apply.
  return NextResponse.json({ received: true })
}

export async function POST(req: NextRequest) {
  if (!isPayfastEnabled()) {
    return NextResponse.json({ error: 'Not found.' }, { status: 404 })
  }
  const credentials = payfastCredentials()
  if (!credentials) {
    console.error('[payfast/notify] PAYFAST_ENABLED is set but merchant credentials are missing')
    return NextResponse.json({ error: 'PayFast is not configured.' }, { status: 503 })
  }

  const fields = parsePayfastBody(await req.text())
  if (!payfastSignatureOk(fields, credentials.passphrase)) {
    console.warn('[payfast/notify] invalid signature')
    return NextResponse.json({ error: 'Invalid signature.' }, { status: 400 })
  }

  const sourceAllowed = await isPayfastSourceIp(payfastCallerIp(req.headers))
  const screened = screenPayfastItn(fields, {
    passphrase: credentials.passphrase,
    expectedMerchantId: credentials.merchantId,
    acceptedAmountCents: ACCEPTED_ACCESS_PRICES_CENTS,
    sourceAllowed,
  })
  if (!screened.proceed) {
    if (screened.decision.action !== 'ignore') {
      console.warn('[payfast/notify] rejected', { reason: 'reason' in screened.decision ? screened.decision.reason : screened.decision.action })
    } else {
      console.warn('[payfast/notify] ignored', { reason: screened.decision.reason })
    }
    return itnResponse(screened.decision)
  }

  const facts = screened.facts
  const admin = createAdminClient()
  const [sessionRes, ledgerRes] = await Promise.all([
    admin.from('checkout_sessions').select('user_id').eq('checkout_id', facts.mPaymentId).maybeSingle(),
    admin.from('payment_history').select('yoco_checkout_id').eq('yoco_checkout_id', facts.mPaymentId).maybeSingle(),
  ])
  if (sessionRes.error || ledgerRes.error) {
    console.error('[payfast/notify] ledger lookup failed', {
      paymentId: facts.mPaymentId,
      session: sessionRes.error?.message,
      ledger: ledgerRes.error?.message,
    })
    return NextResponse.json({ error: 'Temporary failure.' }, { status: 503 })
  }

  const serverStatus = await confirmPayfastItn(
    payfastParamString(fieldsBeforeSignature(fields).data),
    isPayfastSandbox(),
  )
  const decision = finalizePayfastItn(facts, {
    serverStatus,
    alreadyApplied: Boolean(ledgerRes.data),
    sessionUserId: typeof sessionRes.data?.user_id === 'string' ? sessionRes.data.user_id : null,
  })
  if (decision.action !== 'grant') {
    console.warn('[payfast/notify] not granting', {
      paymentId: facts.mPaymentId,
      action: decision.action,
      reason: 'reason' in decision ? decision.reason : undefined,
    })
    return itnResponse(decision)
  }

  const checkout: YocoCheckoutDetail = {
    id: decision.mPaymentId,
    status: 'completed',
    amount: decision.amountCents,
    currency: 'ZAR',
    paymentId: decision.pfPaymentId,
    metadata: {
      userId: decision.userId,
      durationDays: String(decision.durationDays),
      product: `full-access-${decision.durationDays}day`,
      ...decision.affiliate,
      ...(decision.gaClientId ? { gaClientId: decision.gaClientId } : {}),
    },
  }
  if (checkoutRejection(checkout)) {
    console.error('[payfast/notify] payment failed the shared amount check', { paymentId: decision.mPaymentId })
    return NextResponse.json({ error: 'Payment could not be applied.' }, { status: 500 })
  }

  try {
    const result = await applyPaidCheckout(admin, {
      checkout,
      checkoutId: decision.mPaymentId,
      userId: decision.userId,
      eventType: PAYFAST_LEDGER_EVENT,
      rawPayload: { source: 'payfast', paymentId: decision.pfPaymentId, amountCents: decision.amountCents },
      fallbackPaymentId: decision.pfPaymentId,
      via: 'payfast',
    })
    if (result.status === 'already_applied') {
      console.log('[payfast/notify] duplicate ITN', { paymentId: decision.mPaymentId })
      return NextResponse.json({ received: true })
    }
    console.log('[payfast/notify] access granted', {
      userId: decision.userId, paymentId: decision.mPaymentId, expiresAt: result.expiresAt,
    })
  } catch (error) {
    console.error('[payfast/notify] applyPaidCheckout failed', {
      userId: decision.userId,
      paymentId: decision.mPaymentId,
      error: error instanceof Error ? error.message : String(error),
    })
    return NextResponse.json({ error: 'Access grant failed.' }, { status: 500 })
  }

  try {
    await recordAffiliateCommission(admin, checkout, decision.mPaymentId, decision.pfPaymentId)
  } catch (error) {
    console.error('[payfast/notify] affiliate commission failed (access already granted)', {
      paymentId: decision.mPaymentId,
      error: error instanceof Error ? error.message : String(error),
    })
  }

  return NextResponse.json({ received: true })
}
