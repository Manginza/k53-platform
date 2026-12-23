/**
 * Shared types and the official light-motor-vehicle learner's test shape.
 *
 * Pass marks are the section marks (22/28, 23/28, 6/8). An overall percentage
 * is not how this test is marked. The 2012 manual prints "68" and percentages
 * that do not match its own table; the table totals 64.
 */

export type SectionId = 'rules-of-the-road' | 'road-signs' | 'vehicle-controls'
export type Letter = 'A' | 'B' | 'C'

export const LETTERS: readonly Letter[] = ['A', 'B', 'C']

/** Draw size for one full mock, in the order the paper is sat. */
export const MOCK_DRAW = {
  'rules-of-the-road': 28,
  'road-signs': 28,
  'vehicle-controls': 8,
} as const satisfies Record<SectionId, number>

/** Minimum correct answers to pass that section of a full mock. */
export const PASS_MARK = {
  'rules-of-the-road': 22,
  'road-signs': 23,
  'vehicle-controls': 6,
} as const satisfies Record<SectionId, number>

export const SECTION_TITLE: Record<SectionId, string> = {
  'rules-of-the-road': 'Rules of the road',
  'road-signs': 'Road signs, signals and markings',
  'vehicle-controls': 'Vehicle controls',
}

export const SECTION_ORDER: readonly SectionId[] = [
  'rules-of-the-road',
  'road-signs',
  'vehicle-controls',
]

export const MOCK_TOTAL = SECTION_ORDER.reduce((sum, section) => sum + MOCK_DRAW[section], 0)

/**
 * One free set, in the same proportion as the 28/28/8 paper (12 + 12 + 4 = 28).
 * Official section pass marks are not applied to this shorter set. The free
 * unlock screen uses an overall 80% mark instead (23/28).
 */
export const FREE_DRAW = {
  'rules-of-the-road': 12,
  'road-signs': 12,
  'vehicle-controls': 4,
} as const satisfies Record<SectionId, number>

export const FREE_TOTAL = SECTION_ORDER.reduce((sum, section) => sum + FREE_DRAW[section], 0)

/** Overall free-set target. 23/28 is the first whole-question score at or above 80%. */
export const FREE_PASS_PERCENT = 80
export const FREE_PASS_MARK = Math.ceil(FREE_TOTAL * FREE_PASS_PERCENT / 100)

export interface PracticeQuestion {
  /** Stable id. Published sample questions use `legacy-<sourceId>`. */
  id: string
  section: SectionId
  question: string
  options: Record<Letter, string>
  answer: Letter
  /** Why the keyed answer is the single best one. */
  reason: string
  image?: string
  imageAlt?: string
  /** Show the numbered light-vehicle controls diagram with this question. */
  showDiagram?: boolean
}
