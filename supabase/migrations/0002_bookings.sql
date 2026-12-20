-- Allows online bookings (direct purchases). Safe to run after 0001.
alter table public.enquiries drop constraint if exists enquiries_type_check;
alter table public.enquiries add constraint enquiries_type_check
  check (type in ('enquiry','booking','welfare','partnership','career','coverage-interest','newsletter','connect-interest'));
