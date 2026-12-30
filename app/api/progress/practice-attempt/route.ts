import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase-server'
import { createAdminClient } from '@/lib/supabase-admin'
import { hasFullAccess } from '@/lib/access'
import { loadLearnerProgress } from '@/lib/learner-progress-server'
import { completeTrial, getTrialSummary, isTrialTest, isFreeFirstTest, type TrialSummary } from '@/lib/trial'
import type { CategoryScore } from '@/lib/learner-progress'
import { loadQuizQuestions } from '@/lib/quiz-questions'
import { additionalQuizAttemptName, isAdditionalQuizCode, vehicleCodeFromTestNumber } from '@/lib/additional-quiz'
import { gradeAdditionalSubmission, gradeOfficialSubmission } from '@/lib/practice-result'
import { displayCourseTitle } from '@/lib/course-label'
import { categoryFor, isOfficialPaper, percentagePoints } from '@/lib/quiz-format'
import { isFreeControlId } from '@/lib/paid-paper'

type Option = 'A' | 'B' | 'C'

interface CompletionBody {
  courseId: number
  testNumber: number
  submissionKey: string
  answers: Record<string, Option>
  questionIds: number[]
  paperSeed?: number
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export async function POST(request: NextRequest) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Log in to save progress across devices.' }, { status: 401 })

