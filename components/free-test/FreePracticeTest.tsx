'use client'

/**
 * FreePracticeTest — a no-sign-up 64-question K53 mock.
 *
 * The paper is built in the browser when the learner presses Start, never
 * during render, so the server HTML and the first client render match.
 * Each attempt draws 28 rules, 28 signs and 8 controls and shuffles options.
 * The pass rule is the official per-section marks, not an overall percentage.
 * One minute is allowed for each question. The R99 full-access offer stays
 * on the result screen.
 */
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ACCESS_DURATION_DAYS, ACCESS_PRICE, WHATSAPP_LINK } from '@/lib/contact'
import { PRACTICE_BANK } from '@/lib/k53/bank'
import { createMock, type AttemptQuestion } from '@/lib/k53/randomise'
import { scoreAttempt } from '@/lib/k53/score'
import { MOCK_DRAW, MOCK_TOTAL, PASS_MARK, SECTION_ORDER, SECTION_TITLE, type Letter } from '@/lib/k53/types'
import { CONTROLS_DIAGRAM, FULL_TEST_URL } from '@/lib/k53-sample-questions'

const LETTERS: Letter[] = ['A', 'B', 'C']
const SECONDS_PER_QUESTION = 60
const PAY_URL = '/pricing'

const KEEP_GOING = [
  'Keep going, you are doing well!',
  'Nice work, keep it up!',
  'Every question gets you closer. Keep going!',
  'Stay focused, you have got this!',
  'Great effort, on to the next one!',
]
const AFTER_MISS = [
  'No stress, now you know this one. Keep going!',
  'That is how you learn. Keep going!',
  'Shake it off and keep going!',
]

