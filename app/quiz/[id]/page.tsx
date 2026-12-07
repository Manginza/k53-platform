import { randomInt } from 'crypto'
import { notFound } from 'next/navigation'
import { headers } from 'next/headers'
import { supabase } from '@/lib/supabase'
import { mulberry32 } from '@/lib/k53/randomise'
import { buildPaidPaper, PaperShortfallError } from '@/lib/paid-paper'
import { loadQuizQuestions } from '@/lib/quiz-questions'
import { displayCourseTitle } from '@/lib/course-label'
import { isFreeControlId, isOfficialPaper } from '@/lib/quiz-format'
import { hasFullAccess } from '@/lib/access'
import { readQuizTiming } from '@/lib/quiz-session'
import { createClient } from '@/lib/supabase-server'
import { createAdminClient } from '@/lib/supabase-admin'
import { getClientIp, getTrialState, getTrialSummary, isTrialCourse, isTrialTest } from '@/lib/trial'
import { TrialBlockedScreen, TrialUsedScreen } from '@/components/trial/TrialScreens'
import QuizClient from '@/components/QuizClient'
import QuizPaywall from '@/components/QuizPaywall'
import { getExplanationsForQuestions } from '@/lib/learn-mode'
import type { Course, QuizQuestion } from '@/lib/types'
import type { Metadata } from 'next'
import { NOINDEX } from '@/lib/site'

// An in-progress, per-visitor quiz is a tool, not an indexable landing page.
// Keep it out of search so it never competes with the canonical free test at
// /free-k53-learners-licence-practice-test.
export const metadata: Metadata = { robots: NOINDEX }

// Per-visitor paywall state (reads cookies) — must render dynamically.
export const dynamic = 'force-dynamic'

interface Props {
  params:      { id: string }
  searchParams: { test?: string }
}

export default async function QuizPage({ params, searchParams }: Props) {
  const testNumber = Number(searchParams.test ?? 1)

  // Full-access visitors skip the timer; everyone else gets a 2-minute sample.
  const premium = await hasFullAccess()

  // Sign-in state drives Learn Mode's per-question first-time tracking.
  const { data: { user: authUser } } = await createClient().auth.getUser()

  const { data: course, error: courseError } = await supabase
    .from('courses')
    .select('*')
    .eq('id', params.id)
    .single()

  if (courseError || !course) notFound()

  const c = course as Course
  const official = isOfficialPaper(c.code)
  let questions: QuizQuestion[]
  let paperSeed: number | undefined

  if (official) {
    // The whole code's bank, not one fixed test. Test 1–4 stay as entry points.
    const loaded = await loadQuizQuestions(supabase, c.id)
    if (loaded.error) {
      return (
        <div className="min-h-screen flex items-center justify-center px-4">
          <p className="text-red-500 text-center">Failed to load questions: {loaded.error}</p>
        </div>
      )
    }
    if (!loaded.questions.some(question => question.test_number === testNumber)) {
      return (
        <div className="min-h-screen flex items-center justify-center px-4">
          <div className="text-center">
            <p className="text-gray-500 mb-4">No questions found for this test.</p>
            <a href={`/courses/${params.id}`} className="text-blue-600 hover:underline">← Back to Course</a>
          </div>
        </div>
      )
    }
    paperSeed = randomInt(0, 2 ** 31 - 1)
    try {
      const built = buildPaidPaper(loaded.questions, c.code as 'code8' | 'code10', mulberry32(paperSeed))
      questions = built.questions.map(question => ({
        ...question,
        course_id: question.course_id ?? c.id,
        test_number: question.test_number ?? testNumber,
        image_ref: question.image_ref ?? null,
        section: question.section === 'rules' || question.section === 'signs' || question.section === 'controls'
          ? question.section
          : 'rules',
      }))
    } catch (error) {
      const detail = error instanceof PaperShortfallError
        ? `Not enough ${error.section} questions in this bank yet (${error.have} of ${error.need}).`
        : 'This exam paper could not be built.'
      return (
        <div className="min-h-screen flex items-center justify-center px-4">
          <div className="text-center">
            <p className="text-gray-600 mb-4">{detail}</p>
            <a href={`/courses/${params.id}`} className="text-blue-600 hover:underline">← Back to Course</a>
          </div>
        </div>
      )
    }
  } else {
    const { data, error: qError } = await supabase
      .from('quiz_questions')
      .select('*')
      .eq('course_id', params.id)
      .eq('test_number', testNumber)
      .order('id')

    if (qError) {
      return (
        <div className="min-h-screen flex items-center justify-center px-4">
          <p className="text-red-500 text-center">Failed to load questions: {qError.message}</p>
        </div>
      )
    }

    if (!data || data.length === 0) {
      return (
        <div className="min-h-screen flex items-center justify-center px-4">
          <div className="text-center">
            <p className="text-gray-500 mb-4">No questions found for this test.</p>
            <a href={`/courses/${params.id}`} className="text-blue-600 hover:underline">← Back to Course</a>
          </div>
        </div>
      )
    }
    questions = data as QuizQuestion[]
  }


  // Server-side free-preview enforcement: if a non-premium visitor's window
  // has already expired, render the paywall here — a reload or a tampered
  // client timer can't get past this.
  let initialSeconds: number | undefined
  // Each Once: a registered learner without paid access gets ONE free 2-minute
  // go at each Code 8 / Code 10 test. After that, the combined-score screen.
  let trialSeconds: number | undefined
  const trialCourse = isTrialCourse(c.code)
  if (!premium) {
    const user = isTrialTest(c.code, testNumber) ? authUser : null
    if (user) {
      const admin = createAdminClient()
      const state = await getTrialState(admin, user.id, c.id, testNumber, questions.length, getClientIp(headers()))
      if (state.status === 'used') {
        return <TrialUsedScreen summary={await getTrialSummary(admin, user.id, c.id)} testNumber={testNumber} />
      } else if (state.status === 'blocked_ip') {
        return <TrialBlockedScreen courseId={c.id} />
      } else {
        trialSeconds = state.seconds
      }
    } else {
      const timing = await readQuizTiming(c.id, testNumber)
      if (timing.locked) {
        return <QuizPaywall courseId={c.id} trialCta={trialCourse} />
      }
      initialSeconds = timing.remaining
    }
  }

  const explanations = await getExplanationsForQuestions(
    questions.filter(question => !isFreeControlId(question.id)).map(question => question.id),
  )

  return (
    <QuizClient
      questions={questions as QuizQuestion[]}
      courseTitle={displayCourseTitle(c)}
      courseId={c.id}
      testNumber={testNumber}
      isPremium={premium}
      initialSeconds={initialSeconds}
      trialSeconds={trialSeconds}
      trialCta={trialCourse}
      splitScoring={official}
      paperSeed={paperSeed}
      explanations={explanations}
      isLoggedIn={!!authUser}
    />
  )
}
