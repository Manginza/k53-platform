/**
 * lib/payments.ts — apply a verified-paid Yoco checkout to an account,
 * exactly once.
 *
 * Three routes can see the same paid checkout: the synchronous confirm call
 * from /subscribe/success, the Yoco webhook (which also retries), and the
 * admin reconcile job. Before this module each of them called grantAccess()
 * independently, which had two consequences:
 *
 *   1. Any paid checkout re-granted a fresh full window EVERY time it was seen.
 *      A member who reopened /subscribe/success (bookmark, back button,
 *      "Unlock my access") got their expiry pushed out again, and reconcile
 *      revived expired members from checkouts they paid months earlier.
 *   2. Because of (1) the grant had to RESET to now + the full window rather than
 *      extend, so a member renewing early lost their remaining days.
 *
 * The fix is a ledger: `payment_history` has a unique index on
 * `yoco_checkout_id`, and applyPaidCheckout() inserts the ledger row FIRST.
 * Whoever wins the insert grants access (extending any active window); the
 * loser sees a unique-violation and knows the checkout is already applied.
 *
 * Checkouts that were paid before the ledger existed have no row. For those,
 * callers use legacyCutoff(): a checkout created before the account's grant
 * was last written was already applied by the old code (or superseded by an
 * admin grant) and must not be applied again.
 */
import type { createAdminClient } from '@/lib/supabase-admin'
import type { YocoCheckoutDetail } from '@/lib/yoco'
import { isYocoCheckoutPaid } from '@/lib/yoco'
import { grantAccess } from '@/lib/access'
import {
  ACCEPTED_ACCESS_PRICES_CENTS, ACCESS_DURATION_DAYS, ACCESS_PRICE_CENTS, LEGACY_ACCESS_DURATION_DAYS,
} from '@/lib/contact'
import { mintCodeForCheckout, type MintedCode } from '@/lib/access-codes'
import { sendAccessCodeEmail } from '@/lib/access-code-email'
import { sendGaEvent, purchaseEvent } from '@/lib/ga-server'

type AdminClient = ReturnType<typeof createAdminClient>

const UNIQUE_VIOLATION = '23505'
const VALID_ACCESS_DURATION_DAYS = new Set([ACCESS_DURATION_DAYS, LEGACY_ACCESS_DURATION_DAYS])

/**
 * Emails the buyer their code, and records that it went out.
 *
 * Fire-and-forget on purpose: a payment must not wait on a mail provider,
 * and must not fail because of one. If the send fails, or no provider is
 * configured, the code is still on the success page and in the database for
 * support to read out.
 */
async function deliverAccessCode(admin: AdminClient, userId: string, minted: MintedCode): Promise<void> {
  try {
    const { data } = await admin.auth.admin.getUserById(userId)
    const email = data?.user?.email
    if (!email) {
      console.warn('[payments] no email on account, access code not sent', { userId })
      return
    }
    const result = await sendAccessCodeEmail({
      to: email,
      code: minted.code,
      durationDays: minted.durationDays,
      baseUrl: process.env.NEXT_PUBLIC_BASE_URL ?? 'https://www.skdriving.co.za',
    })
    if (result.sent) {
      await admin.from('access_codes')
        .update({ emailed_at: new Date().toISOString() })
        .eq('code', minted.code)
    }
  } catch (error) {
    console.error('[payments] access code delivery failed', {
      userId, error: error instanceof Error ? error.message : String(error),
    })
  }
}

export type CheckoutRejection = 'not_paid' | 'amount_mismatch'

/**
 * Why a fetched checkout may NOT be applied, or null when it is a genuine
 * full-access payment: verifiably paid, in ZAR, for a price we have charged.
 *
 * `succeededPaymentId` is only ever passed by the webhook, from a
 * signature-verified payment.succeeded event. Every other caller has no such
 * proof and so needs Yoco to report the checkout 'completed'.
 */
export function checkoutRejection(
  checkout: YocoCheckoutDetail | null,
  succeededPaymentId?: string | null,
): CheckoutRejection | null {
  if (!isYocoCheckoutPaid(checkout, succeededPaymentId)) return 'not_paid'
  const amount = checkout?.amount ?? -1
  if (checkout?.currency !== 'ZAR' || !ACCEPTED_ACCESS_PRICES_CENTS.includes(amount)) return 'amount_mismatch'
  return null
}

/**
 * A checkout duration explicitly recorded by our checkout creator.
 *
 * Yoco metadata is external input when it returns to us, so only accept the
 * exact plan lengths this application has offered. This prevents malformed
 * metadata from turning a recovered checkout into an arbitrary entitlement.
 */
export function checkoutMetadataDurationDays(checkout: YocoCheckoutDetail | null): number | null {
  const raw = checkout?.metadata?.durationDays
  if (!raw) return null
  const days = Number(raw)
  if (!Number.isSafeInteger(days) || raw !== String(days)) return null
  return VALID_ACCESS_DURATION_DAYS.has(days) ? days : null
}

