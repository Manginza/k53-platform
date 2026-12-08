import { describe, expect, it } from 'vitest'
import {
  CODE10_LABEL,
  CODE10_TITLE,
  COURSES_DESCRIPTION,
  COURSES_OG_DESCRIPTION,
  HOME_DESCRIPTION,
  HOME_OG_DESCRIPTION,
  LAYOUT_DESCRIPTION,
  REGISTER_DESCRIPTION,
  courseCodeLabel,
  displayCourseDescription,
  displayCourseTitle,
  displayTestName,
} from './course-label'

describe('Code 10, 11 & 14 display label', () => {
  it('names the heavy course without changing the code key', () => {
    expect(courseCodeLabel('code10')).toBe(CODE10_LABEL)
    expect(courseCodeLabel('code8')).toBe('Code 8')
    expect(courseCodeLabel('code14')).toBe('Code 14')
    expect(courseCodeLabel('final-k53')).toBeNull()
    expect(displayCourseTitle({ code: 'code10', title: 'Code 10 — Heavy Motor Vehicle' })).toBe(CODE10_TITLE)
    expect(displayCourseTitle({ code: 'code8', title: 'Code 8 — Light Motor Vehicle' })).toBe('Code 8 — Light Motor Vehicle')
    expect(displayCourseTitle({ code: 'code1', title: 'Motorcycle' })).toBe('Code 1 (Motorcycle)')
    expect(displayCourseTitle({ code: 'additional-quiz', title: 'Test 5' })).toBe('Additional Quiz')
  })

  it('rewrites a stored Code 10 blurb once, and leaves an updated one', () => {
    expect(displayCourseDescription('Quizzes for the Code 10 learner test.', 'code10'))
      .toBe(`Quizzes for the ${CODE10_LABEL} learner test.`)
    const updated = `Quizzes for the ${CODE10_LABEL} learner test.`
    expect(displayCourseDescription(updated, 'code10')).toBe(updated)
    expect(displayCourseDescription('Code 8 only.', 'code8')).toBe('Code 8 only.')
  })

  it('shows old saved attempts under the new title and keeps the test number', () => {
    expect(displayTestName('Code 10 — Heavy Motor Vehicle — Test 2', 'code10'))
      .toBe(`${CODE10_TITLE} — Test 2`)
    expect(displayTestName(`${CODE10_TITLE} — Test 4`, 'code10'))
      .toBe(`${CODE10_TITLE} — Test 4`)
    expect(displayTestName('Code 8 — Light Motor Vehicle — Test 1', 'code8'))
      .toBe('Code 8 — Light Motor Vehicle — Test 1')
  })

  it('keeps public descriptions inside the meta length', () => {
    for (const text of [
      HOME_DESCRIPTION,
      HOME_OG_DESCRIPTION,
      COURSES_DESCRIPTION,
      COURSES_OG_DESCRIPTION,
      LAYOUT_DESCRIPTION,
      REGISTER_DESCRIPTION,
    ]) {
      expect(text.length, text).toBeLessThanOrEqual(155)
      expect(text).toContain(CODE10_LABEL)
    }
  })
})
