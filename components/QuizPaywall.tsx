'use client'

/**
 * QuizPaywall — shown when a free user's preview has expired, and when a
 * paid-only paper (the Additional Quiz) is opened without access.
 * Primary action: pay by card. The free Each Once offer and WhatsApp stay
 * available, below the card button.
 * Unlocks ALL features: unlimited timed tests, Live Notes, Road Rules, Videos.
 */
import Link from 'next/link'
import BuyAccessButton from '@/components/BuyAccessButton'
import TrackOnView from '@/components/TrackOnView'
import WhatsAppIcon from '@/components/icons/WhatsAppIcon'
import { WHATSAPP_URL, ACCESS_PRICE, ACCESS_DURATION_DAYS } from '@/lib/contact'

const FEATURES = [
  { icon: '📝', label: 'Unlimited timed practice tests', sub: '1 minute per question — just like the real exam' },
  { icon: '📖', label: 'Full Live Notes', sub: 'All 18 chapters of the Road Signs Manual + quizzes' },
  { icon: '📜', label: 'Rules of the Road', sub: '8 chapters with end-of-chapter exam questions' },
  { icon: '🎬', label: 'Video lessons', sub: 'Session recordings you can watch anytime' },
  { icon: '🗂️', label: 'Study resources', sub: 'Guides, notes and Code 10, 11 & 14 memo slides' },
]

const DEFAULT_TITLE = `Unlock unlimited tests and full explanations for ${ACCESS_PRICE}`

export default function QuizPaywall({
  courseId,
  trialCta = false,
  title = DEFAULT_TITLE,
}: {
  courseId: number
  trialCta?: boolean
  /** Heading. The price and the buy button stay the same. */
  title?: string
}) {
  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4 py-10" data-track-location="paywall">
      <TrackOnView event="paywall_view" params={{ course_id: courseId, surface: 'quiz_paywall' }} />
      <div className="bg-white rounded-2xl shadow-xl max-w-md w-full overflow-hidden">

        <div className="bg-blue-700 text-white px-8 py-6 text-center">
          <h1 className="text-2xl font-extrabold mb-2 leading-tight">{title}</h1>
          <p className="text-blue-100 text-sm">
            <strong className="text-white text-lg">{ACCESS_PRICE}</strong>
            {' '}for {ACCESS_DURATION_DAYS} days · card or WhatsApp
          </p>
        </div>

        <div className="px-8 py-6">

          <p className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-3">What you unlock</p>
          <ul className="space-y-3 mb-6">
            {FEATURES.map(f => (
              <li key={f.label} className="flex items-start gap-3">
                <span className="text-xl shrink-0" aria-hidden="true">{f.icon}</span>
                <div>
                  <p className="text-sm font-semibold text-gray-900">{f.label}</p>
                  <p className="text-xs text-gray-400">{f.sub}</p>
                </div>
              </li>
            ))}
          </ul>

          <BuyAccessButton />

          {trialCta && (
            <div className="mt-5 rounded-xl border border-green-200 bg-green-50 p-4 text-center">
              <p className="text-sm font-bold text-green-900">Each Once Special</p>
              <p className="mt-1 mb-3 text-xs text-green-800">
                Register free for a 2-minute go at every test, and see your combined score.
              </p>
              <Link
                href={`/register?trial=1&next=${encodeURIComponent(`/courses/${courseId}`)}`}
                className="block w-full rounded-xl border-2 border-green-600 py-3 font-bold text-green-800 hover:bg-green-100 transition-colors"
              >
                Register free — try each test once
              </Link>
            </div>
          )}

          <a
            href={WHATSAPP_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 flex items-center justify-center gap-2 w-full text-sm font-semibold text-gray-600 py-2 hover:text-green-700"
          >
            <WhatsAppIcon className="w-4 h-4 text-green-600" />
            Or pay {ACCESS_PRICE} on WhatsApp
          </a>

          <div className="flex gap-3 mt-3">
            <Link
              href="/login"
              className="flex-1 text-center text-blue-700 font-semibold py-2.5 rounded-xl border border-blue-200 hover:bg-blue-50 transition-colors text-sm"
            >
              Log in
            </Link>
            <Link
              href={`/courses/${courseId}`}
              className="flex-1 text-center text-gray-500 font-medium py-2.5 rounded-xl border border-gray-200 hover:bg-gray-50 transition-colors text-sm"
            >
              Back to course
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
