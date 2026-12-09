import { beforeEach, describe, expect, it, vi } from "vitest";

const getCheckout = vi.fn();
const findCheckoutsByReference = vi.fn();
const sendPaidBookingEmails = vi.fn();
vi.mock("@/lib/sumup", () => ({
  sumupConfigured: () => true,
  getCheckout: (id: string) => getCheckout(id),
  findCheckoutsByReference: (ref: string) => findCheckoutsByReference(ref),
  isCheckoutPaid: (c: { status?: string }) => String(c.status).toUpperCase() === "PAID",
}));
vi.mock("@/lib/booking-email", () => ({
  sendPaidBookingEmails: (...args: unknown[]) => sendPaidBookingEmails(...args),
}));

// Minimal Supabase stand-in: one booking, no stored checkout id.
const db = { status: "awaiting_payment", sumup_checkout_id: null as string | null };
function query() {
  const q: Record<string, unknown> = {};
  let patch: Record<string, unknown> | null = null;
  q.select = () => q;
  q.eq = () => q;
  q.not = () => q;
  q.update = (p: Record<string, unknown>) => ((patch = p), q);
  q.maybeSingle = async () => ({ data: { id: "booking-123", ...db }, error: null });
  q.then = (resolve: (v: unknown) => unknown) => {
    if (patch) Object.assign(db, patch);
    return Promise.resolve({ data: patch?.status ? [{ id: "booking-123" }] : null, error: null }).then(resolve);
  };
  return q;
}
vi.mock("@/lib/supabase-env", () => ({ supabaseConfigured: () => true }));
vi.mock("@/lib/supabase", () => ({ getSupabaseServer: () => ({ from: () => query() }) }));

import { confirmBookingAfterPayment } from "./confirm-payment";

describe("confirmBookingAfterPayment", () => {
  beforeEach(() => {
    Object.assign(db, { status: "awaiting_payment", sumup_checkout_id: null });
    getCheckout.mockReset();
    findCheckoutsByReference.mockReset();
    sendPaidBookingEmails.mockReset();
  });

  it("finds the payment in SumUp by booking id when no checkout id was stored", async () => {
    findCheckoutsByReference.mockResolvedValue([
      { id: "chk_failed", status: "FAILED", checkout_reference: "booking-123" },
      { id: "chk_paid", status: "PAID", checkout_reference: "booking-123" },
    ]);
    getCheckout.mockResolvedValue({ id: "chk_paid", status: "PAID", checkout_reference: "booking-123" });

    const result = await confirmBookingAfterPayment({ bookingId: "booking-123" });

    expect(findCheckoutsByReference).toHaveBeenCalledWith("booking-123");
    expect(getCheckout).toHaveBeenCalledWith("chk_paid");
    expect(result).toEqual({ ok: true, status: "confirmed" });
    expect(db.sumup_checkout_id).toBe("chk_paid");
    expect(sendPaidBookingEmails).toHaveBeenCalledWith("booking-123", { locale: undefined });
  });

  it("reports when SumUp has no payment for the booking", async () => {
    findCheckoutsByReference.mockResolvedValue([]);
    const result = await confirmBookingAfterPayment({ bookingId: "booking-123" });
    expect(result).toEqual({ ok: false, error: "No SumUp payment found for this booking" });
    expect(sendPaidBookingEmails).not.toHaveBeenCalled();
  });

  it("does not confirm an unpaid checkout", async () => {
    findCheckoutsByReference.mockResolvedValue([{ id: "chk_open", status: "PENDING" }]);
    getCheckout.mockResolvedValue({ id: "chk_open", status: "PENDING", checkout_reference: "booking-123" });
    const result = await confirmBookingAfterPayment({ bookingId: "booking-123" });
    expect(result).toMatchObject({ ok: false });
    expect(db.status).toBe("awaiting_payment");
  });
});
