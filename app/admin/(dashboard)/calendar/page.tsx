import { fetchBlockedSlots, fetchBookings, fetchResolvedTours } from "@/lib/admin/data";
import { bookingCents } from "@/lib/admin/stats";
import { todayIso } from "@/lib/admin/format";
import { CalendarBoard } from "@/components/admin/CalendarBoard";
import { DataNotice, PageHeading } from "@/components/admin/ui";

export const dynamic = "force-dynamic";

export default async function AdminCalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; day?: string }>;
}) {
  const [params, bookings, blocked, tours] = await Promise.all([
    searchParams,
    fetchBookings(),
    fetchBlockedSlots(),
    fetchResolvedTours(),
  ]);
  const today = todayIso();
  const askedDay = /^\d{4}-\d{2}-\d{2}$/.test(params.day ?? "") ? params.day! : null;
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(params.month ?? "") ? params.month! : (askedDay ?? today).slice(0, 7);
  const day = askedDay ?? (today.startsWith(month) ? today : `${month}-01`);

  return (
    <>
      <PageHeading title="Calendar" description="Pick a day to see its departures. Each box is one of your four cars." />
      <DataNotice source={bookings.source} error={bookings.error ?? blocked.error} />
      <CalendarBoard
        key={month}
        bookings={bookings.data.map((b) => ({ ...b, cents: bookingCents(b, tours.data) }))}
        blocked={blocked.data}
        today={today}
        month={month}
        initialDay={day}
        readOnly={bookings.source === "demo"}
      />
    </>
  );
}
