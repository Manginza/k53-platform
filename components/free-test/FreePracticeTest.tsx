'use client'

/**
 * FreePracticeTest — the public K53 mock.
 *
 * First paint is a fixed "loading" card, so server and client HTML match.
 * After mount we read /api/me/access (the existing fullAccess gate) and
 * localStorage. Paid visitors (an active access grant, an admin, or a live
 * free-promo window) get unlimited 28/28/8 papers. Everyone else gets a
 * 28-question free set. Below 80% they can retake; 80%+ opens the unlock
 * offer. The Each Once trial is a separate 2-minute sample of the paid
 * course tests and does not unlock these 64-question papers.
 */
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import BuyAccessButton from '@/components/BuyAccessButton'
import TrackOnView from '@/components/TrackOnView'
import { getAccessStatus } from '@/lib/access-cache'
import {
  ACCESS_DISCOUNT_LABEL, ACCESS_DURATION_DAYS, ACCESS_PRICE, ACCESS_PRICE_ORIGINAL, WHATSAPP_LINK,
} from '@/lib/contact'
import { PRACTICE_BANK, PRACTICE_BANK_COUNT } from '@/lib/k53/bank'
import {
  browserStore,
  decideGate,
  readAllowance,
  toAnswerMap,
  writeAllowance,
  type StoredFreeMock,
} from '@/lib/k53/free-allowance'
import { createMock, type AttemptQuestion } from '@/lib/k53/randomise'
import { freeSetReady, freeSetShortfall, scoreAttempt, weakestSections } from '@/lib/k53/score'
import {
  FREE_DRAW, FREE_PASS_MARK, FREE_PASS_PERCENT, FREE_TOTAL, MOCK_DRAW, MOCK_TOTAL, PASS_MARK,
  SECTION_ORDER, SECTION_TITLE, type Letter,
} from '@/lib/k53/types'
import { CONTROLS_DIAGRAM, FULL_TEST_URL } from '@/lib/k53-sample-questions'

const LETTERS: Letter[] = ['A', 'B', 'C']
const SECONDS_PER_QUESTION = 60
const UNLOCK_LABEL = `Unlock unlimited tests for ${ACCESS_PRICE}`

/** Reward for scoring 80%+ on the free set: a downloadable K53 mock exam. */
const MOCK_EXAM_PDF_PATH = '/downloads/k53-mock-exam.pdf'
/** How long the post-download R51 reward offer is framed as valid. */
const REWARD_HOURS = 24
const REWARD_DEADLINE_KEY = 'sk_mock_reward_until'

function formatTimer(seconds: number): string {
  const safe = Math.max(seconds, 0)
  const minutes = Math.floor(safe / 60)
  const rest = safe % 60
  return `${minutes}:${String(rest).padStart(2, '0')}`
}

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

type Phase = 'checking' | 'start' | 'running' | 'retry' | 'unlock' | 'results'
type Mode = 'full' | 'free'

