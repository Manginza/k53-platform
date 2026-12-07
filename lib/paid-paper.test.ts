import { readFileSync } from 'fs'
import { resolve } from 'path'
import { describe, expect, it } from 'vitest'
import { CONTROLS_QUESTIONS } from '@/lib/k53/questions/controls'
import { mulberry32 } from '@/lib/k53/randomise'
import {
  buildPaidPaper,
  freeControlApplies,
  isFreeControlId,
  normaliseStem,
  shuffleAnswerOptions,
  type PaidQuestion,
} from '@/lib/paid-paper'
import { gradeOfficialSubmission } from '@/lib/practice-result'
import { PAID_DRAW, scorePaper, type PaidSection } from '@/lib/quiz-format'
import type { Letter } from '@/lib/k53/types'

function question(id: number, section: PaidSection, image: string | null, stem: string): PaidQuestion {
  return {
    id,
    question: stem,
    option_a: 'Only (i)',
    option_b: '(ii) and (iii) only',
    option_c: 'All of these',
    correct_answer: 'B',
    image_url: image,
    section,
  }
}

function bank(counts: Record<PaidSection, number>, tagged = true): PaidQuestion[] {
  const rows: PaidQuestion[] = []
  let id = 1
  for (const section of ['rules', 'signs', 'controls'] as const) {
    for (let index = 0; index < counts[section]; index++) {
      const image = section === 'rules' ? null : `/${section}-${index}.png`
      rows.push(question(
        id,
        tagged ? section : (image ? 'signs' : 'rules'),
        image,
        `${section} stem ${index} for a distinct situation`,
      ))
      if (!tagged) rows[rows.length - 1].section = null
      id += 1
    }
  }
  return rows
}

