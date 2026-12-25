import Link from "next/link";
import type { Metadata } from "next";
import { LoginForm } from "@/components/admin/LoginForm";
import { isSupabaseConfigured } from "@/lib/supabase-server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin sign in",
  robots: { index: false, follow: false },
};

const SAFE_NEXT = /^\/admin(\/[\w\-/]*)?$/;

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const requested = (await searchParams)?.next ?? "";
  const next = SAFE_NEXT.test(requested) ? requested : "/admin";
  const configured = isSupabaseConfigured();

  return (
    <div className="flex min-h-screen items-center justify-center bg-coach-deep px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <h1 className="font-display text-3xl font-semibold text-white">Vienna Grand Tours</h1>
          <p className="mt-1 text-white/75">Sign in to manage bookings.</p>
        </div>

        <div className="rounded-xl border border-paper/15 bg-white p-5 shadow-lift">
          {configured ? (
            <LoginForm next={next} />
          ) : (
            <div className="space-y-3 text-sm text-coach-ink/80">
              <p className="rounded border border-brass bg-brass/10 px-3 py-2 text-coach">
                <strong className="font-semibold">Demo mode.</strong> No Supabase project is
                configured, so there is nothing to sign in to.
              </p>
              <p>
                Add <code className="rounded bg-paper-warm px-1">NEXT_PUBLIC_SUPABASE_URL</code>{" "}
                and <code className="rounded bg-paper-warm px-1">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>{" "}
                to enable the login, then create your user in the Supabase dashboard under
                Authentication → Users.
              </p>
              <Link href="/admin" className="inline-block font-semibold text-coach underline">
                Continue to the demo dashboard
              </Link>
            </div>
          )}
        </div>

        <p className="mt-5 text-center text-sm text-white/55">
          <Link href="/en" className="underline-offset-2 hover:text-white hover:underline">
            Back to the website
          </Link>
        </p>
      </div>
    </div>
  );
}
