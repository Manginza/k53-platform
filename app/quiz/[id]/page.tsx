import { randomInt } from 'crypto'
import { notFound } from 'next/navigation'
import { headers } from 'next/headers'
import { supabase } from '@/lib/supabase'
import { mulberry32 } from '@/lib/k53/randomise'
import { buildAdditionalPaper, buildPaidPaper, PaperShortfallError, type PaidQuestion } from '@/lib/paid-paper'
import { loadQuizQuestions } from '@/lib/quiz-questions'
import { displayCourseTitle } from '@/lib/course-label'
import {
  additionalQuizAttemptName,
  canOpenAdditionalQuiz,
  isAdditionalQuizCode,
  resolveAdditionalQuizCode,
  ADDITIONAL_QUIZ_TEST_NUMBER,
  type VehicleCode,
} from '@/lib/additional-quiz'
import { additionalQuizImageAlt } from '@/lib/additional-quiz-images'
import { isFreeControlId, isOfficialPaper } from '@/lib/quiz-format'
import { hasFullAccess } from '@/lib/access'
import { readQuizTiming } from '@/lib/quiz-session'
import { createClient } from '@/lib/supabase-server'
import { createAdminClient } from '@/lib/supabase-admin'
import { getClientIp, getTrialState, getTrialSummary, isTrialCourse, isTrialTest, isFreeFirstTest } from '@/lib/trial'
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
  params: { id: string }
  searchParams: { test?: string; code?: string }
}

function unavailable(message: string, courseId: string) {
  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="text-center max-w-md">
        <p className="text-gray-600 mb-4">{message}</p>
        <a href={`/courses/${courseId}`} className="text-blue-600 hover:underline">← Back to Course</a>
      </div>
    </div>
  )
}

function withSection(question: PaidQuestion, courseId: number, testNumber: number): QuizQuestion {
  const vehicleCode = question.vehicle_code === 'code1' || question.vehicle_code === 'code8' || question.vehicle_code === 'code10'
    ? question.vehicle_code
    : null
  return {
    ...question,
    course_id: question.course_id ?? courseId,
    test_number: question.test_number ?? testNumber,
    image_ref: question.image_ref ?? null,
    vehicle_code: vehicleCode,
    section: question.section === 'rules' || question.section === 'signs' || question.section === 'controls'
      ? question.section
      : 'rules',
  }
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

  // Test 1 of Code 8 and the heavy-vehicle course (Code 10/11/14) is free for
  // everyone — the full exam-pace test with results, no 2-minute sample and no
  // paywall — so it behaves exactly like full access for this one test.
  const freeTest = isFreeFirstTest(c.code, testNumber)
  const unlocked = premium || freeTest
  // Someone taking the free first test without paid access: their results
  // screen gets the personalised "unlock full access" card and (when they are
  // not signed in) the free-account invite, so the first test is the moment we
  // convert. Paid visitors never see it.
  const offerUpgrade = freeTest && !premium

  if (isAdditionalQuizCode(c.code)) {
    const vehicleCode = resolveAdditionalQuizCode({ code: searchParams.code, test: searchParams.test })
    if (!vehicleCode) {
      return unavailable('Open the Additional Quiz from your licence course page and choose Code 8, Code 10, 11 & 14, or Code 1.', params.id)
    }
    return renderAdditionalQuiz({
      course: c,
      vehicleCode,
      premium,
      loggedIn: !!authUser,
    })
  }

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
      return unavailable('No questions found for this test.', params.id)
    }
    paperSeed = randomInt(0, 2 ** 31 - 1)
    try {
      const built = buildPaidPaper(loaded.questions, c.code as 'code8' | 'code10', mulberry32(paperSeed))
      questions = built.questions.map(question => withSection(question, c.id, testNumber))
    } catch (error) {
      const detail = error instanceof PaperShortfallError
        ? `Not enough ${error.section} questions in this bank yet (${error.have} of ${error.need}).`
        : 'This exam paper could not be built.'
      return unavailable(detail, params.id)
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
      return unavailable('No questions found for this test.', params.id)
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
  if (!unlocked) {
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
      isPremium={unlocked}
      initialSeconds={initialSeconds}
      trialSeconds={trialSeconds}
      trialCta={trialCourse}
      splitScoring={official}
      paperSeed={paperSeed}
      explanations={explanations}
      isLoggedIn={!!authUser}
      offerUpgrade={offerUpgrade}
    />
  )
}

async function renderAdditionalQuiz({
  course,
  vehicleCode,
  premium,
  loggedIn,
}: {
  course: Course
  vehicleCode: VehicleCode
  premium: boolean
  loggedIn: boolean
}) {
  const loaded = await loadQuizQuestions(supabase, course.id)
  if (loaded.error) {
    return unavailable('The Additional Quiz is not available yet.', String(course.id))
  }
  const paperSeed = randomInt(0, 2 ** 31 - 1)
  const storedTestNumber = ADDITIONAL_QUIZ_TEST_NUMBER[vehicleCode]
  let questions: QuizQuestion[]
  try {
    const built = buildAdditionalPaper(loaded.questions, vehicleCode, mulberry32(paperSeed))
    questions = built.questions.map((question, index) => ({
      ...withSection(question, course.id, storedTestNumber),
      image_alt: additionalQuizImageAlt(question.image_ref, index + 1),
    }))
  } catch {
    return unavailable('The Additional Quiz is not available yet.', String(course.id))
  }

  // Paid only. A login or the Each Once trial does not open this paper, and
  // there is no 2-minute sample. The bank is checked first so a missing
  // migration does not show a price for a quiz that cannot start.
  if (!canOpenAdditionalQuiz({ fullAccess: premium, isLoggedIn: loggedIn, trialAvailable: false })) {
    return <QuizPaywall courseId={course.id} title="The Additional Quiz is part of full access" />
  }

  const explanations = await getExplanationsForQuestions(questions.map(question => question.id))

  return (
    <QuizClient
      questions={questions}
      courseTitle={additionalQuizAttemptName(vehicleCode)}
      courseId={course.id}
      testNumber={storedTestNumber}
      isPremium
      splitScoring
      paperSeed={paperSeed}
      explanations={explanations}
      isLoggedIn={loggedIn}
    />
  )
}
