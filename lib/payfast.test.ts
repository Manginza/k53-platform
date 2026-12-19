import { afterEach, describe, expect, it, vi } from 'vitest'
import { ACCESS_PRICE_CENTS, ACCEPTED_ACCESS_PRICES_CENTS } from '@/lib/contact'
import { isPayFastCheckoutId } from '@/lib/payfast-id'
import {
  PAYFAST_NOTIFY_URL,
  assessPayfastItn,
  buildPayfastCheckout,
  confirmPayfastItn,
  isPayfastEnabled,
  isPayfastPublishedIp,
  isPayfastSandbox,
  newPayfastPaymentId,
  payfastParamString,
  payfastSignature,
  type PayfastFields,
  type PayfastItnContext,
} from '@/lib/payfast'

/**
 * PayFast publishes these sandbox values in the custom-integration guide.
 * They are not SK Driving's merchant account.
 * https://developers.payfast.co.za/docs#step_3_pay_on_payfast
 */
const DOC_PASSPHRASE = 'jt7NOE43FZPn'
const DOC_MERCHANT_ID = '10000100'
const DOC_MERCHANT_KEY = '46f0cd694581a'
const BUYER = '11111111-1111-4111-8111-111111111111'

function docCheckoutFields(): PayfastFields {
  return [
    ['merchant_id', DOC_MERCHANT_ID],
    ['merchant_key', DOC_MERCHANT_KEY],
    ['return_url', 'http://www.yourdomain.co.za/return.php'],
    ['cancel_url', 'http://www.yourdomain.co.za/cancel.php'],
    ['notify_url', 'http://www.yourdomain.co.za/notify.php'],
    ['name_first', 'First Name'],
    ['name_last', 'Last Name'],
    ['email_address', 'test@test.com'],
    ['m_payment_id', '1234'],
    ['amount', '10.00'],
    ['item_name', 'Order#123'],
  ]
}

function signedItn(overrides: Record<string, string> = {}): PayfastFields {
  const paymentId = overrides.m_payment_id ?? `pf_${'a'.repeat(32)}`
  const base = new Map<string, string>([
    ['m_payment_id', paymentId],
    ['pf_payment_id', '1089250'],
    ['payment_status', 'COMPLETE'],
    ['item_name', 'SK Driving full access'],
    ['item_description', '30 days of K53 full access'],
    ['amount_gross', '99.00'],
    ['amount_fee', '-2.30'],
    ['amount_net', '96.70'],
    ['custom_str1', BUYER],
    ['custom_int1', '30'],
    ['email_address', 'learner@example.com'],
    ['merchant_id', DOC_MERCHANT_ID],
  ])
  for (const [key, value] of Object.entries(overrides)) base.set(key, value)
  const data = Array.from(base.entries())
  return [...data, ['signature', payfastSignature(data, DOC_PASSPHRASE)]]
}

function context(overrides: Partial<PayfastItnContext> = {}): PayfastItnContext {
  return {
    passphrase: DOC_PASSPHRASE,
    expectedMerchantId: DOC_MERCHANT_ID,
    acceptedAmountCents: ACCEPTED_ACCESS_PRICES_CENTS,
    sourceAllowed: true,
    serverStatus: 'VALID',
    alreadyApplied: false,
    sessionUserId: BUYER,
    ...overrides,
  }
}

