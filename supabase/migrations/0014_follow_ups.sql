-- AngelCheck Connect: follow-ups for the office, and a timer that spots overdue visits. Safe to run after 0013.
-- It adds one table, switches on two Supabase extensions, and changes nothing that is already there.
-- Locked like the app's other tables (RLS on, no policies): only the app's server code can read or write it.

create table if not exists public.app_followups (
  id text primary key, -- made from the visit and the kind, so the same thing is never raised twice
  kind text not null check (kind in ('concern','no_answer','help','late','overdue')),
  visit_id uuid references public.app_visits(id) on delete cascade,
  person_id uuid references public.app_people(id) on delete cascade,
  staff_id uuid references public.app_users(id) on delete set null, -- the visitor
  note text not null default '', -- what the visitor said
  status text not null default 'open' check (status in ('open','handling','closed')),
  owner_id uuid references public.app_users(id) on delete set null, -- who in the office is dealing with it
  outcome jsonb not null default '[]'::jsonb, -- what was done, when it was closed
  log jsonb not null default '[]'::jsonb, -- who did what, and when. Lines are only ever added
  again_at timestamptz, -- when the office was reminded that nobody had taken it
  closed_at timestamptz,
  rev integer not null default 1, -- goes up with each change, so two people can't overwrite each other
  created_at timestamptz not null default now()
);
create index if not exists app_followups_visit_idx on public.app_followups (visit_id);
create index if not exists app_followups_person_idx on public.app_followups (person_id);
create index if not exists app_followups_staff_idx on public.app_followups (staff_id);
create index if not exists app_followups_open_idx on public.app_followups (created_at) where status <> 'closed';
alter table public.app_followups enable row level security;

-- Every 5 minutes the database asks the app to look for visits that are late or haven't finished.
-- The address and key come from the locked settings table. The app writes them there by itself the first time
-- someone in the office opens it, so there is no secret in this file. Until then this does nothing.
create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.schedule('angelcheck-watch', '*/5 * * * *', $$
  select net.http_post(
    url := value->>'url',
    headers := jsonb_build_object('Authorization', 'Bearer ' || (value->>'key'), 'Content-Type', 'application/json'),
    body := '{}'::jsonb,
    timeout_milliseconds := 30000
  ) from public.app_config where key = 'watch'
$$);
-- The database keeps a line for each run. A week of them is plenty.
select cron.schedule('angelcheck-watch-tidy', '20 3 * * *', $$ delete from cron.job_run_details where end_time < now() - interval '7 days' $$);
