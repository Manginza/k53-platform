/**
 * Load quiz_questions without requiring the newer columns.
 *
 * Migration 31 adds section. Migration 33 adds vehicle_code. Until each one
 * has been run, PostgREST rejects a select that names the missing column.
 * The next select drops that column. resolvePaidSection then uses the image
 * rule, and an Additional Quiz paper cannot be built until vehicle_code loads.
 */

import type { SupabaseClient } from '@supabase/supabase-js'
import type { QuizQuestion } from '@/lib/types'

const WITH_VEHICLE = 'id, course_id, test_number, question, option_a, option_b, option_c, correct_answer, image_url, image_ref, section, vehicle_code'
const WITH_SECTION = 'id, course_id, test_number, question, option_a, option_b, option_c, correct_answer, image_url, image_ref, section'
const WITHOUT_SECTION = 'id, course_id, test_number, question, option_a, option_b, option_c, correct_answer, image_url, image_ref'

export function missingColumn(
  error: { message?: string; code?: string } | null | undefined,
  column: string,
): boolean {
  if (!error) return false
  const message = `${error.code ?? ''} ${error.message ?? ''}`
  const namesColumn = new RegExp(`\\b${column}\\b`, 'i').test(message)
  if (!namesColumn) return false
  if (error.code === '42703') return true
  return /does not exist|schema cache|could not find|unknown/i.test(message)
}

export function missingSectionColumn(error: { message?: string; code?: string } | null | undefined): boolean {
  return missingColumn(error, 'section')
}

type Db = SupabaseClient
type DbError = { message?: string; code?: string } | null

/**
 * Remember a missing column for this process. A new instance after the
 * migration tries the column again.
 */
let sectionSupported: boolean | null = null
let vehicleSupported: boolean | null = null

function selectColumns(): string {
  if (sectionSupported === false) return WITHOUT_SECTION
  if (vehicleSupported === false) return WITH_SECTION
  return WITH_VEHICLE
}

async function selectQuestions(
  run: (columns: string) => PromiseLike<{ data: unknown; error: DbError }>,
): Promise<{ questions: QuizQuestion[]; error: string | null }> {
  let columns = selectColumns()
  let result = await run(columns)
  if (result.error && columns === WITH_VEHICLE && missingColumn(result.error, 'vehicle_code')) {
    vehicleSupported = false
    columns = selectColumns()
    result = await run(columns)
  }
  if (result.error && columns !== WITHOUT_SECTION && missingSectionColumn(result.error)) {
    sectionSupported = false
    vehicleSupported = false
    result = await run(WITHOUT_SECTION)
  }
  if (!result.error) {
    if (columns === WITH_VEHICLE) vehicleSupported = true
    if (columns !== WITHOUT_SECTION) sectionSupported = true
  }
  return { questions: (result.data ?? []) as QuizQuestion[], error: result.error?.message ?? null }
}

export async function loadQuizQuestions(
  db: Db,
  courseId: number,
  testNumber?: number,
): Promise<{ questions: QuizQuestion[]; error: string | null }> {
  return selectQuestions(columns => {
    let query = db.from('quiz_questions').select(columns).eq('course_id', courseId)
    if (testNumber != null) query = query.eq('test_number', testNumber)
    return query.order('id')
  })
}

export async function loadQuizQuestionsByIds(
  db: Db,
  ids: number[],
): Promise<{ questions: QuizQuestion[]; error: string | null }> {
  if (ids.length === 0) return { questions: [], error: null }
  return selectQuestions(columns => db.from('quiz_questions').select(columns).in('id', ids))
}