export default function FreePracticeTest() {
  const [attempt, setAttempt] = useState<AttemptQuestion[] | null>(null)
  const [current, setCurrent] = useState(0)
  const [answers, setAnswers] = useState<Record<number, Letter>>({})
  const [revealed, setRevealed] = useState(false)
  const [finished, setFinished] = useState(false)
  const [secondsLeft, setSecondsLeft] = useState(SECONDS_PER_QUESTION)
  const [timedOut, setTimedOut] = useState(false)

  useEffect(() => {
    if (!attempt || revealed || finished) return
    if (secondsLeft <= 0) {
      setTimedOut(true)
      setRevealed(true)
      return
    }
    const id = setTimeout(() => setSecondsLeft(s => s - 1), 1000)
    return () => clearTimeout(id)
  }, [attempt, secondsLeft, revealed, finished])

  function start() {
    setAttempt(createMock(PRACTICE_BANK, Math.random))
    setAnswers({})
    setCurrent(0)
    setRevealed(false)
    setFinished(false)
    setTimedOut(false)
    setSecondsLeft(SECONDS_PER_QUESTION)
  }

  if (!attempt) return <StartScreen onStart={start} />

  if (finished) {
    return <Results questions={attempt} answers={answers} onRestart={start} />
  }

  const q = attempt[current]
  const total = attempt.length
  const selected = answers[current]
  const mark = attempt.reduce((n, question, i) => n + (answers[i] === question.answer ? 1 : 0), 0)
  const sectionIndex = SECTION_ORDER.indexOf(q.section)
  const progress = Math.round((current / total) * 100)

  function choose(letter: Letter) {
    if (revealed) return
    setAnswers(prev => ({ ...prev, [current]: letter }))
    setRevealed(true)
  }

  function next() {
    if (current === total - 1) {
      setFinished(true)
      return
    }
    setCurrent(c => c + 1)
    setRevealed(false)
    setTimedOut(false)
    setSecondsLeft(SECONDS_PER_QUESTION)
  }

  const optionClass = (letter: Letter) => {
    const base = 'w-full text-left px-4 py-3 rounded-xl border-2 transition-colors flex items-start gap-3'
    if (!revealed) return `${base} border-gray-200 bg-white hover:border-brand-400 hover:bg-brand-50 cursor-pointer`
    if (letter === q.answer) return `${base} border-green-500 bg-green-50`
    if (letter === selected) return `${base} border-red-400 bg-red-50`
    return `${base} border-gray-100 bg-gray-50 opacity-60`
  }

  return (
    <div className="rounded-2xl border border-gray-200 bg-white shadow-sm overflow-hidden">
      <div className="border-b border-gray-100 px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
        <span className="text-xs font-bold uppercase tracking-widest text-brand-700">
          {q.sectionTitle} <span className="text-gray-400">· Section {sectionIndex + 1} of {SECTION_ORDER.length}</span>
        </span>
        <span className="text-sm font-bold text-gray-700 tabular-nums shrink-0">{current + 1} <span className="font-normal text-gray-400">/ {total}</span></span>
      </div>
      <div className="border-b border-gray-100 px-4 sm:px-6 py-2 flex items-center justify-between gap-3 bg-gray-50">
        <span className="text-sm text-gray-700">
          Your mark: <strong className="tabular-nums">{mark} / {total}</strong>
        </span>
        <span
          className={`text-sm font-bold tabular-nums ${revealed ? 'text-gray-400' : secondsLeft <= 10 ? 'text-red-600' : 'text-gray-700'}`}
          aria-live={secondsLeft <= 10 && !revealed ? 'polite' : 'off'}
        >
          ⏱ 0:{String(Math.max(secondsLeft, 0)).padStart(2, '0')}
        </span>
      </div>
      <div className="h-1.5 bg-gray-100">
        <div className="h-full bg-brand-600 transition-all duration-300" style={{ width: `${progress}%` }} />
      </div>

      <div className="px-4 sm:px-6 py-5 space-y-4">
        {q.showDiagram ? (
          <figure className="rounded-xl border border-gray-200 bg-gray-50 p-3 text-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={CONTROLS_DIAGRAM.src} alt={CONTROLS_DIAGRAM.alt} className="mx-auto max-h-56 w-auto object-contain" />
            <figcaption className="mt-2 text-xs text-gray-500">{CONTROLS_DIAGRAM.caption}</figcaption>
          </figure>
        ) : null}

        {q.image ? (
          <div className="flex justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={q.image} alt={q.imageAlt ?? 'K53 practice question image'} className="max-h-52 w-auto object-contain rounded-lg border border-gray-100 bg-white p-2" />
          </div>
        ) : null}

        <p className="text-base font-semibold text-gray-900 leading-relaxed">{q.question}</p>

        <div className="space-y-2.5" role="group" aria-label="Answer options">
          {LETTERS.map(letter => (
            <button key={letter} type="button" onClick={() => choose(letter)} disabled={revealed} className={optionClass(letter)}>
              <span className="shrink-0 w-7 h-7 rounded-full border-2 border-current/30 flex items-center justify-center text-sm font-bold">{letter}</span>
              <span className="text-sm leading-relaxed pt-0.5 text-gray-800">{q.options[letter]}</span>
            </button>
          ))}
        </div>

        {revealed ? (
          <div className={`rounded-xl px-4 py-3 text-sm ${selected === q.answer ? 'bg-green-50 border border-green-200 text-green-900' : 'bg-red-50 border border-red-200 text-red-900'}`}>
            <p className="font-semibold">
              {timedOut
                ? `⏱ Time's up! The answer is ${q.answer}`
                : selected === q.answer ? '✓ Correct' : `✗ Not quite — the answer is ${q.answer}`}
            </p>
            <p className="mt-1 leading-relaxed opacity-90">{q.reason}</p>
            {current < total - 1 ? (
              <p className="mt-2 font-semibold">
                {selected === q.answer ? KEEP_GOING[current % KEEP_GOING.length] : AFTER_MISS[current % AFTER_MISS.length]}
              </p>
            ) : null}
          </div>
        ) : null}

        <div className="flex items-center justify-between gap-3 pt-1">
          <button type="button" onClick={start} className="text-sm text-gray-400 hover:text-gray-600">Restart</button>
          <button
            type="button"
            onClick={next}
            disabled={!revealed}
            className="rounded-xl bg-brand-600 px-6 py-3 text-sm font-bold text-white transition-colors hover:bg-brand-700 disabled:opacity-40"
          >
            {current === total - 1 ? 'See my score' : 'Next question →'}
          </button>
        </div>
      </div>
    </div>
  )
}

function StartScreen({ onStart }: { onStart: () => void }) {
  return (
    <div className="rounded-2xl border border-gray-200 bg-white shadow-sm overflow-hidden">
      <div className="px-4 sm:px-6 py-6 space-y-4">
        <p className="text-xs font-bold uppercase tracking-widest text-brand-700">Free mock · No sign-up</p>
        <h2 className="text-xl font-extrabold text-gray-900">64-question learner’s licence mock</h2>
        <p className="text-sm text-gray-600 leading-relaxed">
          Each attempt draws a new paper from {PRACTICE_BANK.length} practice questions and shuffles the options.
          You have 1 minute for each question. You pass only if you pass every section. An overall percentage is not the pass rule.
        </p>
        <ul className="space-y-2">
          {SECTION_ORDER.map(section => (
            <li key={section} className="flex items-center justify-between rounded-xl border border-gray-200 px-4 py-3 text-sm">
              <span className="font-semibold text-gray-800">{SECTION_TITLE[section]}</span>
              <span className="tabular-nums text-gray-600">{MOCK_DRAW[section]} questions · pass {PASS_MARK[section]}</span>
            </li>
          ))}
        </ul>
        <p className="text-xs text-gray-500 leading-relaxed">
          These are SK Driving practice questions in the style of the test, not the official question bank. {MOCK_TOTAL} questions in total.
        </p>
        <button type="button" onClick={onStart} className="w-full rounded-xl bg-brand-600 px-6 py-3 text-sm font-bold text-white hover:bg-brand-700">
          Start the mock
        </button>
      </div>
    </div>
  )
}

