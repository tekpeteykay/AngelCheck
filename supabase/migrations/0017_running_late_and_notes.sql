-- AngelCheck Connect: visitors can say they're running late and why, and add a note after a visit has finished.
-- Safe to run after 0016. It adds one empty column and one table, and changes nothing that is already there.
-- Locked like the app's other tables (RLS on, no policies): only the app's server code can read or write it.

-- {at, due, reason, note}: when they told us, the new arrival time, and why. The reason is for the office only.
alter table public.app_visits add column if not exists delay jsonb;

create table if not exists public.app_visit_notes (
  id uuid primary key default gen_random_uuid(),
  visit_id uuid not null references public.app_visits(id) on delete cascade,
  user_id uuid references public.app_users(id) on delete set null, -- the visitor who wrote it
  text text not null,
  private boolean not null default false, -- for the office only, never sent to the family
  concern boolean not null default false,
  original text, -- the visitor's own words, when the office changed them before sharing
  ok_by text, -- who in the office shared it, or kept it for the office
  ok_at timestamptz, -- when the family could first read it. Empty while it waits for the office
  created_at timestamptz not null default now()
);
create index if not exists app_visit_notes_visit_idx on public.app_visit_notes (visit_id);
create index if not exists app_visit_notes_user_idx on public.app_visit_notes (user_id);
create index if not exists app_visit_notes_waiting_idx on public.app_visit_notes (created_at) where ok_at is null and not private;
alter table public.app_visit_notes enable row level security;
