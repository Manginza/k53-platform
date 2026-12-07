/**
 * Load quiz_questions without requiring the section column.
 *
 * Migration 31 adds section. Until it has been run, PostgREST rejects a
 * select that names the column. The second select omits it, and
 * resolvePaidSection then uses the image rule.
 */

import type { SupabaseClient } from '@supabase/supabase-js'
import type { QuizQuestion } from '@/lib/types'

const WITH_SECTION = 'id, course_id, test_number, question, option_a, option_b, option_c, correct_answer, image_url, image_ref, section'
const WITHOUT_SECTION = 'id, course_id, test_number, question, option_a, option_b, option_c, correct_answer, image_url, image_ref'

export function missingSectionColumn(error: { message?: string; code?: string } | null | undefined): boolean {
  if (!error) return false
  const message = `${error.code ?? ''} ${error.message ?? ''}`
  if (error.code === '42703') return /section/i.test(message)
  return /section/i.test(message) && /does not exist|schema cache|could not find|unknown/i.test(message)
}

type Db = SupabaseClient

/**
 * Remember a missing column for this process. A new instance after migration
 * 31 tries the column again. Image inference covers the gap either way.
 */
let sectionSupported: boolean | null = null

export async function loadQuizQuestions(
  db: Db,
  courseId: number,
  testNumber?: number,
): Promise<{ questions: QuizQuestion[]; error: string | null }> {
  const run = (columns: string) => {
    let query = db.from('quiz_questions').select(columns).eq('course_id', courseId)
    if (testNumber != null) query = query.eq('test_number', testNumber)
    return query.order('id')
  }
  const first = await run(sectionSupported === false ? WITHOUT_SECTION : WITH_SECTION)
  if (sectionSupported !== false && first.error && missingSectionColumn(first.error)) {
    sectionSupported = false
    const second = await run(WITHOUT_SECTION)
    return { questions: (second.data ?? []) as unknown as QuizQuestion[], error: second.error?.message ?? null }
  }
  if (!first.error) sectionSupported = true
  return { questions: (first.data ?? []) as unknown as QuizQuestion[], error: first.error?.message ?? null }
}

export async function loadQuizQuestionsByIds(
  db: Db,
  ids: number[],
): Promise<{ questions: QuizQuestion[]; error: string | null }> {
  if (ids.length === 0) return { questions: [], error: null }
  const run = (columns: string) => db.from('quiz_questions').select(columns).in('id', ids)
  const first = await run(sectionSupported === false ? WITHOUT_SECTION : WITH_SECTION)
  if (sectionSupported !== false && first.error && missingSectionColumn(first.error)) {
    sectionSupported = false
    const second = await run(WITHOUT_SECTION)
    return { questions: (second.data ?? []) as unknown as QuizQuestion[], error: second.error?.message ?? null }
  }
  if (!first.error) sectionSupported = true
  return { questions: (first.data ?? []) as unknown as QuizQuestion[], error: first.error?.message ?? null }
}
