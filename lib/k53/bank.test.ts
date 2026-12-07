import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { PRACTICE_BANK } from './bank'
import { MOCK_DRAW, SECTION_ORDER } from './types'

const FORBIDDEN: { pattern: RegExp; label: string }[] = [
  { pattern: /\blicense\b/i, label: 'license' },
  { pattern: /\bkph\b/i, label: 'kph' },
  { pattern: /\bmph\b/i, label: 'mph' },
  { pattern: /\bmeters?\b/i, label: 'meter/meters' },
  { pattern: /\bcurb\b/i, label: 'curb' },
  { pattern: /\btire\b/i, label: 'tire' },
  { pattern: /\bcolor\b/i, label: 'color' },
  { pattern: /\bcenter\b/i, label: 'center' },
  { pattern: /\bhorn\b/i, label: 'horn' },
]

/** Codes the 2012 manual itself prints. Anything else is a guess. */
const ALLOWED_CODES = new Set(['RTM1', 'RTM3', 'GM1'])

describe('practice bank', () => {
  it('is large enough to draw a full mock with variety in every section', () => {
    expect(PRACTICE_BANK.length).toBeGreaterThanOrEqual(300)
    for (const section of SECTION_ORDER) {
      const count = PRACTICE_BANK.filter(question => question.section === section).length
      expect(count, section).toBeGreaterThanOrEqual(MOCK_DRAW[section] * 2)
    }
  })

  it('gives every question one distinct correct option, a reason and a stable id', () => {
    const ids = new Set<string>()
    const stems = new Set<string>()
    for (const question of PRACTICE_BANK) {
      expect(ids.has(question.id), question.id).toBe(false)
      ids.add(question.id)
      expect(stems.has(question.question), question.id).toBe(false)
      stems.add(question.question)
      expect(question.options.A.trim().length).toBeGreaterThan(0)
      expect(question.options.B.trim().length).toBeGreaterThan(0)
      expect(question.options.C.trim().length).toBeGreaterThan(0)
      const texts = [question.options.A, question.options.B, question.options.C]
      expect(new Set(texts).size, question.id).toBe(3)
      expect(question.options[question.answer].length).toBeGreaterThan(0)
      expect(question.reason.length, question.id).toBeGreaterThan(20)
      if (question.image) expect(question.imageAlt, question.id).toBeTruthy()
    }
  })

  it('uses South African spelling and does not invent sign codes', () => {
    for (const question of PRACTICE_BANK) {
      const blob = `${question.question} ${question.options.A} ${question.options.B} ${question.options.C} ${question.reason}`
      for (const rule of FORBIDDEN) {
        expect(rule.pattern.test(blob), `${question.id} uses ${rule.label}`).toBe(false)
      }
      const codes = blob.match(/\b(?:RTM|GM|R|W)\d{1,3}\b/g) ?? []
      for (const code of codes) {
        expect(ALLOWED_CODES.has(code), `${question.id} uses ${code}`).toBe(true)
      }
    }
  })

  it('keeps the 21-day licence disc grace period and does not deny it', () => {
    const grace = PRACTICE_BANK.find(question => question.id === 'legacy-38')
    expect(grace?.options[grace.answer]).toMatch(/21 days/)
    const deniesGrace = /no grace period|grace period is (not|a myth|wrong|incorrect)|21[- ]day grace[^.]*\b(myth|wrong|incorrect|does not exist)\b/i
    for (const question of PRACTICE_BANK) {
      const blob = `${question.question} ${question.options.A} ${question.options.B} ${question.options.C} ${question.reason}`
      expect(deniesGrace.test(blob), question.id).toBe(false)
    }
  })

  it('only references images that exist in /public', () => {
    for (const question of PRACTICE_BANK) {
      if (!question.image) continue
      expect(existsSync(join(process.cwd(), 'public', question.image)), question.image).toBe(true)
    }
  })
})
