import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const getAdminUser = vi.fn();
vi.mock("@/lib/supabase-server", () => ({ getAdminUser: () => getAdminUser() }));
// Demo mode: no database, no Stripe. The route returns the computed amount.
vi.mock("@/lib/supabase-env", () => ({ supabaseConfigured: () => false }));
vi.mock("@/lib/stripe", () => ({ stripeConfigured: () => false }));
vi.mock("@/lib/checkout", () => ({ startCheckout: vi.fn() }));
vi.mock("@/lib/payments", () => ({ closeCheckout: vi.fn() }));
vi.mock("@/lib/blocked-slots", () => ({
  getAvailability: async () => ({ blockedDates: [], blockedTimes: {}, carsLeft: {} }),
}));
vi.mock("@/lib/tour-settings", () => ({
  getResolvedTour: async () => ({ pricePerPerson: 49, active: true, minGuests: 3 }),
}));
vi.mock("@/lib/booking-email", () => ({ sendOwnerNotification: vi.fn() }));

import { POST } from "./route";

let ip = 0;
async function book(extra: Record<string, unknown> = {}) {
  const date = new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10);
  const res = await POST(
    new NextRequest("http://localhost/api/bookings", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-forwarded-for": `203.0.113.${++ip}` },
      body: JSON.stringify({
        name: "Test Guest",
        email: "guest@example.com",
        phone: "+43 1 234",
        tour_type: "gold",
        date,
        time: "11:00",
        guest_count: 3,
        language: "en",
        ...extra,
      }),
    }),
  );
  return { status: res.status, body: await res.json() };
}

describe("POST /api/bookings", () => {
  beforeEach(() => getAdminUser.mockReset());

  it("charges the admin's price per guest, ignoring any price sent along", async () => {
    expect((await book({ guest_count: 5, amountCents: 1, amount_cents: 1 })).body.amountCents).toBe(24500);
  });

  it.each([
    ["a departure that already left", { date: "2020-01-01" }, 409, "unavailable"],
    ["a time we don't run", { time: "03:15" }, 400, "invalid"],
    ["too few guests", { guest_count: 2 }, 400, "invalid"],
    ["more guests than the fleet holds", { guest_count: 29 }, 400, "invalid"],
    ["half a guest", { guest_count: 3.5 }, 400, "invalid"],
    ["a bad email", { email: "nope" }, 400, "invalid"],
    ["an unknown tour", { tour_type: "platinum" }, 400, "invalid"],
  ])("refuses %s", async (_, extra, status, error) => {
    const res = await book(extra);
    expect(res.status).toBe(status);
    expect(res.body.error).toBe(error);
  });

  it("gives the €1 test price to a signed-in admin only", async () => {
    getAdminUser.mockResolvedValue(null);
    expect((await book({ test: true })).status).toBe(403);
    getAdminUser.mockResolvedValue({ id: "u1", email: "office@viennagrandtours.com" });
    expect((await book({ test: true })).body.amountCents).toBe(100);
    getAdminUser.mockClear();
    expect((await book({ test: "yes" })).body.amountCents).toBe(14700);
    expect(getAdminUser).not.toHaveBeenCalled();
  });
});
