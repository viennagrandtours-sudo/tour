import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const getCheckout = vi.fn();
const confirmBookingAfterPayment = vi.fn();
vi.mock("@/lib/sumup", () => ({
  sumupConfigured: () => true,
  getCheckout: (id: string) => getCheckout(id),
}));
vi.mock("@/lib/confirm-payment", () => ({
  confirmBookingAfterPayment: (opts: unknown) => confirmBookingAfterPayment(opts),
}));

import { POST } from "./route";

function webhook(body: unknown) {
  return POST(
    new NextRequest("http://localhost/api/sumup/webhook", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  );
}

describe("POST /api/sumup/webhook", () => {
  beforeEach(() => {
    getCheckout.mockReset();
    confirmBookingAfterPayment.mockReset();
    confirmBookingAfterPayment.mockResolvedValue({ ok: true, status: "confirmed" });
  });

  it("confirms the booking from SumUp's real payload (checkout id only)", async () => {
    getCheckout.mockResolvedValue({ id: "chk_1", status: "PAID", checkout_reference: "booking-123" });

    const res = await webhook({ event_type: "CHECKOUT_STATUS_CHANGED", id: "chk_1" });

    expect(getCheckout).toHaveBeenCalledWith("chk_1");
    expect(confirmBookingAfterPayment).toHaveBeenCalledWith({ bookingId: "booking-123", checkoutId: "chk_1" });
    expect(await res.json()).toMatchObject({ received: true, confirmed: true });
  });

  it("uses the reference directly when the payload has one", async () => {
    await webhook({ id: "chk_2", checkout_reference: "booking-456" });
    expect(getCheckout).not.toHaveBeenCalled();
    expect(confirmBookingAfterPayment).toHaveBeenCalledWith({ bookingId: "booking-456", checkoutId: "chk_2" });
  });

  it("acknowledges without confirming when the checkout can't be matched", async () => {
    getCheckout.mockRejectedValue(new Error("Not found"));
    vi.spyOn(console, "warn").mockImplementation(() => {});

    const res = await webhook({ event_type: "CHECKOUT_STATUS_CHANGED", id: "chk_x" });

    expect(confirmBookingAfterPayment).not.toHaveBeenCalled();
    expect(await res.json()).toEqual({ received: true, matched: false });
  });
});
