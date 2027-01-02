'use client'

import Link from 'next/link'
import BuyAccessButton from '@/components/BuyAccessButton'
import {
  ACCESS_DISCOUNT_LABEL, ACCESS_DURATION_DAYS, ACCESS_PRICE, ACCESS_PRICE_ORIGINAL,
} from '@/lib/contact'

/**
 * UpgradeCard — the conversion moment after a learner finishes their FREE first
 * code test without paid access. Shown whatever the score:
 *   - passed: "you're ready, unlock everything"
 *   - not passed: "you're close — full access has the Live Notes, Road Signs &
 *     Rules and Videos that close exactly these gaps".
 * When the learner is not signed in it also invites a free account, so their
 * progress is saved and the study-buddy coaching can start.
 */
export default function UpgradeCard({
  passed,
  isLoggedIn,
}: {
  passed: boolean
  isLoggedIn: boolean
}) {
  return (
    <section
      className="rounded-2xl border border-brand-200 bg-white overflow-hidden mb-6"
      data-track-location="free_first_test_upgrade"
    >
      <div className="bg-gradient-to-br from-brand-800 to-brand-700 text-white px-5 py-5">
        <p className="text-xs font-bold uppercase tracking-widest text-accent-400">
          {passed ? 'You’re ready for the real thing' : 'You’re closer than you think'}
        </p>
        <h2 className="mt-1 text-xl font-extrabold">
          {passed ? 'Unlock the full course and finish strong' : 'Unlock full access and close the gap'}
        </h2>
        <p className="mt-1 text-sm text-white/90 leading-relaxed">
          {passed
            ? 'Great result. Full access opens every Code 8 and Code 10, 11 & 14 test, the final exam, Live Notes, Road Signs & Rules and the videos — everything you need to be exam-ready.'
            : 'Almost there. Full access gives you the Live Notes, Road Signs & Rules and videos that explain exactly what you just missed, plus every timed test and the final exam.'}
        </p>
      </div>

      <div className="px-5 py-5 space-y-4">
        <div className="rounded-xl border border-brand-200 bg-brand-50 px-4 py-4">
          <p className="text-xs font-bold uppercase tracking-widest text-brand-700">{ACCESS_DISCOUNT_LABEL} today</p>
          <dl className="mt-3 space-y-1.5 text-sm">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-gray-600">Regular price</dt>
              <dd className="font-semibold tabular-nums text-gray-500 line-through">{ACCESS_PRICE_ORIGINAL}</dd>
            </div>
            <div className="flex items-center justify-between gap-3 border-t border-brand-200 pt-2">
              <dt className="font-bold text-gray-900">Unlock full access</dt>
              <dd className="text-lg font-extrabold tabular-nums text-brand-800">{ACCESS_PRICE}</dd>
            </div>
          </dl>
          <p className="mt-2 text-xs text-gray-600">
            {ACCESS_PRICE} for {ACCESS_DURATION_DAYS} days of full access. Card payment, same as the pricing page.
          </p>
        </div>

        <div data-track="cta_click" data-track-location="free_first_test_upgrade">
          <BuyAccessButton label={`Unlock full access for ${ACCESS_PRICE}`} />
        </div>

        {!isLoggedIn && (
          <p className="text-center text-sm text-gray-600">
            Not ready to pay?{' '}
            <Link href="/register?next=/account" className="font-bold text-brand-700 underline">
              Create a free account
            </Link>{' '}
            to save your results and get a personal study plan.
          </p>
        )}
      </div>
    </section>
  )
}
