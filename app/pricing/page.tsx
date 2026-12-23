import type { Metadata } from 'next'
import Link from 'next/link'
import { canonical, jsonLd } from '@/lib/site'
import BuyAccessButton from '@/components/BuyAccessButton'
import PayFastButton from '@/components/PayFastButton'
import { isPayfastEnabled } from '@/lib/payfast'
import TrackOnView from '@/components/TrackOnView'
import { createClient } from '@/lib/supabase-server'
import { createAdminClient } from '@/lib/supabase-admin'
import { accessDurationDaysFor } from '@/lib/entitlement'
import WhatsAppIcon from '@/components/icons/WhatsAppIcon'
import {
  WHATSAPP_URL, WHATSAPP_QUERIES_URL, ACCESS_PRICE, ACCESS_PRICE_CENTS, ACCESS_PRICE_ORIGINAL,
  ACCESS_DISCOUNT_LABEL, ACCESS_DURATION_DAYS, PAID_SUPPORT_DISPLAY_LOCAL, isFreePromoActive,
} from '@/lib/contact'

export const metadata: Metadata = {
  title: 'Pricing: K53 Full Access',
  description: `Unlock every K53 practice test, study notes, PDFs and videos for ${ACCESS_PRICE} (${ACCESS_DURATION_DAYS} days). Pay by card or on WhatsApp.`,
  alternates: canonical('/pricing'),
}

const FEATURES = [
  'Unlimited timed practice tests (Code 8 and Code 10, 11 & 14)',
  'Full Live Notes — Road Signs Manual + Rules of the Road',
  'All study resources & PDFs',
  'All study videos',
]

const productSchema = {
  '@context': 'https://schema.org',
  '@type': 'Product',
  name: 'SK Driving K53 Full Access',
  description: `Unlimited K53 practice tests, study notes, resources and videos for ${ACCESS_DURATION_DAYS} days.`,
  brand: { '@type': 'Brand', name: 'SK Driving' },
  url: 'https://www.skdriving.co.za/pricing',
  offers: {
    '@type': 'Offer',
    url: 'https://www.skdriving.co.za/pricing',
    priceCurrency: 'ZAR',
    price: '99.00',
    availability: 'https://schema.org/InStock',
  },
}

/**
 * Resolved per visitor, because a customer grandfathered onto the old plan
 * buys a longer window than the current standard one and must see the window
 * they will actually get. Anonymous visitors, and anyone whose lookup fails,
 * see the standard offer.
 *
 * The product schema above deliberately keeps the standard window: that is
 * the public offer, and it must not vary by who is reading the page.
 */
async function resolveDurationDays(): Promise<number> {
  try {
    const { data: { user } } = await createClient().auth.getUser()
    if (!user) return ACCESS_DURATION_DAYS
    return await accessDurationDaysFor(createAdminClient(), user.id)
  } catch {
    return ACCESS_DURATION_DAYS
  }
}

