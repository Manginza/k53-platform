/**
 * lib/quiz-format.ts — K53 scoring and question order shared by the site and WhatsApp.
 *
 * Code 8 and Code 10 exam papers are the learner's test: 28 rules, 28 signs,
 * 8 controls, passed only when every section reaches 22, 23 and 6. Those marks
 * come from lib/k53/types.ts. A question with no stored section still uses the
 * old image rule (picture = signs, otherwise rules) so the app keeps working
 * before migration 31, and for any row that migration leaves null.
 *
 * The final test mixes in motorcycle-only questions the learner can skip.
 * It stays one combined score.
 */

import { MOCK_DRAW, PASS_MARK } from '@/lib/k53/types'

export type PaidSection = 'rules' | 'signs' | 'controls'

export const PAID_SECTION_ORDER: readonly PaidSection[] = ['rules', 'signs', 'controls']

/** Pass marks for one full exam paper. Not a single number any more. */
export const SPLIT_PASS_MARK: Record<PaidSection, number> = {
  rules: PASS_MARK['rules-of-the-road'],
  signs: PASS_MARK['road-signs'],
  controls: PASS_MARK['vehicle-controls'],
}

export const PAID_DRAW: Record<PaidSection, number> = {
  rules: MOCK_DRAW['rules-of-the-road'],
  signs: MOCK_DRAW['road-signs'],
  controls: MOCK_DRAW['vehicle-controls'],
}

export const SECTION_LABEL: Record<PaidSection, string> = {
  rules: 'Rules of the road',
  signs: 'Road signs, signals and markings',
  controls: 'Vehicle controls',
}

/** Keys stored on quiz_attempts.category_scores. */
export const SECTION_CATEGORY: Record<PaidSection, string> = {
  rules: 'Rules of the Road',
  signs: 'Road Signs & Markings',
  controls: 'Vehicle Controls',
}

export const STANDARD_PASS_PERCENT = 75

/**
 * Ids from this point are free-bank vehicle-control top-ups, not rows in
 * quiz_questions. They fit in a Postgres integer (WhatsApp stores question
 * ids as integer[]) and stay clear of real quiz_questions ids.
 */
export const FREE_CONTROL_ID_BASE = 1_000_000_000

export function isFreeControlId(id: number): boolean {
  return id >= FREE_CONTROL_ID_BASE && id < FREE_CONTROL_ID_BASE + 1_000_000
}

const MOTORCYCLE_TEST_C_QUESTIONS = new Set([25, 36, 38, 40, 41, 42, 43, 44, 49])

/** Numbered controls shown before the final test's motorcycle questions. */
export const MOTORCYCLE_CONTROLS = [
  ['1', 'Gear lever', 'Selects gears'],
  ['2', 'Clutch', 'Disengages the engine for gear changes'],
  ['3', 'Mirrors', 'Used to check traffic behind you'],
  ['4', 'Front brake', 'Controls speed and stops the motorcycle'],
  ['5', 'Accelerator', 'Increases or decreases speed'],
  ['6', 'Indicator', 'Signals your intention to turn'],
  ['7', 'Brake pedal', 'Controls speed with the rear brake'],
  ['8', 'Handlebars', 'Steer the motorcycle'],
] as const

/** Motorcycle-only questions identified from the manual's section labels. */
export function isMotorcycleQuestion(question: { question: string }): boolean {
  const match = question.question.match(/^Test ([ABC]).*Question (\d+)/)
  if (!match) return false
  const number = Number(match[2])
  return (match[1] === 'A' && number >= 10 && number <= 18)
    || (match[1] === 'C' && MOTORCYCLE_TEST_C_QUESTIONS.has(number))
}

/** Code 8 and Code 10 tests are exam papers. The final test is not. */
export function isOfficialPaper(courseCode: string | null | undefined): courseCode is 'code8' | 'code10' {
  return courseCode === 'code8' || courseCode === 'code10'
}

export function isSplitTest(courseCode: string | undefined, testNumber: number): boolean {
  return isOfficialPaper(courseCode) && Number.isInteger(testNumber) && testNumber >= 1
}

/**
 * Stored section when it is one of the three exam sections. Otherwise the
 * image rule: a picture is signs, and everything else is rules. Controls are
 * never guessed from the picture, because that is what mixed them into signs.
 */
export function resolvePaidSection(question: {
  section?: string | null
  image_url?: string | null
}): PaidSection {
  if (question.section === 'rules' || question.section === 'signs' || question.section === 'controls') {
    return question.section
  }
  return question.image_url ? 'signs' : 'rules'
}

