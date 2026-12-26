-- AngelCheck Connect: organisations that refer people to us and follow how the visits go. Safe to run after 0015.
-- It adds two tables and a few empty columns, and changes nothing already saved.
-- Locked like the app's other tables (RLS on, no policies): only the app's server code can read or write them.

create table if not exists public.app_orgs (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  kind text not null default 'other',
  active boolean not null default true,
  settings jsonb not null default '{}'::jsonb, -- how they pay, prices, and what they may see
  paid jsonb not null default '[]'::jsonb, -- bills the office has marked as paid
  log jsonb not null default '[]'::jsonb, -- who changed what, and when. Lines are only ever added
  rev integer not null default 1, -- goes up with each change, so two people can't overwrite each other
  created_at timestamptz not null default now()
);
alter table public.app_orgs enable row level security;

create table if not exists public.app_referrals (
  id uuid primary key default gen_random_uuid(),
  ref text not null unique,
  org_id uuid not null references public.app_orgs(id) on delete cascade,
  person_id uuid references public.app_people(id) on delete set null, -- made when the office accepts
  status text not null default 'new' check (status in ('new','accepted','declined','ended')),
  details jsonb not null default '{}'::jsonb, -- what the organisation told us
  agreement jsonb not null default '{}'::jsonb, -- what the person agreed to, who asked them, and when
  reason text not null default '', -- why it was declined or ended
  log jsonb not null default '[]'::jsonb,
  rev integer not null default 1,
  created_by uuid references public.app_users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists app_referrals_org_idx on public.app_referrals (org_id, created_at desc);
create index if not exists app_referrals_person_idx on public.app_referrals (person_id);
create index if not exists app_referrals_by_idx on public.app_referrals (created_by);
alter table public.app_referrals enable row level security;

-- People who sign in for an organisation.
alter table public.app_users drop constraint if exists app_users_role_check;
alter table public.app_users add constraint app_users_role_check check (role in ('client','staff','office','org'));
alter table public.app_users add column if not exists org_id uuid references public.app_orgs(id) on delete cascade;
create index if not exists app_users_org_idx on public.app_users (org_id) where org_id is not null;

-- Someone an organisation referred has no family account behind them.
alter table public.app_people alter column owner_id drop not null;

-- Visits an organisation pays for, with the price on the day they were booked (in pence).
alter table public.app_visits add column if not exists org_id uuid references public.app_orgs(id) on delete set null;
alter table public.app_visits add column if not exists org_price integer;
create index if not exists app_visits_org_idx on public.app_visits (org_id, starts_at) where org_id is not null;

-- Body cameras: the office's risk assessment, kept once for each person (then the row's id is the person's id).
alter table public.app_cameras add column if not exists assessed jsonb;
alter table public.app_cameras drop constraint if exists app_cameras_check;
alter table public.app_cameras add constraint app_cameras_check check (num_nonnulls(visit_id, series_id) <= 1);
