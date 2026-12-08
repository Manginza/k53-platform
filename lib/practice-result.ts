/**
 * Grade a submitted Code 8 or Code 10 exam paper.
 *
 * The browser sends the seed the page used. This rebuilds that same paper
 * from the course pool and marks the tapped letters against the shuffled
 * options. Pass or fail is the three section marks, never a rounded percentage.
 */

import type { VehicleCode } from '@/lib/additional-quiz'
import { mulberry32 } from '@/lib/k53/randomise'
import { buildAdditionalPaper, buildPaidPaper, isFreeControlId, type PaidQuestion } from '@/lib/paid-paper'
import {
  categoriesFromSections,
  isOfficialPaper,
  percentagePoints,
  scorePaper,
  type OfficialSections,
} from '@/lib/quiz-format'

export interface GradedRow {
  id: number
  selected: string | null
  isCorrect: boolean
  /** False for a free-bank top-up, which has no quiz_questions row to attach. */
  inBank: boolean
}

export interface GradedPaper {
  ok: true
  score: number
  total: number
  percentage: number
  passed: boolean
  sections: OfficialSections
  categories: Record<string, { correct: number; total: number; percentage: number }>
  rows: GradedRow[]
}

export interface RejectedPaper {
  ok: false
  error: string
}

export function gradeOfficialSubmission(input: {
  courseCode: string | null | undefined
  pool: readonly PaidQuestion[]
  paperSeed: number
  questionIds: number[]
  answers: Readonly<Record<number, string | undefined>>
}): GradedPaper | RejectedPaper {
  if (!isOfficialPaper(input.courseCode)) {
    return { ok: false, error: 'This test is not an exam paper.' }
  }
  if (!Number.isInteger(input.paperSeed) || input.paperSeed < 0) {
    return { ok: false, error: 'This exam paper could not be verified. Start the test again.' }
  }
  let built
  try {
    built = buildPaidPaper(input.pool, input.courseCode as 'code8' | 'code10', mulberry32(input.paperSeed))
  } catch {
    return { ok: false, error: 'This exam paper could not be built from the question bank.' }
  }
  const paper = built.questions
  const samePaper = input.questionIds.length === paper.length
    && input.questionIds.every((id, index) => id === paper[index].id)
  if (!samePaper) {
    return { ok: false, error: 'This exam paper could not be verified. Start the test again.' }
  }
  const sections = scorePaper(paper, input.answers)
  const rows = paper.map(question => {
    const selected = input.answers[question.id] ?? null
    return {
      id: question.id,
      selected,
      isCorrect: selected != null && selected === question.correct_answer,
      inBank: !isFreeControlId(question.id),
    }
  })
  return {
    ok: true,
    score: sections.correct,
    total: sections.total,
    percentage: percentagePoints(sections.correct, sections.total),
    passed: sections.passed,
    sections,
    categories: categoriesFromSections(sections),
    rows,
  }
}

/** Grade one Additional Quiz paper. The vehicle code picks the controls set. */
export function gradeAdditionalSubmission(input: {
  vehicleCode: VehicleCode
  pool: readonly PaidQuestion[]
  paperSeed: number
  questionIds: number[]
  answers: Readonly<Record<number, string | undefined>>
}): GradedPaper | RejectedPaper {
  if (!Number.isInteger(input.paperSeed) || input.paperSeed < 0) {
    return { ok: false, error: 'This exam paper could not be verified. Start the test again.' }
  }
  let built
  try {
    built = buildAdditionalPaper(input.pool, input.vehicleCode, mulberry32(input.paperSeed))
  } catch {
    return { ok: false, error: 'This exam paper could not be built from the question bank.' }
  }
  const paper = built.questions
  const samePaper = input.questionIds.length === paper.length
    && input.questionIds.every((id, index) => id === paper[index].id)
  if (!samePaper) {
    return { ok: false, error: 'This exam paper could not be verified. Start the test again.' }
  }
  const sections = scorePaper(paper, input.answers)
  const rows = paper.map(question => {
    const selected = input.answers[question.id] ?? null
    return {
      id: question.id,
      selected,
      isCorrect: selected != null && selected === question.correct_answer,
      inBank: !isFreeControlId(question.id),
    }
  })
  return {
    ok: true,
    score: sections.correct,
    total: sections.total,
    percentage: percentagePoints(sections.correct, sections.total),
    passed: sections.passed,
    sections,
    categories: categoriesFromSections(sections),
    rows,
  }
}
