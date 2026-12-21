/**
 * Adsterra Native Banner (skdriving.co.za, NativeBanner_1).
 *
 * The kill switch is NEXT_PUBLIC_ADSTERRA_ENABLED. Ads stay on unless that
 * value is the string "false". The publisher script and container id come
 * from the approved Adsterra unit and must stay in sync with the component.
 */

export const ADSTERRA_SCRIPT_SRC =
  'https://bauval.org/21/c25c31b7cc67209c8e266044e218e912'

export const ADSTERRA_CONTAINER_ID =
  'container-c25c31b7cc67209c8e266044e218e912'

export const ADSTERRA_SCRIPT_ID = 'sk-adsterra-native-banner'

/**
 * Free public pages that may show the native banner, below the main content.
 * Paid quizzes, courses, checkout, auth and members' routes are left off.
 */
export const ADSTERRA_ALLOWED_EXACT = [
  '/',
  '/free-k53-learners-licence-practice-test',
  '/k53-questions-and-answers',
  '/k53-learners-study-guide',
  '/blog',
  '/centers',
  '/driving-schools',
  '/how-to-book-a-learners-licence-test',
  '/learners-licence-cost',
  '/learners-licence-test',
  '/learners-licence-codes',
  '/learners-licence-requirements',
  '/learners-licence-validity',
] as const

export const ADSTERRA_ALLOWED_PREFIXES = [
  '/blog/',
  '/centers/',
  '/driving-schools/',
] as const

/** True unless NEXT_PUBLIC_ADSTERRA_ENABLED is set to "false". */
export function adsterraEnabled(
  flag: string | undefined = process.env.NEXT_PUBLIC_ADSTERRA_ENABLED,
): boolean {
  return flag !== 'false'
}

function normalizePath(pathname: string): string {
  const bare = pathname.split('?')[0].split('#')[0]
  return bare.length > 1 && bare.endsWith('/') ? bare.slice(0, -1) : bare
}

/** True when this path is a free public page that may carry the native banner. */
export function adsterraAllowed(pathname: string): boolean {
  const path = normalizePath(pathname)
  if ((ADSTERRA_ALLOWED_EXACT as readonly string[]).includes(path)) return true
  return ADSTERRA_ALLOWED_PREFIXES.some(prefix => path.startsWith(prefix))
}
