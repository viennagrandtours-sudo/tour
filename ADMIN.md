# The admin area

`/admin`, in English, for staff only. Not translated and not indexed by Google.

## Accounts

Supabase → **Authentication → Users → Add user**, with **Auto Confirm User** ticked. Delete the user there
to remove access. **Every user in that list is a full admin**, and there is no sign-up form.

## Screens

| Screen | What it is for |
|---|---|
| **Today** | Today's and tomorrow's tours with one-tap call and WhatsApp, bookings that need you, money received |
| **Calendar** | Every departure with its four cars. Close or open a departure, a day or several days |
| **Bookings** | Search and filter, download for Excel, open one to manage it |
| **Messages** | Questions sent from the FAQ page |
| **Tours and prices** | Price, smallest group, take a tour off sale |
| **Reviews**, **Photos** | What the public site shows |
| **Settings** | Contact details, meeting point, and whether database, Stripe and email are connected |

In a booking you can create a payment link, mark it paid (cash), confirm it, change it, resend the
confirmation, refund all or part, cancel, or delete.

- A **full refund** cancels the booking, frees the cars and emails the guest.
- A **partial refund** keeps the tour on.
- **Cancel** without a refund does not email the guest.
- Refunds made directly in the Stripe Dashboard show up here too.
- Bookings paid through **SumUp** have to be refunded in the SumUp app.
- Price changes don't touch existing bookings. **The prices are also written in the terms (AGB § 4) and in
  the Google descriptions**, in `messages/*.json`. Change them there too.

## For developers

- `middleware.ts` guards `/admin/*`, `app/admin/(dashboard)/layout.tsx` checks again, and every Server
  Action calls `requireAdmin()`, because actions can be posted to directly.
- Writes use `SUPABASE_SERVICE_ROLE_KEY`, which is server only.
- `tour_settings`, `site_settings` and `site_photos` override the defaults in `lib/tours.ts` and
  `lib/photo-shots.ts`. An empty value falls back to the default. Values in `[square brackets]` count as not
  filled in and are hidden from guests.
- Photos go into the public Supabase Storage bucket `photos` (JPEG, PNG, WebP, up to 10 MB). `schema.sql`
  creates it.
- Without Supabase values the area shows demo data and can't save.
