/**
 * Section scoring for a full light-motor-vehicle learner's mock.
 * You pass only when every section reaches its own mark.
 */
import {
  FREE_PASS_MARK,
  FREE_PASS_PERCENT,
  FREE_TOTAL,
  PASS_MARK,
  SECTION_ORDER,
  SECTION_TITLE,
  type Letter,
  type SectionId,
} from './types'

export interface SectionResult {
  section: SectionId
  title: string
  correct: number
  total: number
  passMark: number
  passed: boolean
}

export interface AttemptScore {
  sections: SectionResult[]
  correct: number
  total: number
  passed: boolean
  sectionsPassed: number
}

export function scoreAttempt(
  questions: readonly { section: SectionId; answer: Letter }[],
  answers: Readonly<Record<number, Letter | undefined>>,
): AttemptScore {
  const sections: SectionResult[] = SECTION_ORDER.map(section => {
    let total = 0
    let correct = 0
    questions.forEach((question, index) => {
      if (question.section !== section) return
      total += 1
      if (answers[index] === question.answer) correct += 1
    })
    const passMark = PASS_MARK[section]
    return {
      section,
      title: SECTION_TITLE[section],
      correct,
      total,
      passMark,
      passed: total > 0 && correct >= passMark,
    }
  })
  const correct = sections.reduce((sum, section) => sum + section.correct, 0)
  const total = sections.reduce((sum, section) => sum + section.total, 0)
  const sectionsPassed = sections.filter(section => section.passed).length
  return {
    sections,
    correct,
    total,
    passed: sectionsPassed === sections.length,
    sectionsPassed,
  }
}

/** True when a free 28-question set reaches the 80% unlock mark (23/28). */
export function freeSetReady(correct: number, total: number = FREE_TOTAL): boolean {
  if (total <= 0) return false
  if (total === FREE_TOTAL) return correct >= FREE_PASS_MARK
  return (correct / total) * 100 >= FREE_PASS_PERCENT
}

/** How many more correct answers are needed to reach the free 80% mark. */
export function freeSetShortfall(correct: number, total: number = FREE_TOTAL): number {
  const need = total === FREE_TOTAL ? FREE_PASS_MARK : Math.ceil(total * FREE_PASS_PERCENT / 100)
  return Math.max(0, need - correct)
}

/**
 * Sections tied for the lowest correct-answer rate. A free-set results
 * screen uses this to name what to study next. Empty when nothing was marked.
 */
export function weakestSections(score: AttemptScore): SectionResult[] {
  let worst: number | null = null
  for (const section of score.sections) {
    if (section.total <= 0) continue
    const rate = section.correct / section.total
    if (worst == null || rate < worst) worst = rate
  }
  if (worst == null) return []
  return score.sections.filter(section => section.total > 0 && section.correct / section.total === worst)
}