export default function FreePracticeTest() {
  const [phase, setPhase] = useState<Phase>('checking')
  const [mode, setMode] = useState<Mode>('free')
  const [attempt, setAttempt] = useState<AttemptQuestion[] | null>(null)
  const [current, setCurrent] = useState(0)
  const [answers, setAnswers] = useState<Record<number, Letter>>({})
  const [revealed, setRevealed] = useState(false)
  const [secondsLeft, setSecondsLeft] = useState(SECONDS_PER_QUESTION)
  const [timedOut, setTimedOut] = useState(false)
  const cardRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (phase === 'checking' || phase === 'start') return
    cardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [phase])

  useEffect(() => {
    let cancelled = false
    getAccessStatus().then(status => {
      if (cancelled) return
      const store = browserStore()
      const decision = decideGate(status.fullAccess, readAllowance(store))
      if (decision.kind === 'start') {
        setMode(decision.mode)
        setPhase('start')
        return
      }
      if (decision.kind === 'resume') {
        const stored = decision.stored
        setMode('free')
        setAttempt(stored.questions)
        setAnswers(toAnswerMap(stored.answers))
        setCurrent(stored.current)
        setRevealed(stored.answers[String(stored.current)] != null)
        setPhase('running')
        return
      }
      const stored = decision.stored
      if (stored.status !== 'used') {
        writeAllowance(store, { ...stored, status: 'used' })
      }
      setMode('free')
      setAttempt(stored.questions)
      setAnswers(toAnswerMap(stored.answers))
      const score = scoreAttempt(stored.questions, toAnswerMap(stored.answers))
      setPhase(freeSetReady(score.correct, score.total) ? 'unlock' : 'retry')
    })
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    if (phase !== 'running' || revealed) return
    if (secondsLeft <= 0) {
      setTimedOut(true)
      setRevealed(true)
      return
    }
    const id = setTimeout(() => setSecondsLeft(s => s - 1), 1000)
    return () => clearTimeout(id)
  }, [phase, secondsLeft, revealed])

  function save(status: StoredFreeMock['status'], questions: AttemptQuestion[], nextAnswers: Record<number, Letter>, index: number) {
    const storedAnswers: Record<string, Letter> = {}
    for (const [key, letter] of Object.entries(nextAnswers)) storedAnswers[key] = letter
    writeAllowance(browserStore(), { v: 1, status, questions, answers: storedAnswers, current: index })
  }

  function startPaper() {
    const paper = createMock(PRACTICE_BANK, Math.random, mode === 'full' ? MOCK_DRAW : FREE_DRAW)
    setAttempt(paper)
    setAnswers({})
    setCurrent(0)
    setRevealed(false)
    setTimedOut(false)
    setSecondsLeft(SECONDS_PER_QUESTION)
    setPhase('running')
    if (mode === 'free') save('in_progress', paper, {}, 0)
  }

  if (phase === 'checking') return <CheckingCard />
  if (phase === 'start') return <StartScreen mode={mode} onStart={startPaper} />
  if (phase === 'retry') {
    return (
      <div ref={cardRef} className="scroll-mt-24">
        <RetryResults questions={attempt} answers={answers} onRetake={startPaper} />
      </div>
    )
  }
  if (phase === 'unlock') {
    return (
      <div ref={cardRef} className="scroll-mt-24">
        <UnlockOffer questions={attempt} answers={answers} onRetake={startPaper} />
      </div>
    )
  }
  if (phase === 'results' && attempt) {
    return (
      <div ref={cardRef} className="scroll-mt-24">
        <Results questions={attempt} answers={answers} onRestart={startPaper} />
      </div>
    )
  }
  if (phase !== 'running' || !attempt) return <CheckingCard />

  const q = attempt[current]
  const total = attempt.length
  const selected = answers[current]
  const mark = attempt.reduce((n, question, i) => n + (answers[i] === question.answer ? 1 : 0), 0)
  const sectionIndex = SECTION_ORDER.indexOf(q.section)
  const progress = Math.round((current / total) * 100)

  function choose(letter: Letter) {
    if (revealed) return
    const nextAnswers = { ...answers, [current]: letter }
    setAnswers(nextAnswers)
    setRevealed(true)
    if (mode === 'free') save('in_progress', attempt!, nextAnswers, current)
  }

  function next() {
    if (current === total - 1) {
      if (mode === 'free') {
        save('used', attempt!, answers, total)
        const score = scoreAttempt(attempt!, answers)
        setPhase(freeSetReady(score.correct, score.total) ? 'unlock' : 'retry')
      } else {
        setPhase('results')
      }
      return
    }
    const index = current + 1
    setCurrent(index)
    setRevealed(false)
    setTimedOut(false)
    setSecondsLeft(SECONDS_PER_QUESTION)
    if (mode === 'free') save('in_progress', attempt!, answers, index)
  }

  const optionClass = (letter: Letter) => {
    const base = 'w-full text-left px-4 py-3 rounded-xl border-2 transition-colors flex items-start gap-3'
    if (!revealed) return `${base} border-gray-200 bg-white hover:border-brand-400 hover:bg-brand-50 cursor-pointer`
    if (letter === q.answer) return `${base} border-green-500 bg-green-50`
    if (letter === selected) return `${base} border-red-400 bg-red-50`
    return `${base} border-gray-100 bg-gray-50 opacity-60`
  }

  return (
    <div ref={cardRef} className="scroll-mt-24 rounded-2xl border border-gray-200 bg-white shadow-sm overflow-hidden">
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
          ⏱ {formatTimer(secondsLeft)}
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

        <div className="flex items-center justify-end gap-3 pt-1">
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

function CheckingCard() {
  return (
    <div className="rounded-2xl border border-gray-200 bg-white shadow-sm overflow-hidden">
      <div className="px-4 sm:px-6 py-8">
        <p className="text-sm font-semibold text-gray-700">Loading your practice test…</p>
      </div>
    </div>
  )
}

function StartScreen({ mode, onStart }: { mode: Mode; onStart: () => void }) {
  const draw = mode === 'full' ? MOCK_DRAW : FREE_DRAW
  const total = mode === 'full' ? MOCK_TOTAL : FREE_TOTAL
  return (
    <div className="rounded-2xl border border-gray-200 bg-white shadow-sm overflow-hidden">
      <div className="px-4 sm:px-6 py-6 space-y-4">
        <p className="text-xs font-bold uppercase tracking-widest text-brand-700">
          {mode === 'full' ? 'Full access · Unlimited papers' : 'Free set · No sign-up'}
        </p>
        <h2 className="text-xl font-extrabold text-gray-900">
          {mode === 'full' ? '64-question learner’s licence mock' : `${FREE_TOTAL} free practice questions`}
        </h2>
        <p className="text-sm text-gray-600 leading-relaxed">
          {mode === 'full'
            ? `Each paper is drawn from ${PRACTICE_BANK_COUNT} practice questions and the options are shuffled. You have 1 minute for each question. You pass only if you pass every section.`
            : `${FREE_TOTAL} free questions, drawn from ${PRACTICE_BANK_COUNT} practice questions, with the options shuffled. You have 1 minute for each question. Score ${FREE_PASS_PERCENT}% (${FREE_PASS_MARK}/${FREE_TOTAL}) and you are ready for the next step. Below that, you can retake this free test as often as you like.`}
        </p>
        <ul className="space-y-2">
          {SECTION_ORDER.map(section => (
            <li key={section} className="flex items-center justify-between rounded-xl border border-gray-200 px-4 py-3 text-sm">
              <span className="font-semibold text-gray-800">{SECTION_TITLE[section]}</span>
              <span className="shrink-0 whitespace-nowrap tabular-nums text-gray-600">
                {draw[section]} questions{mode === 'full' ? ` · pass ${PASS_MARK[section]}` : ''}
              </span>
            </li>
          ))}
        </ul>
        <p className="text-xs text-gray-500 leading-relaxed">
          {mode === 'full'
            ? `Pass marks are 22/28, 23/28 and 6/8. ${total} questions. Practice material, not the official paper.`
            : `The full exam-format papers are 64 questions (28, 28 and 8) with pass marks 22, 23 and 6. Those papers, and the rest of the ${PRACTICE_BANK_COUNT}-question bank, are included with full access.`}
        </p>
        <button type="button" onClick={onStart} className="w-full rounded-xl bg-brand-600 px-6 py-3 text-sm font-bold text-white hover:bg-brand-700">
          {mode === 'full' ? 'Start the mock' : 'Start the free questions'}
        </button>
      </div>
    </div>
  )
}

function SectionScoreList({
  questions, answers, official, markWeakest = false,
}: {
  questions: AttemptQuestion[]
  answers: Record<number, Letter>
  official: boolean
  markWeakest?: boolean
}) {
  const score = scoreAttempt(questions, answers)
  const weak = new Set((markWeakest ? weakestSections(score) : []).map(section => section.section))
  return (
    <ul className="space-y-2">
      {score.sections.filter(section => section.total > 0).map(section => {
        const isWeak = weak.has(section.section)
        return (
          <li key={section.section} className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 ${isWeak ? 'border-amber-300 bg-amber-50' : 'border-gray-200'}`}>
            <span className="text-sm font-semibold text-gray-800">
              {section.title}
              {isWeak ? <span className="mt-0.5 block text-xs font-bold uppercase tracking-wide text-amber-800">Weakest section</span> : null}
            </span>
            <span className="text-sm font-bold tabular-nums text-right">
              {official ? (
                <span className={section.passed ? 'text-green-700' : 'text-red-700'}>{section.passed ? 'Pass' : 'Fail'}</span>
              ) : null}
              <span className={official ? 'ml-2 text-gray-900' : 'text-gray-900'}>{section.correct}/{section.total}</span>
              {official ? <span className="block text-xs font-normal text-gray-500">Need {section.passMark}</span> : null}
            </span>
          </li>
        )
      })}
    </ul>
  )
}

function RetryResults({
  questions, answers, onRetake,
}: {
  questions: AttemptQuestion[] | null
  answers: Record<number, Letter>
  onRetake: () => void
}) {
  const hasScore = !!questions && questions.length > 0
  const score = hasScore ? scoreAttempt(questions, answers) : null
  const weak = score ? weakestSections(score) : []
  const shortfall = score ? freeSetShortfall(score.correct, score.total) : FREE_PASS_MARK
  return (
    <div className="scroll-mt-24 rounded-2xl border border-gray-200 bg-white shadow-sm overflow-hidden" data-testid="free-mock-retry" data-track-location="free_28_retry">
      <TrackOnView event="paywall_view" params={{ surface: 'free_28_retry' }} />
      <div className="bg-gradient-to-br from-brand-800 to-brand-700 text-white px-6 py-8 text-center">
        <p className="text-sm font-semibold text-accent-400 uppercase tracking-widest">Keep practising</p>
        {score ? <p className="mt-2 text-5xl font-extrabold tabular-nums">{score.correct}/{score.total}</p> : null}
        <p className="mt-2 text-sm text-white/90">
          {score
            ? `You are ${shortfall} question${shortfall === 1 ? '' : 's'} away from ${FREE_PASS_PERCENT}% (${FREE_PASS_MARK}/${FREE_TOTAL}).`
            : `That was the free set of ${FREE_TOTAL} questions.`}
        </p>
      </div>
      <div className="px-4 sm:px-6 py-5 space-y-3">
        {hasScore && questions ? (
          <>
            <p className="text-xs font-bold uppercase tracking-widest text-gray-500">Your score by section</p>
            <SectionScoreList questions={questions} answers={answers} official={false} markWeakest />
          </>
        ) : null}
        <p className="text-sm leading-relaxed text-gray-800">
          You are closer than it feels. Keep going with another free {FREE_TOTAL}-question set, look at
          {weak.length > 0 ? ` ${weak.map(section => section.title).join(' and ')}` : ' the sections that felt hardest'},
          and retake until you reach {FREE_PASS_PERCENT}%. This practice test stays free.
        </p>
        <button
          type="button"
          onClick={onRetake}
          data-track="cta_click"
          data-track-location="free_28_retry"
          className="w-full rounded-xl bg-brand-600 px-6 py-3 text-sm font-bold text-white hover:bg-brand-700"
        >
          Retake the {FREE_TOTAL} free questions
        </button>
        <p className="text-xs leading-relaxed text-gray-500">
          Want the full course now? Unlock unlimited {MOCK_TOTAL}-question papers and the rest of the {PRACTICE_BANK_COUNT}-question
          bank for {ACCESS_PRICE} ({ACCESS_DURATION_DAYS} days). That also includes the Code 8 and Code 10, 11 &amp; 14 timed tests,
          study notes, PDFs and videos.
        </p>
        <div className="grid gap-2 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <BuyAccessButton variant="secondary" label={`Unlock full access for ${ACCESS_PRICE}`} />
          </div>
          <Link href={FULL_TEST_URL} className="rounded-xl border-2 border-gray-200 px-5 py-3 text-center text-sm font-bold text-gray-800 hover:bg-gray-50">
            Try each full test once
          </Link>
          <a href={WHATSAPP_LINK} className="rounded-xl border-2 border-gray-200 px-5 py-3 text-center text-sm font-semibold text-gray-600 hover:bg-gray-50">
            Ask on WhatsApp
          </a>
        </div>
      </div>
    </div>
  )
}

/**
 * Counts down the 24-hour reward window. The deadline is anchored the first
 * time this renders (i.e. when the learner downloads the mock exam) and kept
 * in localStorage, so a refresh does not reset it. Purely motivational: the
 * price is the same R99 whether or not it is showing.
 */
function RewardCountdown() {
  const [until, setUntil] = useState<number | null>(null)
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    let deadline = 0
    try {
      const raw = window.localStorage.getItem(REWARD_DEADLINE_KEY)
      deadline = raw ? Number(raw) : 0
    } catch { deadline = 0 }
    if (!deadline || Number.isNaN(deadline)) {
      deadline = Date.now() + REWARD_HOURS * 60 * 60 * 1000
      try { window.localStorage.setItem(REWARD_DEADLINE_KEY, String(deadline)) } catch { /* private mode */ }
    }
    setUntil(deadline)
  }, [])
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])
  if (until == null) return <span className="font-bold">24 hours</span>
  const ms = Math.max(0, until - now)
  if (ms === 0) return <span className="font-bold">a limited time</span>
  const hours = Math.floor(ms / 3_600_000)
  const minutes = Math.floor((ms % 3_600_000) / 60_000)
  const seconds = Math.floor((ms % 60_000) / 1000)
  return (
    <span className="tabular-nums font-bold">
      {hours}h {String(minutes).padStart(2, '0')}m {String(seconds).padStart(2, '0')}s
    </span>
  )
}

function UnlockOffer({
  questions, answers, onRetake,
}: {
  questions: AttemptQuestion[] | null
  answers: Record<number, Letter>
  onRetake: () => void
}) {
  const hasScore = !!questions && questions.length > 0
  const score = hasScore ? scoreAttempt(questions, answers) : null
  const [downloaded, setDownloaded] = useState(false)
  return (
    <div className="scroll-mt-24 rounded-2xl border border-gray-200 bg-white shadow-sm overflow-hidden" data-testid="free-mock-paywall" data-track-location="free_28_unlock">
      <TrackOnView event="paywall_view" params={{ surface: 'free_28_unlock' }} />
      <div className="bg-gradient-to-br from-green-700 to-green-600 text-white px-6 py-8 text-center">
        <p className="text-sm font-semibold text-accent-400 uppercase tracking-widest">Ready for the next step</p>
        {score ? <p className="mt-2 text-5xl font-extrabold tabular-nums">{score.correct}/{score.total}</p> : null}
        <p className="mt-2 text-sm text-white/90">
          {score
            ? `You scored ${FREE_PASS_PERCENT}% or higher. Well done — you are ready to unlock the full course.`
            : `You reached ${FREE_PASS_PERCENT}% on the free set.`}
        </p>
      </div>
      <div className="px-4 sm:px-6 py-5 space-y-3">
        <div className="rounded-xl border border-green-300 bg-green-50 px-4 py-4 text-center" data-track-location="free_28_unlock_reward">
          <p className="text-base font-extrabold text-green-800">🎉 You scored {FREE_PASS_PERCENT}%+ — here’s your reward</p>
          <p className="mt-1 text-sm text-green-900">
            Download your free K53 mock exam (full test with answers) to keep practising, even offline.
          </p>
          <a
            href={MOCK_EXAM_PDF_PATH}
            download
            onClick={() => setDownloaded(true)}
            data-track="cta_click"
            data-track-location="free_28_unlock_mock_download"
            className="mt-3 inline-block rounded-xl bg-green-700 px-6 py-3 text-sm font-bold text-white shadow-sm hover:bg-green-800"
          >
            Download your free K53 mock exam (PDF)
          </a>
          {downloaded ? (
            <div className="mt-3 rounded-lg border border-green-300 bg-white px-3 py-3 text-left text-sm text-green-900">
              <p className="font-bold">Nice work — your download has started.</p>
              <p className="mt-1">
                Because you scored {FREE_PASS_PERCENT}%, you’ve earned <strong>R51 off</strong> full access —
                down from <span className="line-through">{ACCESS_PRICE_ORIGINAL}</span> to{' '}
                <strong>{ACCESS_PRICE}</strong>. This offer is valid for <RewardCountdown />.
              </p>
            </div>
          ) : null}
        </div>
        {hasScore && questions ? (
          <>
            <p className="text-xs font-bold uppercase tracking-widest text-gray-500">Your score by section</p>
            <SectionScoreList questions={questions} answers={answers} official={false} markWeakest />
          </>
        ) : null}
        <p className="text-sm leading-relaxed text-gray-800">
          Congratulations. You have shown you can handle this free practice test. The next step is full access:
          unlimited {MOCK_TOTAL}-question papers (28 rules, 28 signs and 8 controls) and the rest of the {PRACTICE_BANK_COUNT}-question
          bank, plus the Code 8 and Code 10, 11 &amp; 14 timed tests, study notes, PDFs and videos.
        </p>
        <div className="rounded-xl border border-brand-200 bg-brand-50 px-4 py-4">
          <p className="text-xs font-bold uppercase tracking-widest text-brand-700">{ACCESS_DISCOUNT_LABEL} when you unlock today</p>
          <dl className="mt-3 space-y-1.5 text-sm">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-gray-600">Regular price</dt>
              <dd className="font-semibold tabular-nums text-gray-500 line-through">{ACCESS_PRICE_ORIGINAL}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-gray-600">Your discount</dt>
              <dd className="font-semibold tabular-nums text-green-700">R51</dd>
            </div>
            <div className="flex items-center justify-between gap-3 border-t border-brand-200 pt-2">
              <dt className="font-bold text-gray-900">Unlock full access</dt>
              <dd className="text-lg font-extrabold tabular-nums text-brand-800">{ACCESS_PRICE}</dd>
            </div>
          </dl>
          <p className="mt-2 text-xs text-gray-600">
            {ACCESS_PRICE} for {ACCESS_DURATION_DAYS} days of full access. Checkout uses the same card payment as the pricing page.
          </p>
        </div>
        <div data-track="cta_click" data-track-location="free_28_unlock">
          <BuyAccessButton label={UNLOCK_LABEL} />
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          <Link href={FULL_TEST_URL} className="rounded-xl border-2 border-gray-200 px-5 py-3 text-center text-sm font-bold text-gray-800 hover:bg-gray-50">
            Try each full test once
          </Link>
          <a href={WHATSAPP_LINK} className="rounded-xl border-2 border-gray-200 px-5 py-3 text-center text-sm font-semibold text-gray-600 hover:bg-gray-50">
            Ask on WhatsApp
          </a>
        </div>
        <button
          type="button"
          onClick={onRetake}
          data-track="cta_click"
          data-track-location="free_28_unlock_retake"
          className="w-full text-center text-sm font-semibold text-gray-500 hover:text-gray-800"
        >
          Practise the {FREE_TOTAL} free questions again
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
        <SectionScoreList questions={questions} answers={answers} official />
        <p className="text-xs leading-relaxed text-gray-500">
          On the real light-motor-vehicle learner’s test you must pass every section: at least 22/28 on rules of the road,
          23/28 on road signs and 6/8 on vehicle controls. A high total still fails if one section is short.
          This mock uses those marks. It is practice material, not the official paper.
        </p>
        <div className="grid gap-2 sm:grid-cols-2">
          <button type="button" onClick={onRestart} className="rounded-xl bg-brand-600 px-5 py-3 text-sm font-bold text-white hover:bg-brand-700">
            Try another mock
          </button>
          <Link href="/pricing" className="rounded-xl border-2 border-brand-200 px-5 py-3 text-center text-sm font-bold text-brand-700 hover:bg-brand-50">
            Get full access for {ACCESS_PRICE}
          </Link>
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
