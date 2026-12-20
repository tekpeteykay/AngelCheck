-- Attempt counters for form spam protection and admin sign-in limits.
-- Shared by every server instance (Vercel runs many), unlike in-memory counters.
-- Safe to run more than once.

create table if not exists public.rate_hits (
  id bigserial primary key,
  bucket text not null,              -- e.g. "form:<hashed ip>" or "login:<hashed ip>"
  hit_at timestamptz not null default now()
);
create index if not exists rate_hits_bucket_idx on public.rate_hits (bucket, hit_at desc);
create index if not exists rate_hits_time_idx on public.rate_hits (hit_at);

-- Server code uses the service-role key, so no public policies are needed.
alter table public.rate_hits enable row level security;
