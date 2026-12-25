-- Vienna Grand Tours — Supabase schema
-- Run this in the Supabase SQL editor for your project.

-- Bookings from the multi-step form
create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  phone text not null,
  tour_type text not null check (tour_type in ('bronze', 'silver', 'gold', 'diamond')),
  date date not null,
  time text not null,
  -- 35 = ADMIN_MAX_GUESTS (lib/admin/booking-actions.ts), the widest of the two
  -- entry points that insert into this table; the public form still enforces
  -- MAX_GUESTS = 28 (lib/tours.ts) in the API route before it ever gets here.
  guest_count integer not null check (guest_count >= 3 and guest_count <= 35),
  language text not null check (language in ('en', 'de', 'es', 'it', 'ar', 'zh', 'pt', 'tr')),
  notes text,
  status text not null default 'pending'
    check (status in ('pending', 'awaiting_payment', 'confirmed', 'cancelled')),
  created_at timestamptz not null default now()
);

create index if not exists bookings_date_idx on public.bookings (date);
create index if not exists bookings_email_idx on public.bookings (email);

-- SumUp checkout id, from before the site moved to Stripe. Kept so old
-- bookings can still be traced to their SumUp payment.
alter table public.bookings add column if not exists sumup_checkout_id text;
create index if not exists bookings_sumup_checkout_idx
  on public.bookings (sumup_checkout_id)
  where sumup_checkout_id is not null;

