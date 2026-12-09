import { describe, expect, it } from 'vitest'
import { weakestTrialTests, type TrialTestResult } from './trial'

function test(partial: Partial<TrialTestResult> & Pick<TrialTestResult, 'testNumber'>): TrialTestResult {
  return { done: false, score: null, total: null, ...partial }
}

describe('weakestTrialTests', () => {
  it('returns finished tests tied for the lowest score and ignores unused tests', () => {
    const tests = [
      test({ testNumber: 1, done: true, score: 20, total: 30 }),
      test({ testNumber: 2, done: true, score: 10, total: 30 }),
      test({ testNumber: 3, done: false }),
    ]
    expect(weakestTrialTests(tests).map(row => row.testNumber)).toEqual([2])
  })

  it('treats a finished attempt with no recorded score as zero', () => {
    const tests = [
      test({ testNumber: 1, done: true, score: 15, total: 30 }),
      test({ testNumber: 2, done: true, score: null, total: null }),
    ]
    expect(weakestTrialTests(tests).map(row => row.testNumber)).toEqual([2])
  })

  it('returns nothing when no test is finished', () => {
    expect(weakestTrialTests([test({ testNumber: 1 })])).toEqual([])
  })
})
