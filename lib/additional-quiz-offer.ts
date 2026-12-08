/**
 * Whether the Additional Quiz card can be shown.
 *
 * A missing table, a missing vehicle_code column, or a short bank all return
 * null. The course page then leaves the card off. This read never throws, so
 * a course page still renders before the migration has been run.
 */

import { ADDITIONAL_QUIZ_CODE, additionalQuizBankReady } from '@/lib/additional-quiz'

export interface AdditionalQuizOffer {
  courseId: number
}

async function softSelect<T>(table: string, query: string, revalidate: number): Promise<T[] | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !key) return null
  try {
    const res = await fetch(`${url.replace(/\/$/, '')}/rest/v1/${table}?${query}`, {
      headers: { apikey: key, Authorization: `Bearer ${key}`, Accept: 'application/json' },
      next: { revalidate },
      signal: AbortSignal.timeout(8000),
    })
    if (!res.ok) return null
    return (await res.json()) as T[]
  } catch {
    return null
  }
}

export async function loadAdditionalQuizOffer(revalidate: number): Promise<AdditionalQuizOffer | null> {
  const courses = await softSelect<{ id: number }>(
    'courses',
    `select=id&code=eq.${ADDITIONAL_QUIZ_CODE}`,
    revalidate,
  )
  const course = courses?.[0]
  if (!course || !Number.isInteger(course.id)) return null
  const rows = await softSelect<{ section: string | null; vehicle_code: string | null }>(
    'quiz_questions',
    `select=section,vehicle_code&course_id=eq.${course.id}`,
    revalidate,
  )
  if (!additionalQuizBankReady(rows)) return null
  return { courseId: course.id }
}
