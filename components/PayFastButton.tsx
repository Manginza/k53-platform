'use client'

/**
 * Second checkout option. Rendered only when the server says PayFast is on.
 * Posts a signed form to PayFast. Does not start a Yoco checkout and does
 * not write the Yoco localStorage key.
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase-browser'
import { ACCESS_PRICE, ACCESS_PRICE_CENTS, ACCESS_DURATION_DAYS } from '@/lib/contact'
import { track } from '@/lib/analytics'
import { getAccessStatus } from '@/lib/access-cache'

const STORAGE_KEY = 'sk_payfast'

interface PayfastField { name: string; value: string }

export default function PayFastButton({
  className = '',
  durationDays: durationDaysProp,
}: {
  className?: string
  durationDays?: number
}) {
  const router = useRouter()
  const supabase = useMemo(() => createClient(), [])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [activeUntil, setActiveUntil] = useState<string | null>(null)
  const [fetchedDays, setFetchedDays] = useState(ACCESS_DURATION_DAYS)
  const durationDays = durationDaysProp ?? fetchedDays

  useEffect(() => {
    if (durationDaysProp != null) return
    let cancelled = false
    getAccessStatus()
      .then(status => {
        if (!cancelled && status.accessDurationDays) setFetchedDays(status.accessDurationDays)
      })
      .catch(() => {})
    return () => { cancelled = true }
  }, [durationDaysProp])

  const pay = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/payfast/create-checkout', { method: 'POST' })
      if (res.status === 401) {
        router.push('/register?next=' + encodeURIComponent('/pricing?payfast=1'))
        return
      }
      const body = await res.json()
      if (res.status === 409 && body.alreadyActive) {
        setActiveUntil(body.activeUntil ?? 'lifetime')
        setLoading(false)
        return
      }
      const fields = body.fields as PayfastField[] | undefined
      if (!res.ok || !body.action || !Array.isArray(fields) || fields.length === 0) {
        throw new Error(body.error ?? 'Could not start PayFast.')
      }
      if (typeof body.paymentId === 'string') {
        try { localStorage.setItem(STORAGE_KEY, body.paymentId) } catch { /* the return page can still wait */ }
      }
      track('begin_checkout', {
        value: ACCESS_PRICE_CENTS / 100,
        currency: 'ZAR',
        page: window.location.pathname,
        payment_method: 'payfast',
      })
      const form = document.createElement('form')
      form.method = 'POST'
      form.action = body.action
      for (const field of fields) {
        const input = document.createElement('input')
        input.type = 'hidden'
        input.name = field.name
        input.value = field.value
        form.appendChild(input)
      }
      document.body.appendChild(form)
      form.submit()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start PayFast. Please try the card option.')
      setLoading(false)
    }
  }, [router])

  useEffect(() => {
    if (typeof window === 'undefined') return
    const shouldPay = new URLSearchParams(window.location.search).get('payfast') === '1'
    if (!shouldPay) return
    let cancelled = false
    ;(async () => {
      const { data: { session } } = await supabase.auth.getSession()
      if (cancelled || !session) return
      try {
        const url = new URL(window.location.href)
        url.searchParams.delete('payfast')
        window.history.replaceState({}, '', url.toString())
      } catch { /* keep the param rather than loop */ }
      void pay()
    })()
    return () => { cancelled = true }
  }, [supabase, pay])

  if (activeUntil) {
    const until = activeUntil === 'lifetime'
      ? null
      : new Date(activeUntil).toLocaleDateString('en-ZA', { day: 'numeric', month: 'long', year: 'numeric' })
    return (
      <div className={className}>
        <div className="rounded-xl border-2 border-green-200 bg-green-50 p-4 text-center">
          <p className="font-bold text-green-900">You already have full access</p>
          <p className="text-sm text-green-800 mt-1 mb-3">
            {until ? <>Your access runs until <strong>{until}</strong>. There is nothing to pay.</> : 'There is nothing to pay.'}
          </p>
          <a href="/courses" className="block w-full bg-green-600 text-white font-bold py-3 rounded-xl hover:bg-green-700 transition-colors">
            Go to the course
          </a>
        </div>
      </div>
    )
  }

  return (
    <div className={className}>
      <button
        type="button"
        onClick={pay}
        disabled={loading}
        className="mt-3 flex items-center justify-center gap-2 w-full border-2 border-blue-700 text-blue-800 font-bold py-3.5 px-4 rounded-xl hover:bg-blue-50 transition-colors disabled:opacity-60 text-center leading-snug"
      >
        {loading ? 'Redirecting to PayFast…' : <>Pay {ACCESS_PRICE} with PayFast</>}
      </button>
      <p className="text-xs text-center text-gray-500 mt-1">
        Card or Instant EFT · {durationDays} days · one payment, not a subscription
      </p>
      {error && <p className="text-red-500 text-sm mt-2">{error}</p>}
    </div>
  )
}
