/**
 * PayFast order ids stored in the existing Yoco-shaped columns.
 *
 * checkout_sessions.checkout_id and payment_history.yoco_checkout_id have no
 * provider column. A PayFast order uses this prefix so the unique ledger
 * index still grants access once, and every Yoco lookup can skip it.
 * Yoco checkout ids are not minted in this shape.
 */
export const PAYFAST_CHECKOUT_PREFIX = 'pf_'

const PAYFAST_PAYMENT_ID = /^pf_[a-f0-9]{32}$/

/** True for an order id this app created for PayFast. */
export function isPayFastCheckoutId(id: string | null | undefined): boolean {
  return typeof id === 'string' && PAYFAST_PAYMENT_ID.test(id)
}
