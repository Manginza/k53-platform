'use client'

import { useState } from 'react'
import Link from 'next/link'
import ResultAdvisory from '@/components/learner/ResultAdvisory'
import UpgradeCard from '@/components/learner/UpgradeCard'
import type { QuizQuestion } from '@/lib/types'
import {
  PAID_SECTION_ORDER,
  SECTION_LABEL,
  failedSectionLabels,
  percentagePoints,
  resolvePaidSection,
  scorePaper,
} from '@/lib/quiz-format'

type Option = 'A' | 'B' | 'C'

/**
 * Results for a Code 8 or Code 10 exam paper.
 * Pass or fail is the three section marks. The percentage is only a summary.
 */
export default function OfficialResults({
  questions,
  answers,
  courseId,
  courseTitle,
  testNumber,
  submissionKey,
  paperSeed,
  offerUpgrade = false,
  isLoggedIn = false,
}: {
  questions: QuizQuestion[]
  answers: Record<number, Option | undefined>
  courseId: number
  courseTitle: string
  testNumber: number
  submissionKey: string
  paperSeed?: number
  offerUpgrade?: boolean
  isLoggedIn?: boolean
}) {
  const [showReview, setShowReview] = useState(false)
  const sections = scorePaper(questions, answers)
  const percentage = percentagePoints(sections.correct, sections.total)
  const failed = failedSectionLabels(sections)
  const optLabel = (q: QuizQuestion, key: Option) =>
    ({ A: q.option_a, B: q.option_b, C: q.option_c }[key])

  return (
    <div className="min-h-screen bg-gray-50 py-10 px-4">
      <div className="max-w-2xl mx-auto">
        <div className={`rounded-2xl p-8 text-center mb-6 shadow-lg text-white ${sections.passed ? 'bg-green-600' : 'bg-red-500'}`}>
          <div className="text-sm font-semibold text-white/70 uppercase tracking-widest mb-3">{courseTitle}</div>
          <div className="text-3xl font-extrabold mb-2">
            {sections.passed ? 'You passed' : 'Not a pass yet'}
          </div>
          <div className="text-white/90">
            {sections.correct} of {sections.total} correct ({percentage}%)
          </div>
          <div className="mt-3 text-sm text-white/80 bg-white/10 rounded-full px-4 py-1 inline-block">
            {sections.passed
              ? 'Every section reached its mark'
              : `Still short: ${failed.join(' · ')}`}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
          {PAID_SECTION_ORDER.map(section => {
            const row = sections[section]
            return (
              <div
                key={section}
                className={`rounded-2xl p-5 border-2 text-center ${row.passed ? 'border-green-400 bg-green-50' : 'border-red-300 bg-red-50'}`}
              >
                <div className={`text-3xl font-extrabold ${row.passed ? 'text-green-700' : 'text-red-600'}`}>
                  {row.correct}/{row.total}
                </div>
                <div className="text-sm font-semibold text-gray-700 mt-1">{SECTION_LABEL[section]}</div>
                <div className="text-xs text-gray-400 mt-0.5">Pass mark: {row.passMark}/{row.total}</div>
                <div className={`mt-2 text-xs font-bold px-3 py-0.5 rounded-full inline-block ${
                  row.passed ? 'bg-green-200 text-green-800' : 'bg-red-200 text-red-700'
                }`}>
                  {row.passed ? 'PASS' : 'FAIL'}
                </div>
              </div>
            )
          })}
        </div>

        {!sections.passed && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl px-5 py-4 mb-6 text-sm text-amber-900">
            <span className="font-semibold">Still to pass: </span>
            {sections.failed.map((section, index) => {
              const row = sections[section]
              const more = row.passMark - row.correct
              return (
                <span key={section}>
                  {index > 0 ? ' ' : ''}
                  {SECTION_LABEL[section]} needs {more} more correct ({row.correct}/{row.passMark}).
                </span>
              )
            })}
          </div>
        )}

        {offerUpgrade && <UpgradeCard passed={sections.passed} isLoggedIn={isLoggedIn} />}

        <div className="mb-6">
          <ResultAdvisory
            courseId={courseId}
            testNumber={testNumber}
            submissionKey={submissionKey}
            answers={answers}
            questionIds={questions.map(question => question.id)}
            paperSeed={paperSeed}
          />
        </div>

        <div className="flex gap-3 mb-6">
          <Link
            href={`/quiz/${courseId}?test=${testNumber}`}
            className="flex-1 text-center bg-blue-600 text-white font-semibold py-3 rounded-xl hover:bg-blue-700 transition-colors"
          >
            Try Again
          </Link>
          <Link
            href={`/courses/${courseId}`}
            className="flex-1 text-center bg-white text-gray-700 font-semibold py-3 rounded-xl border border-gray-200 hover:bg-gray-50 transition-colors"
          >
            Back to Course
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setShowReview(open => !open)}
          className="w-full text-center text-blue-600 font-semibold py-3 mb-4 hover:underline"
        >
          {showReview ? '▲ Hide Answer Review' : '▼ Review All Answers'}
        </button>

        {showReview && (
          <div className="space-y-3">
            {questions.map((q, i) => {
              const sel = answers[q.id]
              const correct = sel === q.correct_answer
              const section = resolvePaidSection(q)
              const previous = i > 0 ? resolvePaidSection(questions[i - 1]) : null
              return (
                <div key={q.id}>
                  {section !== previous && (
                    <div className="text-xs font-bold uppercase tracking-wide text-blue-700 pt-2">
                      {SECTION_LABEL[section]}
                    </div>
                  )}
                  <div className={`bg-white rounded-xl border p-4 ${correct ? 'border-green-200' : 'border-red-200'}`}>
                    <div className="flex items-start gap-3 mb-3">
                      <span className={`shrink-0 text-xs font-bold w-6 h-6 rounded-full flex items-center justify-center ${
                        correct ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-600'
                      }`}>
                        {i + 1}
                      </span>
                      <p className="text-sm font-medium text-gray-800 leading-relaxed whitespace-pre-line">{q.question}</p>
                    </div>
                    {q.image_url && (
                      <div className="ml-9 mb-3">
                        <img
                          src={q.image_url}
                          alt=""
                          className="h-16 object-contain rounded border border-gray-100"
                        />
                      </div>
                    )}
                    <div className="ml-9 text-xs space-y-1">
                      {!correct && (
                        <div className="text-red-600">
                          Your answer: <span className="font-bold">{sel ?? '—'}</span>
                          {sel ? ` — ${optLabel(q, sel)}` : ' (not answered)'}
                        </div>
                      )}
                      <div className="font-semibold text-green-700">
                        {correct ? '✓ ' : 'Correct: '}
                        <span className="font-bold">{q.correct_answer}</span>
                        {' — '}{optLabel(q, q.correct_answer)}
                      </div>
                      {q.explanation && (
                        <p className="text-gray-500 leading-relaxed pt-1 border-t border-gray-100">{q.explanation}</p>
                      )}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
