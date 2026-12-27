-- AngelCheck Connect: families can thank a visitor with one tap on a visit's update. Safe to run after 0018; it only adds one table.
-- Locked like the app's other tables (RLS on, no policies): only the app's server code can read or write it.

create table if not exists public.app_thanks (
  id text primary key, -- visit id + ':' + user id, so each person thanks once for a visit
  visit_id uuid not null references public.app_visits(id) on delete cascade,
  user_id uuid not null references public.app_users(id) on delete cascade, -- who said it
  staff_id uuid not null references public.app_users(id) on delete cascade, -- the visitor it is for
  created_at timestamptz not null default now()
);
create index if not exists app_thanks_visit_idx on public.app_thanks (visit_id);
create index if not exists app_thanks_user_idx on public.app_thanks (user_id);
create index if not exists app_thanks_staff_idx on public.app_thanks (staff_id);

alter table public.app_thanks enable row level security;
