/**
 * GET /api/cron/abandoned-checkout — one reminder for an unfinished checkout.
 *
 * Schedule: vercel.json, 06:00 UTC (08:00 SAST) every day.
 *
 * Sending is off unless ABANDONED_CHECKOUT_EMAILS_ENABLED is exactly "true".
 * Any other value, a missing value, ABANDONED_CHECKOUT_DRY_RUN=true, or
 * ?dry=1 runs the same lookup and returns counts without writing or sending.
 *
 * Auth matches /api/cron/reconcile: Authorization: Bearer $CRON_SECRET.
 */
import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase-admin'
import { runAbandonedCheckoutReminders } from '@/lib/abandoned-checkout-job'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET
  if (!secret) {
    console.error('[cron/abandoned-checkout] CRON_SECRET is not set — refusing to run.')
    return NextResponse.json({ error: 'Cron is not configured.' }, { status: 503 })
  }
  if (req.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorised.' }, { status: 401 })
  }

  const enabled = process.env.ABANDONED_CHECKOUT_EMAILS_ENABLED === 'true'
  const dryRun = !enabled
    || process.env.ABANDONED_CHECKOUT_DRY_RUN === 'true'
    || req.nextUrl.searchParams.get('dry') === '1'
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL ?? 'https://www.skdriving.co.za'

  try {
    const result = await runAbandonedCheckoutReminders(createAdminClient(), { dryRun, baseUrl })
    return NextResponse.json({ ...result, enabled })
  } catch (error) {
    console.error('[cron/abandoned-checkout] failed', error instanceof Error ? error.message : error)
    return NextResponse.json({ error: 'Reminder run failed.' }, { status: 500 })
  }
}
