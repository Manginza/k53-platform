import { describe, expect, it } from 'vitest'
import { buildNudge, selectNudge, type NudgeSignals } from './nudges'

const NOW = new Date('2027-01-02T12:00:00Z')

const base: NudgeSignals = {
  hasFullAccess: true,
  accessExpiresInDays: null,
  currentStreak: 0,
  practisedToday: false,
  lastAttemptDaysAgo: 1,
  reviewCount: 0,
  tookAnyTest: true,
}

describe('selectNudge — priority', () => {
  it('returns null when nothing applies', () => {
    expect(selectNudge(base, { now: NOW })).toBeNull()
  })

  it('access expiring wins over everything', () => {
    const s: NudgeSignals = { ...base, accessExpiresInDays: 2, currentStreak: 5, practisedToday: false, reviewCount: 20, lastAttemptDaysAgo: 10 }
    expect(selectNudge(s, { now: NOW })).toBe('access_expiring')
  })

  it('does not fire access expiring when more than 3 days out', () => {
    expect(selectNudge({ ...base, accessExpiresInDays: 4 }, { now: NOW })).toBeNull()
  })

  it('streak break when a 2+ day streak has not practised today', () => {
    expect(selectNudge({ ...base, currentStreak: 3, practisedToday: false }, { now: NOW })).toBe('streak_break')
  })

  it('no streak break once they have practised today', () => {
    expect(selectNudge({ ...base, currentStreak: 3, practisedToday: true }, { now: NOW })).toBeNull()
  })

  it('review waiting for a quiet premium learner with 5+ to review', () => {
    const s: NudgeSignals = { ...base, reviewCount: 6, lastAttemptDaysAgo: 4, currentStreak: 0 }
    expect(selectNudge(s, { now: NOW })).toBe('review_waiting')
  })

  it('review waiting needs full access', () => {
    const s: NudgeSignals = { ...base, hasFullAccess: false, reviewCount: 6, lastAttemptDaysAgo: 4 }
    // falls through to quiet_after_free (non-premium, quiet, took a test)
    expect(selectNudge(s, { now: NOW })).toBe('quiet_after_free')
  })

  it('quiet after free for a non-premium learner who has gone quiet', () => {
    const s: NudgeSignals = { ...base, hasFullAccess: false, lastAttemptDaysAgo: 5, reviewCount: 0 }
    expect(selectNudge(s, { now: NOW })).toBe('quiet_after_free')
  })

  it('no quiet nudge if they have never taken a test', () => {
    const s: NudgeSignals = { ...base, hasFullAccess: false, tookAnyTest: false, lastAttemptDaysAgo: null }
    expect(selectNudge(s, { now: NOW })).toBeNull()
  })
})

describe('selectNudge — cooldown', () => {
  const firing: NudgeSignals = { ...base, currentStreak: 3, practisedToday: false }

  it('suppresses when nudged inside the cooldown window', () => {
    const lastNudgedAt = new Date(NOW.getTime() - 1 * 24 * 60 * 60 * 1000).toISOString()
    expect(selectNudge(firing, { now: NOW, lastNudgedAt })).toBeNull()
  })

  it('allows once the cooldown has passed', () => {
    const lastNudgedAt = new Date(NOW.getTime() - 4 * 24 * 60 * 60 * 1000).toISOString()
    expect(selectNudge(firing, { now: NOW, lastNudgedAt })).toBe('streak_break')
  })
})

describe('buildNudge', () => {
  it('builds an access-expiring message with a pricing link', () => {
    const m = buildNudge('access_expiring', { expiresInDays: 2 })
    expect(m.urlPath).toBe('/pricing')
    expect(m.line).toContain('in 2 days')
  })

  it('phrases today/tomorrow for access expiry', () => {
    expect(buildNudge('access_expiring', { expiresInDays: 0 }).line).toContain('today')
    expect(buildNudge('access_expiring', { expiresInDays: 1 }).line).toContain('tomorrow')
  })

  it('builds a streak message to /courses', () => {
    const m = buildNudge('streak_break', { streak: 4 })
    expect(m.urlPath).toBe('/courses')
    expect(m.line).toContain('4-day')
  })

  it('builds a review message to /review', () => {
    const m = buildNudge('review_waiting', { reviewCount: 7 })
    expect(m.urlPath).toBe('/review')
    expect(m.line).toContain('7 questions')
  })

  it('builds a quiet message to /courses', () => {
    expect(buildNudge('quiet_after_free').urlPath).toBe('/courses')
  })
})
