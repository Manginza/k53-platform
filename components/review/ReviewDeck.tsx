'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import type { QuizQuestion } from '@/lib/types'

type Option = 'A' | 'B' | 'C'

function shuffle<T>(input: T[]): T[] {
  const arr = [...input]
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

const optionText = (q: QuizQuestion, key: Option) =>
  ({ A: q.option_a, B: q.option_b, C: q.option_c }[key])

export default function ReviewDeck({ questions }: { questions: QuizQuestion[] }) {
  const deck = useMemo(() => shuffle(questions), [questions])
  const [index, setIndex] = useState(0)
  const [selected, setSelected] = useState<Option | null>(null)
  const [correctCount, setCorrectCount] = useState(0)
  const [done, setDone] = useState(false)

  const total = deck.length
  const q = deck[index]

  const choose = (key: Option) => {
    if (selected) return
    setSelected(key)
    if (key === q.correct_answer) setCorrectCount(c => c + 1)
  }

  const next = () => {
    if (index + 1 >= total) {
      setDone(true)
      return
    }
    setIndex(i => i + 1)
    setSelected(null)
  }

  if (done) {
    return (
      <div className="rounded-2xl border border-gray-200 bg-white p-8 text-center shadow-sm">
        <div className="text-5xl">🎯</div>
        <h2 className="mt-3 text-xl font-extrabold text-gray-900">Review complete</h2>
        <p className="mt-2 text-sm text-gray-600">
          You worked through {total} question{total === 1 ? '' : 's'} and got{' '}
          <strong className="text-gray-900">{correctCount}</strong> right this time.
        </p>
        <p className="mx-auto mt-3 max-w-md text-xs text-gray-500">
          Questions leave your review list once you answer them correctly in a real test — so take
          the related test again to clear them for good.
        </p>
        <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Link href="/courses" className="inline-flex min-h-11 items-center justify-center rounded-xl bg-blue-700 px-5 py-3 text-sm font-bold text-white hover:bg-blue-800">
            Take a test
          </Link>
          <Link href="/account" className="inline-flex min-h-11 items-center justify-center rounded-xl border-2 border-gray-200 bg-white px-5 py-3 text-sm font-bold text-gray-700 hover:bg-gray-50">
            Back to dashboard
          </Link>
        </div>
      </div>
    )
  }

  const revealed = selected !== null

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-xs font-semibold text-gray-500">
        <span>Question {index + 1} of {total}</span>
        <span>{correctCount} correct so far</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-gray-100">
        <div className="h-full rounded-full bg-blue-600 transition-all" style={{ width: `${Math.round(((index + (revealed ? 1 : 0)) / total) * 100)}%` }} />
      </div>

      <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6">
        <p className="text-base font-bold text-gray-900">{q.question}</p>
        {q.image_url && (
          <div className="mt-3">
            <img
              src={q.image_url}
              alt=""
              className="max-h-48 rounded-lg border border-gray-100 object-contain"
              onError={e => { (e.target as HTMLImageElement).style.display = 'none' }}
            />
          </div>
        )}

        <div className="mt-4 space-y-2">
          {(['A', 'B', 'C'] as Option[]).map(key => {
            const isCorrect = key === q.correct_answer
            const isChosen = key === selected
            const tone = !revealed
              ? 'border-gray-200 bg-white hover:border-blue-300 hover:bg-blue-50'
              : isCorrect
                ? 'border-green-500 bg-green-50'
                : isChosen
                  ? 'border-red-500 bg-red-50'
                  : 'border-gray-200 bg-white opacity-70'
            return (
              <button
                key={key}
                type="button"
                onClick={() => choose(key)}
                disabled={revealed}
                className={`flex w-full items-start gap-3 rounded-xl border-2 px-4 py-3 text-left text-sm transition-colors ${tone}`}
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gray-100 text-xs font-bold text-gray-700">{key}</span>
                <span className="flex-1 text-gray-800">{optionText(q, key)}</span>
                {revealed && isCorrect && <span className="text-green-600">✓</span>}
                {revealed && isChosen && !isCorrect && <span className="text-red-600">✗</span>}
              </button>
            )
          })}
        </div>

        {revealed && (
          <div className={`mt-4 rounded-xl px-4 py-3 text-sm ${selected === q.correct_answer ? 'bg-green-50 text-green-800' : 'bg-amber-50 text-amber-900'}`}>
            <p className="font-bold">
              {selected === q.correct_answer ? 'Correct!' : `Not quite — the answer is ${q.correct_answer}.`}
            </p>
            {q.explanation && <p className="mt-1 leading-relaxed">{q.explanation}</p>}
          </div>
        )}

        {revealed && (
          <button
            type="button"
            onClick={next}
            className="mt-4 inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-blue-700 px-5 py-3 text-sm font-bold text-white hover:bg-blue-800 sm:w-auto"
          >
            {index + 1 >= total ? 'Finish review' : 'Next question'}
          </button>
        )}
      </div>
    </div>
  )
}
