/** Bounds for an admin-recorded WhatsApp or EFT sale, in cents. */
export const MANUAL_SALE_MIN_CENTS = 100
export const MANUAL_SALE_MAX_CENTS = 200_000

export type ManualSaleChannel = 'whatsapp' | 'eft'

/** Integer cents in range, or null when the value cannot be recorded. */
export function parseManualSaleCents(raw: unknown): number | null {
  const cents = typeof raw === 'number' ? raw : Number(raw)
  if (!Number.isInteger(cents)) return null
  if (cents < MANUAL_SALE_MIN_CENTS || cents > MANUAL_SALE_MAX_CENTS) return null
  return cents
}

export function formatSaleRands(cents: number | null | undefined): string {
  if (cents == null) return ''
  const rands = cents / 100
  return `R${Number.isInteger(rands) ? rands.toFixed(0) : rands.toFixed(2)}`
}
