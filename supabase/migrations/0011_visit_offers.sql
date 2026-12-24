-- AngelCheck Connect: visitors can offer to take a visit that has nobody yet. Safe to run after 0010; it only adds one table.
-- Locked like the app's other tables (RLS on, no policies): only the app's server code can read or write it.

create table if not exists public.app_offers (
  id text primary key, -- visit id + ':' + user id, so nobody can offer twice
  visit_id uuid not null references public.app_visits(id) on delete cascade,
  user_id uuid not null references public.app_users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists app_offers_visit_idx on public.app_offers (visit_id);
create index if not exists app_offers_user_idx on public.app_offers (user_id);

alter table public.app_offers enable row level security;
