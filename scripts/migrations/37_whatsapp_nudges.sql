-- 37_whatsapp_nudges.sql
-- Phase 5: opt-in proactive study reminders over WhatsApp.
--
-- Additive, reversible columns on wa_users. The nudge cron stays dormant until
-- both the WhatsApp Cloud API is configured AND WHATSAPP_NUDGE_TEMPLATE names an
-- approved Meta template, so applying this migration alone sends nothing.

alter table public.wa_users
  add column if not exists nudges_opt_in  boolean not null default false,
  add column if not exists last_nudged_at timestamptz,
  add column if not exists last_nudge_kind text;

comment on column public.wa_users.nudges_opt_in  is 'Learner opted in to proactive study reminders (Phase 5).';
comment on column public.wa_users.last_nudged_at  is 'When the last study reminder was sent, for cooldown.';
comment on column public.wa_users.last_nudge_kind is 'Kind of the last reminder sent (access_expiring | streak_break | review_waiting | quiet_after_free).';

-- Only opted-in, linked numbers are ever considered by the cron.
create index if not exists wa_users_nudges_opt_in_idx
  on public.wa_users (nudges_opt_in)
  where nudges_opt_in = true and user_id is not null;