function Results({
  questions, answers, onRestart,
}: {
  questions: AttemptQuestion[]
  answers: Record<number, Letter>
  onRestart: () => void
}) {
  const score = scoreAttempt(questions, answers)
  const headline = score.passed
    ? 'You passed every section'
    : score.sectionsPassed === 0
      ? 'Not yet. Each section is marked on its own'
      : `Not yet. You passed ${score.sectionsPassed} of 3 sections`

  return (
    <div className="rounded-2xl border border-gray-200 bg-white shadow-sm overflow-hidden">
      <div className={`px-6 py-8 text-center text-white ${score.passed ? 'bg-gradient-to-br from-green-700 to-green-600' : 'bg-gradient-to-br from-brand-800 to-brand-700'}`}>
        <p className="text-sm font-semibold text-accent-400 uppercase tracking-widest">{score.passed ? 'Passed' : 'Keep practising'}</p>
        <p className="mt-2 text-5xl font-extrabold tabular-nums">{score.correct}/{score.total}</p>
        <p className="mt-2 text-sm text-white/90">{headline}</p>
      </div>

      <div className="px-4 sm:px-6 py-5 space-y-3">
        <p className="text-xs font-bold uppercase tracking-widest text-gray-500">Your score by section</p>
        <ul className="space-y-2">
          {score.sections.map(section => (
            <li key={section.section} className="flex items-center justify-between gap-3 rounded-xl border border-gray-200 px-4 py-3">
              <span className="text-sm font-semibold text-gray-800">{section.title}</span>
              <span className="text-sm font-bold tabular-nums text-right">
                <span className={section.passed ? 'text-green-700' : 'text-red-700'}>{section.passed ? 'Pass' : 'Fail'}</span>
                <span className="ml-2 text-gray-900">{section.correct}/{section.total}</span>
                <span className="block text-xs font-normal text-gray-500">Need {section.passMark}</span>
              </span>
            </li>
          ))}
        </ul>
        <p className="text-xs leading-relaxed text-gray-500">
          On the real light-motor-vehicle learner’s test you must pass every section: at least 22/28 on rules of the road,
          23/28 on road signs and 6/8 on vehicle controls. A high total still fails if one section is short.
          This mock uses those marks. It is practice material, not the official paper.
        </p>

        {score.passed ? (
          <div className="rounded-xl border-2 border-green-200 bg-green-50 px-4 py-4 space-y-3">
            <p className="text-base font-bold text-green-900">Well done. You cleared every section.</p>
            <p className="text-sm leading-relaxed text-green-900">
              Get full access for {ACCESS_PRICE} ({ACCESS_DURATION_DAYS} days) to unlock the Code 8 and Code 10 timed tests,
              study notes, PDFs and videos.
            </p>
          </div>
        ) : (
          <div className="rounded-xl border-2 border-amber-200 bg-amber-50 px-4 py-4 space-y-3">
            <p className="text-base font-bold text-amber-900">
              {score.sectionsPassed === 0 ? 'Great start. Every pass begins with a paper like this.' : `Good progress. ${score.sectionsPassed} of 3 sections cleared.`}
            </p>
            <p className="text-sm leading-relaxed text-amber-900">
              Try another paper. The questions and the option order change each time, and the free mock has no limit.
            </p>
          </div>
        )}

        <div className="grid gap-2 sm:grid-cols-2">
          {score.passed ? (
            <Link href={PAY_URL} className="rounded-xl bg-brand-600 px-5 py-3 text-center text-sm font-bold text-white hover:bg-brand-700">
              Get full access for {ACCESS_PRICE} →
            </Link>
          ) : (
            <button type="button" onClick={onRestart} className="rounded-xl bg-brand-600 px-5 py-3 text-sm font-bold text-white hover:bg-brand-700">
              Try another mock
            </button>
          )}
          {score.passed ? (
            <button type="button" onClick={onRestart} className="rounded-xl border-2 border-brand-200 px-5 py-3 text-sm font-bold text-brand-700 hover:bg-brand-50">
              Take another mock
            </button>
          ) : (
            <Link href={PAY_URL} className="rounded-xl border-2 border-brand-200 px-5 py-3 text-center text-sm font-bold text-brand-700 hover:bg-brand-50">
              Get full access for {ACCESS_PRICE}
            </Link>
          )}
          <Link href={FULL_TEST_URL} className="rounded-xl border-2 border-gray-200 px-5 py-3 text-center text-sm font-bold text-gray-800 hover:bg-gray-50">
            Try each full test once
          </Link>
          <a href={WHATSAPP_LINK} className="rounded-xl border-2 border-gray-200 px-5 py-3 text-center text-sm font-bold text-gray-800 hover:bg-gray-50">
            Ask on WhatsApp
          </a>
        </div>
      </div>
    </div>
  )
}
