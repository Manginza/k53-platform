import { describe, expect, it } from 'vitest'
import { PRACTICE_BANK } from './bank'
import { createMock, mulberry32, shuffleOptions } from './randomise'
import { FREE_DRAW, FREE_TOTAL, MOCK_DRAW, MOCK_TOTAL, SECTION_ORDER } from './types'

describe('createMock', () => {
  it('draws the official 28 / 28 / 8 paper and no question twice', () => {
    const paper = createMock(PRACTICE_BANK, mulberry32(7))
    expect(paper).toHaveLength(MOCK_TOTAL)
    expect(new Set(paper.map(question => question.id)).size).toBe(MOCK_TOTAL)
    for (const section of SECTION_ORDER) {
      const rows = paper.filter(question => question.section === section)
      expect(rows).toHaveLength(MOCK_DRAW[section])
      expect(rows.filter(question => question.firstOfSection)).toHaveLength(1)
    }
    expect(paper.map(question => question.section)).toEqual([
      ...Array(28).fill('rules-of-the-road'),
      ...Array(28).fill('road-signs'),
      ...Array(8).fill('vehicle-controls'),
    ])
  })

  it('draws the free 21 / 20 / 6 set from the same bank', () => {
    const paper = createMock(PRACTICE_BANK, mulberry32(3), FREE_DRAW)
    expect(paper).toHaveLength(FREE_TOTAL)
    expect(FREE_TOTAL).toBe(47)
    expect(paper.filter(q => q.section === 'rules-of-the-road')).toHaveLength(21)
    expect(paper.filter(q => q.section === 'road-signs')).toHaveLength(20)
    expect(paper.filter(q => q.section === 'vehicle-controls')).toHaveLength(6)
    expect(new Set(paper.map(q => q.id)).size).toBe(47)
  })

  it('is stable for a seed and changes when the seed changes', () => {
    const first = createMock(PRACTICE_BANK, mulberry32(4)).map(question => `${question.id}:${question.answer}`)
    const again = createMock(PRACTICE_BANK, mulberry32(4)).map(question => `${question.id}:${question.answer}`)
    const other = createMock(PRACTICE_BANK, mulberry32(5)).map(question => `${question.id}:${question.answer}`)
    expect(again).toEqual(first)
    expect(other).not.toEqual(first)
  })

  it('does not mutate the stored question or its canonical answer', () => {
    const before = PRACTICE_BANK.map(question => `${question.id}|${question.answer}|${question.options.A}|${question.options.B}|${question.options.C}`)
    createMock(PRACTICE_BANK, mulberry32(9))
    const after = PRACTICE_BANK.map(question => `${question.id}|${question.answer}|${question.options.A}|${question.options.B}|${question.options.C}`)
    expect(after).toEqual(before)
  })
})

describe('shuffleOptions', () => {
  it('keeps the correct text attached to the new answer letter', () => {
    for (const question of PRACTICE_BANK) {
      const shuffled = shuffleOptions(question, mulberry32(question.id.length + 3))
      expect(shuffled.options[shuffled.answer]).toBe(question.options[question.answer])
      expect(Object.values(shuffled.options).sort()).toEqual(Object.values(question.options).sort())
    }
  })

  it('keeps combination options coherent when their order changes', () => {
    const question = PRACTICE_BANK.find(item => item.options.A.includes('(i)') || item.question.includes('(i)'))
    expect(question).toBeTruthy()
    const seen = new Set<string>()
    for (let seed = 1; seed <= 30; seed++) {
      const shuffled = shuffleOptions(question!, mulberry32(seed))
      expect(shuffled.options[shuffled.answer]).toBe(question!.options[question!.answer])
      seen.add(`${shuffled.options.A}|${shuffled.options.B}|${shuffled.options.C}`)
    }
    expect(seen.size).toBeGreaterThan(1)
  })
})
