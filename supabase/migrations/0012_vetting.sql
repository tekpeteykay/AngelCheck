-- AngelCheck Connect: checks on visitors before they can be given visits. Safe to run after 0011; it only adds one table.
-- Locked like the app's other tables (RLS on, no policies): only the app's server code can read or write it.
-- A visitor with no row here counts as "being checked", so nobody is approved by default.

create table if not exists public.app_vetting (
  id uuid primary key references public.app_users(id) on delete cascade, -- the visitor
  status text not null default 'collecting' check (status in ('collecting','sent','approved','declined')),
  details jsonb not null default '{}'::jsonb, -- what the visitor sent
  checks jsonb not null default '{}'::jsonb, -- what the office recorded
  log jsonb not null default '[]'::jsonb, -- who did what, and when
  ask text not null default '', -- what the office asked them to fix
  work_until date, -- last day of a time-limited right to work
  warned integer, -- the last reminder sent about that date, in days
  rev integer not null default 1, -- goes up with each change, so two people can't overwrite each other
  created_at timestamptz not null default now()
);

alter table public.app_vetting enable row level security;
