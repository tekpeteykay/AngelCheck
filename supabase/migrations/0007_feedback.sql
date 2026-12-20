-- Client feedback markers: share links for reviewers and the notes they pin on pages.
-- Safe to run more than once.

create table if not exists public.feedback_links (
  token text primary key,
  label text not null,                   -- who the link is for, e.g. "Sarah (client)"
  active boolean not null default true,
  created_by text,
  created_at timestamptz not null default now()
);

create table if not exists public.feedback_notes (
  id uuid primary key default gen_random_uuid(),
  number integer not null,               -- friendly running number shown on the pin
  page text not null,                    -- path, e.g. "/about"
  page_title text,
  selector text,                         -- CSS path to the element that was clicked
  rel_x real,                            -- 0..1 inside that element
  rel_y real,
  page_x real,                           -- fallback position in the page, px
  page_y real,
  viewport_w integer,
  element_text text,                     -- short snippet of what was clicked, for context
  comment text not null,
  author text,
  link_token text,
  status text not null default 'open',   -- open | done
  replies jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by text
);
create index if not exists feedback_notes_page_idx on public.feedback_notes (page, created_at);
create index if not exists feedback_notes_status_idx on public.feedback_notes (status, created_at desc);

-- Server code uses the service-role key, so no public policies are needed.
alter table public.feedback_links enable row level security;
alter table public.feedback_notes enable row level security;
