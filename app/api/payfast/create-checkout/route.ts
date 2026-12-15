/**
 * POST /api/payfast/create-checkout
 *
 * Starts a PayFast hosted payment for the same one-off full-access pass the
 * Yoco button sells. Refuses the request unless PAYFAST_ENABLED is exactly
 * "true". Does not change the Yoco checkout route.
 *
 * The browser is handed a signed form and POSTs it to PayFast. The passphrase
 * is not one of the fields. notify_url is always https://www.skdriving.co.za.
 */
import { NextRequest, NextResponse } from 'next/server'
import { cookies, headers } from 'next/headers'
import { createClient } from '@/lib/supabase-server'
import { createAdminClient } from '@/lib/supabase-admin'
import { REF_COOKIE } from '@/lib/referral'
import { attributionMetadata, resolveAffiliateAttribution } from '@/lib/affiliate-attribution'
import { accessDurationDaysFor } from '@/lib/entitlement'
import { activeGrant, grantBlocksPurchase } from '@/lib/access'
import { clientIdFromCookieHeader } from '@/lib/ga-server'
import {
  buildPayfastCheckout, isPayfastEnabled, isPayfastSandbox, newPayfastPaymentId, payfastCredentials,
} from '@/lib/payfast'

export const dynamic = 'force-dynamic'

function resolveBaseUrl(req: NextRequest): string {
  const h = headers()
  const origin = h.get('origin')
  if (origin && /^https?:\/\//.test(origin)) return origin.replace(/\/$/, '')
  const host = h.get('x-forwarded-host') ?? h.get('host')
  if (host) {
    const proto = h.get('x-forwarded-proto') ?? 'https'
    return `${proto}://${host}`
  }
  try { return req.nextUrl.origin } catch { /* fall through */ }
  return process.env.NEXT_PUBLIC_BASE_URL ?? 'https://www.skdriving.co.za'
}

export async function POST(req: NextRequest) {
  if (!isPayfastEnabled()) {
    return NextResponse.json({ error: 'Not found.' }, { status: 404 })
  }
  const credentials = payfastCredentials()
  if (!credentials) {
    console.error('[payfast/create-checkout] PAYFAST_ENABLED is set but merchant credentials are missing')
    return NextResponse.json({ error: 'PayFast is not available right now. Please use the card option or WhatsApp.' }, { status: 503 })
  }

  const baseUrl = resolveBaseUrl(req)
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: 'Please create an account or log in before paying.' }, { status: 401 })
  }

  const grant = await activeGrant(user.id).catch(() => null)
  if (grantBlocksPurchase(grant)) {
    return NextResponse.json({
      alreadyActive: true,
      activeUntil: grant?.expiresAt ?? 'lifetime',
      error: 'You already have full access on this account, so there is nothing to pay.',
    }, { status: 409 })
  }

  const admin = createAdminClient()
  let affiliate: Record<string, string> | null = null
  try {
    const attribution = await resolveAffiliateAttribution(admin, user.id, cookies().get(REF_COOKIE)?.value)
    if (attribution) affiliate = attributionMetadata(attribution)
  } catch (attributionError) {
    console.error('[payfast/create-checkout] referral attribution failed; checkout blocked', {
      userId: user.id,
      error: attributionError instanceof Error ? attributionError.message : String(attributionError),
    })
    return NextResponse.json({
      error: 'We could not securely link this referral to your payment. Please try again.',
    }, { status: 503 })
  }

  let durationDays: number
  try {
    durationDays = await accessDurationDaysFor(admin, user.id)
  } catch (entitlementError) {
    console.error('[payfast/create-checkout] entitlement lookup failed; checkout blocked', {
      userId: user.id,
      error: entitlementError instanceof Error ? entitlementError.message : String(entitlementError),
    })
    return NextResponse.json({
      error: 'We could not confirm your plan. Please try again in a moment.',
    }, { status: 503 })
  }

  const paymentId = newPayfastPaymentId()
  let checkout
  try {
    checkout = buildPayfastCheckout({
      ...credentials,
      sandbox: isPayfastSandbox(),
      mPaymentId: paymentId,
      returnUrl: `${baseUrl}/subscribe/payfast`,
      cancelUrl: `${baseUrl}/pricing?payfast_cancelled=1`,
      email: user.email,
      userId: user.id,
      durationDays,
      gaClientId: clientIdFromCookieHeader(req.headers.get('cookie')),
      affiliate,
    })
  } catch (error) {
    console.error('[payfast/create-checkout] could not build the form', {
      userId: user.id,
      error: error instanceof Error ? error.message : String(error),
    })
    return NextResponse.json({ error: 'PayFast is not available right now. Please use the card option or WhatsApp.' }, { status: 503 })
  }

  // Same durable link Yoco uses. Without this row the ITN cannot be tied to
  // an account, so the buyer is not sent to PayFast.
  const { error: sessionErr } = await admin
    .from('checkout_sessions')
    .insert({ checkout_id: paymentId, user_id: user.id })
  if (sessionErr) {
    console.error('[payfast/create-checkout] session insert failed', {
      userId: user.id, paymentId, error: sessionErr.message,
    })
    return NextResponse.json({
      error: 'We could not securely link this payment to your account. Please try again.',
    }, { status: 503 })
  }

  return NextResponse.json({
    action: checkout.action,
    paymentId: checkout.paymentId,
    fields: checkout.fields,
  })
}
