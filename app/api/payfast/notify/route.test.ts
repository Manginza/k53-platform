import { afterEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { POST as notify } from './route'
import { POST as createCheckout } from '../create-checkout/route'
import { POST as status } from '../status/route'

describe('PayFast routes while the switch is off', () => {
  afterEach(() => { vi.unstubAllEnvs() })

  it('refuses the ITN, checkout creation, and status check', async () => {
    vi.stubEnv('PAYFAST_ENABLED', '')
    const notifyRes = await notify(new NextRequest('https://www.skdriving.co.za/api/payfast/notify', {
      method: 'POST',
      body: 'payment_status=COMPLETE&amount_gross=99.00',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
    }))
    const createRes = await createCheckout(new NextRequest('https://www.skdriving.co.za/api/payfast/create-checkout', { method: 'POST' }))
    const statusRes = await status(new NextRequest('https://www.skdriving.co.za/api/payfast/status', {
      method: 'POST',
      body: JSON.stringify({ paymentId: `pf_${'a'.repeat(32)}` }),
      headers: { 'content-type': 'application/json' },
    }))
    expect(notifyRes.status).toBe(404)
    expect(createRes.status).toBe(404)
    expect(statusRes.status).toBe(404)
  })
})
