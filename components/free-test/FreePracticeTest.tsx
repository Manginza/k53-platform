'use client'

/**
 * FreePracticeTest — the no-sign-up, playable K53 practice test.
 *
 * Runs the free SAMPLE_SECTIONS (lib/k53-sample-questions) entirely in the
 * browser: no account, no database, no network. Questions are answered one at
 * a time with an immediate reason, grouped by the three official sections, and
 * scored per section at the end. Each question has a one-minute timer, the
 * running mark is shown out of the total, and the result screen either asks a
 * learner who passed (PASS_PERCENT) to get full access, or to try again.
 */
import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { SAMPLE_SECTIONS, type Letter, type SampleQuestion } from '@/lib/k53-sample-questions'
import { ACCESS_PRICE } from '@/lib/contact'

const LETTERS: Letter[] = ['A', 'B', 'C']
/** Seconds allowed per question. */
const SECONDS_PER_QUESTION = 60
/** Free-test pass mark, as a percentage of all questions. */
const PASS_PERCENT = 80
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

interface FlatQuestion extends SampleQuestion {
  sectionId: string
  sectionTitle: string
  /** Section diagram, shown once on the first question of a section. */
  diagram?: { src: string; alt: string; caption: string }
  firstOfSection: boolean
}

function flatten(): FlatQuestion[] {
  return SAMPLE_SECTIONS.flatMap(section =>
    section.questions.map((q, i) => ({
      ...q,
      sectionId: section.id,
      sectionTitle: section.title,
      diagram: section.diagram ? { src: section.diagram.src, alt: section.diagram.alt, caption: section.diagram.caption } : undefined,
      firstOfSection: i === 0,
    })),
  )
}

