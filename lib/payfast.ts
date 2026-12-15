/**
 * PayFast hosted checkout for the one-off full-access payment.
 *
 * Turned on only when PAYFAST_ENABLED is exactly "true". Otherwise the
 * pricing page does not offer it and the PayFast routes refuse the request.
 * Sandbox is the default host until PAYFAST_SANDBOX is exactly "false".
 *
 * No schema change: the order id (m_payment_id) is `pf_` plus 32 hex chars
 * and is stored in checkout_sessions.checkout_id and
 * payment_history.yoco_checkout_id. The unique index on that column is what
 * makes a repeated ITN grant access once. PayFast's own id is stored in
 * yoco_payment_id. Confirm, claim, and the Yoco reconcile skip these ids
 * and never ask Yoco's API about them.
 *
 * Merchant id, merchant key and passphrase come from the environment.
 * The ITN notify URL is always the public site. Preview and *.vercel.app
 * hosts are behind Vercel deployment protection, so PayFast cannot reach them.
 *
 * Signature rules follow PayFast's custom integration (the PHP
 * generateSignature sample): attribute order, skip blanks, PHP urlencode
 * (spaces as +, uppercase hex), then MD5 of the string plus the passphrase.
 * https://developers.payfast.co.za/docs#step_2_signature
 */
import { createHash, randomBytes, timingSafeEqual } from 'crypto'
import { lookup } from 'dns/promises'
import {
  ACCESS_DURATION_DAYS, ACCESS_PRICE_CENTS, LEGACY_ACCESS_DURATION_DAYS,
} from '@/lib/contact'
import { isPayFastCheckoutId } from '@/lib/payfast-id'

export const PAYFAST_NOTIFY_URL = 'https://www.skdriving.co.za/api/payfast/notify'

/** payment_history.yoco_event_type for a PayFast ITN. Not a Yoco event name. */
export const PAYFAST_LEDGER_EVENT = 'payfast.complete'

const PAYFAST_HOSTS = [
  'www.payfast.co.za',
  'w1w.payfast.co.za',
  'w2w.payfast.co.za',
  'sandbox.payfast.co.za',
] as const

/**
 * PayFast's published server ranges (developers.payfast.co.za, "Ports and
 * IP addresses"). DNS for the four hosts is checked as well, because PayFast
 * tells integrators to accept a source that resolves to those hosts.
 */
const PAYFAST_IPV4_CIDRS: Array<readonly [string, number]> = [
  ['197.97.145.144', 28],
  ['41.74.179.192', 27],
  ['102.216.36.0', 28],
  ['102.216.36.128', 28],
  ['144.126.193.139', 32],
]

const ALLOWED_DURATION_DAYS = new Set([ACCESS_DURATION_DAYS, LEGACY_ACCESS_DURATION_DAYS])
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export type PayfastFields = Array<[string, string]>

export interface PayfastFormField {
  name: string
  value: string
}

export interface PayfastCredentials {
  merchantId: string
  merchantKey: string
  passphrase: string
}

/** Exact "true" only. Unset, "1", and "TRUE" stay off. */
export function isPayfastEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.PAYFAST_ENABLED === 'true'
}

/**
 * Sandbox unless explicitly switched off. Enabling the feature cannot send
 * buyers to the live PayFast host by accident.
 */
export function isPayfastSandbox(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.PAYFAST_SANDBOX !== 'false'
}

export function payfastCredentials(env: NodeJS.ProcessEnv = process.env): PayfastCredentials | null {
  const merchantId = env.PAYFAST_MERCHANT_ID?.trim() ?? ''
  const merchantKey = env.PAYFAST_MERCHANT_KEY?.trim() ?? ''
  const passphrase = env.PAYFAST_PASSPHRASE?.trim() ?? ''
  if (!merchantId || !merchantKey || !passphrase) return null
  return { merchantId, merchantKey, passphrase }
}

export function payfastProcessUrl(sandbox: boolean): string {
  const host = sandbox ? 'sandbox.payfast.co.za' : 'www.payfast.co.za'
  return `https://${host}/eng/process`
}

export function payfastValidateUrl(sandbox: boolean): string {
  const host = sandbox ? 'sandbox.payfast.co.za' : 'www.payfast.co.za'
  return `https://${host}/eng/query/validate`
}

export function newPayfastPaymentId(): string {
  return `pf_${randomBytes(16).toString('hex')}`
}

export function centsToZar(cents: number): string {
  if (!Number.isInteger(cents) || cents < 0) throw new Error('Amount must be whole cents')
  const rands = Math.floor(cents / 100)
  const rem = cents % 100
  return `${rands}.${String(rem).padStart(2, '0')}`
}

