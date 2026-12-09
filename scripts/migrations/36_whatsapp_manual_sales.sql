-- ================================================================
-- SK Driving — record money taken on WhatsApp (or EFT) by an admin
-- NOT APPLIED automatically. Review, then run in Supabase → SQL Editor.
--
-- access_grants keeps the latest manual amount on the member's current
-- grant, so the admin list can show it. manual_sales is the append-only
-- ledger: each time an admin marks a grant as paid, one row is added and
-- revenue is sum(amount_cents). Card payments stay in payment_history and
-- are not copied here.
--
-- Safe to re-run.
-- ================================================================

alter table public.access_grants
  add column if not exists amount_cents integer,
  add column if not exists paid_via text;

do $$ begin
  alter table public.access_grants
    add constraint access_grants_amount_cents_check
    check (amount_cents is null or (amount_cents >= 0 and amount_cents <= 200000));
exception when duplicate_object then null;
end $$;

do $$ begin
  alter table public.access_grants
    add constraint access_grants_paid_via_check
    check (paid_via is null or paid_via in ('whatsapp', 'eft', 'card'));
exception when duplicate_object then null;
end $$;

create table if not exists public.manual_sales (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users(id) on delete cascade,
  amount_cents  integer not null check (amount_cents > 0 and amount_cents <= 200000),
  channel       text not null check (channel in ('whatsapp', 'eft')),
  granted_by    uuid,
  created_at    timestamptz not null default now()
);

create index if not exists idx_manual_sales_created
  on public.manual_sales (created_at desc);

create index if not exists idx_manual_sales_user
  on public.manual_sales (user_id, created_at desc);

alter table public.manual_sales enable row level security;

-- No policies. Only the service role, used by /api/admin/grant, writes sales.
revoke all on table public.manual_sales from anon, authenticated;
