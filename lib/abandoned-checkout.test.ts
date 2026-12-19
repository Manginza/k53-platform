import { describe, expect, it } from 'vitest'
import { selectReminderCandidates, type CheckoutRow } from './abandoned-checkout'
import { reminderEmailText } from './abandoned-checkout-email'
import { parseManualSaleCents } from './manual-sale'

const NOW = new Date('2026-12-09T08:00:00.000Z')

function hoursAgo(hours: number): string {
  return new Date(NOW.getTime() - hours * 60 * 60 * 1000).toISOString()
}

function checkout(userId: string, checkoutId: string, hours: number): CheckoutRow {
  return { user_id: userId, checkout_id: checkoutId, created_at: hoursAgo(hours) }
}

function select(overrides: Partial<Parameters<typeof selectReminderCandidates>[0]> = {}) {
  return selectReminderCandidates({
    now: NOW,
    checkouts: [checkout('user-1', 'chk-1', 5)],
    payments: [],
    grants: [],
    reminders: [],
    optOuts: [],
    ...overrides,
  })
}

describe('selectReminderCandidates', () => {
  it('selects a checkout opened between 1 hour and 3 days ago', () => {
    const result = select()
    expect(result.candidates).toEqual([{
      userId: 'user-1', checkoutId: 'chk-1', checkoutCreatedAt: hoursAgo(5),
    }])
  })

  it('skips a checkout that is still open and one that is older than 3 days', () => {
    const recent = select({ checkouts: [checkout('user-1', 'new', 0.2), checkout('user-1', 'old', 5)] })
    expect(recent.candidates).toHaveLength(0)
    expect(recent.skipped.stillOpen).toBe(1)

    const stale = select({ checkouts: [checkout('user-1', 'old', 24 * 4)] })
    expect(stale.candidates).toHaveLength(0)
    expect(stale.skipped.tooOld).toBe(1)
  })

  it('skips an active grant, including lifetime, and allows an expired one', () => {
    expect(select({ grants: [{ user_id: 'user-1', expires_at: null }] }).skipped.activeGrant).toBe(1)
    const future = new Date(NOW.getTime() + 86_400_000).toISOString()
    expect(select({ grants: [{ user_id: 'user-1', expires_at: future }] }).candidates).toHaveLength(0)
    const past = new Date(NOW.getTime() - 86_400_000).toISOString()
    expect(select({ grants: [{ user_id: 'user-1', expires_at: past }] }).candidates).toHaveLength(1)
  })

  it('skips a verified payment for this checkout or any payment after it opened', () => {
    const paidThis = select({
      payments: [{ user_id: 'user-1', yoco_checkout_id: 'chk-1', created_at: hoursAgo(4) }],
    })
    expect(paidThis.skipped.paid).toBe(1)

    const paidLater = select({
      payments: [{ user_id: 'user-1', yoco_checkout_id: 'other', created_at: hoursAgo(1) }],
    })
    expect(paidLater.candidates).toHaveLength(0)

    const paidEarlier = select({
      payments: [{ user_id: 'user-1', yoco_checkout_id: 'old', created_at: hoursAgo(24 * 40) }],
    })
    expect(paidEarlier.candidates).toHaveLength(1)
  })

  it('does not email someone who opted out or was already reminded in this window', () => {
    expect(select({
      optOuts: [{ user_id: 'user-1', opted_out_at: hoursAgo(1) }],
    }).skipped.optedOut).toBe(1)

    expect(select({
      reminders: [{ user_id: 'user-1', checkout_id: 'chk-1', status: 'sent', created_at: hoursAgo(1) }],
    }).skipped.alreadySent).toBe(1)

    const otherCheckout = select({
      checkouts: [checkout('user-1', 'chk-2', 2)],
      reminders: [{ user_id: 'user-1', checkout_id: 'chk-1', status: 'sent', created_at: hoursAgo(20) }],
    })
    expect(otherCheckout.candidates).toHaveLength(0)

    const failed = select({
      reminders: [{ user_id: 'user-1', checkout_id: 'chk-1', status: 'failed', created_at: hoursAgo(2) }],
    })
    expect(failed.candidates).toHaveLength(1)
  })

  it('never selects a PayFast checkout, and still considers an older card checkout', () => {
    const payfastId = `pf_${'a'.repeat(32)}`
    const onlyPayfast = select({ checkouts: [checkout('user-1', payfastId, 5)] })
    expect(onlyPayfast.candidates).toHaveLength(0)
    expect(onlyPayfast.considered).toBe(0)

    const alongside = select({
      checkouts: [checkout('user-1', 'chk-yoco', 8), checkout('user-1', payfastId, 5)],
    })
    expect(alongside.candidates.map(row => row.checkoutId)).toEqual(['chk-yoco'])
  })

  it('uses only the latest checkout for each person', () => {
    const result = select({
      checkouts: [checkout('user-1', 'older', 30), checkout('user-1', 'newer', 6)],
    })
    expect(result.candidates.map(row => row.checkoutId)).toEqual(['newer'])
    expect(result.considered).toBe(1)
  })
})

describe('reminder email', () => {
  it('includes the checkout restart link and an unsubscribe link', () => {
    const text = reminderEmailText({
      baseUrl: 'https://www.skdriving.co.za',
      unsubscribeUrl: 'https://www.skdriving.co.za/email/unsubscribe?token=abc',
    })
    expect(text).toContain('https://www.skdriving.co.za/pricing?pay=1')
    expect(text).toContain('https://www.skdriving.co.za/email/unsubscribe?token=abc')
    expect(text).toContain('was not charged')
    expect(text).toContain('SK Driving')
  })
})

describe('parseManualSaleCents', () => {
  it('accepts whole cents inside the recorded range', () => {
    expect(parseManualSaleCents(9900)).toBe(9900)
    expect(parseManualSaleCents('15000')).toBe(15000)
  })

  it('rejects fractions, zero, and amounts above R2,000', () => {
    expect(parseManualSaleCents(99.5)).toBeNull()
    expect(parseManualSaleCents(0)).toBeNull()
    expect(parseManualSaleCents(200_001)).toBeNull()
  })
})
