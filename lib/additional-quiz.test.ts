import { readFileSync } from 'fs'
import { resolve } from 'path'
import { describe, expect, it } from 'vitest'
import {
  additionalQuizAttemptName,
  additionalQuizBankReady,
  canOpenAdditionalQuiz,
  resolveAdditionalQuizCode,
  showInSitemap,
  showOnCourseList,
  vehicleCodeFromTestNumber,
  type VehicleCode,
} from '@/lib/additional-quiz'
import { additionalQuizImageAlt } from '@/lib/additional-quiz-images'
import { mulberry32 } from '@/lib/k53/randomise'
import { buildAdditionalPaper, isFreeControlId, normaliseStem, PaperShortfallError, type PaidQuestion } from '@/lib/paid-paper'
import { gradeAdditionalSubmission } from '@/lib/practice-result'
import { isOfficialPaper, PAID_DRAW } from '@/lib/quiz-format'
import { isTrialCourse, isTrialTest } from '@/lib/trial'
import type { Letter } from '@/lib/k53/types'

function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  for (let index = 0; index < text.length; index++) {
    const char = text[index]
    if (quoted) {
      if (char === '"') {
        if (text[index + 1] === '"') {
          cell += '"'
          index += 1
        } else {
          quoted = false
        }
      } else {
        cell += char
      }
    } else if (char === '"') {
      quoted = true
    } else if (char === ',') {
      row.push(cell)
      cell = ''
    } else if (char === '\n') {
      row.push(cell)
      rows.push(row)
      row = []
      cell = ''
    } else if (char !== '\r') {
      cell += char
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell)
    rows.push(row)
  }
  const [header, ...body] = rows.filter(item => item.some(value => value.trim() !== ''))
  return body.map(cells => Object.fromEntries(header.map((key, index) => [key, cells[index] ?? ''])))
}

function bankFromCsv(): { rows: Record<string, string>[]; questions: PaidQuestion[] } {
  const text = readFileSync(resolve(process.cwd(), 'content/additional-quiz/questions.csv'), 'utf8')
  const rows = parseCsv(text)
  const questions = rows.map((row, index) => ({
    id: index + 1,
    question: row.question,
    option_a: row.option_a,
    option_b: row.option_b,
    option_c: row.option_c,
    correct_answer: row.correct as Letter,
    image_url: row.image_file ? `/images/additional-quiz/${row.image_file}` : null,
    image_ref: row.image_file || null,
    section: row.section,
    vehicle_code: row.course === 'all' ? null : row.course,
  }))
  return { rows, questions }
}

describe('Additional Quiz papers', () => {
  const { questions } = bankFromCsv()

  it('gives each code 28 rules, 28 signs and its own 8 controls, with no free-bank top-up', () => {
    for (const code of ['code8', 'code10', 'code1'] as const) {
      const paper = buildAdditionalPaper(questions, code, mulberry32(3))
      expect(paper.questions).toHaveLength(64)
      expect(paper.controlsTopUp).toBe(0)
      expect(paper.questions.filter(item => item.section === 'rules')).toHaveLength(PAID_DRAW.rules)
      expect(paper.questions.filter(item => item.section === 'signs')).toHaveLength(PAID_DRAW.signs)
      const controls = paper.questions.filter(item => item.section === 'controls')
      expect(controls).toHaveLength(PAID_DRAW.controls)
      expect(controls.every(item => item.vehicle_code === code)).toBe(true)
      expect(paper.questions.every(item => !isFreeControlId(item.id))).toBe(true)
      expect(new Set(paper.questions.map(item => normaliseStem(item.question))).size).toBe(64)
    }
  })

  it('keeps motorcycle controls out of the Code 8 and Code 10 papers', () => {
    const motorcycleStems = new Set(
      questions.filter(item => item.vehicle_code === 'code1').map(item => normaliseStem(item.question)),
    )
    expect(motorcycleStems.size).toBe(8)
    for (const code of ['code8', 'code10'] as const) {
      const paper = buildAdditionalPaper(questions, code, mulberry32(11))
      const stems = paper.questions.map(item => normaliseStem(item.question))
      expect(stems.some(stem => motorcycleStems.has(stem))).toBe(false)
      expect(paper.questions.some(item => /motorcycle diagram/i.test(item.question))).toBe(false)
    }
    const code1 = buildAdditionalPaper(questions, 'code1', mulberry32(11))
    expect(code1.questions.some(item => /motorcycle diagram/i.test(item.question))).toBe(true)
    expect(code1.questions.some(item => item.vehicle_code === 'code8' || item.vehicle_code === 'code10')).toBe(false)
  })

  it('does not top up a short controls set from the free bank or from another code', () => {
    const pool = questions.filter(item => item.vehicle_code !== 'code8')
    expect(() => buildAdditionalPaper(pool, 'code8', mulberry32(1))).toThrow(PaperShortfallError)
    const uncoded = questions.map(item => ({ ...item, vehicle_code: null }))
    expect(() => buildAdditionalPaper(uncoded, 'code1', mulberry32(2))).toThrow(PaperShortfallError)
  })

  it('rebuilds the same paper for the saved result', () => {
    const code: VehicleCode = 'code10'
    const seed = 19
    const built = buildAdditionalPaper(questions, code, mulberry32(seed))
    const answers: Record<number, Letter> = {}
    for (const item of built.questions) answers[item.id] = item.correct_answer
    const saved = gradeAdditionalSubmission({
      vehicleCode: code,
      pool: questions,
      paperSeed: seed,
      questionIds: built.questions.map(item => item.id),
      answers,
    })
    expect(saved.ok).toBe(true)
    if (!saved.ok) return
    expect(saved.passed).toBe(true)
    expect(saved.total).toBe(64)
    const swapped = gradeAdditionalSubmission({
      vehicleCode: 'code8',
      pool: questions,
      paperSeed: seed,
      questionIds: built.questions.map(item => item.id),
      answers,
    })
    expect(swapped.ok).toBe(false)
  })
})

