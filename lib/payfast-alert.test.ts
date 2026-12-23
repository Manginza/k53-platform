import { describe, expect, it } from 'vitest'
import {
  payfastAlertSubject,
  payfastAlertText,
  payfastGapExplanation,
  payfastGapNeedsAlert,
  type PayfastGapReason,
} from '@/lib/payfast-alert'

describe('payfastGapNeedsAlert', () => {
  const alerting: PayfastGapReason[] = [
    'amount_mismatch', 'identity_mismatch', 'merchant_mismatch',
    'malformed', 'source', 'unknown_checkout', 'grant_failed',
  ]

  it('alerts on outcomes where the buyer likely paid but was not granted', () => {
    for (const reason of alerting) {
      expect(payfastGapNeedsAlert(reason)).toBe(true)
    }
  })

  it('stays silent for non-payments and transient, self-healing states', () => {
    for (const reason of ['not_complete', 'validate_rejected', 'validate_unavailable', 'signature', '']) {
      expect(payfastGapNeedsAlert(reason)).toBe(false)
    }
  })

  it('has a human explanation for every alerting reason', () => {
    for (const reason of alerting) {
      expect(payfastGapExplanation(reason).length).toBeGreaterThan(10)
    }
  })
})

describe('payfast alert email', () => {
  it('names the order, amount and the troubleshooter link', () => {
    const subject = payfastAlertSubject('amount_mismatch')
    const text = payfastAlertText({
      baseUrl: 'https://www.skdriving.co.za/',
      reason: 'amount_mismatch',
      paymentId: 'pf_abc',
      pfPaymentId: '123456',
      amountGrossZar: '50.00',
      sessionUserId: 'user-1',
      paidUserId: 'user-1',
    })
    expect(subject).toContain('amount_mismatch')
    expect(text).toContain('pf_abc')
    expect(text).toContain('R50.00')
    expect(text).toContain('https://www.skdriving.co.za/admin/troubleshoot')
    expect(text).not.toContain('//admin') // trailing slash on baseUrl is trimmed
  })

  it('reads cleanly when the notice is missing fields', () => {
    const text = payfastAlertText({
      baseUrl: 'https://www.skdriving.co.za',
      reason: 'unknown_checkout',
      paymentId: '',
    })
    expect(text).toContain('(none on notice)')
    expect(text).toContain('(no checkout session found)')
  })
})
