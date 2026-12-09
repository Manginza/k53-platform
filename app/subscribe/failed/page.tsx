import Link from 'next/link'
import BuyAccessButton from '@/components/BuyAccessButton'
import TrackOnView from '@/components/TrackOnView'
import WhatsAppIcon from '@/components/icons/WhatsAppIcon'
import { PAID_SUPPORT_DISPLAY_LOCAL, WHATSAPP_QUERIES_URL } from '@/lib/contact'

export default function SubscribeFailedPage() {
  return (
    <main className="min-h-screen bg-gray-50 flex items-center justify-center px-4" data-track-location="checkout_failed">
      <TrackOnView event="paywall_view" params={{ surface: 'checkout_failed' }} />
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 max-w-md w-full text-center">

        <h1 className="text-2xl font-extrabold text-gray-900 mb-2">
          Payment unsuccessful
        </h1>
        <p className="text-gray-500 text-sm mb-6">
          Your payment could not be processed. You have not been charged.
          Check your card details and try again.
        </p>

        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-sm text-amber-800 mb-6 text-left space-y-1">
          <div className="font-semibold mb-1">Common reasons for failure:</div>
          <div>• Insufficient funds</div>
          <div>• Card details entered incorrectly</div>
          <div>• 3D Secure authentication was cancelled</div>
          <div>• Card not enabled for online transactions</div>
        </div>

        <div className="flex flex-col gap-3">
          <BuyAccessButton label="Try card again" />
          <a
            href={WHATSAPP_QUERIES_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 w-full border border-gray-200 text-gray-700 font-semibold py-3 rounded-xl hover:bg-gray-50 transition-colors"
          >
            <WhatsAppIcon className="w-5 h-5 text-green-600" />
            WhatsApp help · {PAID_SUPPORT_DISPLAY_LOCAL}
          </a>
          <Link
            href="/"
            className="block border-2 border-gray-200 text-gray-600 font-semibold py-3 rounded-xl hover:border-gray-400 transition-colors"
          >
            Back to home
          </Link>
        </div>
      </div>
    </main>
  )
}
