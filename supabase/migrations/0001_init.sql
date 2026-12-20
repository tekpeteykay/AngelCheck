-- AngelCheck initial schema. Run in the Supabase SQL editor (or `supabase db push`).
-- The website writes with the service-role key from server code only, so
-- RLS is enabled with no public policies except read access to active plans.

create extension if not exists "pgcrypto";

create table if not exists public.enquiries (
  id uuid primary key default gen_random_uuid(),
  ref text not null unique,
  type text not null check (type in ('enquiry','booking','welfare','partnership','career','coverage-interest','newsletter','connect-interest')),
  status text not null default 'new' check (status in ('new','screening','accepted','declined','closed')),
  full_name text,
  email text not null,
  phone text,
  country text,
  service_area text,
  service text,
  relationship text,
  plan_id text,
  message text,
  marketing_opt_in boolean not null default false,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists enquiries_created_idx on public.enquiries (created_at desc);
create index if not exists enquiries_type_idx on public.enquiries (type);

create table if not exists public.plans (
  id text primary key,
  kind text not null check (kind in ('subscription','international','one-off')),
  name text not null,
  summary text not null default '',
  allowance text not null default '',
  features jsonb not null default '[]'::jsonb,
  standard_pence integer not null check (standard_pence > 0),
  intro_pence integer check (intro_pence is null or intro_pence > 0),
  highlight boolean not null default false,
  active boolean not null default true,
  sort integer not null default 0,
  updated_at timestamptz not null default now()
);

create table if not exists public.payment_links (
  token text primary key,
  enquiry_id uuid references public.enquiries(id) on delete set null,
  plan_id text not null,
  customer_email text not null,
  customer_name text,
  founding_offer boolean not null default false,
  status text not null default 'pending' check (status in ('pending','paid','cancelled')),
  stripe_session_id text,
  stripe_customer_id text,
  stripe_subscription_id text,
  created_at timestamptz not null default now(),
  paid_at timestamptz
);
create index if not exists payment_links_status_idx on public.payment_links (status, founding_offer);

alter table public.enquiries enable row level security;
alter table public.plans enable row level security;
alter table public.payment_links enable row level security;

drop policy if exists "Public can read active plans" on public.plans;
create policy "Public can read active plans" on public.plans for select using (active = true);

-- Seed plans from the AngelCheck brief (prices in pence, incl. VAT)
insert into public.plans (id, kind, name, summary, allowance, features, standard_pence, intro_pence, highlight, sort) values
  ('essential','subscription','Essential','Local check-ins, companionship and authorised updates.','Four 30-minute visits every 4 weeks','["Four 30-minute visits","Local check-ins","Companionship","Authorised updates"]',12900,10900,false,1),
  ('reassurance','subscription','Reassurance','Weekly companionship, agreed practical support and authorised updates.','Four 60-minute visits every 4 weeks','["Four 60-minute visits","Weekly companionship","Agreed practical support","Authorised updates"]',19900,17900,true,2),
  ('enhanced','subscription','Enhanced','More frequent connection, personalised arrangements and authorised updates.','Eight 60-minute visits every 4 weeks','["Eight 60-minute visits","More frequent connection","Personalised arrangements","Authorised updates"]',38900,34900,false,3),
  ('daily-connection','subscription','Daily Connection','Ongoing service reviews and personalised support every weekday.','Twenty 60-minute weekday visits every 4 weeks','["Twenty 60-minute weekday visits","Ongoing service reviews","Personalised support","Authorised updates"]',94900,84900,false,4),
  ('global-reassurance','international','Global Reassurance','Arranged communication and selective updates for families overseas.','Two 60-minute visits every 4 weeks','["Two 60-minute visits","Arranged communication","Selective updates","Agreed emergency contacts"]',21900,17900,false,5),
  ('global-reassurance-plus','international','Global Reassurance Plus','More frequent visits and enhanced communication across time zones.','Four 60-minute visits every 4 weeks','["Four 60-minute visits","More frequent visits","Enhanced communication","Optional visit credits"]',41900,34900,true,6),
  ('visit-30','one-off','30-minute local wellbeing visit','A short local check-in.','30 minutes','[]',3500,2900,false,10),
  ('visit-60','one-off','60-minute wellbeing visit','Time for a proper conversation.','60 minutes','[]',5200,4500,false,11),
  ('visit-90','one-off','90-minute wellbeing visit','A longer, unhurried visit.','90 minutes','[]',7500,6500,false,12),
  ('companionship-120','one-off','Two-hour companionship visit','Tea, a walk or a shared hobby.','2 hours','[]',9800,8500,false,13),
  ('welfare-standard','one-off','Standard one-off welfare check','Assessed non-emergency contact attempt.','After screening','[]',11900,9900,false,14),
  ('welfare-priority','one-off','Priority welfare check','Subject to screening and availability. Not an emergency service.','After screening','[]',16900,14900,false,15),
  ('welfare-additional','one-off','Additional welfare visit','A follow-up visit where agreed.','After screening','[]',7900,6900,false,16)
on conflict (id) do nothing;
