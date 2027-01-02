/**
 * GET /api/cron/nudges — the scheduled WhatsApp study-reminder sweep.
 *
 * For every learner who has LINKED a WhatsApp number and OPTED IN, it works out
 * whether one reminder applies (streak about to break, review items waiting,
 * access expiring, or gone quiet after the free test), then sends it as a
 * pre-approved Meta template and records the send for cooldown.
 *
 * Dormant by design: it sends nothing unless the WhatsApp Cloud API is
 * configured AND WHATSAPP_NUDGE_TEMPLATE names an approved template. The
 * template's URL button must point at `${site}/{{1}}` so the path can be filled
 * per reminder (e.g. review, courses, pricing).
 *
 * Auth: Vercel Cron sends `Authorization: Bearer $CRON_SECRET`. The schedule
 * lives in vercel.json.
 */
import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase-admin'
import { userHasFullAccess } from '@/lib/access'
import { practiceStreak } from '@/lib/learner-progress'
import { reviewQuestionIds } from '@/lib/review-deck-server'
import { isWhatsAppConfigured, sendTemplate, setting } from '@/lib/whatsapp/api'
import { buildNudge, selectNudge, type NudgeSignals } from '@/lib/whatsapp/nudges'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

const DAY_MS = 24 * 60 * 60 * 1000
const MAX_PER_RUN = 300

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET
  if (!secret) {
    console.error('[cron/nudges] CRON_SECRET is not set — refusing to run.')
    return NextResponse.json({ error: 'Cron is not configured.' }, { status: 503 })
  }
  if (req.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorised.' }, { status: 401 })
  }

  const template = setting('WHATSAPP_NUDGE_TEMPLATE')
  const lang = setting('WHATSAPP_NUDGE_TEMPLATE_LANG') || 'en'
  if (!isWhatsAppConfigured() || !template) {
    // Not an error: the feature is simply not switched on yet.
    return NextResponse.json({ dormant: true, sent: 0, reason: template ? 'whatsapp_not_configured' : 'no_template' })
  }

  const db = createAdminClient()
  const now = new Date()

  const { data: recipients, error } = await db
    .from('wa_users')
    .select('wa_id, user_id, last_nudged_at')
    .eq('nudges_opt_in', true)
    .not('user_id', 'is', null)
    .limit(MAX_PER_RUN)
  if (error) {
    console.error('[cron/nudges] recipient query failed:', error.message)
    return NextResponse.json({ error: 'Could not load recipients.' }, { status: 500 })
  }

  let considered = 0
  let sent = 0
  const byKind: Record<string, number> = {}

  for (const r of recipients ?? []) {
    considered++
    const userId = r.user_id as string
    try {
      const signals = await gatherSignals(db, userId, now)
      const kind = selectNudge(signals, { lastNudgedAt: r.last_nudged_at, now })
      if (!kind) continue

      const message = buildNudge(kind, {
        reviewCount: signals.reviewCount,
        streak: signals.currentStreak,
        expiresInDays: signals.accessExpiresInDays ?? undefined,
      })
      const buttonParam = message.urlPath.replace(/^\//, '')
      const ok = await sendTemplate(r.wa_id, template, [message.line], buttonParam, lang)
      if (!ok) continue

      await db.from('wa_users')
        .update({ last_nudged_at: now.toISOString(), last_nudge_kind: kind })
        .eq('wa_id', r.wa_id)
      sent++
      byKind[kind] = (byKind[kind] ?? 0) + 1
    } catch (err) {
      console.error('[cron/nudges] recipient failed:', err instanceof Error ? err.message : err)
    }
  }

  return NextResponse.json({ dormant: false, considered, sent, byKind })
}

async function gatherSignals(db: ReturnType<typeof createAdminClient>, userId: string, now: Date): Promise<NudgeSignals> {
  const [full, grantRes, attemptsRes, reviewIds] = await Promise.all([
    userHasFullAccess(userId),
    db.from('access_grants').select('expires_at').eq('user_id', userId).maybeSingle(),
    db.from('quiz_attempts').select('completed_at').eq('user_id', userId),
    reviewQuestionIds(db, userId),
  ])

  const expiresAt = grantRes.data?.expires_at ?? null
  const accessExpiresInDays = expiresAt
    ? Math.ceil((Date.parse(expiresAt) - now.getTime()) / DAY_MS)
    : null

  const attempts = (attemptsRes.data ?? []) as { completed_at: string | null }[]
  const streak = practiceStreak(attempts, now)
  let lastAttemptMs = 0
  for (const a of attempts) {
    if (!a.completed_at) continue
    const t = Date.parse(a.completed_at)
    if (!Number.isNaN(t) && t > lastAttemptMs) lastAttemptMs = t
  }
  const lastAttemptDaysAgo = lastAttemptMs > 0 ? Math.floor((now.getTime() - lastAttemptMs) / DAY_MS) : null

  return {
    hasFullAccess: full,
    accessExpiresInDays,
    currentStreak: streak.current,
    practisedToday: streak.activeToday,
    lastAttemptDaysAgo,
    reviewCount: reviewIds.length,
    tookAnyTest: attempts.length > 0,
  }
}
