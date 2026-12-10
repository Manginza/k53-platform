/**
 * Paid Additional Quiz.
 *
 * One question bank (course code additional-quiz) holds shared rules and
 * signs plus a controls set for each licence code. Code 8, Code 10, 11 & 14
 * and Code 1 each open their own paper. There is no free sample and no
 * top-up from the free bank. Login or the Each Once trial does not unlock it.
 */

import { courseCodeLabel } from '@/lib/course-label'

export const ADDITIONAL_QUIZ_CODE = 'additional-quiz'

export const VEHICLE_CODES = ['code1', 'code8', 'code10'] as const
export type VehicleCode = (typeof VEHICLE_CODES)[number]

/**
 * Stored on quiz_attempts.test_number so the three papers stay separate.
 * The questions themselves are all test_number 1 in the bank.
 */
export const ADDITIONAL_QUIZ_TEST_NUMBER: Record<VehicleCode, number> = {
  code1: 1,
  code8: 8,
  code10: 10,
}

export function isAdditionalQuizCode(code: string | null | undefined): boolean {
  return code === ADDITIONAL_QUIZ_CODE
}

export function isVehicleCode(value: string | null | undefined): value is VehicleCode {
  return value === 'code1' || value === 'code8' || value === 'code10'
}

export function vehicleCodeFromTestNumber(testNumber: number): VehicleCode | null {
  if (testNumber === ADDITIONAL_QUIZ_TEST_NUMBER.code1) return 'code1'
  if (testNumber === ADDITIONAL_QUIZ_TEST_NUMBER.code8) return 'code8'
  if (testNumber === ADDITIONAL_QUIZ_TEST_NUMBER.code10) return 'code10'
  return null
}

/** Code 8, Code 10 and Code 1 course pages. Not the final test. */
export function courseOffersAdditionalQuiz(code: string | null | undefined): code is VehicleCode {
  return isVehicleCode(code)
}

/**
 * `?code=` is the link on the course card. `?test=` is the try-again and
 * progress link. They must name the same paper when both are present.
 */
export function resolveAdditionalQuizCode(search: { code?: string | null; test?: string | null }): VehicleCode | null {
  const codeText = search.code?.trim() || null
  const testText = search.test?.trim() || null
  const fromCode = codeText ? (isVehicleCode(codeText) ? codeText : null) : null
  if (codeText && !fromCode) return null
  let fromTest: VehicleCode | null = null
  if (testText) {
    const testNumber = Number(testText)
    if (!Number.isInteger(testNumber)) return null
    fromTest = vehicleCodeFromTestNumber(testNumber)
    if (!fromTest) return null
  }
  if (fromCode && fromTest && fromCode !== fromTest) return null
  return fromCode ?? fromTest
}

export function additionalQuizAttemptName(code: VehicleCode): string {
  return `Additional Quiz — ${courseCodeLabel(code) ?? code}`
}

/**
 * Same gate as the paid tests: full access only. Logged-in and trial flags
 * are accepted so a caller cannot unlock the quiz by passing them.
 */
export function canOpenAdditionalQuiz(status: {
  fullAccess: boolean
  isLoggedIn?: boolean
  trialAvailable?: boolean
}): boolean {
  return status.fullAccess === true
}

/** The question bank course is not a public course card. Code 1 is listed: it is the motorcycle entry. */
export function showOnCourseList(code: string | null | undefined): boolean {
  return !!code && code !== ADDITIONAL_QUIZ_CODE
}

/**
 * Course pages that belong in the sitemap and in Google's index. The
 * Additional Quiz bank, the paid Code 1 page, and a legacy row with no code
 * stay out. Code 1 is still linked from the courses page. Page metadata uses
 * the same gate.
 */
export function showInSitemap(code: string | null | undefined): boolean {
  return showOnCourseList(code) && code !== 'code1'
}

/**
 * True only when the shared rules and signs and all three controls sets are
 * present. A missing vehicle_code column leaves every row without a code, so
 * the card stays hidden.
 */
export function additionalQuizBankReady(
  rows: readonly { section?: string | null; vehicle_code?: string | null }[] | null | undefined,
): boolean {
  if (!rows) return false
  const count = (section: string, code: string | null) =>
    rows.filter(row => row.section === section && (row.vehicle_code ?? null) === code).length
  return count('rules', null) >= 28
    && count('signs', null) >= 28
    && count('controls', 'code8') >= 8
    && count('controls', 'code10') >= 8
    && count('controls', 'code1') >= 8
}
