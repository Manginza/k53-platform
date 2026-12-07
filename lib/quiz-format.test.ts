import { describe, expect, it } from 'vitest'
import {
  PAID_DRAW,
  SPLIT_PASS_MARK,
  categoryFor,
  isFullOfficialPaper,
  isMotorcycleQuestion,
  isSplitTest,
  orderForTest,
  percentagePoints,
  resolvePaidSection,
  scorePaper,
  sectionScores,
  type PaidSection,
} from './quiz-format'

describe('isMotorcycleQuestion', () => {
  it('matches the motorcycle ranges from the manual', () => {
    expect(isMotorcycleQuestion({ question: 'Test A · Question 10' })).toBe(true)
    expect(isMotorcycleQuestion({ question: 'Test A · Question 18' })).toBe(true)
    expect(isMotorcycleQuestion({ question: 'Test A · Question 9' })).toBe(false)
    expect(isMotorcycleQuestion({ question: 'Test C · Question 25' })).toBe(true)
    expect(isMotorcycleQuestion({ question: 'Test C · Question 24' })).toBe(false)
    expect(isMotorcycleQuestion({ question: 'Test B · Question 12' })).toBe(false)
    expect(isMotorcycleQuestion({ question: 'When may you overtake?' })).toBe(false)
  })
})

describe('orderForTest', () => {
  const rows = [
    { id: 1, question: 'Sign', image_url: '/a.png' },
    { id: 2, question: 'Rule', image_url: null },
    { id: 3, question: 'Test A · Question 10', image_url: null },
  ]

  it('puts rules before signs on a split test', () => {
    expect(orderForTest(rows, true, false).map(row => row.id)).toEqual([2, 3, 1])
  })

  it('drops motorcycle questions when asked', () => {
    expect(orderForTest(rows, false, true).map(row => row.id)).toEqual([1, 2])
  })

  it('treats every Code 8 and Code 10 test as an exam paper', () => {
    expect(isSplitTest('code8', 1)).toBe(true)
    expect(isSplitTest('code8', 2)).toBe(true)
    expect(isSplitTest('code10', 4)).toBe(true)
    expect(isSplitTest('final-k53', 1)).toBe(false)
    expect(isSplitTest('code8', 0)).toBe(false)
  })
})

function fullPaper(correctBySection: Record<PaidSection, number>) {
  const questions: { id: number; section: PaidSection; image_url: string | null; correct_answer: 'A' }[] = []
  const answers: Record<number, 'A' | 'B'> = {}
  let id = 1
  for (const section of ['rules', 'signs', 'controls'] as const) {
    for (let index = 0; index < PAID_DRAW[section]; index++) {
      questions.push({ id, section, image_url: section === 'rules' ? null : '/x.png', correct_answer: 'A' })
      answers[id] = index < correctBySection[section] ? 'A' : 'B'
      id += 1
    }
  }
  return scorePaper(questions, answers)
}

describe('section scores', () => {
  it('uses the image rule when section is absent or null', () => {
    expect(resolvePaidSection({ section: null, image_url: '/a.png' })).toBe('signs')
    expect(resolvePaidSection({ image_url: null })).toBe('rules')
    expect(resolvePaidSection({ section: 'controls', image_url: '/diagram.png' })).toBe('controls')
    const scores = sectionScores(
      [
        { id: 1, image_url: null, section: null },
        { id: 2, image_url: '/sign.png' },
      ],
      [{ q: 1, ok: true }, { q: 2, ok: false }],
    )
    expect(scores.rules).toMatchObject({ correct: 1, total: 1, passMark: 22, passed: false })
    expect(scores.signs).toMatchObject({ correct: 0, total: 1, passMark: 23 })
    expect(scores.controls.total).toBe(0)
    expect(scores.passed).toBe(false)
    expect(isFullOfficialPaper([
      { section: null, image_url: null },
      { section: null, image_url: '/a.png' },
    ])).toBe(false)
  })

  it('passes only at 22, 23 and 6, with no percentage rounding', () => {
    expect(SPLIT_PASS_MARK).toEqual({ rules: 22, signs: 23, controls: 6 })
    const passed = fullPaper({ rules: 22, signs: 23, controls: 6 })
    expect(passed.passed).toBe(true)
    expect(passed.failed).toEqual([])
    expect(passed.correct).toBe(51)
    expect(passed.total).toBe(64)

    const signsShort = fullPaper({ rules: 28, signs: 22, controls: 8 })
    expect(signsShort.passed).toBe(false)
    expect(signsShort.failed).toEqual(['signs'])
    expect(signsShort.correct).toBe(58)
    expect(percentagePoints(signsShort.correct, signsShort.total)).toBe(90.63)

    const rulesShort = fullPaper({ rules: 21, signs: 28, controls: 8 })
    expect(rulesShort.passed).toBe(false)
    expect(rulesShort.failed).toEqual(['rules'])

    const controlsShort = fullPaper({ rules: 28, signs: 28, controls: 5 })
    expect(controlsShort.passed).toBe(false)
    expect(controlsShort.failed).toEqual(['controls'])

    // The old Code 10 Test 1 trap: 47/63 is 74.6%, which used to display as a pass.
    expect(percentagePoints(47, 63)).toBe(74.6)
    expect(Math.round(47 / 63 * 100)).toBe(75)
  })

  it('lets a stored section override the picture and the keyword guess', () => {
    expect(categoryFor({ question: 'What does this sign mean?', image_url: '/a.png', image_ref: null })).toBe('Road Signs & Markings')
    expect(categoryFor({ question: 'The clutch is used to…', image_url: null, image_ref: null })).toBe('Vehicle Controls')
    expect(categoryFor({ question: 'You must stop at a red light.', image_url: null, image_ref: null })).toBe('Rules of the Road')
    expect(categoryFor({
      question: 'The footbrake is used to stop.',
      image_url: '/diagram.png',
      section: 'rules',
    })).toBe('Rules of the Road')
    expect(categoryFor({
      question: 'Control number 5 is used to…',
      image_url: '/diagram.png',
      section: 'controls',
    })).toBe('Vehicle Controls')
  })
})
