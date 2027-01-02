import { describe, expect, it } from 'vitest'
import { latestWrongQuestionIds, type AttemptRow, type AnswerRow } from './review-deck-server'

const attempts: AttemptRow[] = [
  { id: 1, completed_at: '2026-12-01T10:00:00Z' },
  { id: 2, completed_at: '2026-12-10T10:00:00Z' },
  { id: 3, completed_at: '2026-12-10T10:00:00Z' }, // same timestamp as attempt 2
]

describe('latestWrongQuestionIds', () => {
  it('returns nothing with no data', () => {
    expect(latestWrongQuestionIds([], [])).toEqual([])
    expect(latestWrongQuestionIds(attempts, [])).toEqual([])
  })

  it('includes a question whose only answer was wrong', () => {
    const answers: AnswerRow[] = [{ attempt_id: 1, question_id: 100, is_correct: false }]
    expect(latestWrongQuestionIds(attempts, answers)).toEqual([100])
  })

  it('drops a question once a later attempt answered it correctly', () => {
    const answers: AnswerRow[] = [
      { attempt_id: 1, question_id: 100, is_correct: false },
      { attempt_id: 2, question_id: 100, is_correct: true },
    ]
    expect(latestWrongQuestionIds(attempts, answers)).toEqual([])
  })

  it('re-adds a question if the latest answer was wrong again', () => {
    const answers: AnswerRow[] = [
      { attempt_id: 1, question_id: 100, is_correct: true },
      { attempt_id: 2, question_id: 100, is_correct: false },
    ]
    expect(latestWrongQuestionIds(attempts, answers)).toEqual([100])
  })

  it('prefers a correct answer on a same-timestamp tie', () => {
    const answers: AnswerRow[] = [
      { attempt_id: 2, question_id: 100, is_correct: false },
      { attempt_id: 3, question_id: 100, is_correct: true },
    ]
    expect(latestWrongQuestionIds(attempts, answers)).toEqual([])
  })

  it('keeps only still-wrong questions across a mix', () => {
    const answers: AnswerRow[] = [
      { attempt_id: 1, question_id: 100, is_correct: false },
      { attempt_id: 2, question_id: 100, is_correct: true },  // cleared
      { attempt_id: 1, question_id: 200, is_correct: false },  // still wrong
      { attempt_id: 2, question_id: 300, is_correct: true },   // never wrong
    ]
    expect(latestWrongQuestionIds(attempts, answers).sort()).toEqual([200])
  })

  it('treats an answer on an unknown attempt as oldest (timestamp 0)', () => {
    const answers: AnswerRow[] = [
      { attempt_id: 999, question_id: 100, is_correct: true },
      { attempt_id: 1, question_id: 100, is_correct: false },
    ]
    expect(latestWrongQuestionIds(attempts, answers)).toEqual([100])
  })
})
