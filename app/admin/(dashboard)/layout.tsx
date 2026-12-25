import type { ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getAdminUser, isSupabaseConfigured } from "@/lib/supabase-server";
import { signOutAction } from "@/lib/admin/auth-actions";
import { fetchBookings, fetchMessages } from "@/lib/admin/data";
import { needsAction } from "@/lib/admin/booking-state";
import { todayIso } from "@/lib/admin/format";
import { AdminBottomNav, AdminSidebarNav } from "@/components/admin/AdminNav";

export const dynamic = "force-dynamic";

/**
 * Server-side gate for every /admin screen except the login page. Middleware
 * already redirects signed-out visitors, but this makes the protection hold
 * even if the matcher is ever loosened.
 */
export default async function AdminDashboardLayout({ children }: { children: ReactNode }) {
  const configured = isSupabaseConfigured();
  const user = configured ? await getAdminUser() : null;

  if (configured && !user) {
    redirect("/admin/login");
  }

  const [bookings, messages] = await Promise.all([fetchBookings(), fetchMessages()]);
  const today = todayIso();
  const badges = {
    "/admin/bookings": bookings.data.filter((b) => needsAction(b, today)).length,
    "/admin/messages": messages.data.filter((m) => m.status === "new").length,
  };

  return (
    <div className="flex min-h-screen flex-col bg-paper-warm lg:flex-row">
      <header className="flex items-center justify-between gap-3 bg-coach-deep px-4 py-2.5 lg:hidden">
        <Link href="/admin" className="font-display text-lg font-semibold text-white">
          Vienna Grand Tours
        </Link>
        <SignOutForm />
      </header>

      <aside className="hidden w-60 shrink-0 bg-coach-deep lg:block">
        <div className="sticky top-0 flex h-screen flex-col justify-between overflow-y-auto px-3 py-6">
          <div>
            <Link href="/admin" className="block px-3 pb-6 font-display text-xl font-semibold text-white">
              Vienna Grand Tours
            </Link>
            <AdminSidebarNav badges={badges} />
          </div>
          <div className="space-y-3 px-3 pt-8 text-sm text-white/80">
            <Link href="/en" className="block underline-offset-2 hover:text-white hover:underline">
              View the website
            </Link>
            <p className="truncate" title={user?.email ?? ""}>
              {configured ? user?.email : "Demo mode"}
            </p>
            <SignOutForm />
          </div>
        </div>
      </aside>

      <main className="min-w-0 flex-1 px-4 pb-24 pt-6 sm:px-6 lg:px-9 lg:pb-12 lg:pt-8">
        <div className="mx-auto w-full max-w-6xl">{children}</div>
      </main>
      <AdminBottomNav badges={badges} />
    </div>
  );
}

function SignOutForm() {
  return (
    <form action={signOutAction}>
      <button
        type="submit"
        className="min-h-10 rounded-lg border border-white/40 px-3 text-sm font-semibold text-white hover:border-white hover:bg-white/10"
      >
        Sign out
      </button>
    </form>
  );
}
