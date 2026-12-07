/**
 * Pure mock builder. Call it from a click handler (or a test), never during
 * render, so the server HTML and the first client render stay identical.
 *
 * Option order is shuffled with the answer letter. Combination options such
 * as "Only (i)" / "(ii) and (iii)" / "All of these" move as whole texts, so
 * the roman numerals in the stem still match the option that moved.
 */
import {
  LETTERS,
  MOCK_DRAW,
  SECTION_ORDER,
  SECTION_TITLE,
  type Letter,
  type PracticeQuestion,
  type SectionId,
} from './types'

export type Rng = () => number

export interface AttemptQuestion {
  id: string
  section: SectionId
  sectionTitle: string
  question: string
  options: Record<Letter, string>
  answer: Letter
  reason: string
  image?: string
  imageAlt?: string
  showDiagram: boolean
  firstOfSection: boolean
}

export function shuffle<T>(items: readonly T[], rng: Rng): T[] {
  const copy = items.slice()
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    const swap = copy[i]
    copy[i] = copy[j]
    copy[j] = swap
  }
  return copy
}

/** Deterministic generator for tests. Not used for live attempts. */
export function mulberry32(seed: number): Rng {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6D2B79F5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function shuffleOptions(
  question: Pick<PracticeQuestion, 'options' | 'answer'>,
  rng: Rng,
): { options: Record<Letter, string>; answer: Letter } {
  const order = shuffle(LETTERS, rng)
  const options: Record<Letter, string> = {
    A: question.options[order[0]],
    B: question.options[order[1]],
    C: question.options[order[2]],
  }
  const answer = LETTERS[order.indexOf(question.answer)]
  return { options, answer }
}

/**
 * Draw one paper. Defaults to the full 28/28/8 mock. Pass FREE_DRAW for the
 * one-time 47-question set. Options are shuffled either way.
 */
export function createMock(
  bank: readonly PracticeQuestion[],
  rng: Rng,
  draw: Readonly<Record<SectionId, number>> = MOCK_DRAW,
): AttemptQuestion[] {
  const pools = new Map<SectionId, PracticeQuestion[]>()
  for (const section of SECTION_ORDER) pools.set(section, [])
  for (const question of bank) {
    const pool = pools.get(question.section)
    if (!pool) throw new Error(`Unknown section on ${question.id}`)
    pool.push(question)
  }

  const attempt: AttemptQuestion[] = []
  for (const section of SECTION_ORDER) {
    const pool = pools.get(section) ?? []
    const need = draw[section]
    if (pool.length < need) {
      throw new Error(`Not enough ${section} questions to draw a mock (${pool.length} < ${need})`)
    }
    const picked = shuffle(pool, rng).slice(0, need)
    picked.forEach((question, index) => {
      const shuffled = shuffleOptions(question, rng)
      attempt.push({
        id: question.id,
        section,
        sectionTitle: SECTION_TITLE[section],
        question: question.question,
        options: shuffled.options,
        answer: shuffled.answer,
        reason: question.reason,
        image: question.image,
        imageAlt: question.imageAlt,
        showDiagram: question.showDiagram === true,
        firstOfSection: index === 0,
      })
    })
  }
  return attempt
}
