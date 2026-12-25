import { fetchSiteSettings } from "@/lib/admin/data";
import { codeDefaults, SITE_SETTING_FIELDS } from "@/lib/site-settings";
import { emailConfigured } from "@/lib/email";
import { stripeConfigured, stripeTestMode, stripeWebhookSecret } from "@/lib/stripe";
import { hasServiceRole, isSupabaseConfigured } from "@/lib/supabase-server";
import { SiteSettingsForm } from "@/components/admin/SiteSettingsForm";
import { DataNotice, PageHeading, Panel } from "@/components/admin/ui";

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  const settings = await fetchSiteSettings();
  const defaults = codeDefaults();

  const checks = [
    {
      label: "Database",
      ok: isSupabaseConfigured() && hasServiceRole(),
      good: "Connected.",
      bad: "Bookings can’t be saved. Missing: NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY or SUPABASE_SERVICE_ROLE_KEY.",
    },
    {
      label: "Stripe payments",
      ok: stripeConfigured() && !stripeTestMode(),
      good: "Connected, taking real payments.",
      bad: stripeTestMode()
        ? "Connected in test mode, so no real money moves. Replace STRIPE_SECRET_KEY with the live key when you are ready."
        : "Guests can’t pay online. Missing: STRIPE_SECRET_KEY.",
    },
    {
      label: "Stripe notifications",
      ok: Boolean(stripeWebhookSecret()),
      good: "Connected, so bookings confirm themselves after payment.",
      bad: "Without this, a booking stays unpaid when the guest closes the page after paying. Missing: STRIPE_WEBHOOK_SECRET.",
    },
    {
      label: "Emails",
      ok: emailConfigured(),
      good: "Connected through Resend.",
      bad: "Guests get no confirmation and you get no booking notice. Missing: EMAIL_API_KEY or EMAIL_FROM.",
    },
  ];

  return (
    <>
      <PageHeading
        title="Settings"
        description="Contact details and meeting point, as shown on the website and in booking emails."
      />

      <DataNotice source={settings.source} error={settings.error} />

      <Panel title="Contact and meeting point">
        <SiteSettingsForm
          fields={SITE_SETTING_FIELDS}
          values={settings.data}
          defaults={defaults}
          readOnly={settings.source === "demo"}
        />
      </Panel>

      <div className="mt-5">
        <Panel title="Connections" hint="Set in Cloudflare: Workers, vienna-grand-tours, Settings, Variables and Secrets.">
          <ul className="space-y-4">
            {checks.map((check) => (
              <li key={check.label} className="flex items-start gap-3">
                <span
                  aria-hidden
                  className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                    check.ok ? "bg-emerald-100 text-emerald-900" : "bg-amber-200 text-amber-950"
                  }`}
                >
                  {check.ok ? "✓" : "!"}
                </span>
                <span>
                  <span className="block font-semibold">{check.label}</span>
                  <span className="block text-coach-ink/80">{check.ok ? check.good : check.bad}</span>
                </span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </>
  );
}
