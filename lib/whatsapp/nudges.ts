/**
 * lib/whatsapp/nudges.ts — which study reminder (if any) a learner should get.
 *
 * Pure: no database, no network, so the priority + cooldown rules are tested on
 * their own. The cron (/api/cron/nudges) gathers the signals and does the send.
 */

export type NudgeKind = 'access_expiring' | 'streak_break' | 'review_waiting' | 'quiet_after_free'

export interface NudgeSignals {
  /** Whether the learner currently has full access. */
  hasFullAccess: boolean
  /** Whole days until the access pass expires; null for lifetime or no pass. */
  accessExpiresInDays: number | null
  /** Current consecutive-day practice streak (practiceStreak.current). */
  currentStreak: number
  /** Whether they have already practised today. */
  practisedToday: boolean
  /** Whole days since the most recent completed attempt; null if never. */
  lastAttemptDaysAgo: number | null
  /** Outstanding wrong-answer review questions. */
  reviewCount: number
  /** Whether they have taken at least one test (the free test counts). */
  tookAnyTest: boolean
}

export interface NudgeContext {
  /** When the learner was last nudged (ISO), for cooldown. */
  lastNudgedAt?: string | null
  now?: Date
  /** Minimum days between reminders. Default 3. */
  cooldownDays?: number
}

const DAY_MS = 24 * 60 * 60 * 1000

/**
 * The single best reminder to send now, or null. Higher-priority reminders win
 * so a learner never gets more than one per run. A cooldown suppresses all of
 * them for a few days after the last send.
 */
export function selectNudge(signals: NudgeSignals, ctx: NudgeContext = {}): NudgeKind | null {
  const now = ctx.now ?? new Date()
  const cooldownDays = ctx.cooldownDays ?? 3
  if (ctx.lastNudgedAt) {
    const last = Date.parse(ctx.lastNudgedAt)
    if (!Number.isNaN(last) && now.getTime() - last < cooldownDays * DAY_MS) return null
  }

  const { hasFullAccess, accessExpiresInDays, currentStreak, practisedToday, lastAttemptDaysAgo, reviewCount, tookAnyTest } = signals
  const quiet = lastAttemptDaysAgo == null || lastAttemptDaysAgo >= 3

  // 1. Access expiring — most time-sensitive and revenue-relevant.
  if (hasFullAccess && accessExpiresInDays != null && accessExpiresInDays >= 0 && accessExpiresInDays <= 3) {
    return 'access_expiring'
  }
  // 2. Streak about to break — they practised yesterday, not yet today.
  if (currentStreak >= 2 && !practisedToday) {
    return 'streak_break'
  }
  // 3. Review items waiting — premium learner who has gone quiet with mistakes to clear.
  if (hasFullAccess && reviewCount >= 5 && quiet) {
    return 'review_waiting'
  }
  // 4. Went quiet after the free test without upgrading.
  if (!hasFullAccess && tookAnyTest && quiet) {
    return 'quiet_after_free'
  }
  return null
}

export interface NudgeMessage {
  kind: NudgeKind
  /** The single body line fed to the template's {{1}} parameter. */
  line: string
  /** Site-relative path for the template's URL button. */
  urlPath: string
  /** Plain-text equivalent (for logs / the 24h-window path, if ever used). */
  fallbackText: string
}

export function buildNudge(
  kind: NudgeKind,
  opts: { reviewCount?: number; streak?: number; expiresInDays?: number } = {},
): NudgeMessage {
  switch (kind) {
    case 'access_expiring': {
      const d = Math.max(0, opts.expiresInDays ?? 0)
      const when = d === 0 ? 'today' : d === 1 ? 'tomorrow' : `in ${d} days`
      return {
        kind,
        line: `Your full access ends ${when} — renew to keep practising without interruption.`,
        urlPath: '/pricing',
        fallbackText: `Your SK Driving full access ends ${when}. Renew: `,
      }
    }
    case 'streak_break': {
      const n = Math.max(2, opts.streak ?? 2)
      return {
        kind,
        line: `You're on a ${n}-day practice streak — do one quick test today to keep it alive.`,
        urlPath: '/courses',
        fallbackText: `You're on a ${n}-day streak! Practise today to keep it going: `,
      }
    }
    case 'review_waiting': {
      const n = Math.max(1, opts.reviewCount ?? 1)
      return {
        kind,
        line: `You have ${n} question${n === 1 ? '' : 's'} to review. A 5-minute review locks them in before your test.`,
        urlPath: '/review',
        fallbackText: `You have ${n} question${n === 1 ? '' : 's'} to review: `,
      }
    }
    case 'quiet_after_free':
    default:
      return {
        kind: 'quiet_after_free',
        line: `Ready for your next K53 test? Jump back in and keep your learner's licence prep moving.`,
        urlPath: '/courses',
        fallbackText: `Ready for your next K53 practice test? `,
      }
  }
}
