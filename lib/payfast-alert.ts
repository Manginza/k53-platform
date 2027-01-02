/**
 * lib/payfast-alert.ts — "paid but not granted" safety net for PayFast.
 *
 * A PayFast payment grants access only through the ITN at
 * app/api/payfast/notify. That path is correct, but a handful of outcomes
 * mean the buyer most likely PAID yet did NOT get access — and today they
 * only produce a console.warn that nobody watches. This module turns those
 * specific outcomes into an email to the primary admins, so a paying customer
 * is never silently left locked out.
 *
 * It is deliberately conservative:
 *   - Only outcomes on a signed ITN (so it really came from our merchant
 *     config) where access was withheld are alerted.
 *   - Transient, self-healing states (server validate temporarily
 *     unavailable) and genuine non-payments (pending/failed, or a payment
 *     PayFast itself rejects as INVALID) are NOT alerted.
 *   - The email never blocks or changes the ITN response, and sendEmail
 *     itself never throws. A missing mail provider simply means no email.
 *   - Resend dedupes on an idempotency key of order id + reason, so PayFast's
 *     retries of the same notice do not send a second copy within 24 hours.
 */
import { sendEmail } from '@/lib/email'
import { PRIMARY_ADMIN_EMAILS } from '@/lib/admin-emails'

/** The non-grant reasons that should raise an admin alert. */
export type PayfastGapReason =
  | 'amount_mismatch'
  | 'identity_mismatch'
  | 'merchant_mismatch'
  | 'malformed'
  | 'source'
  | 'unknown_checkout'
  | 'grant_failed'

/**
 * Whether a non-grant outcome should raise an admin alert. True only where the
 * buyer likely paid (the ITN is signed by our merchant) yet access was not
 * granted — a silent loss worth a human. Excluded on purpose:
 *   not_complete      — the payment is pending or failed, i.e. not paid.
 *   validate_rejected — PayFast's own server says the notice is INVALID.
 *   validate_unavailable — transient; PayFast retries and it self-heals.
 *   signature         — not from our merchant config at all.
 */
export function payfastGapNeedsAlert(reason: string): reason is PayfastGapReason {
  return (
    reason === 'amount_mismatch' ||
    reason === 'identity_mismatch' ||
    reason === 'merchant_mismatch' ||
    reason === 'malformed' ||
    reason === 'source' ||
    reason === 'unknown_checkout' ||
    reason === 'grant_failed'
  )
}

/** One-line, admin-facing explanation of what each reason means and to do. */
export function payfastGapExplanation(reason: PayfastGapReason): string {
  switch (reason) {
    case 'amount_mismatch':
      return 'The amount paid is not one this site sells (R99 / R139 / R150). Check the exact amount in your PayFast dashboard before granting.'
    case 'identity_mismatch':
      return 'The payment account does not match the checkout session — the buyer most likely paid while signed into a different account.'
    case 'merchant_mismatch':
      return 'The merchant id on the notice does not match this site\'s PAYFAST_MERCHANT_ID — check the PayFast configuration.'
    case 'malformed':
      return 'The notice passed signature and amount but carried malformed fields — likely a bug. Inspect the Vercel logs for this order.'
    case 'source':
      return 'A COMPLETE, correctly signed payment was rejected because its source IP is not in PayFast\'s known ranges. PayFast may have changed IPs — verify in the dashboard and update the allow-list.'
    case 'unknown_checkout':
      return 'No checkout session exists for this order, so it could not be tied to an account. Look the buyer up by email or amount.'
    case 'grant_failed':
      return 'Everything validated but the database grant failed. A PayFast retry may recover it; if not, grant access manually.'
  }
}

export interface PayfastAlertInput {
  /** Public site origin, for the troubleshooter link. */
  baseUrl: string
  /** m_payment_id (our order id), or a placeholder if absent. */
  paymentId: string
  reason: PayfastGapReason
  /** PayFast's own payment id, when present on the notice. */
  pfPaymentId?: string | null
  /** amount_gross from the notice, as a ZAR string e.g. "99.00". */
  amountGrossZar?: string | null
  /** Account recorded in checkout_sessions for this order, if any. */
  sessionUserId?: string | null
  /** Account the notice says paid (custom_str1), if any. */
  paidUserId?: string | null
}

export function payfastAlertSubject(reason: PayfastGapReason): string {
  return `[SK Driving] PayFast payment NOT auto-granted (${reason})`
}

export function payfastAlertText(input: PayfastAlertInput): string {
  const origin = input.baseUrl.replace(/\/+$/, '')
  return [
    'A PayFast payment notification arrived, but access was NOT granted automatically.',
    'A customer may have paid and been left locked out. Please check and, if they paid, grant access.',
    '',
    `Order (m_payment_id): ${input.paymentId || '(none on notice)'}`,
    `PayFast payment id:   ${input.pfPaymentId || '(none on notice)'}`,
    `Amount (gross):       ${input.amountGrossZar ? `R${input.amountGrossZar}` : '(none on notice)'}`,
    `Account on file:      ${input.sessionUserId || '(no checkout session found)'}`,
    `Paid-as account:      ${input.paidUserId || '(none on notice)'}`,
    `Reason:               ${input.reason}`,
    '',
    payfastGapExplanation(input.reason),
    '',
    'To resolve:',
    `  1. Open ${origin}/admin/troubleshoot`,
    '  2. Search the buyer\'s email and confirm the payment in your PayFast dashboard',
    '  3. If genuinely paid, grant access (or send them an access code)',
    '',
    'SK Driving — automated payments alert',
  ].join('\n')
}

/**
 * Emails the primary admins that a likely-paid PayFast order did not grant
 * access. Best effort: never throws, and a missing mail provider is a no-op.
 * Idempotency key = order id + reason, so retries of the same notice do not
 * send a second copy within 24 hours.
 */
export async function sendPayfastGrantAlert(input: PayfastAlertInput): Promise<void> {
  const subject = payfastAlertSubject(input.reason)
  const text = payfastAlertText(input)
  const idempotencyKey = `payfast-gap:${input.paymentId || 'none'}:${input.reason}`
  for (const to of PRIMARY_ADMIN_EMAILS) {
    try {
      await sendEmail({ to, subject, text, idempotencyKey })
    } catch {
      // An alert must never affect the ITN response. sendEmail already
      // swallows its own errors; this guard is belt and braces.
    }
  }
}
