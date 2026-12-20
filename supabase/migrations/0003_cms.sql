-- AngelCheck CMS: editable page sections, revision history, admin logins and media storage.
-- Safe to run more than once.

create table if not exists public.cms_content (
  key text primary key,                 -- "page.section", e.g. "home.hero"
  value jsonb not null,                 -- the section's fields
  hidden boolean not null default false,
  updated_by text,
  updated_at timestamptz not null default now()
);

create table if not exists public.cms_revisions (
  id bigserial primary key,
  key text not null,
  value jsonb,
  hidden boolean not null default false,
  saved_by text,
  saved_at timestamptz not null default now()
);
create index if not exists cms_revisions_key_idx on public.cms_revisions (key, saved_at desc);
create index if not exists cms_revisions_saved_idx on public.cms_revisions (saved_at desc);

create table if not exists public.admin_users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  name text not null default '',
  role text not null default 'editor' check (role in ('owner','editor')),
  password_hash text not null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  last_login_at timestamptz
);

-- Server code uses the service-role key, so no public policies are needed.
alter table public.cms_content enable row level security;
alter table public.cms_revisions enable row level security;
alter table public.admin_users enable row level security;

-- Public image bucket for the media library (10 MB per file).
insert into storage.buckets (id, name, public, file_size_limit)
values ('media', 'media', true, 10485760)
on conflict (id) do nothing;
