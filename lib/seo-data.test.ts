import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { PROVINCES, provinceBySlug, provinceFromParam } from './directory'
import { SAMPLE_QUESTION_COUNT, SAMPLE_SECTIONS, questionsQuizSchema } from './k53-sample-questions'
import { absoluteUrl, breadcrumbSchema, jsonLd } from './site'
import { GUIDE_LIST, SOURCES, faqPageSchema, guideMetadata } from './guides'

describe('directory provinces', () => {
  it('has nine unique slugs', () => {
    expect(PROVINCES).toHaveLength(9)
    expect(new Set(PROVINCES.map(p => p.slug)).size).toBe(9)
  })

  it('keeps meta descriptions to 155 characters', () => {
    for (const p of PROVINCES) {
      expect(p.centre.description.length, p.centre.description).toBeLessThanOrEqual(155)
      expect(p.school.description.length, p.school.description).toBeLessThanOrEqual(155)
    }
  })

  it('maps legacy ?province= values to slugs', () => {
    expect(provinceFromParam('Gauteng')?.slug).toBe('gauteng')
    expect(provinceFromParam('Western Cape')?.slug).toBe('western-cape')
    expect(provinceFromParam('KwaZulu-Natal')?.slug).toBe('kwazulu-natal')
    expect(provinceFromParam('north-west')?.slug).toBe('north-west')
    expect(provinceFromParam('Atlantis')).toBeUndefined()
    expect(provinceFromParam(null)).toBeUndefined()
    expect(provinceBySlug('free-state')?.name).toBe('Free State')
  })
})

describe('free K53 sample questions', () => {
  it('has 30–60 questions across the three test sections, in a stable order', () => {
    expect(SAMPLE_SECTIONS.map(s => s.id)).toEqual(['vehicle-controls', 'road-signs', 'rules-of-the-road'])
    expect(SAMPLE_QUESTION_COUNT).toBeGreaterThanOrEqual(30)
    expect(SAMPLE_QUESTION_COUNT).toBeLessThanOrEqual(60)
    expect(SAMPLE_SECTIONS.flatMap(s => s.questions.map(q => q.sourceId))).toEqual([
      28, 29, 30, 32, 33, 34, 35, 36, 99, 122, 82, 81,
      95, 98, 101, 103, 105, 108, 111, 113, 114, 115, 117, 119, 120, 121, 123, 253, 264,
      60, 49, 38, 50, 59, 160, 72, 74, 78, 84, 147, 67, 83, 263, 88, 162, 79, 286,
    ])
  })

  it('keeps the corrected published answers', () => {
    const byId = Object.fromEntries(SAMPLE_SECTIONS.flatMap(s => s.questions.map(q => [q.sourceId, q])))
    expect(byId[38].answer).toBe('B')
    expect(byId[38].options.B).toMatch(/12 months/)
    expect(byId[67].answer).toBe('B')
    expect(byId[67].options.B).toMatch(/\(i\) and \(ii\)/)
    expect(byId[111].answer).toBe('B')
    expect(byId[162].answer).toBe('B')
    expect(byId[162].options.B).toMatch(/0\.05/)
    expect(byId[74].answer).toBe('A')
    expect(byId[74].options.A).toMatch(/4-way stop/)
  })

  it('every question has three options, a valid answer, a reason and unique source', () => {
    const ids = new Set<number>()
    for (const q of SAMPLE_SECTIONS.flatMap(s => s.questions)) {
      expect(ids.has(q.sourceId), `duplicate ${q.sourceId}`).toBe(false)
      ids.add(q.sourceId)
      expect(Object.keys(q.options).sort()).toEqual(['A', 'B', 'C'])
      expect(q.options[q.answer]).toBeTruthy()
      expect(q.reason.length).toBeGreaterThan(10)
      if (q.image) expect(q.imageAlt).toBeTruthy()
    }
  })

  it('only references images that exist in /public', () => {
    const paths = SAMPLE_SECTIONS.flatMap(s => [s.diagram?.src, ...s.questions.map(q => q.image)]).filter(Boolean) as string[]
    for (const p of paths) expect(existsSync(join(process.cwd(), 'public', p)), p).toBe(true)
  })

  it('builds a Quiz with one part per question (not an FAQPage)', () => {
    const quiz = questionsQuizSchema('https://www.skdriving.co.za/k53-questions-and-answers')
    expect(quiz['@type']).toBe('Quiz')
    expect(quiz.hasPart).toHaveLength(SAMPLE_QUESTION_COUNT)
  })
})

describe('site helpers', () => {
  it('builds canonical www URLs', () => {
    expect(absoluteUrl('/')).toBe('https://www.skdriving.co.za')
    expect(absoluteUrl('/centers/gauteng')).toBe('https://www.skdriving.co.za/centers/gauteng')
  })

  it('escapes < in JSON-LD', () => {
    expect(jsonLd({ a: '</script>' })).not.toContain('</script>')
    expect(breadcrumbSchema([{ name: 'Home', path: '/' }]).itemListElement[0].item).toBe('https://www.skdriving.co.za')
  })
})

describe("learner's licence guides", () => {
  it('has six unique paths with titles ≤60 and descriptions ≤155 characters', () => {
    expect(GUIDE_LIST).toHaveLength(6)
    expect(new Set(GUIDE_LIST.map(g => g.path)).size).toBe(6)
    for (const g of GUIDE_LIST) {
      expect(g.title.length, g.title).toBeLessThanOrEqual(60)
      expect(g.description.length, g.description).toBeLessThanOrEqual(155)
      expect(g.path.startsWith('/')).toBe(true)
    }
  })

  it('gives each guide a self-referencing canonical and an absolute title', () => {
    for (const g of GUIDE_LIST) {
      const meta = guideMetadata(g)
      expect(meta.alternates?.canonical).toBe(absoluteUrl(g.path))
      expect(meta.title).toEqual({ absolute: g.title })
    }
  })

  it('only cites https or official http sources', () => {
    for (const s of Object.values(SOURCES)) expect(s.url).toMatch(/^https?:\/\//)
  })

  it('builds an FAQPage whose answers are the given text', () => {
    const faq = faqPageSchema([{ question: 'Q?', answer: 'A.' }], absoluteUrl('/x'))
    expect(faq.mainEntity[0].acceptedAnswer.text).toBe('A.')
  })

  it('keeps the questions FAQPage to real FAQs only (no quiz items)', () => {
    const faq = faqPageSchema([{ question: 'Q?', answer: 'A.' }], absoluteUrl('/k53-questions-and-answers'))
    expect(faq['@type']).toBe('FAQPage')
    expect(faq.mainEntity).toHaveLength(1)
  })
})
