import type { Metadata } from 'next'
import Link from 'next/link'
import { createClient } from '@/lib/supabase-server'
import { hasFullAccess } from '@/lib/access'
import { loadReviewDeck } from '@/lib/review-deck-server'
import ReviewDeck from '@/components/review/ReviewDeck'
import { NOINDEX } from '@/lib/site'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Review your mistakes | SA Learners Licence',
  description: 'Work through the K53 questions you got wrong and lock in what you missed.',
  robots: NOINDEX,
}

function Shell({ children }: { children: React.ReactNode }) {
  return <main className="mx-auto max-w-2xl px-4 py-12 space-y-6">{children}</main>
}

export default async function ReviewPage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    return (
      <Shell>
        <div className="rounded-2xl border border-gray-200 bg-white p-8 text-center shadow-sm">
          <div className="text-5xl">👤</div>
          <h1 className="mt-3 text-xl font-extrabold text-gray-900">Log in to review your mistakes</h1>
          <p className="mt-2 text-sm text-gray-500">Your review deck is built from the tests you have taken.</p>
          <Link href="/login?next=/review" className="mt-5 inline-block rounded-lg bg-blue-700 px-6 py-2.5 text-sm font-semibold text-white hover:bg-blue-800">Log in</Link>
        </div>
      </Shell>
    )
  }

  const premium = await hasFullAccess()
  if (!premium) {
    return (
      <Shell>
        <div className="rounded-2xl border border-blue-200 bg-blue-50 p-8 text-center shadow-sm">
          <div className="text-5xl">🎯</div>
          <h1 className="mt-3 text-xl font-extrabold text-gray-900">Review your mistakes with full access</h1>
          <p className="mx-auto mt-2 max-w-md text-sm text-gray-600">
            Full access turns every wrong answer into a personal revision deck — plus Live Notes, Road Signs and study videos.
          </p>
          <Link href="/pricing" className="mt-5 inline-block rounded-lg bg-blue-700 px-6 py-2.5 text-sm font-semibold text-white hover:bg-blue-800">Get full access</Link>
        </div>
      </Shell>
    )
  }

  const deck = await loadReviewDeck(supabase, user.id)

  return (
    <Shell>
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-blue-600">Study buddy</p>
        <h1 className="mt-1 text-2xl font-extrabold text-gray-900">Review your mistakes</h1>
        <p className="mt-1 text-sm text-gray-500">The questions you most recently got wrong, ready to practise.</p>
      </div>

      {deck.length === 0 ? (
        <div className="rounded-2xl border border-green-200 bg-green-50 p-8 text-center shadow-sm">
          <div className="text-5xl">✅</div>
          <h2 className="mt-3 text-xl font-extrabold text-gray-900">Nothing to review right now</h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-gray-600">
            You have no outstanding wrong answers. Take another test to keep sharpening — anything you miss will show up here.
          </p>
          <Link href="/courses" className="mt-5 inline-block rounded-lg bg-blue-700 px-6 py-2.5 text-sm font-semibold text-white hover:bg-blue-800">Take a test</Link>
        </div>
      ) : (
        <ReviewDeck questions={deck} />
      )}
    </Shell>
  )
}