describe('buildPaidPaper', () => {
  it('draws 28, 28 and 8 and does not repeat a question', () => {
    const paper = buildPaidPaper(bank({ rules: 40, signs: 40, controls: 12 }), 'code8', mulberry32(7))
    expect(paper.questions).toHaveLength(64)
    expect(paper.controlsTopUp).toBe(0)
    expect(new Set(paper.questions.map(item => item.id)).size).toBe(64)
    expect(paper.questions.map(item => item.section)).toEqual([
      ...Array(PAID_DRAW.rules).fill('rules'),
      ...Array(PAID_DRAW.signs).fill('signs'),
      ...Array(PAID_DRAW.controls).fill('controls'),
    ])
  })

  it('is stable for a seed, including when the pool arrives in another order', () => {
    const pool = bank({ rules: 35, signs: 36, controls: 10 })
    const first = buildPaidPaper(pool, 'code10', mulberry32(4)).questions.map(item => `${item.id}:${item.correct_answer}`)
    const again = buildPaidPaper([...pool].reverse(), 'code10', mulberry32(4)).questions.map(item => `${item.id}:${item.correct_answer}`)
    const other = buildPaidPaper(pool, 'code10', mulberry32(5)).questions.map(item => `${item.id}:${item.correct_answer}`)
    expect(again).toEqual(first)
    expect(other).not.toEqual(first)
  })

  it('does not mutate the stored options', () => {
    const pool = bank({ rules: 28, signs: 28, controls: 8 })
    const before = JSON.stringify(pool)
    buildPaidPaper(pool, 'code8', mulberry32(9))
    expect(JSON.stringify(pool)).toBe(before)
  })

  it('keeps combination options coherent', () => {
    const source = {
      option_a: 'Only (i)',
      option_b: '(ii) and (iii) only',
      option_c: 'All of these',
      correct_answer: 'B' as Letter,
    }
    const seen = new Set<string>()
    for (let seed = 1; seed <= 40; seed++) {
      const shuffled = shuffleAnswerOptions(source, mulberry32(seed))
      expect([shuffled.option_a, shuffled.option_b, shuffled.option_c].sort()).toEqual(
        ['(ii) and (iii) only', 'All of these', 'Only (i)'],
      )
      const texts = { A: shuffled.option_a, B: shuffled.option_b, C: shuffled.option_c }
      expect(texts[shuffled.correct_answer]).toBe('(ii) and (iii) only')
      seen.add(`${shuffled.option_a}|${shuffled.option_b}|${shuffled.option_c}`)
    }
    expect(seen.size).toBeGreaterThan(1)
    const blank = shuffleAnswerOptions(
      { option_a: 'True', option_b: 'False', option_c: '   ', correct_answer: 'A' },
      mulberry32(3),
    )
    expect(blank.option_c.trim()).toBe('')
    expect(['True', 'False']).toContain(blank.option_a)
  })

  it('drops a duplicate stem, then tops up controls to 8', () => {
    const pool = bank({ rules: 28, signs: 28, controls: 7 })
    const first = pool.find(item => item.section === 'controls')!
    pool.push({ ...first, id: 9000 })
    const paper = buildPaidPaper(pool, 'code8', mulberry32(11))
    const controls = paper.questions.filter(item => item.section === 'controls')
    expect(controls).toHaveLength(8)
    expect(paper.controlsTopUp).toBe(1)
    expect(new Set(controls.map(item => normaliseStem(item.question))).size).toBe(8)
    expect(controls.filter(item => isFreeControlId(item.id))).toHaveLength(1)
  })

  it('uses free-bank controls only for the shortfall, and only ones that fit the code', () => {
    for (const id of ['c028', 'c029', 'c030', 'c031', 'c032', 'c043']) {
      const item = CONTROLS_QUESTIONS.find(question => question.id === id)!
      expect(freeControlApplies('code8', item)).toBe(false)
      expect(freeControlApplies('code10', item)).toBe(false)
    }
    const lightDiagram = CONTROLS_QUESTIONS.filter(item => item.showDiagram)
    expect(lightDiagram.every(item => freeControlApplies('code8', item) || /motorcycle|handlebar/i.test(item.question))).toBe(true)
    expect(lightDiagram.filter(item => freeControlApplies('code10', item))).toHaveLength(0)
    expect(CONTROLS_QUESTIONS.filter(item => freeControlApplies('code10', item)).length).toBeGreaterThanOrEqual(8)
    expect(CONTROLS_QUESTIONS.filter(item => freeControlApplies('code8', item)).length).toBeGreaterThanOrEqual(8)

    const thin = bank({ rules: 30, signs: 30, controls: 3 })
    const paper = buildPaidPaper(thin, 'code8', mulberry32(6))
    expect(paper.controlsTopUp).toBe(5)
    const paidIds = thin.filter(item => item.section === 'controls').map(item => item.id)
    const drawn = paper.questions.filter(item => item.section === 'controls').map(item => item.id)
    expect(paidIds.every(id => drawn.includes(id))).toBe(true)

    const untagged = bank({ rules: 30, signs: 30, controls: 0 }, false)
    const beforeMigration = buildPaidPaper(untagged, 'code10', mulberry32(8))
    expect(beforeMigration.controlsTopUp).toBe(8)
    const borrowed = beforeMigration.questions.filter(item => item.section === 'controls')
    expect(borrowed.every(item => isFreeControlId(item.id))).toBe(true)
    expect(borrowed.every(item => !item.image_url)).toBe(true)
    expect(borrowed.every(item => !/motorcycle|handlebar|twist grip|light motor vehicle/i.test(item.question))).toBe(true)
  })

  it('marks the rebuilt paper the same way the results screen does', () => {
    const pool = bank({ rules: 32, signs: 32, controls: 9 })
    const seed = 21
    const built = buildPaidPaper(pool, 'code10', mulberry32(seed))
    const answers: Record<number, Letter> = {}
    const seen: Record<PaidSection, number> = { rules: 0, signs: 0, controls: 0 }
    const want: Record<PaidSection, number> = { rules: 22, signs: 22, controls: 6 }
    for (const item of built.questions) {
      const section = item.section as PaidSection
      answers[item.id] = seen[section] < want[section] ? item.correct_answer : 'A' === item.correct_answer ? 'B' : 'A'
      seen[section] += 1
    }
    const onScreen = scorePaper(built.questions, answers)
    const saved = gradeOfficialSubmission({
      courseCode: 'code10',
      pool,
      paperSeed: seed,
      questionIds: built.questions.map(item => item.id),
      answers,
    })
    expect(saved.ok).toBe(true)
    if (!saved.ok) return
    expect(saved.passed).toBe(onScreen.passed)
    expect(saved.passed).toBe(false)
    expect(saved.sections.failed).toEqual(['signs'])
    expect(saved.score).toBe(onScreen.correct)
    expect(saved.percentage).toBe(78.13)
    expect(gradeOfficialSubmission({
      courseCode: 'code10',
      pool,
      paperSeed: seed,
      questionIds: [...built.questions].reverse().map(item => item.id),
      answers,
    }).ok).toBe(false)
  })
})

describe('section migration', () => {
  it('adds a nullable section and backfills every audited id without naming a database', () => {
    const sql = readFileSync(resolve(process.cwd(), 'scripts/migrations/31_quiz_question_section.sql'), 'utf8')
    expect(sql).toContain('ADD COLUMN IF NOT EXISTS section text')
    expect(sql).toContain("CHECK (section IS NULL OR section IN ('rules', 'signs', 'controls'))")
    expect(sql.match(/::bigint/g)).toHaveLength(339)
    expect(sql).toContain('left(q.question, char_length(v.stem)) = v.stem')
    expect(sql).not.toMatch(/wzqgjzqylkbwyvzyzywu/)
  })
})
