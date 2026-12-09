-- ================================================================
-- SK Driving — abandoned-checkout reminders and marketing opt-out
-- NOT APPLIED automatically. Review, then run in Supabase → SQL Editor.
--
-- One row in checkout_reminders claims a single reminder for one checkout.
-- marketing_preferences stores the unsubscribe token and the moment the
-- person opted out of these reminders. Both tables are service-role only:
-- the cron and the unsubscribe route use the service key. The browser
-- never reads them.
--
-- Safe to re-run.
-- ================================================================

create table if not exists public.marketing_preferences (
  user_id            uuid primary key references auth.users(id) on delete cascade,
  unsubscribe_token  text not null unique,
  opted_out_at       timestamptz,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create table if not exists public.checkout_reminders (
  id                   uuid primary key default gen_random_uuid(),
  user_id              uuid not null references auth.users(id) on delete cascade,
  checkout_id          text not null,
  checkout_created_at  timestamptz not null,
  status               text not null,
  resend_id            text,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  constraint checkout_reminders_status_check
    check (status in ('sending', 'sent', 'failed')),
  constraint checkout_reminders_user_checkout_unique
    unique (user_id, checkout_id)
);

create index if not exists idx_checkout_reminders_user_created
  on public.checkout_reminders (user_id, created_at desc);

-- The daily job filters checkout_sessions by age. The existing index is
-- (user_id, created_at), which does not serve that range scan.
create index if not exists idx_checkout_sessions_created
  on public.checkout_sessions (created_at desc);

alter table public.marketing_preferences enable row level security;
alter table public.checkout_reminders enable row level security;

-- No policies. anon and authenticated cannot read or write these rows.
revoke all on table public.marketing_preferences from anon, authenticated;
revoke all on table public.checkout_reminders from anon, authenticated;
