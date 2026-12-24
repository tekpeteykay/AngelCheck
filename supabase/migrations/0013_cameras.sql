-- AngelCheck Connect: body camera choices. Safe to run after 0012; it only adds one table.
-- It records who wanted a camera, what the person said at the door, when it was on, and questions about the recording.
-- The video itself is never stored here: it stays in the camera supplier's own system.
-- Locked like the app's other tables (RLS on, no policies): only the app's server code can read or write it.

create table if not exists public.app_cameras (
  id uuid primary key, -- the visit's id, or the id of the regular visits it covers
  person_id uuid not null references public.app_people(id) on delete cascade,
  visit_id uuid references public.app_visits(id) on delete cascade,
  series_id uuid references public.app_series(id) on delete cascade,
  wanted boolean not null default false, -- what the family chose
  said text check (said in ('yes','no')), -- what the person being visited said at the door
  said_at timestamptz,
  spans jsonb not null default '[]'::jsonb, -- each time it was on: from and to
  camera text not null default '', -- which camera
  worn_by uuid references public.app_users(id) on delete set null,
  delete_on date, -- the day the recording should be deleted
  deleted_at timestamptz, -- when the office said it had been
  asks jsonb not null default '[]'::jsonb, -- questions about the recording, and the answers
  log jsonb not null default '[]'::jsonb, -- who did what, and when
  rev integer not null default 1, -- goes up with each change, so two people can't overwrite each other
  created_at timestamptz not null default now(),
  check (num_nonnulls(visit_id, series_id) = 1)
);
create index if not exists app_cameras_person_idx on public.app_cameras (person_id);
create index if not exists app_cameras_visit_idx on public.app_cameras (visit_id);
create index if not exists app_cameras_series_idx on public.app_cameras (series_id);
create index if not exists app_cameras_worn_idx on public.app_cameras (worn_by);
create index if not exists app_cameras_delete_idx on public.app_cameras (delete_on) where deleted_at is null;

alter table public.app_cameras enable row level security;
