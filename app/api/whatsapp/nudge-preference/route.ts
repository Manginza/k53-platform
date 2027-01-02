/**
 * POST /api/whatsapp/nudge-preference — turn WhatsApp study reminders on/off.
 *
 * Body: { optIn: boolean }. Updates the opted-in flag on the learner's linked
 * wa_users row. Requires a logged-in user with a linked WhatsApp number.
 */
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase-server'
import { createAdminClient } from '@/lib/supabase-admin'

export const dynamic = 'force-dynamic'

export async function POST(request: NextRequest) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Log in first.' }, { status: 401 })

  let optIn: boolean
  try {
    const body = await request.json()
    optIn = body?.optIn === true
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 })
  }

  const db = createAdminClient()
  const { data, error } = await db
    .from('wa_users')
    .update({ nudges_opt_in: optIn })
    .eq('user_id', user.id)
    .select('wa_id')
  if (error) {
    console.error('[whatsapp/nudge-preference] update failed:', error.message)
    return NextResponse.json({ error: 'Could not save your preference.' }, { status: 500 })
  }
  if (!data || data.length === 0) {
    return NextResponse.json({ error: 'Link your WhatsApp number first.' }, { status: 409 })
  }

  return NextResponse.json({ ok: true, optIn })
}
