-- AngelCheck Connect (the phone app at /connect). Safe to run after 0009; it only adds new tables.
-- Every table is locked (RLS on, no policies): only the app's server code can read or write them.

create table if not exists public.app_config (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.app_users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  name text not null default '',
  phone text,
  role text not null default 'client' check (role in ('client','staff','office')),
  photo text,
  profile jsonb not null default '{}'::jsonb,
  prefs jsonb not null default '{}'::jsonb,
  active boolean not null default true,
  session_version integer not null default 1,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz
);

-- The people who receive visits.
create table if not exists public.app_people (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.app_users(id) on delete cascade,
  name text not null,
  relationship text not null default '',
  photo text,
  phone text,
  address_line text not null default '',
  town text not null default '',
  postcode text not null default '',
  lat double precision,
  lng double precision,
  likes text not null default '',
  good_to_know text not null default '',
  entry_notes text not null default '',
  emergency_name text not null default '',
  emergency_phone text not null default '',
  archived boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists app_people_owner_idx on public.app_people (owner_id);

-- Family and friends invited to follow someone's visits.
create table if not exists public.app_family (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null references public.app_people(id) on delete cascade,
  email text not null,
  name text not null default '',
  can_book boolean not null default false,
  created_at timestamptz not null default now(),
  unique (person_id, email)
);
create index if not exists app_family_email_idx on public.app_family (email);

-- Regular visits that repeat (part of a paid plan).
create table if not exists public.app_series (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null references public.app_people(id) on delete cascade,
  booked_by uuid references public.app_users(id) on delete set null,
  plan_id text not null,
  pay_token text not null,
  days jsonb not null default '[]'::jsonb,
  time text not null,
  every_weeks integer not null default 1,
  starts_on date not null,
  minutes integer not null,
  want_staff_id uuid references public.app_users(id) on delete set null,
  tasks jsonb not null default '[]'::jsonb,
  ask text not null default '',
  paused boolean not null default false,
  filled_to date,
  created_at timestamptz not null default now()
);

create table if not exists public.app_visits (
  id uuid primary key default gen_random_uuid(),
  ref text not null unique,
  person_id uuid not null references public.app_people(id) on delete cascade,
  booked_by uuid references public.app_users(id) on delete set null,
  staff_id uuid references public.app_users(id) on delete set null,
  want_staff_id uuid references public.app_users(id) on delete set null,
  series_id uuid references public.app_series(id) on delete set null,
  plan_id text,
  pay_token text,
  minutes integer not null default 60,
  starts_at timestamptz not null,
  status text not null default 'requested' check (status in ('requested','confirmed','on_way','arrived','finished','no_answer','cancelled')),
  eta_minutes integer,
  tasks jsonb not null default '[]'::jsonb,
  ask text not null default '',
  times jsonb not null default '{}'::jsonb,
  place jsonb,
  update jsonb,
  update_ok_at timestamptz,
  rating integer check (rating between 1 and 5),
  rating_note text,
  cancel_reason text,
  reminded_at timestamptz,
  created_at timestamptz not null default now(),
  unique (series_id, starts_at)
);
create index if not exists app_visits_start_idx on public.app_visits (starts_at);
create index if not exists app_visits_person_idx on public.app_visits (person_id, starts_at);
create index if not exists app_visits_staff_idx on public.app_visits (staff_id, starts_at);

create table if not exists public.app_messages (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null references public.app_people(id) on delete cascade,
  from_id uuid references public.app_users(id) on delete set null,
  text text not null,
  created_at timestamptz not null default now()
);
create index if not exists app_messages_person_idx on public.app_messages (person_id, created_at);

-- When someone last opened a conversation.
create table if not exists public.app_reads (
  id text primary key, -- user id + ':' + person id
  user_id uuid not null references public.app_users(id) on delete cascade,
  person_id uuid not null references public.app_people(id) on delete cascade,
  read_at timestamptz not null default now()
);

create table if not exists public.app_notices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.app_users(id) on delete cascade,
  title text not null,
  body text not null default '',
  url text not null default '/connect',
  icon text not null default 'bell',
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists app_notices_user_idx on public.app_notices (user_id, created_at desc);

-- Phones that agreed to notifications.
create table if not exists public.app_push (
  id text primary key, -- hash of the endpoint
  user_id uuid not null references public.app_users(id) on delete cascade,
  endpoint text not null,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
create index if not exists app_push_user_idx on public.app_push (user_id);

-- One-time sign-in codes (stored scrambled, used once, short-lived).
create table if not exists public.app_codes (
  id text primary key, -- email
  code_hash text not null,
  tries integer not null default 0,
  expires_at timestamptz not null
);

alter table public.app_config enable row level security;
alter table public.app_users enable row level security;
alter table public.app_people enable row level security;
alter table public.app_family enable row level security;
alter table public.app_series enable row level security;
alter table public.app_visits enable row level security;
alter table public.app_messages enable row level security;
alter table public.app_reads enable row level security;
alter table public.app_notices enable row level security;
alter table public.app_push enable row level security;
alter table public.app_codes enable row level security;

-- Counts a wrong sign-in code one at a time, so many guesses at once can't slip past the limit.
create or replace function public.app_try_code(p_email text) returns integer
language sql security definer set search_path = public as $$
  update public.app_codes set tries = tries + 1 where id = p_email returning tries;
$$;
revoke all on function public.app_try_code(text) from public, anon, authenticated;
grant execute on function public.app_try_code(text) to service_role;

-- Private photos (visit updates, profile pictures). Served only to people allowed to see them.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('app-photos', 'app-photos', false, 5242880, array['image/jpeg'])
on conflict (id) do nothing;
