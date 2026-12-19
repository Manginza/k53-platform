/**
 * The free 28-question practice set, remembered in localStorage.
 *
 * There is no account field for this, and this file does not write to
 * Supabase. A paid visitor (fullAccess) is not blocked by a stored free set.
 * Reading storage happens after mount, never during render.
 *
 * A finished set stays on the results screen: below 80% the learner can
 * retake, and 80%+ opens the unlock offer. Starting a retake replaces the
 * stored set with a new 28-question paper.
 */
import type { AttemptQuestion } from './randomise'
import { FREE_TOTAL } from './types'
import type { Letter, SectionId } from './types'

export const FREE_ALLOWANCE_KEY = 'sk_free_mock_v1'

export interface StoredFreeMock {
  v: 1
  status: 'in_progress' | 'used'
  questions: AttemptQuestion[]
  /** JSON object keys are strings. */
  answers: Record<string, Letter>
  current: number
}

export interface AllowanceStore {
  get(key: string): string | null
  set(key: string, value: string): void
}

export type FreeGate =
  | { kind: 'start'; mode: 'full' | 'free' }
  | { kind: 'resume'; stored: StoredFreeMock }
  | { kind: 'results'; stored: StoredFreeMock }

const LETTERS = new Set<Letter>(['A', 'B', 'C'])
const SECTIONS = new Set<SectionId>(['rules-of-the-road', 'road-signs', 'vehicle-controls'])

export function memoryStore(initial: Record<string, string> = {}): AllowanceStore {
  const data = { ...initial }
  return {
    get(key) { return Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null },
    set(key, value) { data[key] = value },
  }
}

/** Browser localStorage, or a no-op store when it is missing or blocked. */
export function browserStore(): AllowanceStore {
  return {
    get(key) {
      try { return globalThis.localStorage?.getItem(key) ?? null } catch { return null }
    },
    set(key, value) {
      try { globalThis.localStorage?.setItem(key, value) } catch { /* private mode */ }
    },
  }
}

function isQuestion(value: unknown): value is AttemptQuestion {
  if (!value || typeof value !== 'object') return false
  const q = value as AttemptQuestion
  return typeof q.id === 'string'
    && SECTIONS.has(q.section)
    && typeof q.question === 'string'
    && !!q.options
    && typeof q.options.A === 'string'
    && typeof q.options.B === 'string'
    && typeof q.options.C === 'string'
    && LETTERS.has(q.answer)
}

export function parseStoredFreeMock(raw: string | null): StoredFreeMock | null {
  if (!raw) return null
  try {
    const data = JSON.parse(raw) as StoredFreeMock
    if (!data || data.v !== 1) return null
    if (data.status !== 'in_progress' && data.status !== 'used') return null
    if (!Array.isArray(data.questions) || typeof data.current !== 'number') return null
    // A previous 47-question set, or any other length, is stale. Start the
    // current 28-question free test instead of scoring an old paper.
    if (data.questions.length !== FREE_TOTAL) return null
    if (!data.questions.every(isQuestion)) return null
    if (data.current < 0 || data.current > data.questions.length) return null
    return {
      v: 1,
      status: data.status,
      questions: data.questions,
      answers: data.answers && typeof data.answers === 'object' ? data.answers : {},
      current: data.current,
    }
  } catch {
    return null
  }
}

export function readAllowance(store: AllowanceStore): StoredFreeMock | null {
  return parseStoredFreeMock(store.get(FREE_ALLOWANCE_KEY))
}

export function writeAllowance(store: AllowanceStore, value: StoredFreeMock): void {
  store.set(FREE_ALLOWANCE_KEY, JSON.stringify(value))
}

/**
 * Paid access ignores the free allowance. Everyone else can resume an
 * unfinished 28-question set, or land on the last results so they can retake
 * (below 80%) or unlock (80%+).
 */
export function decideGate(fullAccess: boolean, stored: StoredFreeMock | null): FreeGate {
  if (fullAccess) return { kind: 'start', mode: 'full' }
  if (!stored) return { kind: 'start', mode: 'free' }
  if (stored.status === 'used' || stored.current >= stored.questions.length) {
    return { kind: 'results', stored: { ...stored, status: 'used' } }
  }
  return { kind: 'resume', stored }
}

export function toAnswerMap(answers: Record<string, Letter> | undefined): Record<number, Letter> {
  const map: Record<number, Letter> = {}
  if (!answers) return map
  for (const [key, letter] of Object.entries(answers)) {
    const index = Number(key)
    if (Number.isInteger(index) && LETTERS.has(letter)) map[index] = letter
  }
  return map
}
