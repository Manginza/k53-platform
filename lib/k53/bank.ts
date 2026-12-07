/**
 * Full free-mock bank.
 *
 * The published study list in lib/k53-sample-questions.ts stays a fixed,
 * crawlable set (stable ids and order). This bank adds that list to the
 * original questions and is what the free mock draws from. It is not written
 * to Supabase, so paid tests, progress and the WhatsApp bot are untouched.
 */
import { SAMPLE_SECTIONS } from '@/lib/k53-sample-questions'
import { CONTROLS_QUESTIONS } from './questions/controls'
import { RULES_QUESTIONS } from './questions/rules'
import { SIGNS_QUESTIONS } from './questions/signs'
import type { PracticeQuestion, SectionId } from './types'

/** Numbered-diagram items in the published vehicle-controls list. */
const DIAGRAM_SOURCE_IDS = new Set([28, 29, 30, 32, 33, 34, 35, 36, 99, 122])

export function legacyFromSample(): PracticeQuestion[] {
  return SAMPLE_SECTIONS.flatMap(section =>
    section.questions.map(question => ({
      id: `legacy-${question.sourceId}`,
      section: section.id as SectionId,
      question: question.question,
      options: question.options,
      answer: question.answer,
      reason: question.reason,
      image: question.image,
      imageAlt: question.imageAlt,
      showDiagram: DIAGRAM_SOURCE_IDS.has(question.sourceId),
    })),
  )
}

export const PRACTICE_BANK: readonly PracticeQuestion[] = [
  ...legacyFromSample(),
  ...RULES_QUESTIONS,
  ...SIGNS_QUESTIONS,
  ...CONTROLS_QUESTIONS,
]

export const PRACTICE_BANK_COUNT = PRACTICE_BANK.length
