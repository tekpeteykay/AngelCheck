-- Each team login's own email signature details (name, job title, phone, address). Safe to run more than once.
alter table public.admin_users add column if not exists signature jsonb;