export default async function PricingPage({
  searchParams,
}: {
  searchParams?: { account?: string; cancelled?: string; payfast_cancelled?: string }
}) {
  const isPrequalified = searchParams?.account === 'prequalified'
  const cancelled = searchParams?.cancelled === '1'
  const payfastEnabled = isPayfastEnabled()
  const payfastCancelled = payfastEnabled && searchParams?.payfast_cancelled === '1'
  const durationDays = await resolveDurationDays()
  const freeNow = isFreePromoActive()

  return (
    <main className="bg-gray-50 min-h-screen">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(productSchema) }} />
      {freeNow && (
        <div className="bg-green-600 text-white px-4 py-5 text-center">
          <p className="text-lg sm:text-xl font-extrabold">🎉 The full K53 course is 100% free right now</p>
          <p className="text-green-50 text-sm mt-1">No payment needed — everything below is unlocked for everyone.</p>
          <Link
            href="/courses"
            className="inline-block mt-3 bg-white text-green-700 font-bold px-6 py-2.5 rounded-full text-sm hover:bg-green-50 transition-colors"
          >
            Start learning free
          </Link>
        </div>
      )}
      <TrackOnView event="view_item" params={{ item_name: 'full_access', value: ACCESS_PRICE_CENTS / 100, currency: 'ZAR' }} />
      {cancelled && <TrackOnView event="paywall_view" params={{ surface: 'checkout_cancelled' }} />}
      <div className="bg-blue-700 text-white py-14 px-4 text-center">
        <span className="text-xs font-bold tracking-widest uppercase text-blue-200 block mb-3">SK Driving</span>
        <h1 className="text-3xl sm:text-4xl font-extrabold mb-3 leading-tight">K53 Full Access Pricing</h1>
        <p className="text-blue-100 text-base sm:text-lg max-w-xl mx-auto">
          Try any test free first. Unlock everything for{' '}
          <span className="line-through opacity-60 mr-1">{ACCESS_PRICE_ORIGINAL}</span>
          <span className="font-extrabold text-white">{ACCESS_PRICE}</span>.
        </p>
        <span className="inline-block mt-3 bg-yellow-300 text-blue-900 text-xs font-extrabold tracking-wide uppercase px-3 py-1 rounded-full">
          {ACCESS_DISCOUNT_LABEL}
        </span>
      </div>

      <div className="max-w-md mx-auto px-4 py-10">
        {isPrequalified && (
          <div className="mb-6 rounded-2xl border border-amber-300 bg-amber-50 px-5 py-4 text-sm text-amber-900">
            <p className="font-bold">Your pre-qualified account is ready.</p>
            <p className="mt-1">Complete payment below to activate premium access. Signing in alone does not unlock paid features.</p>
          </div>
        )}
        <div className="relative bg-white rounded-2xl border-2 border-blue-600 shadow-lg p-7">
          {/* Discount ribbon */}
          <span className="absolute -top-3 right-5 bg-red-600 text-white text-xs font-extrabold tracking-wider uppercase px-3 py-1 rounded-full shadow">
            {ACCESS_DISCOUNT_LABEL}
          </span>

          <div className="text-center mb-5">
            <div className="text-xs font-bold text-blue-600 uppercase tracking-widest mb-1">Full Access</div>
            <div className="flex items-end justify-center gap-2">
              <span className="text-2xl font-semibold text-gray-400 line-through mb-1">{ACCESS_PRICE_ORIGINAL}</span>
              <span className="text-4xl font-extrabold text-blue-700">{ACCESS_PRICE}</span>
              <span className="text-sm text-gray-400 mb-1">/ {durationDays} days</span>
            </div>
            <p className="text-xs text-gray-500 mt-1">
              Previous price {ACCESS_PRICE_ORIGINAL}. This is the current price.
            </p>
          </div>

          <ul className="space-y-2 mb-6">
            {FEATURES.map(f => (
              <li key={f} className="flex items-start gap-2 text-sm text-gray-700">
                <span className="text-green-500 mt-0.5 font-bold shrink-0">✓</span> {f}
              </li>
            ))}
          </ul>

          {cancelled && (
            <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
              <p className="font-bold">Payment cancelled</p>
              <p className="mt-1">You have not been charged. Try the card again, or message us if the page got stuck.</p>
            </div>
          )}

          {payfastCancelled && (
            <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
              <p className="font-bold">PayFast payment cancelled</p>
              <p className="mt-1">You have not been charged. You can try PayFast again, or pay by card.</p>
            </div>
          )}

          {/* Primary: pay online with card. After a cancel, this restarts Yoco. */}
          <BuyAccessButton durationDays={durationDays} label={cancelled ? 'Try card again' : undefined} />
          {payfastEnabled ? <PayFastButton durationDays={durationDays} /> : null}

          <a
            href={WHATSAPP_URL}
            target="_blank"
            rel="noopener noreferrer"
            data-track-location="pricing"
            className="mt-3 flex items-center justify-center gap-2 w-full text-sm font-semibold text-gray-600 py-2 hover:text-green-700"
          >
            <WhatsAppIcon className="w-4 h-4 text-green-600" />
            Or pay {ACCESS_PRICE} on WhatsApp
          </a>

          {cancelled && (
            <a
              href={WHATSAPP_QUERIES_URL}
              target="_blank"
              rel="noopener noreferrer"
              data-track-location="checkout_cancelled"
              className="mt-1 flex items-center justify-center gap-2 w-full rounded-xl border border-gray-200 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50"
            >
              <WhatsAppIcon className="w-4 h-4 text-green-600" />
              WhatsApp help · {PAID_SUPPORT_DISPLAY_LOCAL}
            </a>
          )}

          <div className="flex flex-col gap-1 mt-2">
            <Link href="/login?next=/pricing%3Fpay%3D1" className="block text-center text-blue-700 font-semibold py-2 hover:underline text-sm">
              Already have an account? Log in
            </Link>
            <Link href="/login?next=/subscribe/success" className="block text-center text-green-700 font-semibold py-2 hover:underline text-sm">
              Paid already but can&apos;t get in? Log in here
            </Link>
          </div>

          <p className="text-xs text-gray-400 text-center mt-2">
            First create your account, then pay securely by card with Yoco. Premium
            access activates only after payment is verified. Or message us on WhatsApp for help.
          </p>

          <p className="text-xs text-center mt-3 pt-3 border-t border-gray-100 text-gray-500">
            Trouble checking out or paid but not unlocked?{' '}
            <a href={WHATSAPP_QUERIES_URL} target="_blank" rel="noopener noreferrer" className="text-green-600 font-semibold hover:underline">
              WhatsApp our support
            </a>
          </p>
        </div>
      </div>
    </main>
  )
}
