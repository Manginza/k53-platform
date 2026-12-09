/**
 * POST /api/admin/grant — grant full access to a member by email (admin only).
 *
 * Two modes:
 *   1. With a password → CREATE the account (auto-confirmed) and grant access
 *      in one step. Use this to manually add a new paid member: tell them
 *      the email + password the admin set, and they can log in immediately
 *      with full access.
 *   2. Without a password → grant access to an account that already exists
 *      (e.g. one the member already registered themselves).
 *
 * Body: { email: string, password?: string, durationDays?: number }
 */
import { NextRequest, NextResponse } from 'next/server'
import { getAdminUser } from '@/lib/admin'
import { createAdminClient } from '@/lib/supabase-admin'
import { grantAccess } from '@/lib/access'
import { ACCESS_DURATION_DAYS, ACCESS_PRICE_CENTS } from '@/lib/contact'
import { parseManualSaleCents, type ManualSaleChannel } from '@/lib/manual-sale'
import { sendGaEvent, purchaseEvent } from '@/lib/ga-server'
import { gateEmail } from '@/lib/email-gate'

export async function POST(req: NextRequest) {
  const admin = await getAdminUser()
  if (!admin) return NextResponse.json({ error: 'Unauthorised.' }, { status: 401 })

  let email = ''
  let password = ''
  let durationDays = ACCESS_DURATION_DAYS
  let countAsSale = false
  let saleCents = ACCESS_PRICE_CENTS
  let saleChannel: ManualSaleChannel = 'whatsapp'
  try {
    const b = await req.json()
    email = (b.email ?? '').toString().trim().toLowerCase()
    password = (b.password ?? '').toString()
    countAsSale = b.countAsSale === true
    if (b.durationDays != null && Number(b.durationDays) > 0) durationDays = Math.floor(Number(b.durationDays))
    if (b.paidVia === 'eft') saleChannel = 'eft'
    if (b.amountCents != null) {
      const parsed = parseManualSaleCents(b.amountCents)
      if (parsed == null) {
        return NextResponse.json({ error: 'Enter an amount between R1 and R2,000.' }, { status: 400 })
      }
      saleCents = parsed
    }
  } catch { /* defaults */ }

  if (!email) return NextResponse.json({ error: 'Enter the member\'s email.' }, { status: 400 })
  if (password && password.length < 6) {
    return NextResponse.json({ error: 'Password must be at least 6 characters.' }, { status: 400 })
  }
  // Only creating a new account needs a deliverable address. Finding an
  // existing account by email does not, so it is not blocked here.
  if (password) {
    const gate = await gateEmail(email)
    if (!gate.ok) return NextResponse.json({ error: gate.message, suggestion: gate.suggestion, problem: gate.problem }, { status: gate.status })
    email = gate.email
  }

  const db = createAdminClient()

  // Look up existing account by email. Paginate so we don't silently miss
  // users beyond the first page (listUsers caps at perPage per call).
  let target: Awaited<ReturnType<typeof db.auth.admin.listUsers>>['data']['users'][number] | undefined
  let existed = false
  for (let page = 1; ; page++) {
    const { data: list } = await db.auth.admin.listUsers({ page, perPage: 1000 })
    const users = list?.users ?? []
    const found = users.find(u => u.email?.toLowerCase() === email)
    if (found) { target = found; existed = true; break }
    if (users.length < 1000) break
  }

  // Mode 1: admin provided a password → create the account if it doesn't exist
  // (or update the password if it does), then grant.
  if (password) {
    if (target) {
      const { error: upErr } = await db.auth.admin.updateUserById(target.id, { password, email_confirm: true })
      if (upErr) {
        console.error('[admin/grant] password update failed:', upErr.message)
        return NextResponse.json({ error: 'Could not update the password.' }, { status: 500 })
      }
    } else {
      const { data: created, error: createErr } = await db.auth.admin.createUser({ email, password, email_confirm: true })
      if (createErr || !created?.user) {
        console.error('[admin/grant] account create failed:', createErr?.message)
        return NextResponse.json({ error: createErr?.message ?? 'Could not create the account.' }, { status: 500 })
      }
      target = created.user
    }
  }

  // Mode 2: no password → the account must already exist.
  if (!target) {
    return NextResponse.json(
      { error: 'No account with that email. Set a password to create one, or ask them to register at /register first.' },
      { status: 404 },
    )
  }

  // Grant the access window (immediate access). grantAccess now throws
  // on any write/verify failure so we surface the real cause instead of
  // returning `ok:true` on a silently-failed grant.
  let source = countAsSale ? saleChannel : 'admin'
  let saleSkipped = false
  const saleFields = countAsSale
    ? { amountCents: saleCents, paidVia: saleChannel }
    : { amountCents: null, paidVia: null }
  try {
    await grantAccess(target.id, durationDays, source, saleFields)
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err)
    const missingColumn = /amount_cents|paid_via/.test(detail)
    // Migration 36 is not applied yet. Still grant access the old way so the
    // admin form keeps working, and say plainly that the amount was not stored.
    if (!missingColumn) {
      return NextResponse.json(
        { error: 'Could not save the access grant. Check server logs for details.', detail },
        { status: 500 },
      )
    }
    try {
      source = 'admin'
      await grantAccess(target.id, durationDays, 'admin')
      saleSkipped = countAsSale
    } catch (retryErr) {
      const retryDetail = retryErr instanceof Error ? retryErr.message : String(retryErr)
      return NextResponse.json(
        { error: 'Could not save the access grant. Check server logs for details.', detail: retryDetail },
        { status: 500 },
      )
    }
  }
  const expires = new Date(Date.now() + durationDays * 24 * 60 * 60 * 1000).toISOString()

  let saleRecorded = false
  if (countAsSale && !saleSkipped) {
    const { error: saleError } = await db.from('manual_sales').insert({
      user_id: target.id,
      amount_cents: saleCents,
      channel: saleChannel,
      granted_by: admin.id,
    })
    if (saleError) {
      console.error('[admin/grant] manual sale was not recorded', saleError.message)
    } else {
      saleRecorded = true
    }
  }

  // A WhatsApp / EFT sale: the admin ticked "this member paid us". Reported to
  // Google Analytics as `whatsapp_purchase`, credited to the visit that
  // created the account when we saved its analytics id at sign-up.
  if (countAsSale) {
    const gaClientId = (target.user_metadata as { ga_client_id?: string } | undefined)?.ga_client_id ?? null
    void sendGaEvent({
      event: purchaseEvent({
        transactionId: `wa-${target.id}-${Date.now()}`,
        valueRand: saleCents / 100,
        days: durationDays,
        via: 'whatsapp',
      }),
      clientId: gaClientId,
      userId: target.id,
    })
  }

  return NextResponse.json({
    ok: true,
    created: !!password && !existed,
    grant: {
      user_id: target.id,
      email,
      expires_at: expires,
      source,
      amount_cents: countAsSale ? saleCents : null,
      paid_via: countAsSale ? saleChannel : null,
    },
    saleRecorded,
    saleSkipped,
  })
}
