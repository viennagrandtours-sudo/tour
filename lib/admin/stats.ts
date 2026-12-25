import { carsNeeded } from "@/lib/tours";
import type { ResolvedTour } from "@/lib/tour-settings";
import { holdsCars, needsAction } from "./booking-state";
import { addDaysIso, todayIso } from "./format";
import type { AdminBooking } from "./types";

/** What a booking is worth in cents: the agreed price, else today's price for older rows. */
export function bookingCents(b: AdminBooking, tours: ResolvedTour[]): number {
  return b.amount_cents ?? (tours.find((t) => t.id === b.tour_type)?.pricePerPerson ?? 0) * b.guest_count * 100;
}

export function receivedCents(b: AdminBooking, tours: ResolvedTour[]): number {
  const paid = ["paid", "partially_refunded", "refunded"].includes(b.payment_status);
  return paid ? bookingCents(b, tours) - b.refunded_cents : 0;
}

export function byDeparture(a: AdminBooking, b: AdminBooking): number {
  return a.date.localeCompare(b.date) || a.time.localeCompare(b.time);
}

export type DashboardStats = {
  today: AdminBooking[];
  tomorrow: AdminBooking[];
  later: AdminBooking[];
  action: AdminBooking[];
  week: { bookings: number; guests: number };
  monthReceivedCents: number;
  lastMonthReceivedCents: number;
};

export function computeStats(
  bookings: AdminBooking[],
  tours: ResolvedTour[],
  today = todayIso(),
): DashboardStats {
  const tomorrow = addDaysIso(today, 1);
  const weekEnd = addDaysIso(today, 7);
  const month = today.slice(0, 7);
  const lastMonth = addDaysIso(`${month}-01`, -1).slice(0, 7);

  const live = bookings.filter((b) => holdsCars(b)).sort(byDeparture);
  const week = live.filter((b) => b.date >= today && b.date < weekEnd);
  // Counted by tour date: that is the month the work happened in.
  const received = (m: string) =>
    bookings.filter((b) => b.date.startsWith(m)).reduce((sum, b) => sum + receivedCents(b, tours), 0);

  return {
    today: live.filter((b) => b.date === today),
    tomorrow: live.filter((b) => b.date === tomorrow),
    later: live.filter((b) => b.date > tomorrow).slice(0, 5),
    action: bookings.filter((b) => needsAction(b, today)).sort(byDeparture),
    week: { bookings: week.length, guests: week.reduce((n, b) => n + b.guest_count, 0) },
    monthReceivedCents: received(month),
    lastMonthReceivedCents: received(lastMonth),
  };
}

/** Cars out at one departure. */
export function carsUsed(bookings: AdminBooking[], date: string, time: string): number {
  return bookings
    .filter((b) => b.date === date && b.time === time && holdsCars(b))
    .reduce((n, b) => n + carsNeeded(b.guest_count), 0);
}
