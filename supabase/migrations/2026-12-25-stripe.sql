-- Stripe payments. Run once in Supabase → SQL Editor BEFORE switching the site
-- to the Stripe version. Safe to re-run, and safe while the old site is live:
-- it only adds columns and one new function.

alter table public.bookings add column if not exists stripe_checkout_session_id text;
alter table public.bookings add column if not exists stripe_payment_intent_id text;
-- What the guest agreed to pay, in cents, fixed at booking time. Later price
-- changes in /admin/tours must not rewrite the value of old bookings.
alter table public.bookings add column if not exists amount_cents integer;
alter table public.bookings add column if not exists refunded_cents integer not null default 0;
alter table public.bookings add column if not exists paid_at timestamptz;
alter table public.bookings add column if not exists payment_status text not null default 'unpaid';
-- Site language the guest booked in; picks the language of their emails.
alter table public.bookings add column if not exists locale text;

alter table public.bookings drop constraint if exists bookings_payment_status_check;
alter table public.bookings add constraint bookings_payment_status_check
  check (payment_status in ('unpaid', 'processing', 'paid', 'partially_refunded', 'refunded'));

create index if not exists bookings_stripe_session_idx
  on public.bookings (stripe_checkout_session_id) where stripe_checkout_session_id is not null;
create index if not exists bookings_stripe_intent_idx
  on public.bookings (stripe_payment_intent_id) where stripe_payment_intent_id is not null;

-- Bookings already paid through SumUp count as paid.
update public.bookings
  set payment_status = 'paid', paid_at = coalesce(paid_at, created_at)
  where sumup_checkout_id is not null
    and status in ('confirmed', 'completed')
    and payment_status = 'unpaid';

-- ---------------------------------------------------------------------------
-- Hold a slot and create the booking in one transaction, serialised per
-- date + time so two guests can never both take the last car.
--
-- An unpaid hold counts against capacity for 35 minutes: Stripe Checkout
-- sessions expire after 30, so nobody can still pay once the cars are released.
-- A payment that is processing (e.g. a bank debit) keeps its cars.
-- ---------------------------------------------------------------------------
create or replace function public.create_booking_hold(
  p_name text,
  p_email text,
  p_phone text,
  p_tour_type text,
  p_date date,
  p_time text,
  p_guest_count integer,
  p_language text,
  p_notes text,
  p_locale text,
  p_amount_cents integer,
  p_fleet_size integer,
  p_seats_per_car integer
) returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_cars_needed integer := ceil(p_guest_count::numeric / p_seats_per_car);
  v_cars_in_use integer;
  v_id uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_date::text || '|' || p_time, 0));

  if exists (
    select 1 from public.blocked_slots
    where date = p_date
      and (
        (start_time is null and end_time is null)
        or (p_time >= coalesce(start_time, '00:00') and p_time < coalesce(end_time, '23:59'))
      )
  ) then
    raise exception 'slot_blocked';
  end if;

  select coalesce(sum(ceil(guest_count::numeric / p_seats_per_car)), 0)
    into v_cars_in_use
    from public.bookings
    where date = p_date
      and time = p_time
      and (
        status in ('pending', 'confirmed', 'completed')
        or (status = 'awaiting_payment'
            and (payment_status = 'processing' or created_at > now() - interval '35 minutes'))
      );

  if v_cars_in_use + v_cars_needed > p_fleet_size then
    raise exception 'slot_full';
  end if;

  insert into public.bookings (
    name, email, phone, tour_type, date, time, guest_count, language, notes,
    locale, amount_cents, status
  ) values (
    p_name, p_email, p_phone, p_tour_type, p_date, p_time, p_guest_count, p_language, p_notes,
    p_locale, p_amount_cents, 'awaiting_payment'
  )
  returning id into v_id;

  return v_id;
end;
$$;

-- Bookings are only ever created by the site's server (service role key).
-- Before this, anyone with the public anon key could insert a booking that was
-- already marked "confirmed" without paying.
revoke execute on function public.create_booking_hold(
  text, text, text, text, date, text, integer, text, text, text, integer, integer, integer
) from public, anon, authenticated;
grant execute on function public.create_booking_hold(
  text, text, text, text, date, text, integer, text, text, text, integer, integer, integer
) to service_role;

do $$
begin
  if to_regprocedure('public.create_booking_if_available(text,text,text,text,date,text,integer,text,text,text,integer,integer)') is not null then
    revoke execute on function public.create_booking_if_available(
      text, text, text, text, date, text, integer, text, text, text, integer, integer
    ) from public, anon, authenticated;
    grant execute on function public.create_booking_if_available(
      text, text, text, text, date, text, integer, text, text, text, integer, integer
    ) to service_role;
  end if;
end $$;

drop policy if exists "Allow public insert bookings" on public.bookings;
