'use client'

/**
 * FreePracticeTest — the no-sign-up, playable K53 practice test.
 *
 * Runs the free SAMPLE_SECTIONS (lib/k53-sample-questions) entirely in the
 * browser: no account, no database, no network. Questions are answered one at
 * a time with an immediate reason, grouped by the three official sections, and
 * scored per section at the end with a prompt to take the full timed test.
 */
import { useMemo, useState } from 'react'
import Link from 'next/link'
import { SAMPLE_SECTIONS, FULL_TEST_URL, type Letter, type SampleQuestion } from '@/lib/k53-sample-questions'
import { WHATSAPP_URL, ACCESS_PRICE } from '@/lib/contact'

const LETTERS: Letter[] = ['A', 'B', 'C']

/** Where the paid full-access offer lives (card or WhatsApp). */
const PRICING_URL = '/pricing'

/**
 * Official K53 pass marks per section (Government Notice R.93 of 2006,
 * Gazette 28446): rules 22/28, road signs 23/28, vehicle controls 6/8.
 *
 * The free sample has fewer questions than the real test, so we apply the
 * official pass RATE to however many sample questions a section has to give an
 * honest "on track / keep practising" read, and still show the real mark.
 */
const OFFICIAL_PASS: Record<string, { need: number; outOf: number }> = {
  'rules-of-the-road': { need: 22, outOf: 28 },
  'road-signs': { need: 23, outOf: 28 },
  'vehicle-controls': { need: 6, outOf: 8 },
}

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

  const q = questions[current]
  const selected = answers[current]

  function choose(letter: Letter) {
    if (revealed) return
    setAnswers(prev => ({ ...prev, [current]: letter }))
    setRevealed(true)
  }

  function next() {
    if (current === total - 1) { setFinished(true); return }
    setCurrent(c => c + 1)
    setRevealed(false)
  }

  function restart() {
    setAnswers({})
    setCurrent(0)
    setRevealed(false)
    setFinished(false)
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
            <p className="font-semibold">{selected === q.answer ? '✓ Correct' : `✗ Not quite — the answer is ${q.answer}`}</p>
            <p className="mt-1 leading-relaxed opacity-90">{q.reason}</p>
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
    const total = idxs.length
    const official = OFFICIAL_PASS[section.id]
    // Apply the official pass rate to this section's sample size.
    const threshold = official ? Math.ceil(total * (official.need / official.outOf)) : total
    return {
      id: section.id,
      title: section.title,
      correct,
      total,
      threshold,
      passed: correct >= threshold,
      official,
    }
  })
  const correct = perSection.reduce((a, s) => a + s.correct, 0)
  const total = perSection.reduce((a, s) => a + s.total, 0)
  const pct = Math.round((correct / total) * 100)
  const allPassed = perSection.every(s => s.passed)
  const passedCount = perSection.filter(s => s.passed).length

  const headline = allPassed
    ? 'Well done — you cleared every section!'
    : passedCount > 0
      ? `Good progress — you cleared ${passedCount} of ${perSection.length} sections.`
      : 'Great start — every expert began here.'
  const encouragement = allPassed
    ? "You're reading the signs and rules at pass level. Keep the momentum going with full-length timed tests before you book your date."
    : 'Keep practising the sections below the line — a few more rounds and the real test will feel familiar. You can retake this free test as many times as you like.'

  return (
    <div className="rounded-2xl border border-gray-200 bg-white shadow-sm overflow-hidden">
      <div className={`${allPassed ? 'from-green-700 to-green-600' : 'from-brand-800 to-brand-700'} bg-gradient-to-br text-white px-6 py-8 text-center`}>
        <p className="text-sm font-semibold text-accent-400 uppercase tracking-widest">Practice complete</p>
        <p className="mt-2 text-5xl font-extrabold">{pct}%</p>
        <p className="mt-1 text-brand-100">{correct} out of {total} correct</p>
      </div>

      <div className="px-4 sm:px-6 py-5 space-y-4">
        <p className="text-xs font-bold uppercase tracking-widest text-gray-500">Your score by section</p>
        <ul className="space-y-2">
          {perSection.map(s => (
            <li key={s.id} className="flex items-center justify-between gap-3 rounded-xl border border-gray-200 px-4 py-3">
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-gray-800">{s.title}</span>
                {s.official && (
                  <span className="block text-xs text-gray-400">
                    Real-test pass mark: {s.official.need}/{s.official.outOf}
                  </span>
                )}
              </span>
              <span className="flex shrink-0 items-center gap-3">
                <span className="text-sm font-bold text-gray-900 tabular-nums">{s.correct}/{s.total}</span>
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${s.passed ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-800'}`}>
                  {s.passed ? 'On track' : 'Keep practising'}
                </span>
              </span>
            </li>
          ))}
        </ul>
        <p className="text-xs leading-relaxed text-gray-500">
          &ldquo;On track&rdquo; applies the official pass rate to this free sample. In the real learner&apos;s licence test
          you must pass every section: at least 22/28 on rules of the road, 23/28 on road traffic signs and 6/8 on
          vehicle controls (Government Notice R.93 of 2006). These are exam-style practice questions, not the official bank.
        </p>

        {/* Encouraging message + next steps */}
        <div className="rounded-2xl border border-brand-100 bg-brand-50 px-5 py-4">
          <p className="text-sm font-bold text-brand-900">{headline}</p>
          <p className="mt-1 text-sm leading-relaxed text-brand-800">{encouragement}</p>

          <div className="mt-4 grid gap-2">
            <Link
              href={PRICING_URL}
              data-track="cta_click"
              data-track-location="free_test_results"
              className="rounded-xl bg-brand-600 px-5 py-3 text-center text-sm font-bold text-white hover:bg-brand-700"
            >
              Get full access — {ACCESS_PRICE}
            </Link>
            <p className="text-center text-xs text-brand-700/80">
              Unlimited timed tests, full study notes, videos, PDFs and answer explanations.
            </p>
            <div className="mt-1 grid gap-2 sm:grid-cols-2">
              <Link
                href={FULL_TEST_URL}
                data-track="cta_click"
                data-track-location="free_test_results_trial"
                className="rounded-xl border-2 border-brand-200 bg-white px-5 py-3 text-center text-sm font-bold text-brand-700 hover:bg-brand-50"
              >
                Free timed test →
              </Link>
              <a
                href={WHATSAPP_URL}
                target="_blank"
                rel="noopener noreferrer"
                data-track="cta_click"
                data-track-location="free_test_results_whatsapp"
                className="flex items-center justify-center gap-2 rounded-xl border-2 border-green-600 px-5 py-3 text-center text-sm font-bold text-green-700 hover:bg-green-50"
              >
                <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M17.47 14.38c-.3-.15-1.74-.86-2-.95-.27-.1-.47-.15-.66.15-.2.3-.77.95-.94 1.15-.17.2-.35.22-.64.07-.3-.15-1.25-.46-2.38-1.47-.88-.78-1.47-1.75-1.64-2.05-.17-.3-.02-.46.13-.6.13-.14.3-.35.44-.53.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.66-1.6-.9-2.18-.24-.57-.48-.5-.66-.5l-.57-.01c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.06 2.88 1.21 3.08c.15.2 2.1 3.2 5.08 4.49.71.3 1.26.49 1.7.63.71.23 1.36.2 1.87.12.57-.08 1.74-.71 1.98-1.4.24-.68.24-1.27.17-1.4-.07-.13-.27-.2-.57-.35z" />
                  <path d="M12.05 2A9.95 9.95 0 002 12c0 1.97.53 3.93 1.53 5.62L2 22l4.53-1.18A9.96 9.96 0 0012.05 22C17.52 22 22 17.52 22 12S17.52 2 12.05 2z" />
                </svg>
                Ask on WhatsApp
              </a>
            </div>
          </div>
        </div>

        <button type="button" onClick={onRestart} className="w-full text-center text-sm font-semibold text-gray-400 hover:text-gray-600">
          Try the free test again
        </button>
      </div>
    </div>
  )
}
