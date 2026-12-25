# Vienna Grand Tours

Marketing, booking and admin site for private tours of Vienna in vintage-style electric cars.

Next.js 15 (App Router), React 19, TypeScript, Tailwind, next-intl, Supabase, Stripe Checkout, Resend,
Cloudflare Workers through OpenNext.

- [CLOUDFLARE.md](CLOUDFLARE.md): going live, Stripe setup, troubleshooting
- [ADMIN.md](ADMIN.md): the admin area
- [OWNER_CHECKLIST.md](OWNER_CHECKLIST.md): what the owner still has to provide

## Run it

```bash
npm install
cp .env.example .env.local
npm run dev
```

Without Supabase values, the site and `/admin` run on demo data.

```bash
npm test                # unit tests
npm run lint
npm run check:messages  # all eight languages have the same keys
npm run cf:preview      # the real Worker, locally
```

For a new database, run `supabase/schema.sql` in the Supabase SQL editor. An existing one only needs the
files in `supabase/migrations/`.

## How a booking works

1. `components/BookingForm.tsx` posts to `app/api/bookings/route.ts`. The price is worked out on the
   server.
2. The database function `create_booking_hold` checks free cars and holds them for 35 minutes. It locks
   per departure, so two guests can't get the last car.
3. The guest pays on Stripe's page, which stays open for 30 minutes.
4. `app/api/stripe/webhook/route.ts` marks the booking paid and sends the emails. If the webhook is late,
   the confirmation page asks Stripe itself. `settleSession` in `lib/payments.ts` makes sure this happens
   only once.
5. An abandoned or expired payment frees the cars.

Amounts are stored on the booking in cents (`amount_cents`), so later price changes don't touch old
bookings. Visitors can't write to the `bookings` table directly; only the server can.

## Where things are

| | |
|---|---|
| `app/[locale]/` | public pages |
| `app/admin/`, `components/admin/`, `lib/admin/` | admin area |
| `lib/tours.ts` | tours, default prices, fleet size, business details for the legal pages |
| `lib/stripe.ts`, `lib/payments.ts`, `lib/checkout.ts` | payments |
| `lib/booking-email.ts` | booking emails |
| `messages/*.json` | all public text: en, de, es, it, ar (right to left), zh, pt, tr |
| `tailwind.config.ts`, `app/globals.css` | colours, type and shared styles |

Colours are sampled from photos of the cars: `coach` (paint green), `brass` (grille and wheels), `paper`
(white and pale green). Use one gold button per view, for the main action.

Message keys can't contain dots, because next-intl reads them as paths.
