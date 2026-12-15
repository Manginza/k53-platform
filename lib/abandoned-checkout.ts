import { isPayFastCheckoutId } from '@/lib/payfast-id'

/**
 * Who should receive one abandoned-checkout reminder.
 *
 * A person qualifies when their latest checkout is between 1 hour and 3 days
 * old, they have no active access grant, no verified payment for that
 * checkout (or any verified payment after it opened), they have not opted
 * out, and they have not already been reminded for that checkout or for any
 * checkout in the same 3-day window.
 *
 * This function does not read the database and does not send mail.
 * PayFast order ids are ignored, so they cannot become reminder emails.
 */

export const ABANDON_MIN_AGE_MS = 60 * 60 * 1000
export const ABANDON_MAX_AGE_MS = 3 * 24 * 60 * 60 * 1000
/** A send still marked "sending" after this long may be retried. */
export const SENDING_STALE_MS = 30 * 60 * 1000

export interface CheckoutRow {
  checkout_id: string
  user_id: string
  created_at: string
}

/** Already filtered to status = succeeded and yoco_event_type = payment.succeeded. */
export interface VerifiedPaymentRow {
  user_id: string
  yoco_checkout_id: string | null
  created_at: string
}

export interface GrantRow {
  user_id: string
  expires_at: string | null
}

export interface ReminderRow {
  user_id: string
  checkout_id: string
  status: string
  created_at: string
  updated_at?: string | null
}

export interface OptOutRow {
  user_id: string
  opted_out_at: string | null
}

export interface ReminderCandidate {
  userId: string
  checkoutId: string
  checkoutCreatedAt: string
}

export interface ReminderSelection {
  candidates: ReminderCandidate[]
  considered: number
  skipped: {
    stillOpen: number
    tooOld: number
    activeGrant: number
    paid: number
    optedOut: number
    alreadySent: number
  }
}

function time(value: string | null | undefined): number {
  if (!value) return NaN
  return Date.parse(value)
}

export function grantIsActive(grant: GrantRow | undefined, now: number): boolean {
  if (!grant) return false
  if (!grant.expires_at) return true
  const expires = time(grant.expires_at)
  return Number.isFinite(expires) && expires > now
}

function paymentBlocks(checkout: CheckoutRow, payments: readonly VerifiedPaymentRow[]): boolean {
  const opened = time(checkout.created_at)
  return payments.some(payment => {
    if (payment.user_id !== checkout.user_id) return false
    if (payment.yoco_checkout_id && payment.yoco_checkout_id === checkout.checkout_id) return true
    const paidAt = time(payment.created_at)
    return Number.isFinite(opened) && Number.isFinite(paidAt) && paidAt >= opened
  })
}

function alreadyReminded(
  userId: string,
  checkoutId: string,
  reminders: readonly ReminderRow[],
  now: number,
): boolean {
  for (const reminder of reminders) {
    if (reminder.user_id !== userId) continue
    if (reminder.status === 'sent') {
      if (reminder.checkout_id === checkoutId) return true
      const age = now - time(reminder.created_at)
      if (age >= 0 && age <= ABANDON_MAX_AGE_MS) return true
    }
    if (reminder.checkout_id === checkoutId && reminder.status === 'sending') {
      const markedAt = time(reminder.updated_at ?? reminder.created_at)
      if (Number.isFinite(markedAt) && now - markedAt < SENDING_STALE_MS) return true
    }
  }
  return false
}

export function selectReminderCandidates(input: {
  now: Date
  checkouts: readonly CheckoutRow[]
  payments: readonly VerifiedPaymentRow[]
  grants: readonly GrantRow[]
  reminders: readonly ReminderRow[]
  optOuts: readonly OptOutRow[]
}): ReminderSelection {
  const now = input.now.getTime()
  const latest = new Map<string, CheckoutRow>()
  for (const checkout of input.checkouts) {
    if (!checkout.user_id || !checkout.checkout_id) continue
    // PayFast orders must not become reminder emails, even if sending is later turned on.
    if (isPayFastCheckoutId(checkout.checkout_id)) continue
    const current = latest.get(checkout.user_id)
    if (!current || time(checkout.created_at) > time(current.created_at)) {
      latest.set(checkout.user_id, checkout)
    }
  }

  const grants = new Map(input.grants.map(grant => [grant.user_id, grant]))
  const optedOut = new Set(
    input.optOuts.filter(row => row.opted_out_at).map(row => row.user_id),
  )

  const skipped = {
    stillOpen: 0,
    tooOld: 0,
    activeGrant: 0,
    paid: 0,
    optedOut: 0,
    alreadySent: 0,
  }
  const candidates: ReminderCandidate[] = []

  for (const checkout of Array.from(latest.values())) {
    const age = now - time(checkout.created_at)
    if (!Number.isFinite(age)) continue
    if (age < ABANDON_MIN_AGE_MS) { skipped.stillOpen++; continue }
    if (age > ABANDON_MAX_AGE_MS) { skipped.tooOld++; continue }
    if (grantIsActive(grants.get(checkout.user_id), now)) { skipped.activeGrant++; continue }
    if (paymentBlocks(checkout, input.payments)) { skipped.paid++; continue }
    if (optedOut.has(checkout.user_id)) { skipped.optedOut++; continue }
    if (alreadyReminded(checkout.user_id, checkout.checkout_id, input.reminders, now)) {
      skipped.alreadySent++
      continue
    }
    candidates.push({
      userId: checkout.user_id,
      checkoutId: checkout.checkout_id,
      checkoutCreatedAt: checkout.created_at,
    })
  }

  candidates.sort((a, b) => time(a.checkoutCreatedAt) - time(b.checkoutCreatedAt))
  return { candidates, considered: latest.size, skipped }
}
