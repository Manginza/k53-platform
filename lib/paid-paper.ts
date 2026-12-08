/**
 * lib/paid-paper.ts — one Code 8 or Code 10 exam paper.
 *
 * Every attempt draws 28 rules, 28 signs and 8 controls from that code's own
 * question pool, then shuffles each question's options. Combination options
 * such as "Only (i)" move as whole texts, so the roman numerals in the stem
 * still match the option that moved.
 *
 * Vehicle controls are thin in the paid bank (Code 8 has 16, one of them a
 * duplicate stem; Code 10 has 10). When a code still has fewer than 8
 * distinct controls after de-duplication — including before migration 31,
 * when controls cannot be told apart from signs — the gap is filled from the
 * free-bank controls in lib/k53/questions/controls.ts. See freeControlApplies.
 * A code that already has 8 or more controls does not borrow any.
 */

import { CONTROLS_DIAGRAM } from '@/lib/k53-sample-questions'
import { CONTROLS_QUESTIONS } from '@/lib/k53/questions/controls'
import { shuffle, type Rng } from '@/lib/k53/randomise'
import type { Letter, PracticeQuestion } from '@/lib/k53/types'
import type { VehicleCode } from '@/lib/additional-quiz'
import {
  FREE_CONTROL_ID_BASE,
  PAID_DRAW,
  isFreeControlId,
  resolvePaidSection,
  type PaidSection,
} from '@/lib/quiz-format'

export { isFreeControlId }

export interface PaidQuestion {
  id: number
  question: string
  option_a: string
  option_b: string
  option_c: string
  correct_answer: Letter
  image_url: string | null
  image_ref?: string | null
  section?: string | null
  /** NULL or omitted = shared. code1, code8 or code10 = that code's controls. */
  vehicle_code?: string | null
  course_id?: number
  test_number?: number
  explanation?: string | null
}

export class PaperShortfallError extends Error {
  constructor(public section: PaidSection, public have: number, public need: number) {
    super(`Not enough ${section} questions for an exam paper (${have} < ${need})`)
    this.name = 'PaperShortfallError'
  }
}

/**
 * Motorcycle controls do not belong on a Code 8 or Code 10 paper.
 * The free bank's numbered diagram is a light motor vehicle, so those items
 * are Code 8 only. Code 10 borrows only the questions that name the control
 * by its job, without that diagram and without "light motor vehicle".
 */
const MOTORCYCLE_CONTROL_IDS = new Set(['c028', 'c029', 'c030', 'c031', 'c032', 'c043'])

export function freeControlApplies(
  code: 'code8' | 'code10',
  question: { id: string; question: string; showDiagram?: boolean },
): boolean {
  if (MOTORCYCLE_CONTROL_IDS.has(question.id)) return false
  if (code === 'code8') return true
  if (question.showDiagram) return false
  if (/light motor vehicle/i.test(question.question)) return false
  return true
}

export function freeControlId(bankId: string): number {
  const n = Number(bankId.replace(/\D/g, ''))
  if (!Number.isInteger(n) || n <= 0 || n >= 1_000_000) {
    throw new Error(`Cannot map free-bank control ${bankId}`)
  }
  return FREE_CONTROL_ID_BASE + n
}

export function freeControlBankId(id: number): string | null {
  if (!isFreeControlId(id)) return null
  return `c${String(id - FREE_CONTROL_ID_BASE).padStart(3, '0')}`
}

/** Collapse a stem so two copies of the same question are drawn once. */
export function normaliseStem(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
}

function dedupe<T extends { id: number; question: string }>(rows: readonly T[]): T[] {
  const sorted = rows.slice().sort((a, b) => a.id - b.id)
  const seen = new Set<string>()
  const out: T[] = []
  for (const row of sorted) {
    const stem = normaliseStem(row.question)
    if (!stem || seen.has(stem)) continue
    seen.add(stem)
    out.push(row)
  }
  return out
}

function fromFreeBank(question: PracticeQuestion): PaidQuestion {
  return {
    id: freeControlId(question.id),
    question: question.question,
    option_a: question.options.A,
    option_b: question.options.B,
    option_c: question.options.C,
    correct_answer: question.answer,
    image_url: question.showDiagram ? CONTROLS_DIAGRAM.src : null,
    image_ref: question.showDiagram ? 'light-vehicle-controls' : null,
    section: 'controls',
    explanation: question.reason,
  }
}

export function freeControlById(id: number): PaidQuestion | null {
  const bankId = freeControlBankId(id)
  if (!bankId) return null
  const question = CONTROLS_QUESTIONS.find(item => item.id === bankId)
  return question ? fromFreeBank(question) : null
}