/** "99.00" -> 9900. Rejects values PayFast would not echo for a 2-decimal amount. */
export function zarAmountToCents(amount: string): number | null {
  const match = /^(\d+)\.(\d{2})$/.exec(amount.trim())
  if (!match) return null
  const cents = Number(match[1]) * 100 + Number(match[2])
  return Number.isSafeInteger(cents) ? cents : null
}

/**
 * PHP urlencode: every byte outside [A-Za-z0-9-_.] is percent-encoded in
 * uppercase, and space is "+". encodeURIComponent leaves ! ~ * ' ( ) alone
 * and encodes space as %20, so those are fixed here.
 */
export function phpUrlEncode(value: string): string {
  return encodeURIComponent(value)
    .replace(/[!'()*~]/g, char => `%${char.charCodeAt(0).toString(16).toUpperCase()}`)
    .replace(/%20/g, '+')
}

export function payfastParamString(
  fields: PayfastFields,
  options?: { passphrase?: string | null; skipBlank?: boolean },
): string {
  const skipBlank = options?.skipBlank !== false
  const parts: string[] = []
  for (const [key, raw] of fields) {
    if (key === 'signature') continue
    const value = raw.trim()
    if (skipBlank && value === '') continue
    parts.push(`${key}=${phpUrlEncode(value)}`)
  }
  let result = parts.join('&')
  if (options?.passphrase != null) {
    const extra = `passphrase=${phpUrlEncode(options.passphrase.trim())}`
    result = result ? `${result}&${extra}` : extra
  }
  return result
}

export function payfastSignature(fields: PayfastFields, passphrase: string | null): string {
  return createHash('md5')
    .update(payfastParamString(fields, { passphrase, skipBlank: true }))
    .digest('hex')
}

export function signaturesMatch(candidate: string, expected: string): boolean {
  if (!/^[a-f0-9]{32}$/i.test(candidate) || !/^[a-f0-9]{32}$/i.test(expected)) return false
  const left = Buffer.from(candidate.toLowerCase())
  const right = Buffer.from(expected.toLowerCase())
  return timingSafeEqual(left, right)
}

export function parsePayfastBody(body: string): PayfastFields {
  const fields: PayfastFields = []
  if (!body) return fields
  for (const part of body.split('&')) {
    if (!part) continue
    const eq = part.indexOf('=')
    const rawKey = eq === -1 ? part : part.slice(0, eq)
    const rawValue = eq === -1 ? '' : part.slice(eq + 1)
    fields.push([decodePayfastComponent(rawKey), decodePayfastComponent(rawValue)])
  }
  return fields
}

function decodePayfastComponent(value: string): string {
  try {
    return decodeURIComponent(value.replace(/\+/g, ' '))
  } catch {
    return value
  }
}

/** Fields up to, but not including, the signature. PayFast stops there too. */
export function fieldsBeforeSignature(fields: PayfastFields): { data: PayfastFields; signature: string } {
  const data: PayfastFields = []
  let signature = ''
  for (const [key, value] of fields) {
    if (key === 'signature') {
      signature = value.trim()
      break
    }
    data.push([key, value])
  }
  return { data, signature }
}

export function payfastSignatureOk(fields: PayfastFields, passphrase: string): boolean {
  const { data, signature } = fieldsBeforeSignature(fields)
  if (!signature) return false
  return signaturesMatch(signature, payfastSignature(data, passphrase))
}

export function encodeAffiliatePassThrough(meta: Record<string, string>): string {
  const slots: Array<[string, string]> = [
    ['a', 'affiliateId'],
    ['r', 'commissionRate'],
    ['i', 'referralId'],
    ['u', 'referredUserId'],
    ['c', 'referralCode'],
  ]
  const parts: string[] = []
  for (const [slot, key] of slots) {
    const value = meta[key]?.trim() ?? ''
    if (!value || value.includes('|') || value.includes('=')) continue
    parts.push(`${slot}=${value}`)
  }
  return parts.join('|')
}

export function decodeAffiliatePassThrough(value: string | undefined): Record<string, string> {
  if (!value) return {}
  const slots: Record<string, string> = {
    a: 'affiliateId',
    r: 'commissionRate',
    i: 'referralId',
    u: 'referredUserId',
    c: 'referralCode',
  }
  const out: Record<string, string> = {}
  for (const part of value.split('|')) {
    const eq = part.indexOf('=')
    if (eq <= 0) continue
    const key = slots[part.slice(0, eq)]
    const decoded = part.slice(eq + 1)
    if (key && decoded) out[key] = decoded
  }
  return out
}

export interface BuildPayfastCheckoutInput {
  merchantId: string
  merchantKey: string
  passphrase: string
  sandbox: boolean
  amountCents?: number
  mPaymentId: string
  returnUrl: string
  cancelUrl: string
  email?: string | null
  userId: string
  durationDays: number
  gaClientId?: string | null
  affiliate?: Record<string, string> | null
}

export interface BuiltPayfastCheckout {
  action: string
  paymentId: string
  fields: PayfastFormField[]
}

/**
 * Hidden fields for a POST to PayFast. notify_url is not an argument: it is
 * always the public production URL.
 */
export function buildPayfastCheckout(input: BuildPayfastCheckoutInput): BuiltPayfastCheckout {
  if (!isPayFastCheckoutId(input.mPaymentId)) throw new Error('PayFast payment id is not in the expected shape')
  if (!ALLOWED_DURATION_DAYS.has(input.durationDays)) throw new Error('PayFast duration is not a plan this site sells')
  const amountCents = input.amountCents ?? ACCESS_PRICE_CENTS
  const affiliate = input.affiliate ? encodeAffiliatePassThrough(input.affiliate) : ''
  const email = (input.email ?? '').trim()
  const gaClientId = (input.gaClientId ?? '').trim()
  const ordered: PayfastFields = [
    ['merchant_id', input.merchantId.trim()],
    ['merchant_key', input.merchantKey.trim()],
    ['return_url', input.returnUrl.trim()],
    ['cancel_url', input.cancelUrl.trim()],
    ['notify_url', PAYFAST_NOTIFY_URL],
    ['email_address', email.length > 0 && email.length <= 100 ? email : ''],
    ['m_payment_id', input.mPaymentId],
    ['amount', centsToZar(amountCents)],
    ['item_name', 'SK Driving full access'],
    ['item_description', `${input.durationDays} days of K53 full access`],
    ['custom_int1', String(input.durationDays)],
    ['custom_str1', input.userId.trim()],
    ['custom_str2', gaClientId.length <= 255 ? gaClientId : ''],
    ['custom_str3', affiliate.length <= 255 ? affiliate : ''],
  ]
  const data = ordered.filter(([, value]) => value.trim() !== '')
  const signature = payfastSignature(data, input.passphrase)
  const fields: PayfastFormField[] = [
    ...data.map(([name, value]) => ({ name, value })),
    { name: 'signature', value: signature },
  ]
  if (fields.some(field => field.name === 'passphrase')) {
    throw new Error('PayFast passphrase must not be sent to the browser')
  }
  return { action: payfastProcessUrl(input.sandbox), paymentId: input.mPaymentId, fields }
}

export interface PayfastPaymentFacts {
  mPaymentId: string
  pfPaymentId: string
  amountCents: number
  userId: string
  durationDays: number
  email: string | null
  gaClientId: string | null
  affiliate: Record<string, string>
}

export type PayfastItnDecision =
  | ({ action: 'grant' } & PayfastPaymentFacts)
  | { action: 'duplicate' }
  | { action: 'ignore'; reason: 'not_complete' | 'amount_mismatch' | 'merchant_mismatch' | 'identity_mismatch' | 'malformed' }
  | { action: 'retry'; reason: 'validate_unavailable' | 'unknown_checkout'; status: 503 }
  | { action: 'reject'; reason: 'signature' | 'source' | 'validate_rejected'; status: 400 }

export interface PayfastItnContext {
  passphrase: string
  expectedMerchantId: string
  acceptedAmountCents: readonly number[]
  sourceAllowed: boolean
  serverStatus: 'VALID' | 'INVALID' | 'ERROR'
  alreadyApplied: boolean
  /** Buyer recorded in checkout_sessions. Null when that row is missing. */
  sessionUserId: string | null
}

export function screenPayfastItn(
  fields: PayfastFields,
  input: Pick<PayfastItnContext, 'passphrase' | 'expectedMerchantId' | 'acceptedAmountCents' | 'sourceAllowed'>,
): { proceed: false; decision: Exclude<PayfastItnDecision, { action: 'grant' }> } | { proceed: true; facts: PayfastPaymentFacts } {
  if (!payfastSignatureOk(fields, input.passphrase)) {
    return { proceed: false, decision: { action: 'reject', reason: 'signature', status: 400 } }
  }
  if (!input.sourceAllowed) {
    return { proceed: false, decision: { action: 'reject', reason: 'source', status: 400 } }
  }

  const map = new Map<string, string>()
  for (const [key, value] of fieldsBeforeSignature(fields).data) map.set(key, value.trim())

  const status = map.get('payment_status') ?? ''
  if (status !== 'COMPLETE') {
    return { proceed: false, decision: { action: 'ignore', reason: 'not_complete' } }
  }

  const merchantId = map.get('merchant_id') ?? ''
  if (!merchantId || merchantId !== input.expectedMerchantId) {
    return { proceed: false, decision: { action: 'ignore', reason: 'merchant_mismatch' } }
  }

  const amountCents = zarAmountToCents(map.get('amount_gross') ?? '')
  if (amountCents == null || !input.acceptedAmountCents.includes(amountCents)) {
    return { proceed: false, decision: { action: 'ignore', reason: 'amount_mismatch' } }
  }

  const mPaymentId = map.get('m_payment_id') ?? ''
  const pfPaymentId = map.get('pf_payment_id') ?? ''
  const userId = map.get('custom_str1') ?? ''
  const durationDays = Number(map.get('custom_int1'))
  if (
    !isPayFastCheckoutId(mPaymentId)
    || !/^\d{1,20}$/.test(pfPaymentId)
    || !UUID.test(userId)
    || !Number.isInteger(durationDays)
    || !ALLOWED_DURATION_DAYS.has(durationDays)
  ) {
    return { proceed: false, decision: { action: 'ignore', reason: 'malformed' } }
  }

  const email = map.get('email_address') ?? ''
  const gaClientId = map.get('custom_str2') ?? ''
  return {
    proceed: true,
    facts: {
      mPaymentId,
      pfPaymentId,
      amountCents,
      userId,
      durationDays,
      email: email || null,
      gaClientId: gaClientId || null,
      affiliate: decodeAffiliatePassThrough(map.get('custom_str3')),
    },
  }
}

export function finalizePayfastItn(
  facts: PayfastPaymentFacts,
  input: Pick<PayfastItnContext, 'serverStatus' | 'alreadyApplied' | 'sessionUserId'>,
): PayfastItnDecision {
  if (!input.sessionUserId) {
    return { action: 'retry', reason: 'unknown_checkout', status: 503 }
  }
  if (input.sessionUserId.toLowerCase() !== facts.userId.toLowerCase()) {
    return { action: 'ignore', reason: 'identity_mismatch' }
  }
  if (input.serverStatus === 'ERROR') {
    return { action: 'retry', reason: 'validate_unavailable', status: 503 }
  }
  if (input.serverStatus !== 'VALID') {
    return { action: 'reject', reason: 'validate_rejected', status: 400 }
  }
  if (input.alreadyApplied) return { action: 'duplicate' }
  return { action: 'grant', ...facts, userId: input.sessionUserId }
}

/** Signature, source, amount, server confirmation, and the duplicate check. */
export function assessPayfastItn(fields: PayfastFields, ctx: PayfastItnContext): PayfastItnDecision {
  const screened = screenPayfastItn(fields, ctx)
  if (!screened.proceed) return screened.decision
  return finalizePayfastItn(screened.facts, ctx)
}

export async function confirmPayfastItn(
  paramString: string,
  sandbox: boolean,
  fetchImpl: typeof fetch = fetch,
): Promise<'VALID' | 'INVALID' | 'ERROR'> {
  try {
    const res = await fetchImpl(payfastValidateUrl(sandbox), {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: paramString,
    })
    const text = (await res.text()).trim()
    if (text === 'VALID') return 'VALID'
    if (text === 'INVALID') return 'INVALID'
    return 'ERROR'
  } catch {
    return 'ERROR'
  }
}

export function isPayfastPublishedIp(ip: string): boolean {
  const value = ipv4ToInt(ip.trim())
  if (value == null) return false
  return PAYFAST_IPV4_CIDRS.some(([base, bits]) => {
    const network = ipv4ToInt(base)
    if (network == null) return false
    const mask = bits === 0 ? 0 : (0xffffffff << (32 - bits)) >>> 0
    return (value & mask) === (network & mask)
  })
}

/** Published range or a current DNS answer for one of PayFast's four hosts. */
export async function isPayfastSourceIp(ip: string): Promise<boolean> {
  const normalized = ip.trim()
  if (!normalized || normalized === 'unknown') return false
  if (isPayfastPublishedIp(normalized)) return true
  for (const host of PAYFAST_HOSTS) {
    try {
      const records = await lookup(host, { all: true })
      if (records.some(record => record.address === normalized)) return true
    } catch {
      // One host failing to resolve must not reject the others.
    }
  }
  return false
}

/** Connecting address. x-real-ip is the platform's view; otherwise the last forwarded hop. */
export function payfastCallerIp(headers: Headers): string {
  const real = headers.get('x-real-ip')?.trim()
  if (real) return real
  const hops = (headers.get('x-forwarded-for') ?? '')
    .split(',')
    .map(part => part.trim())
    .filter(Boolean)
  return hops[hops.length - 1] ?? ''
}

function ipv4ToInt(ip: string): number | null {
  const parts = ip.split('.')
  if (parts.length !== 4) return null
  let value = 0
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null
    const octet = Number(part)
    if (octet > 255) return null
    value = ((value << 8) | octet) >>> 0
  }
  return value
}
