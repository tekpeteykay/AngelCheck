-- AngelCheck Connect: lets people archive a notification. Safe to run after 0014.
-- It adds one empty column and changes nothing that is already there. Until it is run, the app only offers Delete.
alter table public.app_notices add column if not exists archived_at timestamptz;
