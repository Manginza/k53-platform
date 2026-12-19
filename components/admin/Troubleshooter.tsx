'use client'

/**
 * Troubleshooter — admin tool to diagnose a learner's login/access problem and
 * generate a working password-reset link to send them directly.
 *
 * Talks to POST /api/admin/troubleshoot (primary-admin gated).
 */
import { useState } from 'react'

interface Match {
  userId: string
  email: string
  provider: string
  emailConfirmed: boolean
  lastSignInAt: string | null
  createdAt: string | null
  recoverySentAt: string | null
  bannedUntil: string | null
  access: { active: boolean; expiresAt: string | null; source: string | null }
}

function fmt(ts: string | null): string {
  if (!ts) return '—'
  const d = new Date(ts)
  return isNaN(d.getTime()) ? '—' : d.toLocaleString('en-ZA', { dateStyle: 'medium', timeStyle: 'short' })
}

/** Plain-language read of what is wrong and what to do. */
function diagnose(m: Match): { tone: 'good' | 'warn' | 'info'; lines: string[] } {
  const lines: string[] = []
  const usesGoogle = /google/i.test(m.provider)
  const usesEmail = /email/i.test(m.provider) || !usesGoogle

  if (m.bannedUntil && new Date(m.bannedUntil).getTime() > Date.now()) {
    lines.push(`This account is blocked until ${fmt(m.bannedUntil)}.`)
  }
  if (usesGoogle && !usesEmail) {
    lines.push('Signs in with Google — there is no password to reset. Tell them to tap "Continue with Google", not the password form.')
    return { tone: 'warn', lines }
  }
  if (!m.emailConfirmed) {
    lines.push('Email is not confirmed. Confirm it below, then they can sign in or reset their password.')
    return { tone: 'warn', lines }
  }
  lines.push('Normal email + password account. Generate a recovery link below and send it to them to set a new password.')
  if (usesGoogle) lines.push('They can also sign in with Google.')
  return { tone: 'info', lines }
}