export default function FreePracticeTest() {
  const questions = useMemo(flatten, [])
  const total = questions.length

  const [current, setCurrent] = useState(0)
  const [answers, setAnswers] = useState<Record<number, Letter>>({})
  const [revealed, setRevealed] = useState(false)
  const [finished, setFinished] = useState(false)
  const [secondsLeft, setSecondsLeft] = useState(SECONDS_PER_QUESTION)
  const [timedOut, setTimedOut] = useState(false)

  const q = questions[current]
  const selected = answers[current]
  const mark = questions.reduce((n, question, i) => n + (answers[i] === question.answer ? 1 : 0), 0)

  // One-minute countdown per question; it stops once the answer is shown.
  useEffect(() => {
    if (revealed || finished) return
    if (secondsLeft <= 0) {
      setTimedOut(true)
      setRevealed(true)
      return
    }
    const id = setTimeout(() => setSecondsLeft(s => s - 1), 1000)
    return () => clearTimeout(id)
  }, [secondsLeft, revealed, finished])

  function choose(letter: Letter) {
    if (revealed) return
    setAnswers(prev => ({ ...prev, [current]: letter }))
    setRevealed(true)
  }

  function next() {
    if (current === total - 1) { setFinished(true); return }
    setCurrent(c => c + 1)
    setRevealed(false)
    setTimedOut(false)
    setSecondsLeft(SECONDS_PER_QUESTION)
  }

  function restart() {
    setAnswers({})
    setCurrent(0)
    setRevealed(false)
    setFinished(false)
    setTimedOut(false)
    setSecondsLeft(SECONDS_PER_QUESTION)
  }

  if (finished) {
    return <Results questions={questions} answers={answers} onRestart={restart} />
  }

  const sectionIndex = SAMPLE_SECTIONS.findIndex(s => s.id === q.sectionId)
  const progress = Math.round(((current) / total) * 100)

  const optionClass = (letter: Letter) => {
    const base = 'w-full text-left px-4 py-3 rounded-xl border-2 transition-colors flex items-start gap-3'
    if (!revealed) return `${base} border-gray-200 bg-white hover:border-brand-400 hover:bg-brand-50 cursor-pointer`
    if (letter === q.answer) return `${base} border-green-500 bg-green-50`
    if (letter === selected) return `${base} border-red-400 bg-red-50`
    return `${base} border-gray-100 bg-gray-50 opacity-60`
  }

  return (
    <div className="rounded-2xl border border-gray-200 bg-white shadow-sm overflow-hidden">
      {/* Top bar */}
      <div className="border-b border-gray-100 px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
        <span className="text-xs font-bold uppercase tracking-widest text-brand-700">
          {q.sectionTitle} <span className="text-gray-400">· Section {sectionIndex + 1} of {SAMPLE_SECTIONS.length}</span>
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
        {/* Section diagram, once per section */}
        {q.firstOfSection && q.diagram && (
          <figure className="rounded-xl border border-gray-200 bg-gray-50 p-3 text-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={q.diagram.src} alt={q.diagram.alt} className="mx-auto max-h-56 w-auto object-contain" loading="lazy" />
            <figcaption className="mt-2 text-xs text-gray-500">{q.diagram.caption}</figcaption>
          </figure>
        )}

        {/* Per-question image */}
        {q.image && (
          <div className="flex justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={q.image} alt={q.imageAlt ?? 'K53 practice question image'} className="max-h-52 w-auto object-contain rounded-lg border border-gray-100 bg-white p-2" loading="lazy" />
          </div>
        )}

        <p className="text-base font-semibold text-gray-900 leading-relaxed">{q.question}</p>

        <div className="space-y-2.5">
          {LETTERS.map(letter => (
            <button key={letter} type="button" onClick={() => choose(letter)} disabled={revealed} className={optionClass(letter)}>
              <span className="shrink-0 w-7 h-7 rounded-full border-2 border-current/30 flex items-center justify-center text-sm font-bold">{letter}</span>
              <span className="text-sm leading-relaxed pt-0.5 text-gray-800">{q.options[letter]}</span>
            </button>
          ))}
        </div>

        {revealed && (
          <div className={`rounded-xl px-4 py-3 text-sm ${selected === q.answer ? 'bg-green-50 border border-green-200 text-green-900' : 'bg-red-50 border border-red-200 text-red-900'}`}>
            <p className="font-semibold">
              {timedOut
                ? `⏱ Time's up! The answer is ${q.answer}`
                : selected === q.answer ? '✓ Correct' : `✗ Not quite — the answer is ${q.answer}`}
            </p>
            <p className="mt-1 leading-relaxed opacity-90">{q.reason}</p>
            {current < total - 1 && (
              <p className="mt-2 font-semibold">
                {selected === q.answer ? KEEP_GOING[current % KEEP_GOING.length] : AFTER_MISS[current % AFTER_MISS.length]}
              </p>
            )}
          </div>
        )}

        <div className="flex items-center justify-between gap-3 pt-1">
          <button type="button" onClick={restart} className="text-sm text-gray-400 hover:text-gray-600">Restart</button>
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

function Results({
  questions, answers, onRestart,
}: {
  questions: FlatQuestion[]
  answers: Record<number, Letter>
  onRestart: () => void
}) {
  const perSection = SAMPLE_SECTIONS.map(section => {
    const idxs = questions.map((q, i) => ({ q, i })).filter(({ q }) => q.sectionId === section.id)
    const correct = idxs.filter(({ q, i }) => answers[i] === q.answer).length
    return { id: section.id, title: section.title, correct, total: idxs.length }
  })
  const correct = perSection.reduce((a, s) => a + s.correct, 0)
  const total = perSection.reduce((a, s) => a + s.total, 0)
  const pct = Math.round((correct / total) * 100)
  const passMark = Math.ceil((total * PASS_PERCENT) / 100)
  const passed = correct >= passMark

  return (
    <div className="rounded-2xl border border-gray-200 bg-white shadow-sm overflow-hidden">
      <div className="bg-gradient-to-br from-brand-800 to-brand-700 text-white px-6 py-8 text-center">
        <p className="text-sm font-semibold text-accent-400 uppercase tracking-widest">{passed ? 'You passed!' : 'Practice complete'}</p>
        <p className="mt-2 text-5xl font-extrabold tabular-nums">{correct}/{total}</p>
        <p className="mt-1 text-brand-100">Your mark is {correct} out of {total} ({pct}%). You need {passMark} to pass.</p>
      </div>

      <div className="px-4 sm:px-6 py-5 space-y-3">
        <p className="text-xs font-bold uppercase tracking-widest text-gray-500">Your score by section</p>
        <ul className="space-y-2">
          {perSection.map(s => (
            <li key={s.id} className="flex items-center justify-between rounded-xl border border-gray-200 px-4 py-3">
              <span className="text-sm font-semibold text-gray-800">{s.title}</span>
              <span className="text-sm font-bold text-gray-900 tabular-nums">{s.correct}/{s.total}</span>
            </li>
          ))}
        </ul>
        <p className="text-xs leading-relaxed text-gray-500">
          This is free SK Driving practice material. In the real learner&apos;s licence test you must pass every section:
          at least 22/28 on rules of the road, 23/28 on road traffic signs and 6/8 on vehicle controls.
        </p>

        {passed ? (
          <div className="rounded-xl border-2 border-green-200 bg-green-50 px-4 py-4 space-y-3">
            <p className="text-base font-bold text-green-900">Well done, you passed the free test!</p>
            <p className="text-sm leading-relaxed text-green-900">
              You are ready for the next step. Get full access for an affordable {ACCESS_PRICE} to unlock every practice
              test, study notes, PDFs and videos. It will help you prepare properly for your learner&apos;s licence.
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              <Link href={PAY_URL} className="rounded-xl bg-brand-600 px-5 py-3 text-center text-sm font-bold text-white hover:bg-brand-700">
                Get full access for {ACCESS_PRICE} →
              </Link>
              <button type="button" onClick={onRestart} className="rounded-xl border-2 border-brand-200 px-5 py-3 text-sm font-bold text-brand-700 hover:bg-brand-50">
                Take the free test again
              </button>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border-2 border-amber-200 bg-amber-50 px-4 py-4 space-y-3">
            <p className="text-base font-bold text-amber-900">Not yet, but you are getting there!</p>
            <p className="text-sm leading-relaxed text-amber-900">
              Try again until you pass. Every attempt helps you remember the answers, and you need {passMark} out of {total}
              {' '}to pass. You can do this!
            </p>
            <button type="button" onClick={onRestart} className="w-full rounded-xl bg-brand-600 px-5 py-3 text-sm font-bold text-white hover:bg-brand-700">
              Try again
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