/**
 * Shuffle the options that have text. Blank options stay blank, so a
 * true/false question does not grow a third choice. The keyed text stays
 * attached to the new letter.
 */
export function shuffleAnswerOptions<T extends {
  option_a: string
  option_b: string
  option_c: string | null
  correct_answer: Letter
}>(question: T, rng: Rng): T {
  const letters: Letter[] = ['A', 'B', 'C']
  const texts: Record<Letter, string> = {
    A: question.option_a ?? '',
    B: question.option_b ?? '',
    C: question.option_c ?? '',
  }
  const present = letters.filter(letter => texts[letter].trim() !== '')
  if (present.length < 2) return { ...question }
  const order = shuffle(present, rng)
  const next: Record<Letter, string> = { A: '', B: '', C: '' }
  order.forEach((source, index) => {
    next[letters[index]] = texts[source]
  })
  const answerIndex = order.indexOf(question.correct_answer)
  return {
    ...question,
    option_a: next.A,
    option_b: next.B,
    option_c: next.C,
    correct_answer: answerIndex >= 0 ? letters[answerIndex] : question.correct_answer,
  }
}

export interface BuiltPaper {
  questions: PaidQuestion[]
  /** Free-bank controls added because this code had fewer than 8 of its own. */
  controlsTopUp: number
}

export function buildPaidPaper(
  pool: readonly PaidQuestion[],
  code: 'code8' | 'code10',
  rng: Rng,
): BuiltPaper {
  const tagged = pool.map(question => ({ ...question, section: resolvePaidSection(question) }))
  const grouped: Record<PaidSection, typeof tagged> = { rules: [], signs: [], controls: [] }
  for (const question of tagged) grouped[question.section].push(question)
  const rules = dedupe(grouped.rules)
  const signs = dedupe(grouped.signs)
  const paidControls = dedupe(grouped.controls)

  const paidStems = new Set(tagged.map(question => normaliseStem(question.question)))
  const eligibleTopUp = CONTROLS_QUESTIONS
    .filter(question => freeControlApplies(code, question))
    .map(fromFreeBank)
    .filter(question => !paidStems.has(normaliseStem(question.question)))

  const draw = (section: PaidSection, rows: PaidQuestion[]): PaidQuestion[] => {
    const need = PAID_DRAW[section]
    if (rows.length < need) throw new PaperShortfallError(section, rows.length, need)
    return shuffle(rows, rng).slice(0, need)
  }

  let controls: PaidQuestion[]
  let controlsTopUp = 0
  if (paidControls.length >= PAID_DRAW.controls) {
    controls = draw('controls', paidControls)
  } else {
    const needMore = PAID_DRAW.controls - paidControls.length
    if (eligibleTopUp.length < needMore) {
      throw new PaperShortfallError('controls', paidControls.length + eligibleTopUp.length, PAID_DRAW.controls)
    }
    const extra = shuffle(eligibleTopUp, rng).slice(0, needMore)
    controlsTopUp = extra.length
    controls = shuffle([...paidControls, ...extra], rng)
  }

  const picked = [
    ...draw('rules', rules),
    ...draw('signs', signs),
    ...controls,
  ]
  const questions = picked.map(question => shuffleAnswerOptions(question, rng))
  return { questions, controlsTopUp }
}

function isSharedQuestion(question: PaidQuestion): boolean {
  return question.vehicle_code == null || question.vehicle_code === ''
}

/**
 * One Additional Quiz paper: the shared rules and signs, plus that code's
 * own controls. Nothing is borrowed from the free bank. A controls row with
 * no vehicle code is left out, so a missing column cannot mix the codes.
 */
export function buildAdditionalPaper(
  pool: readonly PaidQuestion[],
  code: VehicleCode,
  rng: Rng,
): BuiltPaper {
  const tagged = pool.map(question => ({ ...question, section: resolvePaidSection(question) }))
  const rules = dedupe(tagged.filter(question => question.section === 'rules' && isSharedQuestion(question)))
  const signs = dedupe(tagged.filter(question => question.section === 'signs' && isSharedQuestion(question)))
  const controls = dedupe(tagged.filter(question => question.section === 'controls' && question.vehicle_code === code))

  const draw = (section: PaidSection, rows: PaidQuestion[]): PaidQuestion[] => {
    const need = PAID_DRAW[section]
    if (rows.length < need) throw new PaperShortfallError(section, rows.length, need)
    return shuffle(rows, rng).slice(0, need)
  }

  const picked = [
    ...draw('rules', rules),
    ...draw('signs', signs),
    ...draw('controls', controls),
  ]
  return {
    questions: picked.map(question => shuffleAnswerOptions(question, rng)),
    controlsTopUp: 0,
  }
}
