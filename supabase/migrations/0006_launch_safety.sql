-- Launch safety: payment problem tracking, founding-place reservations, activity log,
-- two-step login and Stripe event de-duplication. Safe to run more than once.

-- Payment links: more statuses and what Stripe last told us.
alter table public.payment_links drop constraint if exists payment_links_status_check;
alter table public.payment_links add constraint payment_links_status_check
  check (status in ('pending','paid','past_due','refunded','cancelled'));
alter table public.payment_links add column if not exists founding_reserved_until timestamptz;
alter table public.payment_links add column if not exists last_event text;
alter table public.payment_links add column if not exists last_event_at timestamptz;
alter table public.payment_links add column if not exists refunded_pence integer not null default 0;
create index if not exists payment_links_customer_idx on public.payment_links (stripe_customer_id);
create index if not exists payment_links_subscription_idx on public.payment_links (stripe_subscription_id);
create index if not exists payment_links_email_idx on public.payment_links (lower(customer_email));
create index if not exists enquiries_email_idx on public.enquiries (lower(email));

-- Founding places are claimed one at a time, so two people can never take the last place together.
-- A place is held for 35 minutes while the customer is on Stripe (checkout links expire after 30).
create or replace function public.claim_founding_place(p_token text, p_limit integer)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  taken integer;
begin
  perform pg_advisory_xact_lock(424242);
  select count(*) into taken from public.payment_links
   where founding_offer = true and token <> p_token
     and (status in ('paid','past_due') or (status = 'pending' and founding_reserved_until > now()));
  if taken < p_limit then
    update public.payment_links set founding_offer = true, founding_reserved_until = now() + interval '35 minutes' where token = p_token;
    return true;
  end if;
  update public.payment_links set founding_offer = false, founding_reserved_until = null where token = p_token;
  return false;
end;
$$;
revoke all on function public.claim_founding_place(text, integer) from public, anon, authenticated;
grant execute on function public.claim_founding_place(text, integer) to service_role;

-- Stripe can send the same event more than once; each is handled only once.
create table if not exists public.stripe_events (
  id text primary key,
  type text not null,
  received_at timestamptz not null default now()
);
alter table public.stripe_events enable row level security;

-- Who did what in the admin.
create table if not exists public.activity_log (
  id bigserial primary key,
  at timestamptz not null default now(),
  actor text not null,
  action text not null,
  target text,
  detail jsonb not null default '{}'::jsonb
);
create index if not exists activity_log_at_idx on public.activity_log (at desc);
create index if not exists activity_log_target_idx on public.activity_log (target);
alter table public.activity_log enable row level security;

-- Two-step login with an authenticator app.
alter table public.admin_users add column if not exists totp_secret text;
alter table public.admin_users add column if not exists totp_enabled boolean not null default false;
