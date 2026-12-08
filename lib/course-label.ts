/**
 * What learners see for the heavy-vehicle course.
 *
 * The row in `courses` stays code = 'code10'. URLs, quiz ids and progress
 * keys do not change. The title in Supabase may still say "Code 10" until
 * migration 32 is run; these helpers are the label in the meantime.
 */

export const CODE10_COURSE_CODE = 'code10'

export const CODE1_COURSE_CODE = 'code1'

/** Course title for the motorcycle entry. The row may not exist until the seed is run. */
export const CODE1_TITLE = 'Code 1 (Motorcycle)'

export const ADDITIONAL_QUIZ_TITLE = 'Additional Quiz'

/** Short name: menus, badges, "Code 8 and …" sentences. */
export const CODE10_LABEL = 'Code 10, 11 & 14'

/** Course title, with the vehicle class. */
export const CODE10_TITLE = 'Code 10, 11 & 14 (Heavy Vehicles)'

/** Both paid courses, in the order the site lists them. */
export const LIGHT_AND_HEAVY = `Code 8 and ${CODE10_LABEL}`

export function courseCodeLabel(code: string | null | undefined): string | null {
  if (code === CODE10_COURSE_CODE) return CODE10_LABEL
  const match = /^code\s*(\d+)$/i.exec(code ?? '')
  return match ? `Code ${match[1]}` : null
}

export function displayCourseTitle(course: { code?: string | null; title?: string | null }): string {
  if (course.code === CODE10_COURSE_CODE) return CODE10_TITLE
  if (course.code === CODE1_COURSE_CODE) return CODE1_TITLE
  if (course.code === 'additional-quiz') return ADDITIONAL_QUIZ_TITLE
  return course.title?.trim() || 'Practice test'
}

/** Rewrite a stored blurb that still says only "Code 10". Leave an updated one alone. */
export function displayCourseDescription(
  description: string | null | undefined,
  code?: string | null,
): string | null {
  if (!description) return description ?? null
  if (code !== CODE10_COURSE_CODE || description.includes(CODE10_LABEL)) return description
  return description.replace(/\bCode 10\b/g, CODE10_LABEL)
}

/**
 * Historic attempts stored "Code 10 — … — Test 2". Show the current title
 * and keep the test number. New writes already use the display title.
 */
export function displayTestName(name: string, licenceCode?: string | null): string {
  if (!name) return name
  if (name.includes(CODE10_LABEL)) return name
  const testNumber = name.match(/Test\s+(\d+)\s*$/)
  if ((licenceCode === CODE10_COURSE_CODE || /\bCode 10\b/.test(name)) && testNumber) {
    return `${CODE10_TITLE} — Test ${testNumber[1]}`
  }
  if (licenceCode === CODE10_COURSE_CODE || /\bCode 10\b/.test(name)) {
    return name.replace(/\bCode 10\b/g, CODE10_LABEL)
  }
  return name
}

export const HOME_DESCRIPTION =
  "Free K53 learner's licence practice tests for South Africa: road signs, rules and vehicle controls for Code 8 and Code 10, 11 & 14."

export const HOME_OG_DESCRIPTION =
  "Pass your South African learner's test. Free K53 practice for Code 8 and Code 10, 11 & 14: road signs, rules and vehicle controls."

export const COURSES_DESCRIPTION =
  "Timed K53 practice for Code 8 and Code 10, 11 & 14: road signs, rules of the road and vehicle controls. Start with a free sample."

export const COURSES_OG_DESCRIPTION =
  "K53 learner's practice for Code 8 and Code 10, 11 & 14. Road signs, rules of the road and vehicle controls, with a free sample."

export const LAYOUT_DESCRIPTION =
  "Free K53 learner's licence practice tests for South Africa: road signs, vehicle controls and rules of the road for Code 8 and Code 10, 11 & 14."

export const REGISTER_DESCRIPTION =
  "Create a free SK Driving account and try each Code 8 and Code 10, 11 & 14 practice test once."