  let body: CompletionBody
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid completion data.' }, { status: 400 })
  }

  const { courseId, testNumber, submissionKey, answers, questionIds, paperSeed } = body
  if (!Number.isInteger(courseId) || !Number.isInteger(testNumber) || !UUID_RE.test(submissionKey)
      || !answers || !Array.isArray(questionIds) || questionIds.length === 0) {
    return NextResponse.json({ error: 'Incomplete test result.' }, { status: 400 })
  }

  const { data: course } = await supabase.from('courses').select('id, title, code').eq('id', courseId).maybeSingle()
  if (!course) return NextResponse.json({ error: 'This test result could not be verified.' }, { status: 400 })

  const answerById: Record<number, Option | undefined> = {}
  for (const [key, value] of Object.entries(answers)) {
    const id = Number(key)
    if (Number.isInteger(id) && (value === 'A' || value === 'B' || value === 'C')) answerById[id] = value
  }

  let score = 0
  let total = 0
  let percentage = 0
  let resultPassed = false
  let categories: Record<string, CategoryScore> = {}
  let answerRows: { question_id: number; selected_answer: Option | null; is_correct: boolean }[] = []
  let testName = `${displayCourseTitle(course)} — Test ${testNumber}`
  let licenceCode = course.code as string

  if (isAdditionalQuizCode(course.code)) {
    if (!(await hasFullAccess())) {
      return NextResponse.json({ error: 'Full access is required for the Additional Quiz.' }, { status: 403 })
    }
    const vehicleCode = vehicleCodeFromTestNumber(testNumber)
    if (!vehicleCode || !Number.isInteger(paperSeed)) {
      return NextResponse.json({ error: 'This exam paper could not be verified. Start the test again.' }, { status: 400 })
    }
    const pool = await loadQuizQuestions(supabase, courseId)
    if (pool.error) {
      return NextResponse.json({ error: 'This test result could not be verified.' }, { status: 400 })
    }
    const graded = gradeAdditionalSubmission({
      vehicleCode,
      pool: pool.questions,
      paperSeed: paperSeed as number,
      questionIds,
      answers: answerById,
    })
    if (!graded.ok) return NextResponse.json({ error: graded.error }, { status: 400 })
    score = graded.score
    total = graded.total
    percentage = graded.percentage
    resultPassed = graded.passed
    categories = graded.categories
    answerRows = graded.rows.map(row => ({
      question_id: row.id,
      selected_answer: row.selected === 'A' || row.selected === 'B' || row.selected === 'C' ? row.selected : null,
      is_correct: row.isCorrect,
    }))
    testName = additionalQuizAttemptName(vehicleCode)
    licenceCode = vehicleCode
  } else if (isOfficialPaper(course.code)) {
    if (!Number.isInteger(paperSeed)) {
      return NextResponse.json({ error: 'This exam paper could not be verified. Start the test again.' }, { status: 400 })
    }
    const pool = await loadQuizQuestions(supabase, courseId)
    if (pool.error) {
      return NextResponse.json({ error: 'This test result could not be verified.' }, { status: 400 })
    }
    const graded = gradeOfficialSubmission({
      courseCode: course.code,
      pool: pool.questions,
      paperSeed: paperSeed as number,
      questionIds,
      answers: answerById,
    })
    if (!graded.ok) return NextResponse.json({ error: graded.error }, { status: 400 })
    score = graded.score
    total = graded.total
    percentage = graded.percentage
    resultPassed = graded.passed
    categories = graded.categories
    answerRows = graded.rows.filter(row => row.inBank).map(row => ({
      question_id: row.id,
      selected_answer: row.selected === 'A' || row.selected === 'B' || row.selected === 'C' ? row.selected : null,
      is_correct: row.isCorrect,
    }))
  } else {
    const uniqueQuestionIds = Array.from(new Set(questionIds.filter(id => Number.isInteger(id) && !isFreeControlId(id))))
    const { data: questions, error: questionsError } = await supabase
      .from('quiz_questions')
      .select('id, question, correct_answer, image_url, image_ref, section')
      .eq('course_id', courseId)
      .eq('test_number', testNumber)
      .in('id', uniqueQuestionIds)
    const missingSection = questionsError && /section/i.test(questionsError.message ?? '')
    const legacy = missingSection
      ? await supabase.from('quiz_questions')
        .select('id, question, correct_answer, image_url, image_ref')
        .eq('course_id', courseId)
        .eq('test_number', testNumber)
        .in('id', uniqueQuestionIds)
      : { data: questions, error: questionsError }
    if (legacy.error || !legacy.data || legacy.data.length !== uniqueQuestionIds.length) {
      return NextResponse.json({ error: 'This test result could not be verified.' }, { status: 400 })
    }
    score = legacy.data.filter(question => answerById[question.id] === question.correct_answer).length
    total = legacy.data.length
    percentage = percentagePoints(score, total)
    for (const question of legacy.data) {
      const category = categoryFor(question)
      const current = categories[category] ?? { correct: 0, total: 0, percentage: 0 }
      current.total += 1
      if (answerById[question.id] === question.correct_answer) current.correct += 1
      current.percentage = Math.round((current.correct / current.total) * 100)
      categories[category] = current
    }
    resultPassed = percentage >= 75
    answerRows = legacy.data.map(question => ({
      question_id: question.id,
      selected_answer: answerById[question.id] ?? null,
      is_correct: answerById[question.id] === question.correct_answer,
    }))
  }
  const isFinal = course.code === 'final-k53'

  let { data: attempt } = await supabase.from('quiz_attempts')
    .select('id').eq('user_id', user.id).eq('submission_key', submissionKey).maybeSingle()

  if (!attempt) {
    const inserted = await supabase.from('quiz_attempts').insert({
      user_id: user.id,
      course_id: courseId,
      test_number: testNumber,
      submission_key: submissionKey,
      test_name: testName,
      licence_code: licenceCode,
      score,
      total_questions: total,
      percentage,
      result_passed: resultPassed,
      is_final: isFinal,
      category_scores: categories,
      completed_at: new Date().toISOString(),
    }).select('id').maybeSingle()

    if (inserted.error) {
      // A simultaneous duplicate request can win the unique-key race.
      const existing = await supabase.from('quiz_attempts')
        .select('id').eq('user_id', user.id).eq('submission_key', submissionKey).maybeSingle()
      attempt = existing.data
      if (!attempt) {
        console.error('[progress/practice-attempt] insert failed:', inserted.error.message)
        return NextResponse.json({ error: 'Progress storage is not ready. Apply migration 18 and try again.' }, { status: 503 })
      }
    } else {
      attempt = inserted.data
    }
  }

  if (!attempt) return NextResponse.json({ error: 'Unable to save this attempt.' }, { status: 500 })

  if (answerRows.length > 0) {
    const { error: answersError } = await supabase.from('user_answers')
      .upsert(answerRows.map(row => ({ ...row, attempt_id: attempt.id })), { onConflict: 'attempt_id,question_id', ignoreDuplicates: true })
    if (answersError) console.error('[progress/practice-attempt] answer detail save failed:', answersError.message)
  }

  const progress = await loadLearnerProgress(supabase, user.id)
  const currentAttempts = progress.tests.find(test => test.courseId === courseId && test.testNumber === testNumber)?.attempts
    ?? (isFinal ? progress.practiceAttempts.filter(item => item.course_id === courseId).length : 1)

  // Each Once: close the free attempt with its score and return the learner's
  // progress across the course's tests (combined score once all are done).
  // Test 1 of Code 8 / Code 10 is free for everyone, so it records as an
  // ordinary attempt (standard results) — it does not consume an Each Once
  // trial. The trial still covers the paid tests for registered learners.
  let trial: TrialSummary | null = null
  if (isTrialTest(course.code, testNumber) && !isFreeFirstTest(course.code, testNumber) && !(await hasFullAccess())) {
    const admin = createAdminClient()
    try {
      await completeTrial(admin, user.id, courseId, testNumber, score, total, percentage)
      const summary = await getTrialSummary(admin, user.id, courseId)
      if (summary.tests.some(t => t.testNumber === testNumber && t.done)) trial = summary
    } catch (trialError) {
      console.error('[progress/practice-attempt] trial update failed:', trialError)
    }
  }

  return NextResponse.json({
    trial,
    saved: true,
    attemptId: attempt.id,
    attemptCount: currentAttempts,
    score,
    total,
    percentage,
    passed: resultPassed,
    nextStep: progress.nextStep,
  })
}