/** Same buckets the learner-progress dashboard stores for a finished test. */
export function categoryFor(question: {
  question: string
  image_url: string | null
  image_ref?: string | null
  section?: string | null
}): string {
  if (question.section === 'rules' || question.section === 'signs' || question.section === 'controls') {
    return SECTION_CATEGORY[question.section]
  }
  const text = `${question.question} ${question.image_ref ?? ''}`.toLowerCase()
  if (text.includes('control') || text.includes('clutch') || text.includes('brake') || text.includes('motorcycle')) {
    return 'Vehicle Controls'
  }
  return question.image_url ? 'Road Signs & Markings' : 'Rules of the Road'
}

/** Rules (no picture) first on a legacy split test, matching the website. */
export function orderForTest<T extends { image_url: string | null; question: string }>(
  rows: T[],
  split: boolean,
  skipMotorcycle: boolean,
): T[] {
  const list = skipMotorcycle ? rows.filter(row => !isMotorcycleQuestion(row)) : rows.slice()
  if (!split) return list
  return [...list.filter(row => !row.image_url), ...list.filter(row => row.image_url)]
}

export interface SectionScore {
  correct: number
  total: number
  passMark: number
  passed: boolean
}

export interface GivenAnswer { q: number; ok: boolean }

export interface OfficialSections {
  rules: SectionScore
  signs: SectionScore
  controls: SectionScore
  correct: number
  total: number
  passed: boolean
  /** Sections that did not reach their own mark, in paper order. */
  failed: PaidSection[]
}

export function percentagePoints(correct: number, total: number): number {
  return total ? Math.round((correct / total) * 10000) / 100 : 0
}

export function sectionScores(
  questions: { id: number; section?: string | null; image_url?: string | null }[],
  answers: GivenAnswer[],
): OfficialSections {
  const correctIds = new Set(answers.filter(answer => answer.ok).map(answer => answer.q))
  const buckets: Record<PaidSection, { correct: number; total: number }> = {
    rules: { correct: 0, total: 0 },
    signs: { correct: 0, total: 0 },
    controls: { correct: 0, total: 0 },
  }
  for (const question of questions) {
    const section = resolvePaidSection(question)
    buckets[section].total += 1
    if (correctIds.has(question.id)) buckets[section].correct += 1
  }
  const toScore = (section: PaidSection): SectionScore => {
    const bucket = buckets[section]
    const passMark = SPLIT_PASS_MARK[section]
    return {
      correct: bucket.correct,
      total: bucket.total,
      passMark,
      passed: bucket.total === PAID_DRAW[section] && bucket.correct >= passMark,
    }
  }
  const rules = toScore('rules')
  const signs = toScore('signs')
  const controls = toScore('controls')
  const failed = PAID_SECTION_ORDER.filter(section => {
    const row = section === 'rules' ? rules : section === 'signs' ? signs : controls
    return !row.passed
  })
  const correct = rules.correct + signs.correct + controls.correct
  const total = rules.total + signs.total + controls.total
  return {
    rules,
    signs,
    controls,
    correct,
    total,
    passed: failed.length === 0,
    failed,
  }
}

/** True when the questions are one full 28/28/8 paper, however each section was chosen. */
export function isFullOfficialPaper(
  questions: { section?: string | null; image_url?: string | null }[],
): boolean {
  const counts: Record<PaidSection, number> = { rules: 0, signs: 0, controls: 0 }
  for (const question of questions) counts[resolvePaidSection(question)] += 1
  return PAID_SECTION_ORDER.every(section => counts[section] === PAID_DRAW[section])
}

export function scorePaper(
  questions: { id: number; section?: string | null; image_url?: string | null; correct_answer?: string }[],
  answers: Readonly<Record<number, string | undefined>>,
): OfficialSections {
  return sectionScores(
    questions,
    questions.map(question => ({
      q: question.id,
      ok: answers[question.id] != null && answers[question.id] === question.correct_answer,
    })),
  )
}

export function categoriesFromSections(
  sections: OfficialSections,
): Record<string, { correct: number; total: number; percentage: number }> {
  const categories: Record<string, { correct: number; total: number; percentage: number }> = {}
  for (const section of PAID_SECTION_ORDER) {
    const row = sections[section]
    categories[SECTION_CATEGORY[section]] = {
      correct: row.correct,
      total: row.total,
      percentage: row.total ? Math.round((row.correct / row.total) * 100) : 0,
    }
  }
  return categories
}

export function failedSectionLabels(sections: OfficialSections): string[] {
  return sections.failed.map(section => SECTION_LABEL[section])
}
