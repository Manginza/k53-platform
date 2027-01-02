'use client'

import { useState } from 'react'

export default function NudgePreferenceToggle({ initialOptIn }: { initialOptIn: boolean }) {
  const [optIn, setOptIn] = useState(initialOptIn)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const toggle = async () => {
    const next = !optIn
    setSaving(true)
    setError(null)
    setOptIn(next) // optimistic
    try {
      const res = await fetch('/api/whatsapp/nudge-preference', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ optIn: next }),
      })
      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        throw new Error(body?.error ?? 'Could not save your preference.')
      }
    } catch (e) {
      setOptIn(!next) // revert
      setError(e instanceof Error ? e.message : 'Could not save your preference.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="rounded-2xl bg-white p-6 shadow-md">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-xl" aria-hidden="true">💬</span>
            <h3 className="font-bold text-gray-900">WhatsApp study reminders</h3>
          </div>
          <p className="mt-1 text-sm text-gray-500">
            Get the occasional nudge on WhatsApp — keep a streak alive, clear your review questions, or a
            heads-up before your access expires. Reply <strong>STOP</strong> on WhatsApp any time.
          </p>
          {error && <p className="mt-2 text-xs font-semibold text-red-600">{error}</p>}
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={optIn}
          aria-label="WhatsApp study reminders"
          disabled={saving}
          onClick={toggle}
          className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${optIn ? 'bg-green-600' : 'bg-gray-300'} ${saving ? 'opacity-60' : ''}`}
        >
          <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${optIn ? 'translate-x-6' : 'translate-x-1'}`} />
        </button>
      </div>
    </div>
  )
}