describe('Additional Quiz gating', () => {
  it('stays locked for a logged-in learner and for a trial, and opens only with full access', () => {
    expect(canOpenAdditionalQuiz({ fullAccess: false, isLoggedIn: true, trialAvailable: true })).toBe(false)
    expect(canOpenAdditionalQuiz({ fullAccess: false, isLoggedIn: false, trialAvailable: false })).toBe(false)
    expect(canOpenAdditionalQuiz({ fullAccess: true, isLoggedIn: false })).toBe(true)
    expect(isTrialCourse('additional-quiz')).toBe(false)
    expect(isTrialTest('additional-quiz', 1)).toBe(false)
    expect(isOfficialPaper('additional-quiz')).toBe(false)
  })

  it('hides the bank from the course list and the sitemap, and hides the card until every set is present', () => {
    expect(showOnCourseList('additional-quiz')).toBe(false)
    expect(showOnCourseList('code8')).toBe(true)
    expect(showOnCourseList('code1')).toBe(true)
    expect(showOnCourseList('final-k53')).toBe(true)
    expect(showInSitemap('additional-quiz')).toBe(false)
    expect(showInSitemap('code1')).toBe(false)
    expect(showInSitemap(null)).toBe(false)
    expect(showInSitemap(undefined)).toBe(false)
    expect(showInSitemap('')).toBe(false)
    expect(showInSitemap('code8')).toBe(true)
    expect(showInSitemap('code10')).toBe(true)
    expect(showInSitemap('final-k53')).toBe(true)
    expect(additionalQuizBankReady(null)).toBe(false)
    expect(additionalQuizBankReady([{ section: 'rules', vehicle_code: null }])).toBe(false)
    const ready = [
      ...Array.from({ length: 28 }, () => ({ section: 'rules', vehicle_code: null })),
      ...Array.from({ length: 28 }, () => ({ section: 'signs', vehicle_code: null })),
      ...Array.from({ length: 8 }, () => ({ section: 'controls', vehicle_code: 'code8' })),
      ...Array.from({ length: 8 }, () => ({ section: 'controls', vehicle_code: 'code10' })),
      ...Array.from({ length: 8 }, () => ({ section: 'controls', vehicle_code: 'code1' })),
    ]
    expect(additionalQuizBankReady(ready)).toBe(true)
    expect(additionalQuizBankReady(ready.map(row => ({ ...row, vehicle_code: null })))).toBe(false)
  })

  it('names the saved attempt Additional Quiz with the licence code', () => {
    expect(additionalQuizAttemptName('code8')).toBe('Additional Quiz — Code 8')
    expect(additionalQuizAttemptName('code10')).toBe('Additional Quiz — Code 10, 11 & 14')
    expect(additionalQuizAttemptName('code1')).toBe('Additional Quiz — Code 1')
    expect(vehicleCodeFromTestNumber(8)).toBe('code8')
    expect(vehicleCodeFromTestNumber(10)).toBe('code10')
    expect(vehicleCodeFromTestNumber(1)).toBe('code1')
    expect(resolveAdditionalQuizCode({ code: 'code8', test: '8' })).toBe('code8')
    expect(resolveAdditionalQuizCode({ test: '10' })).toBe('code10')
    expect(resolveAdditionalQuizCode({})).toBeNull()
    expect(resolveAdditionalQuizCode({ code: 'code1', test: '8' })).toBeNull()
    expect(resolveAdditionalQuizCode({ code: 'final-k53' })).toBeNull()
  })
})

