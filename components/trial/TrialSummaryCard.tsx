/**
 * TrialSummaryCard — "Each Once" progress, combined score and upgrade pitch.
 *
 * Shown on the results screen after a free attempt, and in place of the quiz
 * when a learner reopens a test they already used. Once every test for the
 * code is done it shows one combined score and invites them to buy access.
 */
import Link from 'next/link'
import BuyAccessButton from '@/components/BuyAccessButton'
import TrackOnView from '@/components/TrackOnView'
import WhatsAppIcon from '@/components/icons/WhatsAppIcon'
import { WHATSAPP_URL, ACCESS_PRICE } from '@/lib/contact'
import { trialTestRate, weakestTrialTests, type TrialSummary } from '@/lib/trial'

export default function TrialSummaryCard({ summary }: { summary: TrialSummary }) {
  const { tests, completed, allDone, nextTest, courseId, courseTitle } = summary
  const passed = summary.overallPercentage >= 75
  const weakest = weakestTrialTests(tests)
  const weakNumbers = new Set(weakest.map(test => test.testNumber))
  const unlockLabel = `Unlock explanations and unlimited tests for ${ACCESS_PRICE}`

  return (
    <section className="rounded-2xl border-2 border-blue-200 bg-white shadow-sm overflow-hidden" data-track-location="each_once_results">
      <TrackOnView event="paywall_view" params={{ surface: 'each_once_results', course_id: courseId }} />
      <div className="bg-blue-700 px-5 py-4 text-white">
        <div className="text-xs font-bold uppercase tracking-widest text-blue-200">Each Once Special</div>
        <h2 className="text-lg font-extrabold">
          {allDone ? `Your overall ${courseTitle} score` : `Free attempts used: ${completed} of ${tests.length}`}
        </h2>
      </div>

      <div className="p-5">
        {allDone && summary.overallTotal > 0 && (
          <div className="mb-4 text-center">
            <div className={`text-5xl font-extrabold ${passed ? 'text-green-600' : 'text-amber-600'}`}>
              {summary.overallPercentage}%
            </div>
            <div className="mt-1 text-sm text-gray-500">
              {summary.overallScore} correct out of {summary.overallTotal} across all {tests.length} tests
            </div>
          </div>
        )}

        <ul className="mb-4 divide-y divide-gray-100 rounded-xl border border-gray-100 text-sm">
          {tests.map(t => {
            const rate = trialTestRate(t)
            const isWeak = weakNumbers.has(t.testNumber)
            return (
              <li key={t.testNumber} className={`flex items-center justify-between px-4 py-2.5 ${isWeak ? 'bg-amber-50' : ''}`}>
                <span className="font-medium text-gray-800">
                  Test {t.testNumber}
                  {isWeak ? <span className="mt-0.5 block text-xs font-bold uppercase tracking-wide text-amber-800">Weakest</span> : null}
                </span>
                {t.done ? (
                  <span className="text-gray-600">
                    {rate != null && t.score != null && t.total ? `${t.score}/${t.total} · ${Math.round(rate * 100)}%` : 'Time ran out'}
                  </span>
                ) : (
                  <Link href={`/quiz/${courseId}?test=${t.testNumber}`} className="font-semibold text-blue-700 hover:underline">
                    Take it free →
                  </Link>
                )}
              </li>
            )
          })}
        </ul>

        {!allDone && nextTest != null && (
          <Link
            href={`/quiz/${courseId}?test=${nextTest}`}
            className="mb-4 block w-full rounded-xl bg-blue-600 py-3 text-center font-bold text-white hover:bg-blue-700 transition-colors"
          >
            Continue with Test {nextTest} →
          </Link>
        )}

        <div className="rounded-xl bg-blue-50 p-4">
          <p className="mb-3 text-sm text-blue-900">
            {weakest.length > 0
              ? `Spend your next practice on ${weakest.map(test => `Test ${test.testNumber}`).join(' and ')}. Full explanations and unlimited retakes are included.`
              : 'Full explanations and unlimited retakes are included with full access.'}
          </p>
          <BuyAccessButton label={unlockLabel} />
          <a
            href={WHATSAPP_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 flex items-center justify-center gap-2 text-sm font-semibold text-gray-600 hover:text-green-700"
          >
            <WhatsAppIcon className="w-4 h-4 text-green-600" />
            Or pay {ACCESS_PRICE} on WhatsApp
          </a>
        </div>
      </div>
    </section>
  )
}
