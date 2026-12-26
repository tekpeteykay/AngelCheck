-- AngelCheck Connect: alerts for visits that have no visitor, and worries that stay on record when a client is erased.
-- Safe to run after 0017, and before the new version of the app goes live. It deletes and changes no existing rows.

-- A new kind of follow-up: a visit nobody has yet.
alter table public.app_followups drop constraint if exists app_followups_kind_check;
alter table public.app_followups add constraint app_followups_kind_check check (kind in ('concern','no_answer','help','late','overdue','unassigned'));

-- Who it was about, filled in only when that person's own details are erased.
alter table public.app_followups add column if not exists about text;

-- Erasing a client used to delete the follow-ups about them as well. Now only the link goes. The app decides which to delete.
alter table public.app_followups drop constraint if exists app_followups_visit_id_fkey;
alter table public.app_followups add constraint app_followups_visit_id_fkey foreign key (visit_id) references public.app_visits(id) on delete set null;
alter table public.app_followups drop constraint if exists app_followups_person_id_fkey;
alter table public.app_followups add constraint app_followups_person_id_fkey foreign key (person_id) references public.app_people(id) on delete set null;