/** Access days this checkout buys (from validated Yoco metadata, else the default). */
export function checkoutDurationDays(checkout: YocoCheckoutDetail | null): number {
  return checkoutMetadataDurationDays(checkout) ?? ACCESS_DURATION_DAYS
}

/**
 * Checkout ids (from the given set) already recorded in the payment ledger,
 * i.e. already applied to an account.
 */
export async function appliedCheckoutIds(admin: AdminClient, checkoutIds: string[]): Promise<Set<string>> {
  if (checkoutIds.length === 0) return new Set()
  const { data, error } = await admin
    .from('payment_history')
    .select('yoco_checkout_id')
    .in('yoco_checkout_id', checkoutIds)
  if (error) throw new Error(`Payment ledger read failed: ${error.message}`)
  return new Set((data ?? []).map(r => r.yoco_checkout_id as string))
}

/**
 * Epoch ms before which this user's checkouts are considered already applied
 * (pre-ledger era). 0 when the user has never had a grant.
 */
export async function legacyCutoff(admin: AdminClient, userId: string): Promise<number> {
  const { data, error } = await admin
    .from('access_grants')
    .select('updated_at')
    .eq('user_id', userId)
    .maybeSingle()
  if (error) throw new Error(`Access grant read failed: ${error.message}`)
  const t = data?.updated_at ? Date.parse(data.updated_at) : 0
  return Number.isFinite(t) ? t : 0
}

export interface ApplyPaidCheckoutParams {
  checkout: YocoCheckoutDetail
  checkoutId: string
  userId: string
  /** Who applied it — 'confirm' | 'webhook:<type>' | 'reconcile'. Stored as yoco_event_type. */
  eventType: string
  /** Optional raw event / diagnostic payload for the audit row. */
  rawPayload?: unknown
  /** Payment id to store when the checkout itself doesn't carry one. */
  fallbackPaymentId?: string | null
  /**
   * How the buyer paid. Omitted callers are card payments, which is every
   * Yoco route. PayFast passes its own value and does not change those.
   */
  via?: 'card' | 'whatsapp' | 'payfast'
}

export type ApplyPaidCheckoutResult =
  | { status: 'granted'; expiresAt: string | null }
  | { status: 'already_applied' }

/**
 * Record the checkout in the ledger and grant/extend access. Safe to call
 * from several places concurrently: exactly one caller grants.
 *
 * Throws when the ledger write or the grant fails. If the grant fails the
 * ledger claim is released so a retry can apply the payment.
 */
export async function applyPaidCheckout(
  admin: AdminClient,
  { checkout, checkoutId, userId, eventType, rawPayload, fallbackPaymentId, via = 'card' }: ApplyPaidCheckoutParams,
): Promise<ApplyPaidCheckoutResult> {
  const { error: claimError } = await admin.from('payment_history').insert({
    user_id: userId,
    amount_cents: checkout.amount ?? ACCESS_PRICE_CENTS,
    currency: checkout.currency ?? 'ZAR',
    status: 'succeeded',
    yoco_payment_id: checkout.paymentId ?? fallbackPaymentId ?? null,
    yoco_checkout_id: checkoutId,
    yoco_event_type: eventType,
    raw_payload: rawPayload ?? null,
  })
  if (claimError) {
    if (claimError.code === UNIQUE_VIOLATION) return { status: 'already_applied' }
    throw new Error(`Payment ledger write failed: ${claimError.message}`)
  }

  // Mint the customer's code here, between claiming the payment and granting
  // access, so it exists even when the grant is what fails. That is precisely
  // the case where they will need something to type in. Minting never throws
  // and never blocks the grant.
  const minted = await mintCodeForCheckout(admin, {
    userId, checkoutId, durationDays: checkoutDurationDays(checkout),
  })
  if (minted) void deliverAccessCode(admin, userId, minted)

  try {
    const { expiresAt } = await grantAccess(userId, checkoutDurationDays(checkout), 'payment', { extend: true })
    // Tell Google Analytics about the sale. Only the caller that wins the
    // ledger claim above reaches this line, so each payment is reported once,
    // however many routes (webhook, confirm, claim, recovery) race to apply it.
    // Never awaited for its result and never allowed to fail the sale.
    void sendGaEvent({
      event: purchaseEvent({
        transactionId: checkoutId,
        valueRand: (checkout.amount ?? ACCESS_PRICE_CENTS) / 100,
        days: checkoutDurationDays(checkout),
        via,
      }),
      clientId: checkout.metadata?.gaClientId ?? null,
      userId,
    })
    return { status: 'granted', expiresAt }
  } catch (error) {
    // Release the claim so the payment isn't stranded as "applied" with no grant.
    const { error: releaseError } = await admin
      .from('payment_history')
      .delete()
      .eq('yoco_checkout_id', checkoutId)
    if (releaseError) {
      console.error('[applyPaidCheckout] grant failed AND ledger release failed — run admin reconcile', {
        userId, checkoutId, releaseError: releaseError.message,
      })
    }
    throw error
  }
}
