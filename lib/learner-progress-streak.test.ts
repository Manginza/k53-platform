import { describe, expect, it } from 'vitest'
import { practiceStreak, readinessLevel } from './learner-progress'

// A fixed "now" in SAST terms: 2027-01-02 10:00 SAST == 2027-01-02T08:00:00Z
const NOW = new Date('2027-01-02T08:00:00Z')
const at = (day: string, time = 'T12:00:00+02:00') => ({ completed_at: `${day}${time}` })

describe('readinessLevel', () => {
  it('bands the percentage into friendly labels', () => {
    expect(readinessLevel(0).label).toBe('Getting started')
    expect(readinessLevel(29).label).toBe('Getting started')
    expect(readinessLevel(30).label).toBe('Building up')
    expect(readinessLevel(59).label).toBe('Building up')
    expect(readinessLevel(60).label).toBe('Nearly there')
    expect(readinessLevel(84).label).toBe('Nearly there')
    expect(readinessLevel(85).label).toBe('Exam ready')
    expect(readinessLevel(100).label).toBe('Exam ready')
  })
})

describe('practiceStreak', () => {
  it('returns zero for no activity', () => {
    expect(practiceStreak([], NOW)).toEqual({ current: 0, best: 0, activeToday: false })
    expect(practiceStreak([{ completed_at: null }], NOW)).toEqual({ current: 0, best: 0, activeToday: false })
  })

  it('counts consecutive days ending today and flags activeToday', () => {
    const s = practiceStreak([at('2026-12-31'), at('2027-01-01'), at('2027-01-02')], NOW)
    expect(s).toEqual({ current: 3, best: 3, activeToday: true })
  })

  it('keeps the streak alive when the last activity was yesterday', () => {
    const s = practiceStreak([at('2026-12-31'), at('2027-01-01')], NOW)
    expect(s.current).toBe(2)
    expect(s.activeToday).toBe(false)
  })

  it('breaks the current streak when the last activity is older than yesterday', () => {
    const s = practiceStreak([at('2026-12-29'), at('2026-12-30')], NOW)
    expect(s.current).toBe(0)
    expect(s.best).toBe(2)
  })

  it('dedupes multiple attempts on the same day and reports the best run', () => {
    const s = practiceStreak(
      [at('2026-12-20'), at('2026-12-21'), at('2026-12-22'), at('2027-01-02'), at('2027-01-02', 'T19:00:00+02:00')],
      NOW,
    )
    expect(s.best).toBe(3)
    expect(s.current).toBe(1)
    expect(s.activeToday).toBe(true)
  })

  it('buckets by SAST day, not UTC', () => {
    // 2027-01-02T00:30:00+02:00 == 2027-01-01T22:30Z; must count as Jan 2 (SAST)
    const s = practiceStreak([at('2027-01-01'), at('2027-01-02', 'T00:30:00+02:00')], NOW)
    expect(s.current).toBe(2)
    expect(s.activeToday).toBe(true)
  })
})
