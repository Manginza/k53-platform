import { describe, expect, it } from 'vitest'
import { freeSetReady, freeSetShortfall, scoreAttempt, weakestSections } from './score'
import { FREE_PASS_MARK, FREE_TOTAL, MOCK_DRAW, PASS_MARK, type Letter, type SectionId } from './types'

function paper(): { section: SectionId; answer: Letter }[] {
  const rows: { section: SectionId; answer: Letter }[] = []
  for (const section of ['rules-of-the-road', 'road-signs', 'vehicle-controls'] as const) {
    for (let i = 0; i < MOCK_DRAW[section]; i++) rows.push({ section, answer: 'A' })
  }
  return rows
}

/** Mark the first `correct` questions in a section right, and the rest wrong. */
function answersFor(correctBySection: Record<SectionId, number>): Record<number, Letter> {
  const questions = paper()
  const seen: Record<SectionId, number> = {
    'rules-of-the-road': 0,
    'road-signs': 0,
    'vehicle-controls': 0,
  }
  const answers: Record<number, Letter> = {}
  questions.forEach((question, index) => {
    const n = seen[question.section]
    seen[question.section] = n + 1
    answers[index] = n < correctBySection[question.section] ? 'A' : 'B'
  })
  return answers
}

describe('scoreAttempt', () => {
  it('passes a full mock only when every section reaches its own mark', () => {
    const questions = paper()
    const passed = scoreAttempt(questions, answersFor({
      'rules-of-the-road': PASS_MARK['rules-of-the-road'],
      'road-signs': PASS_MARK['road-signs'],
      'vehicle-controls': PASS_MARK['vehicle-controls'],
    }))
    expect(passed.passed).toBe(true)
    expect(passed.sectionsPassed).toBe(3)
    expect(passed.correct).toBe(22 + 23 + 6)
    expect(passed.total).toBe(64)

    const rulesShort = scoreAttempt(questions, answersFor({
      'rules-of-the-road': 21,
      'road-signs': 28,
      'vehicle-controls': 8,
    }))
    expect(rulesShort.passed).toBe(false)
    expect(rulesShort.correct).toBe(57)
    expect(rulesShort.sections.find(section => section.section === 'rules-of-the-road')?.passed).toBe(false)

    const signsShort = scoreAttempt(questions, answersFor({
      'rules-of-the-road': 28,
      'road-signs': 22,
      'vehicle-controls': 8,
    }))
    expect(signsShort.passed).toBe(false)
    expect(signsShort.sections.find(section => section.section === 'road-signs')).toMatchObject({
      correct: 22,
      passMark: 23,
      passed: false,
    })

    const controlsShort = scoreAttempt(questions, answersFor({
      'rules-of-the-road': 28,
      'road-signs': 28,
      'vehicle-controls': 5,
    }))
    expect(controlsShort.passed).toBe(false)
    expect(controlsShort.sections.find(section => section.section === 'vehicle-controls')?.passed).toBe(false)
  })

  it('counts a missing answer, such as a timeout, as wrong', () => {
    const questions = paper()
    const score = scoreAttempt(questions, {})
    expect(score.correct).toBe(0)
    expect(score.passed).toBe(false)
    expect(score.sections.every(section => section.passed === false)).toBe(true)
  })

  it('names every section tied for the lowest rate', () => {
    const questions = paper()
    const tied = weakestSections(scoreAttempt(questions, answersFor({
      'rules-of-the-road': 14,
      'road-signs': 14,
      'vehicle-controls': 8,
    })))
    expect(tied.map(section => section.section).sort()).toEqual(['road-signs', 'rules-of-the-road'])

    const controls = weakestSections(scoreAttempt(questions, answersFor({
      'rules-of-the-road': 28,
      'road-signs': 28,
      'vehicle-controls': 0,
    })))
    expect(controls.map(section => section.section)).toEqual(['vehicle-controls'])
  })
})

describe('free set unlock mark', () => {
  it('treats 23/28 as 80%+ and 22/28 as still short', () => {
    expect(FREE_TOTAL).toBe(28)
    expect(FREE_PASS_MARK).toBe(23)
    expect(freeSetReady(22)).toBe(false)
    expect(freeSetReady(23)).toBe(true)
    expect(freeSetReady(28)).toBe(true)
    expect(freeSetShortfall(20)).toBe(3)
    expect(freeSetShortfall(23)).toBe(0)
  })
})