describe('PayFast signature', () => {
  it('matches the PHP generateSignature sample for the documented checkout', () => {
    // Computed with PHP urlencode + md5 and the passphrase from PayFast's guide.
    expect(payfastSignature(docCheckoutFields(), DOC_PASSPHRASE)).toBe('8317e2bbd1ae2a6f4f36837e83be4ca9')
  })

  it('encodes spaces as +, uses uppercase hex, skips blanks, and encodes the passphrase', () => {
    const fields: PayfastFields = [
      ['merchant_id', DOC_MERCHANT_ID],
      ['merchant_key', DOC_MERCHANT_KEY],
      ['email_address', 'a b+c@example.com'],
      ['amount', '99.00'],
      ['item_name', 'Full access'],
      ['custom_str1', ''],
      ['custom_str2', 'id~with!odd*(chars)'],
    ]
    expect(payfastParamString(fields, { passphrase: 'pass phrase/with+stuff' })).toBe(
      'merchant_id=10000100&merchant_key=46f0cd694581a&email_address=a+b%2Bc%40example.com&amount=99.00&item_name=Full+access&custom_str2=id%7Ewith%21odd%2A%28chars%29&passphrase=pass+phrase%2Fwith%2Bstuff',
    )
    expect(payfastSignature(fields, 'pass phrase/with+stuff')).toBe('fe2f24ab676b15960aa0caa1d535e622')
  })

  it('changes when the field order changes', () => {
    const forward = docCheckoutFields()
    const swapped: PayfastFields = [forward[1], forward[0], ...forward.slice(2)]
    expect(payfastSignature(swapped, DOC_PASSPHRASE)).not.toBe(payfastSignature(forward, DOC_PASSPHRASE))
  })

  it('builds a sandbox form whose notify URL is the public site and whose passphrase stays off the form', () => {
    const paymentId = newPayfastPaymentId()
    const built = buildPayfastCheckout({
      merchantId: DOC_MERCHANT_ID,
      merchantKey: DOC_MERCHANT_KEY,
      passphrase: DOC_PASSPHRASE,
      sandbox: true,
      mPaymentId: paymentId,
      returnUrl: 'https://www.skdriving.co.za/subscribe/payfast',
      cancelUrl: 'https://www.skdriving.co.za/pricing?payfast_cancelled=1',
      email: 'learner@example.com',
      userId: BUYER,
      durationDays: 30,
    })
    expect(built.action).toBe('https://sandbox.payfast.co.za/eng/process')
    expect(built.fields.map(field => field.name)).not.toContain('passphrase')
    expect(built.fields.find(field => field.name === 'notify_url')?.value).toBe(PAYFAST_NOTIFY_URL)
    expect(PAYFAST_NOTIFY_URL).toBe('https://www.skdriving.co.za/api/payfast/notify')
    expect(JSON.stringify(built)).not.toContain('vercel.app')
    expect(built.fields.find(field => field.name === 'amount')?.value).toBe('99.00')
    expect(built.fields.at(-1)?.name).toBe('signature')
    const data = built.fields.filter(field => field.name !== 'signature').map(field => [field.name, field.value] as [string, string])
    expect(built.fields.at(-1)?.value).toBe(payfastSignature(data, DOC_PASSPHRASE))
    expect(isPayFastCheckoutId(paymentId)).toBe(true)
    expect(isPayFastCheckoutId('ch_abc123')).toBe(false)
  })

  it('uses the live host only when sandbox is explicitly off', () => {
    expect(isPayfastSandbox({})).toBe(true)
    expect(isPayfastSandbox({ PAYFAST_SANDBOX: 'true' })).toBe(true)
    expect(isPayfastSandbox({ PAYFAST_SANDBOX: 'false' })).toBe(false)
    const built = buildPayfastCheckout({
      merchantId: DOC_MERCHANT_ID,
      merchantKey: DOC_MERCHANT_KEY,
      passphrase: DOC_PASSPHRASE,
      sandbox: false,
      mPaymentId: `pf_${'b'.repeat(32)}`,
      returnUrl: 'https://www.skdriving.co.za/subscribe/payfast',
      cancelUrl: 'https://www.skdriving.co.za/pricing?payfast_cancelled=1',
      userId: BUYER,
      durationDays: 30,
      amountCents: ACCESS_PRICE_CENTS,
    })
    expect(built.action).toBe('https://www.payfast.co.za/eng/process')
  })
})

