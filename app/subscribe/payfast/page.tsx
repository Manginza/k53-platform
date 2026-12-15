'use client'

/**
 * /subscribe/payfast — browser return from PayFast.
 *
 * PayFast's return URL does not prove the payment. This page waits until the
 * ITN has recorded it, then shows the access code. It does not call the Yoco
 * confirm or claim routes.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { ACCESS_DURATION_DAYS, WHATSAPP_QUERIES_URL } from '@/lib/contact'
import { invalidateAccessCache } from '@/lib/access-cache'
import LiveSessionCard from '@/components/LiveSessionCard'

type Phase = 'waiting' | 'done' | 'login' | 'delayed' | 'unavailable'

function storedPaymentId(): string {
  try { return localStorage.getItem('sk_payfast') ?? '' } catch { return '' }
}

export default function PayfastReturnPage() {
  const [phase, setPhase] = useState<Phase>('waiting')
  const [code, setCode] = useState('')
  const [days, setDays] = useState(ACCESS_DURATION_DAYS)
  const attempts = useRef(0)

  const poll = useCallback(async () => {
    const paymentId = storedPaymentId()
    if (!paymentId) {
      setPhase('delayed')
      return
    }
    try {
      const res = await fetch('/api/payfast/status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ paymentId }),
      })
      if (res.status === 404) {
        setPhase('unavailable')
        return
      }
      const body = await res.json()
      if (res.ok && body.paid) {
        if (typeof body.durationDays === 'number' && body.durationDays > 0) setDays(body.durationDays)
        if (typeof body.code === 'string') setCode(body.code)
        invalidateAccessCache()
        const accessRes = await fetch('/api/me/access', { cache: 'no-store' })
        const access = await accessRes.json()
        try { localStorage.removeItem('sk_payfast') } catch { /* the code on screen is enough */ }
        setPhase(access?.fullAccess ? 'done' : 'login')
        return
      }
    } catch { /* keep waiting */ }

    attempts.current += 1
    if (attempts.current >= 20) setPhase('delayed')
    else setTimeout(poll, 2000)
  }, [])

  useEffect(() => { void poll() }, [poll])

  const restart = useCallback(() => {
    attempts.current = 0
    setPhase('waiting')
    void poll()
  }, [poll])

  return (
    <main className="min-h-screen bg-gray-50 flex items-center justify-center px-4 py-12">
      <div className="bg-white rounded-2xl shadow-md p-8 max-w-md w-full text-center">
        {phase === 'waiting' && (
          <>
            <div className="text-5xl mb-4">⏳</div>
            <h1 className="text-2xl font-extrabold text-gray-900 mb-2">Confirming your PayFast payment…</h1>
            <p className="text-sm text-gray-500">
              Full access unlocks when PayFast confirms the payment. This page does not charge you again.
            </p>
          </>
        )}

        {phase === 'done' && (
          <>
            <div className="text-6xl mb-4">🎉</div>
            <h1 className="text-2xl font-extrabold text-gray-900 mb-2">You&apos;re in!</h1>
            <p className="text-sm text-gray-500 mb-5">Full access is unlocked on your account for {days} days.</p>
            {code && <CodeBlock code={code} />}
            <LiveSessionCard className="mb-5" />
            <Link href="/courses" className="block bg-blue-700 text-white font-bold py-3 rounded-xl hover:bg-blue-800 transition-colors">
              Start practising →
            </Link>
          </>
        )}

        {phase === 'login' && (
          <>
            <div className="text-5xl mb-4">🔐</div>
            <h1 className="text-2xl font-extrabold text-gray-900 mb-2">Payment received</h1>
            <p className="text-sm text-gray-500 mb-4">
              Your {days} days are unlocked on the account you paid with. Log in with that account to use them.
            </p>
            {code && <CodeBlock code={code} />}
            <Link href="/login?next=/courses" className="block w-full bg-blue-700 text-white font-bold py-3 rounded-xl hover:bg-blue-800 transition-colors text-center">
              Log in to continue
            </Link>
          </>
        )}

        {phase === 'delayed' && (
          <>
            <div className="text-5xl mb-4">⏳</div>
            <h1 className="text-2xl font-extrabold text-gray-900 mb-2">Still confirming with PayFast</h1>
            <p className="text-sm text-gray-500 mb-5">
              If the payment went through, access unlocks by itself. You do not need to pay again.
            </p>
            {code && <CodeBlock code={code} />}
            <div className="flex flex-col gap-3">
              <button type="button" onClick={restart} className="block w-full bg-blue-700 text-white font-bold py-3 rounded-xl hover:bg-blue-800 transition-colors">
                Check again
              </button>
              <Link href="/pricing" className="block text-gray-500 font-medium py-2 hover:text-gray-700 text-sm text-center">
                Back to pricing
              </Link>
              <a href={WHATSAPP_QUERIES_URL} target="_blank" rel="noopener noreferrer" className="block w-full text-sm text-gray-500 hover:text-gray-700 underline underline-offset-2 py-1 text-center">
                Still stuck after an hour? Message us
              </a>
            </div>
          </>
        )}

        {phase === 'unavailable' && (
          <>
            <div className="text-5xl mb-4">💳</div>
            <h1 className="text-2xl font-extrabold text-gray-900 mb-2">PayFast is not available</h1>
            <p className="text-sm text-gray-500 mb-5">The card payment option on the pricing page is unchanged.</p>
            <Link href="/pricing" className="block bg-blue-700 text-white font-bold py-3 rounded-xl hover:bg-blue-800 transition-colors">
              Back to pricing
            </Link>
          </>
        )}
      </div>
    </main>
  )
}

function CodeBlock({ code }: { code: string }) {
  return (
    <div className="rounded-xl border-2 border-blue-200 bg-blue-50 px-4 py-4 mb-5 text-left">
      <p className="text-xs font-bold uppercase tracking-wide text-blue-700 mb-1">Your access code</p>
      <p className="font-mono text-lg font-extrabold text-blue-900 tracking-wide break-all">{code}</p>
      <p className="text-xs text-blue-700 mt-2">Write this down. It unlocks the full course on the account you sign in to.</p>
    </div>
  )
}