-- Testimonials (homepage carousel)
create table if not exists public.testimonials (
  id uuid primary key default gen_random_uuid(),
  author_name text not null,
  rating integer not null default 5 check (rating >= 1 and rating <= 5),
  quote text not null,
  locale text not null default 'en',
  published boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists testimonials_published_idx
  on public.testimonials (published, locale);

-- Contact form submissions (optional future form)
create table if not exists public.contact_submissions (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  message text not null,
  created_at timestamptz not null default now()
);

-- Row Level Security
alter table public.bookings enable row level security;
alter table public.testimonials enable row level security;
alter table public.contact_submissions enable row level security;

-- Bookings are created by the server only (service role key), so there is no
-- public insert policy on this table.

-- Public can read published testimonials only
drop policy if exists "Allow public read published testimonials" on public.testimonials;
create policy "Allow public read published testimonials"
  on public.testimonials
  for select
  to anon, authenticated
  using (published = true);

-- Public can insert contact messages
drop policy if exists "Allow public insert contact" on public.contact_submissions;
create policy "Allow public insert contact"
  on public.contact_submissions
  for insert
  to anon, authenticated
  with check (true);

-- ---------------------------------------------------------------------------
-- SAMPLE DATA — NOT REAL REVIEWS
-- ---------------------------------------------------------------------------
-- The rows below are illustrative placeholders so the homepage carousel has
-- something to render during development. They are NOT genuine guest feedback
-- and must be deleted (or set published = false) before go-live:
--
--   delete from public.testimonials where author_name in ('Anna K.', 'James R.', 'Elena M.');
--
-- Replace them with real, attributable reviews you have permission to publish.
-- The same sample quotes live in messages/*.json under `testimonials.items`
-- and are shown with a "sample reviews" label until this table has rows.
-- `where not exists` (not `on conflict`, since testimonials has no natural
-- unique key to conflict on) so re-running this file doesn't add a fresh set
-- of duplicates every time.
insert into public.testimonials (author_name, rating, quote, locale, published)
select * from (
  values
    ('Anna K.', 5, '[SAMPLE] Warm, personal, and the perfect way to see Vienna without rushing.', 'en', true),
    ('James R.', 5, '[SAMPLE] A beautiful car and genuinely good stories in English — like being driven by a local friend.', 'en', true),
    ('Elena M.', 5, '[MUSTER] Wir haben die 1,5-Stunden-Tour gebucht und hätten gern länger gehabt.', 'de', true)
) as seed(author_name, rating, quote, locale, published)
where not exists (
  select 1 from public.testimonials t
  where t.author_name = seed.author_name and t.quote = seed.quote
);


-- ---------------------------------------------------------------------------
-- ADMIN DASHBOARD ADDITIONS
-- Appended for the /admin area. Safe to re-run: every statement is idempotent.
-- ---------------------------------------------------------------------------

-- 1. Bookings: allow a 'completed' status so finished tours can be archived
--    without losing them in the confirmed pile.
alter table public.bookings drop constraint if exists bookings_status_check;
alter table public.bookings add constraint bookings_status_check
  check (status in ('pending', 'awaiting_payment', 'confirmed', 'completed', 'cancelled'));

--    Guest count: public form allows 3–28 (the whole 4-car fleet, one party);
--    admin can log slightly larger walk-up/phone parties, up to 35.
alter table public.bookings drop constraint if exists bookings_guest_count_check;
alter table public.bookings add constraint bookings_guest_count_check
  check (guest_count >= 3 and guest_count <= 35);

alter table public.bookings drop constraint if exists bookings_tour_type_check;
alter table public.bookings add constraint bookings_tour_type_check
  check (tour_type in ('bronze', 'silver', 'gold', 'diamond'));

alter table public.bookings drop constraint if exists bookings_language_check;
alter table public.bookings add constraint bookings_language_check
  check (language in ('en', 'de', 'es', 'it', 'ar', 'zh', 'pt', 'tr'));

-- 2. Testimonials: ordering, featuring, and a flag for seeded demo rows.
alter table public.testimonials add column if not exists featured boolean not null default false;
alter table public.testimonials add column if not exists sort_order integer not null default 0;
alter table public.testimonials add column if not exists is_sample boolean not null default false;

create index if not exists testimonials_sort_idx
  on public.testimonials (sort_order, created_at desc);

-- Mark the rows seeded at the bottom of this file as samples.
update public.testimonials
  set is_sample = true
  where author_name in ('Anna K.', 'James R.', 'Elena M.');

-- 3. Contact submissions: triage state for the admin inbox.
alter table public.contact_submissions add column if not exists status text not null default 'new';
alter table public.contact_submissions drop constraint if exists contact_submissions_status_check;
alter table public.contact_submissions add constraint contact_submissions_status_check
  check (status in ('new', 'read', 'handled'));

create index if not exists contact_submissions_status_idx
  on public.contact_submissions (status, created_at desc);

-- 4. Blocked dates / time slots. A row with null start_time+end_time blocks the
--    whole day; otherwise it blocks the half-open range [start_time, end_time).
create table if not exists public.blocked_slots (
  id uuid primary key default gen_random_uuid(),
  date date not null,
  start_time text,
  end_time text,
  reason text,
  created_at timestamptz not null default now()
);

create index if not exists blocked_slots_date_idx on public.blocked_slots (date);

-- 5. Tour pricing overrides. Defaults live in lib/tours.ts; a row here wins so
--    the owner can change a price or retire a tier without a code deploy.
create table if not exists public.tour_settings (
  tour_type text primary key
    check (tour_type in ('bronze', 'silver', 'gold', 'diamond')),
  price_eur numeric(10, 2) not null check (price_eur >= 0),
  active boolean not null default true,
  min_guests integer not null default 3 check (min_guests >= 1),
  updated_at timestamptz not null default now()
);

-- 6. Business info overrides (key/value so new fields need no migration).
--    Known keys: contact_email, contact_phone, meeting_point_street,
--    meeting_point_city, meeting_point_country, instagram_url, facebook_url,
--    google_business_url.
create table if not exists public.site_settings (
  key text primary key,
  value text,
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- RLS for the new tables
--
-- Posture:
--   * anon (public marketing site) may INSERT contact messages and
--     SELECT published testimonials, blocked slots, tour settings, site
--     settings and published site_photos. Everything in those last four is
--     already visible on the public pages, so read access leaks nothing.
--   * authenticated (the owner's admin login) gets full read/write on
--     everything. Do not create additional Supabase Auth users unless they
--     should be admins.
--   * The admin server actions use the service role key, which bypasses RLS
--     entirely. These policies are the safety net if that key is ever absent.
-- ---------------------------------------------------------------------------

alter table public.blocked_slots enable row level security;
alter table public.tour_settings enable row level security;
alter table public.site_settings enable row level security;

-- Public read of scheduling/pricing/business info
drop policy if exists "Public read blocked slots" on public.blocked_slots;
create policy "Public read blocked slots"
  on public.blocked_slots for select to anon, authenticated using (true);

drop policy if exists "Public read tour settings" on public.tour_settings;
create policy "Public read tour settings"
  on public.tour_settings for select to anon, authenticated using (true);

drop policy if exists "Public read site settings" on public.site_settings;
create policy "Public read site settings"
  on public.site_settings for select to anon, authenticated using (true);

-- Admin (any signed-in Supabase Auth user) full control
drop policy if exists "Admin manage blocked slots" on public.blocked_slots;
create policy "Admin manage blocked slots"
  on public.blocked_slots for all to authenticated using (true) with check (true);

drop policy if exists "Admin manage tour settings" on public.tour_settings;
create policy "Admin manage tour settings"
  on public.tour_settings for all to authenticated using (true) with check (true);

drop policy if exists "Admin manage site settings" on public.site_settings;
create policy "Admin manage site settings"
  on public.site_settings for all to authenticated using (true) with check (true);

drop policy if exists "Admin manage bookings" on public.bookings;
create policy "Admin manage bookings"
  on public.bookings for all to authenticated using (true) with check (true);

drop policy if exists "Admin manage testimonials" on public.testimonials;
create policy "Admin manage testimonials"
  on public.testimonials for all to authenticated using (true) with check (true);

drop policy if exists "Admin manage contact submissions" on public.contact_submissions;
create policy "Admin manage contact submissions"
  on public.contact_submissions for all to authenticated using (true) with check (true);

-- 7. Seed tour_settings from the current lib/tours.ts defaults (optional — the
--    admin UI treats missing rows as "using the code default").
-- If an earlier schema seeded 30min/1hr ids, drop them and retighten the check.
delete from public.tour_settings
  where tour_type not in ('bronze', 'silver', 'gold', 'diamond');
alter table public.tour_settings drop constraint if exists tour_settings_tour_type_check;
alter table public.tour_settings add constraint tour_settings_tour_type_check
  check (tour_type in ('bronze', 'silver', 'gold', 'diamond'));

insert into public.tour_settings (tour_type, price_eur, active, min_guests)
values
  ('bronze', 25, true, 3),
  ('silver', 39, true, 3),
  ('gold', 49, true, 3),
  ('diamond', 69, true, 3)
on conflict (tour_type) do nothing;


-- ---------------------------------------------------------------------------
-- PHOTO LIBRARY (/admin/photos)
-- Appended for owner-managed photography. Safe to re-run.
-- ---------------------------------------------------------------------------

-- 8. Photos for every image slot on the site, plus free-form gallery additions.
--
--    Defaults live in lib/photo-shots.ts. A row here wins, exactly like
--    tour_settings and site_settings: no row (or no storage_path) means the
--    public site keeps rendering the titled placeholder from the code.
--
--    slot_key  — matches a slot in lib/photos.ts (hero, v1…c3, about-founder,
--                about-detail, tours-map, og-social). NULL for extra gallery
--                photos the owner adds beyond the planned shot list.
--    category  — which gallery filter the photo belongs to; 'site' is for the
--                slots that are not part of the gallery grid.
--    alt_*     — guest-facing accessible description, one column per locale.
--    caption_* — optional guest-facing caption line, one column per locale.
--    title     — internal shoot title (admin + shoot brief only, never shown
--                to guests, so it is deliberately single-language).
create table if not exists public.site_photos (
  id uuid primary key default gen_random_uuid(),
  slot_key text,
  category text not null default 'site'
    check (category in ('vehicle', 'landmarks', 'guests', 'city', 'site')),
  storage_path text,
  title text,
  alt_en text,
  alt_de text,
  alt_es text,
  alt_tr text,
  caption_en text,
  caption_de text,
  caption_es text,
  caption_tr text,
  sort_order integer not null default 0,
  published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Column adds so a table created by an earlier partial run of this file still
-- picks up later fields. create table if not exists above will not alter it.
alter table public.site_photos add column if not exists slot_key text;
alter table public.site_photos add column if not exists category text not null default 'site';
alter table public.site_photos add column if not exists storage_path text;
alter table public.site_photos add column if not exists title text;
alter table public.site_photos add column if not exists alt_en text;
alter table public.site_photos add column if not exists alt_de text;
alter table public.site_photos add column if not exists alt_es text;
alter table public.site_photos add column if not exists alt_tr text;
alter table public.site_photos add column if not exists caption_en text;
alter table public.site_photos add column if not exists caption_de text;
alter table public.site_photos add column if not exists caption_es text;
alter table public.site_photos add column if not exists caption_tr text;
alter table public.site_photos add column if not exists sort_order integer not null default 0;
alter table public.site_photos add column if not exists published boolean not null default true;
alter table public.site_photos add column if not exists created_at timestamptz not null default now();
alter table public.site_photos add column if not exists updated_at timestamptz not null default now();

alter table public.site_photos drop constraint if exists site_photos_category_check;
alter table public.site_photos add constraint site_photos_category_check
  check (category in ('vehicle', 'landmarks', 'guests', 'city', 'site'));

-- One row per predefined slot. Postgres treats NULLs as distinct, so the extra
-- gallery photos (slot_key null) are unlimited. Drop-then-add keeps this
-- idempotent for a table created by an earlier run of this file.
alter table public.site_photos drop constraint if exists site_photos_slot_key_key;
alter table public.site_photos add constraint site_photos_slot_key_key unique (slot_key);

create index if not exists site_photos_category_idx
  on public.site_photos (category, sort_order, created_at);

alter table public.site_photos enable row level security;

-- Public site reads published rows only; unpublished rows fall back to the
-- titled placeholder in the code.
drop policy if exists "Public read published site photos" on public.site_photos;
create policy "Public read published site photos"
  on public.site_photos for select to anon, authenticated using (published = true);

drop policy if exists "Admin manage site photos" on public.site_photos;
create policy "Admin manage site photos"
  on public.site_photos for all to authenticated using (true) with check (true);

-- 9. Storage bucket for the uploaded files.
--
--    The bucket is PUBLIC on purpose: these are marketing photos served through
--    next/image, so the URLs are meant to be shared. Nothing private goes here.
--    Uploads and deletes only ever happen server-side with the service role key
--    (app/api/admin/photos/upload/route.ts and lib/admin/photo-actions.ts).
--
--    If your Supabase project blocks direct writes to storage.* from the SQL
--    editor, create the bucket in the dashboard instead:
--      Storage → New bucket → name: photos → Public bucket: on.
insert into storage.buckets (id, name, public)
values ('photos', 'photos', true)
on conflict (id) do update set public = true;

-- Anyone may read the files (needed for next/image and social previews).
drop policy if exists "Public read photos bucket" on storage.objects;
create policy "Public read photos bucket"
  on storage.objects for select to anon, authenticated
  using (bucket_id = 'photos');

-- Signed-in admins may upload/replace/delete. The service role bypasses RLS,
-- so this is the safety net for a deployment without the service role key.
drop policy if exists "Admin write photos bucket" on storage.objects;
create policy "Admin write photos bucket"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'photos');

drop policy if exists "Admin update photos bucket" on storage.objects;
create policy "Admin update photos bucket"
  on storage.objects for update to authenticated
  using (bucket_id = 'photos') with check (bucket_id = 'photos');

drop policy if exists "Admin delete photos bucket" on storage.objects;
create policy "Admin delete photos bucket"
  on storage.objects for delete to authenticated
  using (bucket_id = 'photos');

-- ---------------------------------------------------------------------------
-- 10. Stripe payments and race-safe booking creation.
-- Same statements as supabase/migrations/2026-12-25-stripe.sql.
-- ---------------------------------------------------------------------------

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
