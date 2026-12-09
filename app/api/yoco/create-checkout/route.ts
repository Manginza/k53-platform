/**
 * POST /api/yoco/create-checkout
 *
 * Creates a Yoco Hosted Checkout for the full-access pass (price and length from
 * ACCESS_PRICE_CENTS). Requires a
 * logged-in account (register-before-pay). The buyer's user id is put in the
 * Yoco metadata so the payment can be tied back to their account and access
 * granted on return. Affiliate attribution (30%) is included if a ref cookie
 * is present.
 *
 * Returns { redirectUrl, checkoutId } or 401 if not logged in.
 */
import { NextRequest, NextResponse } from 'next/server'
import { cookies, headers } from 'next/headers'
import { createClient } from '@/lib/supabase-server'
import { createAdminClient } from '@/lib/supabase-admin'
import { createYocoCheckout } from '@/lib/yoco'
import { REF_COOKIE } from '@/lib/referral'
import { attributionMetadata, resolveAffiliateAttribution } from '@/lib/affiliate-attribution'
import { ACCESS_PRICE_CENTS } from '@/lib/contact'
import { accessDurationDaysFor } from '@/lib/entitlement'
import { activeGrant, grantBlocksPurchase } from '@/lib/access'
import { clientIdFromCookieHeader } from '@/lib/ga-server'

/**
 * The base URL Yoco redirects back to MUST match the domain the buyer is on,
 * otherwise they land on a different domain (different cookies) and aren't
 * logged in → access can't be granted. Derive it from the request rather than
 * trusting NEXT_PUBLIC_BASE_URL (which was pointing at the vercel.app domain).
 */
function resolveBaseUrl(req: NextRequest): string {
  const h = headers()
  const origin = h.get('origin')
  if (origin && /^https?:\/\//.test(origin)) return origin.replace(/\/$/, '')
  const host = h.get('x-forwarded-host') ?? h.get('host')
  if (host) {
    const proto = h.get('x-forwarded-proto') ?? 'https'
    return `${proto}://${host}`
  }
  try { return req.nextUrl.origin } catch {}
  return process.env.NEXT_PUBLIC_BASE_URL ?? 'https://www.skdriving.co.za'
}

export async function POST(req: NextRequest) {
  if (!process.env.YOCO_SECRET_KEY) {
    return NextResponse.json({ error: 'Online payment is not available right now. Please use WhatsApp.' }, { status: 503 })
  }

  const BASE_URL = resolveBaseUrl(req)

  // Must be registered + logged in.
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: 'Please create an account or log in before paying.' }, { status: 401 })
  }

  // Don't take money for access the account already has. Renewing in the
  // last RENEW_WINDOW_DAYS is still allowed (payments extend the end date).
  const grant = await activeGrant(user.id).catch(() => null)
  if (grantBlocksPurchase(grant)) {
    return NextResponse.json({
      alreadyActive: true,
      activeUntil: grant?.expiresAt ?? 'lifetime',
      error: 'You already have full access on this account, so there is nothing to pay.',
    }, { status: 409 })
  }

  const gaClientId = clientIdFromCookieHeader(req.headers.get('cookie'))

  // Affiliate attribution from the referral cookie (no self-referrals).
  const admin = createAdminClient()
  let affiliateMeta: Record<string, string> = {}
  try {
    const attribution = await resolveAffiliateAttribution(admin, user.id, cookies().get(REF_COOKIE)?.value)
    if (attribution) affiliateMeta = attributionMetadata(attribution)
  } catch (attributionError) {
    console.error('[create-checkout] referral attribution failed; checkout blocked', {
      userId: user.id,
      error: attributionError instanceof Error ? attributionError.message : String(attributionError),
    })
    return NextResponse.json({
      error: 'We could not securely link this referral to your payment. Please try again.',
    }, { status: 503 })
  }

  // How long THIS buyer's purchase lasts. Customers who were already paying
  // before the window was shortened keep the longer one. Decided here and
  // written into the Yoco metadata, which every route that later applies the
  // payment reads in preference to the constant.
  let durationDays: number
  try {
    durationDays = await accessDurationDaysFor(admin, user.id)
  } catch (entitlementError) {
    console.error('[create-checkout] entitlement lookup failed; checkout blocked', {
      userId: user.id,
      error: entitlementError instanceof Error ? entitlementError.message : String(entitlementError),
    })
    return NextResponse.json({
      error: 'We could not confirm your plan. Please try again in a moment.',
    }, { status: 503 })
  }

  try {
    const checkout = await createYocoCheckout({
      amountInCents: ACCESS_PRICE_CENTS,
      successUrl: `${BASE_URL}/subscribe/success`,
      cancelUrl:  `${BASE_URL}/pricing?cancelled=1`,
      failureUrl: `${BASE_URL}/subscribe/failed`,
      metadata: {
        userId: user.id, durationDays: String(durationDays), product: `full-access-${durationDays}day`, ...affiliateMeta,
        // The visitor's Google Analytics id, so the purchase is credited to
        // the same visit (and traffic source) that led to it. Absent when the
        // visitor declined analytics cookies.
        ...(gaClientId ? { gaClientId } : {}),
      },
    })

    // Map the checkout to this account so access can be granted on return even
    // if the browser loses localStorage (webhook is also a backup). This row
    // is the ONLY link between a Yoco checkout and its buyer when the
    // buyer's localStorage is lost, so a silent insert failure here would
    // leave a paid user with no way to be recognised on return. Log LOUDLY
    // if it fails. Do not send a buyer to payment unless this durable identity
    // link exists; otherwise a successful payment could be left unassigned.
    const { error: sessionErr } = await admin
      .from('checkout_sessions')
      .insert({ checkout_id: checkout.id, user_id: user.id })
    if (sessionErr) {
      console.error('[create-checkout] session insert FAILED — checkout blocked', {
        userId: user.id, checkoutId: checkout.id, error: sessionErr.message,
      })
      return NextResponse.json({
        error: 'We could not securely link this payment to your account. Please try again.',
      }, { status: 503 })
    }

    return NextResponse.json({ redirectUrl: checkout.redirectUrl, checkoutId: checkout.id })
  } catch (err) {
    console.error('[create-checkout] Yoco error:', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: 'Payment service is temporarily unavailable. Please try WhatsApp instead.' }, { status: 502 })
  }
}
