/**
 * Daily abandoned-checkout reminder.
 *
 * Reads recent checkouts and, unless this is a dry run, sends one Resend
 * email per person. Dry runs only count. They do not insert rows and they
 * do not call Resend. Sending stays off until
 * ABANDONED_CHECKOUT_EMAILS_ENABLED is exactly "true".
 */
import { randomBytes } from 'crypto'
import type { SupabaseClient } from '@supabase/supabase-js'
import { isPayFastCheckoutId } from '@/lib/payfast-id'
import {
  ABANDON_MAX_AGE_MS,
  SENDING_STALE_MS,
  selectReminderCandidates,
  type CheckoutRow,
  type GrantRow,
  type OptOutRow,
  type ReminderRow,
  type ReminderSelection,
  type VerifiedPaymentRow,
} from '@/lib/abandoned-checkout'
import { sendAbandonedCheckoutEmail } from '@/lib/abandoned-checkout-email'
import { isEmailConfigured } from '@/lib/email'

const CHECKOUT_LIMIT = 2000
const SEND_BATCH = 25
const CHUNK = 100

export interface ReminderRunResult {
  dryRun: boolean
  aborted: boolean
  reason?: string
  truncated: boolean
  considered: number
  wouldSend: number
  sent: number
  failed: number
  skippedNoEmail: number
  notConfigured: boolean
  skipped: ReminderSelection['skipped']
}

interface ReadResult<T> {
  rows: T[]
  error: string | null
}

async function readTable<T>(
  label: string,
  query: PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
): Promise<ReadResult<T>> {
  const { data, error } = await query
  if (error) {
    console.warn(`[abandoned-checkout] ${label} read failed`, error.message)
    return { rows: [], error: error.message }
  }
  return { rows: data ?? [], error: null }
}

export async function runAbandonedCheckoutReminders(
  db: SupabaseClient,
  options: { dryRun: boolean; now?: Date; baseUrl: string },
): Promise<ReminderRunResult> {
  const now = options.now ?? new Date()
  const since = new Date(now.getTime() - ABANDON_MAX_AGE_MS).toISOString()
  const baseUrl = options.baseUrl.replace(/\/$/, '')

  const checkouts = await readTable<CheckoutRow>(
    'checkout_sessions',
    db.from('checkout_sessions')
      .select('checkout_id, user_id, created_at')
      .gte('created_at', since)
      .order('created_at', { ascending: false })
      .limit(CHECKOUT_LIMIT),
  )
  if (checkouts.error) {
    return emptyResult(options.dryRun, true, 'Could not read checkout sessions.', checkouts.rows.length >= CHECKOUT_LIMIT)
  }

  const userIds = Array.from(new Set(checkouts.rows.map(row => row.user_id).filter(Boolean)))
  const [payments, grants, reminders, optOuts] = await Promise.all([
    readInChunks<VerifiedPaymentRow>(userIds, chunk => db.from('payment_history')
      .select('user_id, yoco_checkout_id, created_at')
      .in('user_id', chunk)
      .eq('status', 'succeeded')
      .eq('yoco_event_type', 'payment.succeeded')),
    readInChunks<GrantRow>(userIds, chunk => db.from('access_grants')
      .select('user_id, expires_at')
      .in('user_id', chunk)),
    readInChunks<ReminderRow>(userIds, chunk => db.from('checkout_reminders')
      .select('user_id, checkout_id, status, created_at, updated_at')
      .in('user_id', chunk)),
    readInChunks<OptOutRow>(userIds, chunk => db.from('marketing_preferences')
      .select('user_id, opted_out_at')
      .in('user_id', chunk)),
  ])

  if (payments.error || grants.error) {
    return emptyResult(options.dryRun, true, 'Could not confirm who has already paid or still has access.')
  }
  // A missing reminder or opt-out table must stop a real send. Otherwise a
  // deploy that lands before migration 35 would email people we cannot
  // record, and could not honour an opt-out. A dry run still reports counts.
  if (!options.dryRun && (reminders.error || optOuts.error)) {
    return emptyResult(false, true, 'Migration 35 is not applied, so reminders were not sent.')
  }

  const selection = selectReminderCandidates({
    now,
    // PayFast orders are not card checkouts. Drop them before selection so
    // they cannot be reminded, including if sending is turned on later.
    checkouts: checkouts.rows.filter(row => !isPayFastCheckoutId(row.checkout_id)),
    payments: payments.rows,
    grants: grants.rows,
    reminders: reminders.rows,
    optOuts: optOuts.rows,
  })

  const result: ReminderRunResult = {
    dryRun: options.dryRun,
    aborted: false,
    truncated: checkouts.rows.length >= CHECKOUT_LIMIT,
    considered: selection.considered,
    wouldSend: selection.candidates.length,
    sent: 0,
    failed: 0,
    skippedNoEmail: 0,
    notConfigured: false,
    skipped: selection.skipped,
  }

  if (options.dryRun && (reminders.error || optOuts.error)) {
    result.reason = 'Migration 35 is not applied. These counts ignore opt-outs and earlier reminders.'
  }

  console.log('[abandoned-checkout] counts', {
    dryRun: result.dryRun,
    considered: result.considered,
    wouldSend: result.wouldSend,
    skipped: result.skipped,
    truncated: result.truncated,
  })

  if (options.dryRun) return result
  if (!isEmailConfigured()) {
    result.notConfigured = true
    result.aborted = true
    result.reason = 'RESEND_API_KEY or EMAIL_FROM is not set.'
    console.warn('[abandoned-checkout] email is not configured — nothing sent')
    return result
  }

  for (const candidate of selection.candidates.slice(0, SEND_BATCH)) {
    const outcome = await sendOne(db, candidate, baseUrl)
    if (outcome === 'sent') result.sent++
    else if (outcome === 'no-email') result.skippedNoEmail++
    else if (outcome === 'not-configured') {
      result.notConfigured = true
      result.failed++
      break
    } else if (outcome === 'failed') result.failed++
  }
  if (selection.candidates.length > SEND_BATCH) {
    result.truncated = true
  }
  console.log('[abandoned-checkout] sent', { sent: result.sent, failed: result.failed, skippedNoEmail: result.skippedNoEmail })
  return result
}

