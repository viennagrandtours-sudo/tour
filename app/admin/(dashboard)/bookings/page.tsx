import { fetchBookings, fetchResolvedTours } from "@/lib/admin/data";
import { bookingCents } from "@/lib/admin/stats";
import { AddBookingButton } from "@/components/admin/AddBookingButton";
import { BookingsManager } from "@/components/admin/BookingsManager";
import { DataNotice, PageHeading } from "@/components/admin/ui";

export const dynamic = "force-dynamic";

export default async function AdminBookingsPage({ searchParams }: { searchParams: Promise<{ open?: string }> }) {
  const [{ open }, bookings, tours] = await Promise.all([searchParams, fetchBookings(), fetchResolvedTours()]);
  const readOnly = bookings.source === "demo";

  return (
    <>
      <PageHeading title="Bookings" action={<AddBookingButton readOnly={readOnly} />} />
      <DataNotice source={bookings.source} error={bookings.error} />
      <BookingsManager
        bookings={bookings.data.map((b) => ({ ...b, cents: bookingCents(b, tours.data) }))}
        readOnly={readOnly}
        openId={open}
      />
    </>
  );
}
