import type { SupabaseClient } from '@supabase/supabase-js'
import type { QuizQuestion } from '@/lib/types'

export interface AttemptRow { id: number; completed_at: string | null }
export interface AnswerRow { attempt_id: number; question_id: number; is_correct: boolean }

/**
 * Pure reduction: from the learner's attempts and per-question answers, return
 * the ids whose MOST RECENT answer was wrong. A question leaves the review list
 * as soon as the learner answers it correctly in any later test. On a tie
 * (same attempt timestamp) a correct answer wins, so cleared questions drop out.
 */
export function latestWrongQuestionIds(attempts: AttemptRow[], answers: AnswerRow[]): number[] {
  const completedAt = new Map<number, number>()
  for (const row of attempts) {
    completedAt.set(row.id, row.completed_at ? Date.parse(row.completed_at) : 0)
  }

  const latest = new Map<number, { at: number; correct: boolean }>()
  for (const row of answers) {
    const at = completedAt.get(row.attempt_id) ?? 0
    const current = latest.get(row.question_id)
    if (!current || at > current.at || (at === current.at && row.is_correct)) {
      latest.set(row.question_id, { at, correct: row.is_correct })
    }
  }

  const ids: number[] = []
  for (const [questionId, value] of Array.from(latest.entries())) {
    if (!value.correct) ids.push(questionId)
  }
  return ids
}

/**
 * Question ids whose most recent answer was wrong, built from the existing
 * `user_answers` table (lightweight spaced repetition — no new storage).
 */
export async function reviewQuestionIds(supabase: SupabaseClient, userId: string): Promise<number[]> {
  const { data: attempts } = await supabase
    .from('quiz_attempts')
    .select('id, completed_at')
    .eq('user_id', userId)
  if (!attempts || attempts.length === 0) return []

  const attemptIds = (attempts as AttemptRow[]).map(row => row.id)
  const { data: answers } = await supabase
    .from('user_answers')
    .select('attempt_id, question_id, is_correct')
    .in('attempt_id', attemptIds)
  if (!answers || answers.length === 0) return []

  return latestWrongQuestionIds(attempts as AttemptRow[], answers as AnswerRow[])
}

/** The full question rows for the learner's current review deck. */
export async function loadReviewDeck(supabase: SupabaseClient, userId: string): Promise<QuizQuestion[]> {
  const ids = await reviewQuestionIds(supabase, userId)
  if (ids.length === 0) return []
  const { data } = await supabase
    .from('quiz_questions')
    .select('id, course_id, test_number, question, option_a, option_b, option_c, correct_answer, image_url, image_ref, section, explanation')
    .in('id', ids)
  return (data as QuizQuestion[] | null) ?? []
}