describe('PayFast ITN validation', () => {
  it('accepts a signed COMPLETE notification for the R99 access payment', () => {
    const decision = assessPayfastItn(signedItn(), context())
    expect(decision.action).toBe('grant')
    if (decision.action !== 'grant') return
    expect(decision.amountCents).toBe(9900)
    expect(decision.durationDays).toBe(30)
    expect(decision.userId).toBe(BUYER)
    expect(decision.pfPaymentId).toBe('1089250')
  })

  it('rejects a notification whose signature does not match', () => {
    const fields = signedItn()
    const signature = fields.findIndex(([key]) => key === 'signature')
    fields[signature][1] = '0'.repeat(32)
    const decision = assessPayfastItn(fields, context())
    expect(decision).toEqual({ action: 'reject', reason: 'signature', status: 400 })
  })

  it('does not grant access when the signed amount is not the access price', () => {
    const decision = assessPayfastItn(signedItn({ amount_gross: '10.00' }), context())
    expect(decision).toEqual({ action: 'ignore', reason: 'amount_mismatch' })
    expect(decision.action).not.toBe('grant')
  })

  it('does not grant a duplicate notification a second time', () => {
    const fields = signedItn()
    const first = assessPayfastItn(fields, context({ alreadyApplied: false }))
    const second = assessPayfastItn(fields, context({ alreadyApplied: true }))
    expect(first.action).toBe('grant')
    expect(second).toEqual({ action: 'duplicate' })
  })

  it('ignores a cancelled payment and a failed server confirmation', () => {
    expect(assessPayfastItn(signedItn({ payment_status: 'CANCELLED' }), context()).action).toBe('ignore')
    expect(assessPayfastItn(signedItn(), context({ serverStatus: 'INVALID' }))).toEqual({
      action: 'reject', reason: 'validate_rejected', status: 400,
    })
    expect(assessPayfastItn(signedItn(), context({ serverStatus: 'ERROR' }))).toEqual({
      action: 'retry', reason: 'validate_unavailable', status: 503,
    })
  })

  it('posts the ITN data back without the passphrase and only trusts an exact VALID', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, text: async () => 'VALID\n' })
    const body = payfastParamString(signedItn().filter(([key]) => key !== 'signature'))
    await expect(confirmPayfastItn(body, true, fetchMock as unknown as typeof fetch)).resolves.toBe('VALID')
    expect(fetchMock.mock.calls[0][0]).toBe('https://sandbox.payfast.co.za/eng/query/validate')
    expect(String(fetchMock.mock.calls[0][1].body)).not.toContain('passphrase')
    expect(String(fetchMock.mock.calls[0][1].body)).not.toContain(DOC_PASSPHRASE)

    const invalid = vi.fn().mockResolvedValue({ ok: true, text: async () => 'INVALID' })
    await expect(confirmPayfastItn(body, false, invalid as unknown as typeof fetch)).resolves.toBe('INVALID')
    expect(invalid.mock.calls[0][0]).toBe('https://www.payfast.co.za/eng/query/validate')

    const almost = vi.fn().mockResolvedValue({ ok: true, text: async () => 'VALIDATED' })
    await expect(confirmPayfastItn(body, true, almost as unknown as typeof fetch)).resolves.toBe('ERROR')
    const down = vi.fn().mockRejectedValue(new Error('network'))
    await expect(confirmPayfastItn(body, true, down as unknown as typeof fetch)).resolves.toBe('ERROR')
  })
})

describe('PayFast switch and source addresses', () => {
  afterEach(() => { vi.unstubAllEnvs() })

  it('stays off unless PAYFAST_ENABLED is exactly true', () => {
    expect(isPayfastEnabled({})).toBe(false)
    expect(isPayfastEnabled({ PAYFAST_ENABLED: 'false' })).toBe(false)
    expect(isPayfastEnabled({ PAYFAST_ENABLED: '1' })).toBe(false)
    expect(isPayfastEnabled({ PAYFAST_ENABLED: 'TRUE' })).toBe(false)
    expect(isPayfastEnabled({ PAYFAST_ENABLED: 'true' })).toBe(true)
  })

  it('recognises PayFast published IPv4 ranges and ignores everyone else', () => {
    expect(isPayfastPublishedIp('197.97.145.144')).toBe(true)
    expect(isPayfastPublishedIp('197.97.145.159')).toBe(true)
    expect(isPayfastPublishedIp('197.97.145.160')).toBe(false)
    expect(isPayfastPublishedIp('41.74.179.200')).toBe(true)
    expect(isPayfastPublishedIp('41.74.179.224')).toBe(false)
    expect(isPayfastPublishedIp('144.126.193.139')).toBe(true)
    expect(isPayfastPublishedIp('8.8.8.8')).toBe(false)
    expect(isPayfastPublishedIp('')).toBe(false)
  })
})