describe('Additional Quiz content', () => {
  const { rows } = bankFromCsv()

  it('has one correct option on every question and the checked signs and controls', () => {
    expect(rows).toHaveLength(80)
    expect(rows.filter(row => row.section === 'rules' && row.course === 'all')).toHaveLength(28)
    expect(rows.filter(row => row.section === 'signs' && row.course === 'all')).toHaveLength(28)
    expect(rows.filter(row => row.section === 'controls' && row.course === 'code8')).toHaveLength(8)
    expect(rows.filter(row => row.section === 'controls' && row.course === 'code10')).toHaveLength(8)
    expect(rows.filter(row => row.section === 'controls' && row.course === 'code1')).toHaveLength(8)
    for (const row of rows) {
      expect(['A', 'B', 'C']).toContain(row.correct)
      const options = [row.option_a, row.option_b, row.option_c]
      expect(new Set(options).size).toBe(3)
      expect(options.every(option => option.trim().length > 0)).toBe(true)
    }

    const goods = rows.find(row => row.image_file === 'R229-no-goods-vehicles.png')!
    const goodsAnswer = { A: goods.option_a, B: goods.option_b, C: goods.option_c }[goods.correct as Letter]
    expect(goodsAnswer).toBe('Goods vehicles')
    expect(goodsAnswer).not.toMatch(/3\s*500/)
    expect(goods.explanation).toMatch(/2\.4\.18/)
    expect(goods.explanation).toMatch(/R230/)
    expect(goods.reference).toMatch(/s2\.1\.7/)

    const pedestrian = rows.find(row => row.image_file === 'R5-pedestrian-priority.png')!
    const pedestrianAnswer = { A: pedestrian.option_a, B: pedestrian.option_b, C: pedestrian.option_c }[pedestrian.correct as Letter]
    expect(pedestrianAnswer).toMatch(/15 km\/h/)
    expect(pedestrian.reference).toMatch(/s2\.2\.7/)

    const residential = rows.find(row => row.image_file === 'R403-residential-area.png')!
    const residentialAnswer = { A: residential.option_a, B: residential.option_b, C: residential.option_c }[residential.correct as Letter]
    expect(residentialAnswer).toMatch(/30 km\/h/)
    expect(residential.reference).toMatch(/s2\.6\.3/)

    const code10 = rows.filter(row => row.course === 'code10')
    expect(code10.some(row => /side you are turning/.test(row.option_b) && row.correct === 'B')).toBe(true)
    expect(code10.some(row => row.correct === 'C' && /does not give enough vision/.test(row.option_c))).toBe(true)
    expect(code10.every(row => /K53 manual/.test(row.reference))).toBe(true)
  })

  it('points every picture at a file in the repo, with alt text that does not name a control', () => {
    for (const row of rows) {
      if (!row.image_file) continue
      const png = resolve(process.cwd(), 'public/images/additional-quiz', row.image_file)
      expect(readFileSync(png).byteLength).toBeGreaterThan(500)
      expect(additionalQuizImageAlt(row.image_file, 1).length).toBeGreaterThan(8)
    }
    for (const name of ['controls-light-vehicle', 'controls-heavy-vehicle', 'controls-motorcycle']) {
      const svg = readFileSync(resolve(process.cwd(), `public/images/additional-quiz/${name}.svg`), 'utf8')
      expect(svg).not.toMatch(/clutch|brake|mirror|accelerator|horn|gear lever|handlebar/i)
      expect(additionalQuizImageAlt(`${name}.png`, 1)).toMatch(/^Numbered diagram/)
    }
  })
})

describe('Additional Quiz migrations', () => {
  it('adds a nullable vehicle code, then seeds the bank, and both include a rollback', () => {
    const column = readFileSync(resolve(process.cwd(), 'scripts/migrations/33_quiz_question_vehicle_code.sql'), 'utf8')
    expect(column).toContain('ADD COLUMN IF NOT EXISTS vehicle_code text')
    expect(column).toContain("CHECK (vehicle_code IS NULL OR vehicle_code IN ('code1', 'code8', 'code10'))")
    expect(column).toContain('DROP COLUMN IF EXISTS vehicle_code')
    expect(column).not.toMatch(/wzqgjzqylkbwyvzyzywu/)

    const seed = readFileSync(resolve(process.cwd(), 'scripts/migrations/34_additional_quiz_seed.sql'), 'utf8')
    expect(seed).toContain("'additional-quiz'")
    expect(seed).toContain("'code1'")
    expect(seed).toContain('ON CONFLICT (code) DO UPDATE')
    expect(seed).toContain('WHERE NOT EXISTS')
    expect(seed).toContain('31_quiz_question_section.sql')
    expect(seed.match(/^\s+\('/gm)).toHaveLength(80)
    expect(seed).toContain('DELETE FROM public.courses')
    expect(seed).not.toMatch(/wzqgjzqylkbwyvzyzywu/)

    const section = readFileSync(resolve(process.cwd(), 'scripts/migrations/31_quiz_question_section.sql'), 'utf8')
    expect(section).toContain('ADD COLUMN IF NOT EXISTS section text')
  })

  it('leaves the Additional Quiz out of the WhatsApp catalogue', () => {
    const bot = readFileSync(resolve(process.cwd(), 'lib/whatsapp/bot.ts'), 'utf8')
    const catalogue = bot.slice(bot.indexOf('const CATALOGUE'), bot.indexOf('type Db'))
    expect(catalogue).not.toContain('additional-quiz')
    expect(catalogue).not.toContain("code: 'code1'")
    expect(catalogue).toContain('code8')
    expect(catalogue).toContain('code10')
  })
})
