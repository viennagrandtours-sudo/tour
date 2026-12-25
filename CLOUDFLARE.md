# Going live on Cloudflare with Stripe

Do these in order. Guests can keep booking on the old site until step 5.

## 1. Update the database

Supabase → **SQL Editor** → paste all of `supabase/migrations/2026-12-25-stripe.sql` → **Run**.

Do this before the new site goes online. The new site can't save bookings without it. It is safe to
run twice, and the old site keeps working afterwards.

## 2. Set up Stripe

Start in a Stripe **sandbox** (test money). Repeat this step in the live account once step 4 works.

1. **Key.** Developers → API keys → **Create restricted key**. Give it only: Checkout Sessions
   *Write*, Charges and Refunds *Write*, PaymentIntents *Read*. It starts with `rk_`.
2. **Webhook.** Developers → Webhooks → **Add destination** → endpoint URL
   `https://viennagrandtours.com/api/stripe/webhook` (while testing, use the `workers.dev` address
   instead). Select these five events:
   - `checkout.session.completed`
   - `checkout.session.async_payment_succeeded`
   - `checkout.session.async_payment_failed`
   - `checkout.session.expired`
   - `charge.refunded`

   Then copy the **signing secret**. It starts with `whsec_`.
3. **Payment methods.** Settings → Payment methods. Keep cards, Apple Pay, Google Pay and EPS on.
   Turn off SEPA Direct Debit and other slow bank debits: the money can take days, and a tour may be
   tomorrow.
4. **Branding.** Settings → Branding: upload the logo and use `#0E3B36` (green) and `#D9A63F` (gold).
   The payment page then matches the site.

## 3. Add the settings in Cloudflare

Workers & Pages → `vienna-grand-tours` → **Settings** → **Variables and Secrets**:

| Name | Type |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Text |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Text |
| `NEXT_PUBLIC_SITE_URL` | Text: `https://viennagrandtours.com` |
| `SUPABASE_SERVICE_ROLE_KEY` | Secret |
| `STRIPE_SECRET_KEY` | Secret: the `rk_…` key |
| `STRIPE_WEBHOOK_SECRET` | Secret: the `whsec_…` value |
| `EMAIL_API_KEY` | Secret: the Resend `re_…` key |
| `EMAIL_FROM` | Text: `Vienna Grand Tours <bookings@viennagrandtours.com>` |

Delete `SUMUP_API_KEY`, `SUMUP_MERCHANT_CODE` and `SUMUP_WEBHOOK_SECRET` if they are there, but only
once the new site is live.

The three `NEXT_PUBLIC_…` values must also be under **Settings → Build → Build variables**, because
they are built into the pages.

Build settings, already filled in: build command `npx opennextjs-cloudflare build`, deploy command
`npx opennextjs-cloudflare deploy`. **Check the production branch.** It was set to
`claude/serene-faraday-3kt41n`. Change it to `main`, or merged changes will not go online.

## 4. Test

1. Sign in at `/admin` and open **Settings**. Under *Connections*, everything should be ticked.
   Stripe says "test mode" until you use the live key.
2. Open `/en/book?test=1` while signed in. The tour then costs €1.
3. In a sandbox, pay with card `4242 4242 4242 4242`, any future date and any CVC.
4. Check that the booking says **Paid** in the admin, and that both emails arrived.
5. Open the booking → **Cancel or refund** → refund the €1.
6. Swap in the live key and the live webhook secret, and repeat once with a real card.

## 5. Move the domain

Skip this if Cloudflare already runs `viennagrandtours.com`.

Email records must move too, or booking emails and the office@ mailbox stop working.

1. Cloudflare → **Add a domain** → `viennagrandtours.com` → Free. It copies the existing records.
2. Compare with Resend → Domains → Records (the `resend._domainkey` TXT, and the SPF TXT and MX on
   `send`) and with the MX/TXT records of the office@ mailbox. Add whatever is missing.
3. Delete the records that point the website at the old host. Leave all email records.
4. At the company where the domain was bought, enter the two nameservers Cloudflare shows. Wait for
   **Active**.
5. Worker → Settings → **Domains & Routes** → add `viennagrandtours.com` and `www.viennagrandtours.com`.
6. Send an email to office@viennagrandtours.com, and check that Resend still says **Verified**.
7. Switch off automatic deploys at the old host, and delete that site after a few calm days.

## If something is wrong

| What you see | Where to look |
|---|---|
| "Something went wrong" when booking | Step 1 was skipped, or Worker → **Logs** |
| Paid in Stripe, "Not paid" in the admin | Open the booking → **Check payment**. Then Stripe → Webhooks: is the address right, are deliveries green? |
| No emails | Resend → **Logs** |
| "Exceeded CPU" in the Worker logs | Workers & Pages → Plans → **Workers Paid** ($5 a month) |
| Old prices or photos on the site | Pages refresh every five minutes |

Bookings paid through SumUp are refunded in the SumUp app. The admin says so when you open one.

## For developers

- `npm run cf:preview` runs the real Worker locally. Put the variables in `.dev.vars` (gitignored).
- The Worker must stay under 3 MiB gzipped on the free plan: `npx wrangler deploy --dry-run`.
- Prerendered pages are stored in the KV namespace in `wrangler.jsonc` (free tier: 1,000 writes a
  day). `next/image` resizes through the `IMAGES` binding.
- Local webhooks: `stripe listen --forward-to localhost:3000/api/stripe/webhook`.
