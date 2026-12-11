/**
 * POST /api/admin/troubleshoot — look up a learner and fix access problems.
 *
 * Primary-admin only. Three actions (via the `action` field):
 *
 *   'search' (default) — find accounts by exact email or email substring, and
 *       report what support usually needs: does the account exist, is the email
 *       confirmed, when did they last sign in, when was a recovery link last
 *       sent, which sign-in provider they use, and whether they have active
 *       paid access. The UI turns this into a plain-language diagnosis.
 *
 *   'recovery_link' — generate a password-reset link for one account WITHOUT
 *       sending an email (Supabase admin.generateLink returns the link; it does
 *       not deliver it). The admin copies the link and sends it to the learner
 *       directly, so a broken or undelivered reset email never blocks anyone.
 *
 *   'confirm_email' — mark a stuck account's email as confirmed.
 *
 * The recovery link is a credential: this route returns it only to an
 * authenticated primary admin over HTTPS, the same trust level as /api/admin/grant.
 */
import { NextRequest, NextResponse } from 'next/server'
import { getPrimaryAdminUser } from '@/lib/admin'
import { createAdminClient } from '@/lib/supabase-admin'
import type { User } from '@supabase/supabase-js'

export const dynamic = 'force-dynamic'

/**
 * Where the reset link lands. Must be on Supabase's "Redirect URLs" allow list,
 * or Supabase silently swaps it for the project Site URL. Mirrors the constant
 * in app/api/auth/forgot-password/route.ts — keep them in step.
 */
const RESET_ORIGIN = (process.env.AUTH_REDIRECT_ORIGIN || 'https://sa-learners-licence.vercel.app').replace(/\/+$/, '')

/** Scan all auth users once (paginated) and return them. Capped for safety. */
async function allUsers(db: ReturnType<typeof createAdminClient>): Promise<User[]> {
  const out: User[] = []
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 })
    if (error) break
    const users = data?.users ?? []
    out.push(...users)
    if (users.length < 1000) break
  }
  return out
}

function providerOf(u: User): string {
  const fromApp = (u.app_metadata as { provider?: string; providers?: string[] } | undefined)
  if (fromApp?.provider) return fromApp.provider
  if (fromApp?.providers?.length) return fromApp.providers.join(', ')
  if (u.identities?.length) return u.identities.map(i => i.provider).join(', ')
  return 'email'
}

export async function POST(req: NextRequest) {
  const admin = await getPrimaryAdminUser()
  if (!admin) return NextResponse.json({ error: 'Unauthorised.' }, { status: 401 })

  let body: { action?: unknown; query?: unknown; email?: unknown } = {}
  try { body = await req.json() } catch { /* defaults below */ }
  const action = (body.action ?? 'search').toString()
  const db = createAdminClient()

  // ── Generate a recovery link (no email sent) ──────────────────────────────
  if (action === 'recovery_link') {
    const email = (body.email ?? '').toString().trim().toLowerCase()
    if (!email) return NextResponse.json({ error: 'Enter the learner\'s email.' }, { status: 400 })
    const { data, error } = await db.auth.admin.generateLink({
      type: 'recovery',
      email,
      options: { redirectTo: `${RESET_ORIGIN}/reset-password` },
    })
    if (error || !data?.properties?.action_link) {
      // generateLink fails if no account has that email.
      return NextResponse.json(
        { error: error?.message?.toLowerCase().includes('not') ? 'No account with that email.' : (error?.message ?? 'Could not generate a link.') },
        { status: error?.status ?? 500 },
      )
    }
    return NextResponse.json({ ok: true, link: data.properties.action_link, note: 'Valid once, for about an hour. Send it to the learner; do not post it publicly.' })
  }

  // ── Confirm a stuck email ─────────────────────────────────────────────────
  if (action === 'confirm_email') {
    const email = (body.email ?? '').toString().trim().toLowerCase()
    if (!email) return NextResponse.json({ error: 'Enter the learner\'s email.' }, { status: 400 })
    const users = await allUsers(db)
    const target = users.find(u => u.email?.toLowerCase() === email)
    if (!target) return NextResponse.json({ error: 'No account with that email.' }, { status: 404 })
    if (target.email_confirmed_at) return NextResponse.json({ ok: true, alreadyConfirmed: true })
    const { error } = await db.auth.admin.updateUserById(target.id, { email_confirm: true })
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ ok: true })
  }

  // ── Search (default) ──────────────────────────────────────────────────────
  const query = (body.query ?? '').toString().trim().toLowerCase()
  if (query.length < 3) {
    return NextResponse.json({ error: 'Type at least 3 characters of the email.' }, { status: 400 })
  }

  const users = await allUsers(db)
  const isEmail = query.includes('@')
  const matched = (isEmail
    ? users.filter(u => u.email?.toLowerCase() === query)
    : users.filter(u => u.email?.toLowerCase().includes(query))
  ).slice(0, 25)
  const truncated = !isEmail && users.filter(u => u.email?.toLowerCase().includes(query)).length > 25

  // Access status for the matched users in one query.
  const ids = matched.map(u => u.id)
  const accessByUser = new Map<string, { expires_at: string; source: string | null }>()
  if (ids.length) {
    const { data: grants } = await db
      .from('access_grants')
      .select('user_id, expires_at, source')
      .in('user_id', ids)
    for (const g of grants ?? []) accessByUser.set(g.user_id, { expires_at: g.expires_at, source: g.source })
  }

  const now = Date.now()
  const matches = matched.map(u => {
    const grant = accessByUser.get(u.id)
    const activeAccess = !!grant && new Date(grant.expires_at).getTime() > now
    return {
      userId: u.id,
      email: u.email ?? '',
      provider: providerOf(u),
      emailConfirmed: !!u.email_confirmed_at,
      lastSignInAt: u.last_sign_in_at ?? null,
      createdAt: u.created_at ?? null,
      recoverySentAt: (u as unknown as { recovery_sent_at?: string }).recovery_sent_at ?? null,
      bannedUntil: (u as unknown as { banned_until?: string }).banned_until ?? null,
      access: { active: activeAccess, expiresAt: grant?.expires_at ?? null, source: grant?.source ?? null },
    }
  })

  return NextResponse.json({ ok: true, count: matches.length, truncated, matches })
}
