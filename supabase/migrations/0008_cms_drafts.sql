-- CMS drafts (saved but not yet published) and deletable plans. Safe to run more than once.

create table if not exists public.cms_drafts (
  key text primary key,                 -- "page.section"
  value jsonb not null,
  hidden boolean not null default false,
  saved_by text,
  saved_at timestamptz not null default now()
);
alter table public.cms_drafts enable row level security;

-- A deleted plan keeps its row (old payments still point at it) but disappears from the admin and the website.
alter table public.plans add column if not exists deleted_at timestamptz;

drop policy if exists "Public can read active plans" on public.plans;
create policy "Public can read active plans" on public.plans for select using (active = true and deleted_at is null);
