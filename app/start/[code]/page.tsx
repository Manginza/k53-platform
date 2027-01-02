import { notFound, redirect } from 'next/navigation'
import { publicSelect } from '@/lib/supabase-public'
import { FREE_FIRST_TEST_CODES } from '@/lib/trial'
import type { Course } from '@/lib/types'

// Resolves a licence code (e.g. "code8", "code10") to its course and sends the
// learner straight into that course's free first test. Keeps the code chooser
// free of hard-coded database IDs, and the static free-test page untouched.
export const revalidate = 3600

interface Props {
  params: { code: string }
}

export default async function StartCode({ params }: Props) {
  const code = params.code
  if (!FREE_FIRST_TEST_CODES.includes(code)) notFound()

  const courses = await publicSelect<Pick<Course, 'id'>>(
    'courses',
    `select=id&code=eq.${encodeURIComponent(code)}`,
    { revalidate },
  )
  const id = courses?.[0]?.id
  // If the course can't be resolved, fall back to the course list rather than 404.
  if (!id) redirect('/courses')
  redirect(`/quiz/${id}?test=1`)
}