type SendOutcome = 'sent' | 'skipped' | 'no-email' | 'failed' | 'not-configured'

async function sendOne(
  db: SupabaseClient,
  candidate: { userId: string; checkoutId: string; checkoutCreatedAt: string },
  baseUrl: string,
): Promise<SendOutcome> {
  const claimed = await claimReminder(db, candidate)
  if (!claimed) return 'skipped'

  const { data, error } = await db.auth.admin.getUserById(candidate.userId)
  const email = data?.user?.email
  if (error || !email) {
    await markReminder(db, candidate, 'failed', null)
    return 'no-email'
  }

  const unsubscribeUrl = await ensureUnsubscribeUrl(db, candidate.userId, baseUrl)
  if (!unsubscribeUrl) {
    await markReminder(db, candidate, 'failed', null)
    return 'skipped'
  }

  const sent = await sendAbandonedCheckoutEmail({
    to: email,
    baseUrl,
    unsubscribeUrl,
    idempotencyKey: `abandoned-checkout/${candidate.userId}/${candidate.checkoutId}`,
  })
  if (!sent.sent && sent.reason === 'not_configured') {
    await markReminder(db, candidate, 'failed', null)
    return 'not-configured'
  }
  await markReminder(db, candidate, sent.sent ? 'sent' : 'failed', sent.sent ? sent.id : null)
  return sent.sent ? 'sent' : 'failed'
}

async function claimReminder(
  db: SupabaseClient,
  candidate: { userId: string; checkoutId: string; checkoutCreatedAt: string },
): Promise<boolean> {
  const nowIso = new Date().toISOString()
  const { error } = await db.from('checkout_reminders').insert({
    user_id: candidate.userId,
    checkout_id: candidate.checkoutId,
    checkout_created_at: candidate.checkoutCreatedAt,
    status: 'sending',
    updated_at: nowIso,
  })
  if (!error) return true
  if (error.code !== '23505') {
    console.error('[abandoned-checkout] could not claim reminder', error.message)
    return false
  }

  const { data } = await db.from('checkout_reminders')
    .select('status, updated_at')
    .eq('user_id', candidate.userId)
    .eq('checkout_id', candidate.checkoutId)
    .maybeSingle()
  if (!data || data.status === 'sent') return false
  if (data.status === 'sending') {
    const age = Date.now() - Date.parse(data.updated_at ?? '')
    if (Number.isFinite(age) && age < SENDING_STALE_MS) return false
  }

  const { error: updateError } = await db.from('checkout_reminders')
    .update({ status: 'sending', updated_at: nowIso })
    .eq('user_id', candidate.userId)
    .eq('checkout_id', candidate.checkoutId)
    .in('status', ['failed', 'sending'])
  if (updateError) {
    console.error('[abandoned-checkout] could not reclaim reminder', updateError.message)
    return false
  }
  return true
}

async function markReminder(
  db: SupabaseClient,
  candidate: { userId: string; checkoutId: string },
  status: 'sent' | 'failed',
  resendId: string | null,
): Promise<void> {
  const { error } = await db.from('checkout_reminders')
    .update({ status, resend_id: resendId, updated_at: new Date().toISOString() })
    .eq('user_id', candidate.userId)
    .eq('checkout_id', candidate.checkoutId)
  if (error) console.error('[abandoned-checkout] could not record reminder status', error.message)
}

async function ensureUnsubscribeUrl(db: SupabaseClient, userId: string, baseUrl: string): Promise<string | null> {
  const existing = await db.from('marketing_preferences')
    .select('unsubscribe_token, opted_out_at')
    .eq('user_id', userId)
    .maybeSingle()
  if (existing.data?.opted_out_at) return null
  let token = existing.data?.unsubscribe_token as string | undefined
  if (!token) {
    token = randomBytes(24).toString('hex')
    const inserted = await db.from('marketing_preferences').insert({
      user_id: userId,
      unsubscribe_token: token,
    })
    if (inserted.error) {
      const again = await db.from('marketing_preferences')
        .select('unsubscribe_token, opted_out_at')
        .eq('user_id', userId)
        .maybeSingle()
      if (!again.data || again.data.opted_out_at) return null
      token = again.data.unsubscribe_token as string
    }
  }
  return `${baseUrl}/email/unsubscribe?token=${encodeURIComponent(token)}`
}

async function readInChunks<T>(
  ids: string[],
  run: (chunk: string[]) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
): Promise<ReadResult<T>> {
  if (ids.length === 0) return { rows: [], error: null }
  const rows: T[] = []
  for (let i = 0; i < ids.length; i += CHUNK) {
    const part = await readTable('lookup', run(ids.slice(i, i + CHUNK)))
    if (part.error) return { rows, error: part.error }
    rows.push(...part.rows)
  }
  return { rows, error: null }
}

function emptyResult(dryRun: boolean, aborted: boolean, reason: string, truncated = false): ReminderRunResult {
  return {
    dryRun,
    aborted,
    reason,
    truncated,
    considered: 0,
    wouldSend: 0,
    sent: 0,
    failed: 0,
    skippedNoEmail: 0,
    notConfigured: false,
    skipped: { stillOpen: 0, tooOld: 0, activeGrant: 0, paid: 0, optedOut: 0, alreadySent: 0 },
  }
}