export default function Troubleshooter() {
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [matches, setMatches] = useState<Match[] | null>(null)
  const [truncated, setTruncated] = useState(false)

  async function search(e: React.FormEvent) {
    e.preventDefault()
    setError(''); setMatches(null)
    if (query.trim().length < 3) { setError('Type at least 3 characters of the email.'); return }
    setLoading(true)
    try {
      const res = await fetch('/api/admin/troubleshoot', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'search', query }),
      })
      const data = await res.json()
      if (!res.ok) { setError(data.error ?? 'Search failed.'); return }
      setMatches(data.matches ?? [])
      setTruncated(!!data.truncated)
    } catch {
      setError('Network error — please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-6">
      <form onSubmit={search} className="flex gap-2">
        <input
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder="Learner's email (full or part of it)"
          className="flex-1 border border-gray-300 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          autoComplete="off"
        />
        <button type="submit" disabled={loading} className="bg-blue-700 text-white font-semibold px-6 py-2.5 rounded-lg text-sm hover:bg-blue-800 disabled:opacity-60">
          {loading ? 'Searching…' : 'Search'}
        </button>
      </form>

      {error && <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-4 py-2">{error}</p>}

      {matches && matches.length === 0 && (
        <div className="text-sm text-gray-600 bg-amber-50 border border-amber-200 rounded-xl p-4">
          No account found for &ldquo;{query}&rdquo;. Check the spelling, or ask them for the exact email they signed up with.
          If they never registered, create the account from the admin dashboard&apos;s &ldquo;Grant access&rdquo; form.
        </div>
      )}

      {truncated && (
        <p className="text-xs text-gray-500">Showing the first 25 matches — narrow the search with more of the email.</p>
      )}

      {matches && matches.map(m => <MatchCard key={m.userId} m={m} />)}
    </div>
  )
}

function MatchCard({ m }: { m: Match }) {
  const [link, setLink] = useState('')
  const [busy, setBusy] = useState<'' | 'link' | 'confirm'>('')
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')
  const [copied, setCopied] = useState(false)
  const [confirmed, setConfirmed] = useState(m.emailConfirmed)
  const d = diagnose({ ...m, emailConfirmed: confirmed })

  async function act(action: 'recovery_link' | 'confirm_email') {
    setErr(''); setMsg(''); setBusy(action === 'recovery_link' ? 'link' : 'confirm')
    try {
      const res = await fetch('/api/admin/troubleshoot', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, email: m.email }),
      })
      const data = await res.json()
      if (!res.ok) { setErr(data.error ?? 'Action failed.'); return }
      if (action === 'recovery_link') { setLink(data.link); setMsg(data.note ?? '') }
      else { setConfirmed(true); setMsg(data.alreadyConfirmed ? 'Email was already confirmed.' : 'Email confirmed.') }
    } catch {
      setErr('Network error — please try again.')
    } finally {
      setBusy('')
    }
  }

  async function copy() {
    try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 2000) } catch { /* clipboard blocked */ }
  }

  const toneClass = d.tone === 'warn'
    ? 'bg-amber-50 border-amber-200 text-amber-900'
    : d.tone === 'good' ? 'bg-green-50 border-green-200 text-green-900' : 'bg-blue-50 border-blue-200 text-blue-900'

  return (
    <div className="border border-gray-200 rounded-2xl p-5 shadow-sm bg-white">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="min-w-0">
          <p className="font-bold text-gray-900 break-all">{m.email}</p>
          <p className="text-xs text-gray-400 break-all">{m.userId}</p>
        </div>
        <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${confirmed ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}`}>
          {confirmed ? 'Email confirmed' : 'Email NOT confirmed'}
        </span>
      </div>

      <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4 text-xs">
        <div><dt className="text-gray-400">Signs in with</dt><dd className="font-semibold text-gray-800 capitalize">{m.provider}</dd></div>
        <div><dt className="text-gray-400">Last sign-in</dt><dd className="font-semibold text-gray-800">{fmt(m.lastSignInAt)}</dd></div>
        <div><dt className="text-gray-400">Last reset sent</dt><dd className="font-semibold text-gray-800">{fmt(m.recoverySentAt)}</dd></div>
        <div>
          <dt className="text-gray-400">Paid access</dt>
          <dd className={`font-semibold ${m.access.active ? 'text-green-700' : 'text-gray-800'}`}>
            {m.access.active ? `Active · to ${fmt(m.access.expiresAt)}` : 'None active'}
          </dd>
        </div>
      </dl>

      <div className={`mt-4 rounded-xl border px-4 py-3 text-sm ${toneClass}`}>
        {d.lines.map((l, i) => <p key={i} className={i ? 'mt-1' : ''}>{l}</p>)}
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button" onClick={() => act('recovery_link')} disabled={busy !== ''}
          className="bg-blue-700 text-white font-semibold px-4 py-2 rounded-lg text-sm hover:bg-blue-800 disabled:opacity-60"
        >
          {busy === 'link' ? 'Generating…' : 'Generate recovery link'}
        </button>
        {!confirmed && (
          <button
            type="button" onClick={() => act('confirm_email')} disabled={busy !== ''}
            className="border-2 border-blue-200 text-blue-700 font-semibold px-4 py-2 rounded-lg text-sm hover:bg-blue-50 disabled:opacity-60"
          >
            {busy === 'confirm' ? 'Confirming…' : 'Confirm email'}
          </button>
        )}
      </div>

      {err && <p className="mt-3 text-sm text-red-600">{err}</p>}
      {msg && !link && <p className="mt-3 text-sm text-gray-600">{msg}</p>}

      {link && (
        <div className="mt-4 rounded-xl border border-gray-200 bg-gray-50 p-4">
          <p className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">Password-reset link (send to the learner)</p>
          <div className="flex gap-2">
            <input readOnly value={link} className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-xs bg-white break-all" onFocus={e => e.currentTarget.select()} />
            <button type="button" onClick={copy} className="shrink-0 bg-gray-800 text-white text-xs font-bold px-4 py-2 rounded-lg hover:bg-gray-900">
              {copied ? 'Copied ✓' : 'Copy'}
            </button>
          </div>
          {msg && <p className="mt-2 text-xs text-gray-500">{msg}</p>}
        </div>
      )}
    </div>
  )
}
