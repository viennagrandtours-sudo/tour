"use client";

import { useState, type ReactNode } from "react";
import {
  cancelBookingAction,
  checkBookingPaymentAction,
  confirmBookingAction,
  createPaymentLinkAction,
  deleteBookingAction,
  markPaidAction,
  refundBookingAction,
  resendConfirmationAction,
  updateBookingAction,
} from "@/lib/admin/booking-actions";
import { formatDate, formatEur, formatTimestamp, languageName, relativeDay } from "@/lib/admin/format";
import { bookingRef } from "@/lib/booking-ref";
import { carsNeeded } from "@/lib/tours";
import { viennaInstant } from "@/lib/vienna-time";
import type { ActionResult, AdminBooking } from "@/lib/admin/types";
import { ScheduleFields, Field, SendEmailField } from "./BookingFormFields";
import { ConfirmButton, Dialog, Feedback, useActionFeedback } from "./client-ui";
import { StateBadge } from "./ui";
import { btnDanger, btnGhost, btnGold, btnPrimary, input, label } from "./styles";

export function tourName(tourType: string): string {
  return tourType.charAt(0).toUpperCase() + tourType.slice(1);
}

/** Digits only, for wa.me links. */
function waNumber(phone: string): string | null {
  const digits = phone.trim().replace(/^00/, "+");
  return digits.startsWith("+") ? digits.replace(/\D/g, "") : null;
}

type Mode = "view" | "edit" | "refund";

/** One booking, everything about it, and everything the owner can do with it. */
export function BookingDialog({
  booking: b,
  cents,
  readOnly,
  onClose,
}: {
  booking: AdminBooking;
  cents: number;
  readOnly: boolean;
  onClose: () => void;
}) {
  const [mode, setMode] = useState<Mode>("view");
  const { pending, result, run, setResult } = useActionFeedback();

  const paid = b.paid_at !== null || ["paid", "partially_refunded", "refunded"].includes(b.payment_status);
  const viaStripe = Boolean(b.stripe_payment_intent_id);
  const refundable = viaStripe && ["paid", "partially_refunded"].includes(b.payment_status);
  const off = b.status === "cancelled";
  const wa = waNumber(b.phone);
  const cars = carsNeeded(b.guest_count);

  function act(action: () => Promise<ActionResult>, done?: () => void) {
    run(async () => {
      const res = await action();
      if (res.ok) done?.();
      return res;
    });
  }

  return (
    <Dialog open onClose={onClose} title={b.name} width="max-w-xl">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <StateBadge booking={b} />
        <span className="font-semibold">
          {formatDate(b.date)}, {b.time}
        </span>
        <span className="text-coach-ink/75">{relativeDay(b.date)}</span>
      </div>

      {mode === "view" && (
        <>
          <div className="mt-4 grid grid-cols-3 gap-2">
            <a href={`tel:${b.phone.replace(/\s/g, "")}`} className={btnGhost}>
              Call
            </a>
            {wa ? (
              <a href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer" className={btnGhost}>
                WhatsApp
              </a>
            ) : (
              <span className={`${btnGhost} pointer-events-none opacity-40`}>WhatsApp</span>
            )}
            <a href={`mailto:${b.email}?subject=${encodeURIComponent(`Your Vienna tour (${bookingRef(b.id)})`)}`} className={btnGhost}>
              Email
            </a>
          </div>

          <dl className="mt-5 divide-y divide-coach/10 border-y border-coach/10">
            <Row term="Tour">{tourName(b.tour_type)}</Row>
            <Row term="Group">
              {b.guest_count} guests, {cars} {cars === 1 ? "car" : "cars"}
            </Row>
            <Row term="Guide speaks">{languageName(b.language)}</Row>
            <Row term="Notes">{b.notes ? <span className="whitespace-pre-wrap">{b.notes}</span> : "None"}</Row>
            <Row term="Phone">{b.phone}</Row>
            <Row term="Email">
              <span className="break-all">{b.email}</span>
            </Row>
            <Row term={paid ? "Paid" : "To pay"}>
              {formatEur(cents / 100, true)}
              {b.refunded_cents > 0 && `, ${formatEur(b.refunded_cents / 100, true)} refunded`}
              {paid && (viaStripe ? " through Stripe" : b.sumup_checkout_id ? " through SumUp" : " directly to you")}
            </Row>
            <Row term="Reference">{bookingRef(b.id)}</Row>
            <Row term="Booked">{formatTimestamp(b.created_at)}</Row>
          </dl>

          {result?.url ? <CopyLink url={result.url} message={result.message} booking={b} wa={wa} /> : <Feedback result={result} />}

          <div className="mt-5 flex flex-wrap gap-2">
            {!paid && !off && (
              <>
                <button type="button" className={btnGold} disabled={readOnly || pending} onClick={() => act(() => createPaymentLinkAction(b.id))}>
                  {b.stripe_checkout_session_id ? "New payment link" : "Create payment link"}
                </button>
                {b.status === "confirmed" || b.status === "completed" ? (
                  <button type="button" className={btnGhost} disabled={readOnly || pending} onClick={() => act(() => markPaidAction(b.id))}>
                    Mark as paid
                  </button>
                ) : (
                  <button type="button" className={btnGhost} disabled={readOnly || pending} onClick={() => act(() => confirmBookingAction(b.id, false))}>
                    Confirm, pays on the day
                  </button>
                )}
                {b.stripe_checkout_session_id && (
                  <button type="button" className={btnGhost} disabled={readOnly || pending} onClick={() => act(() => checkBookingPaymentAction(b.id))}>
                    Check payment
                  </button>
                )}
              </>
            )}
            {off && !paid && (
              <button type="button" className={btnGhost} disabled={readOnly || pending} onClick={() => act(() => confirmBookingAction(b.id, false))}>
                Put it back on
              </button>
            )}
            {!off && (
              <button type="button" className={btnGhost} disabled={readOnly || pending} onClick={() => { setResult(null); setMode("edit"); }}>
                Change booking
              </button>
            )}
            {b.status === "confirmed" && (
              <button type="button" className={btnGhost} disabled={readOnly || pending} onClick={() => act(() => resendConfirmationAction(b.id))}>
                Send confirmation again
              </button>
            )}
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-coach/10 pt-4">
            {refundable ? (
              <button type="button" className={btnDanger} disabled={readOnly || pending} onClick={() => { setResult(null); setMode("refund"); }}>
                Cancel or refund
              </button>
            ) : !off ? (
              <ConfirmButton
                label="Cancel booking"
                title="Cancel this booking?"
                body={
                  paid && b.sumup_checkout_id
                    ? `${b.name} paid through SumUp, so refund them in the SumUp app. This only frees the cars and marks the booking cancelled.`
                    : `This frees the cars for ${formatDate(b.date)} at ${b.time}. The guest is not emailed.`
                }
                confirmLabel="Cancel booking"
                onConfirm={() => cancelBookingAction(b.id)}
                disabled={readOnly}
              />
            ) : (
              <span />
            )}
            <ConfirmButton
              label="Delete"
              title="Delete this booking?"
              body="It disappears for good, including the guest's contact details. Cancel it instead if you may need the record."
              confirmLabel="Delete for good"
              onConfirm={async () => {
                const res = await deleteBookingAction(b.id);
                if (res.ok) onClose();
                return res;
              }}
              className="min-h-10 px-2 text-sm font-semibold text-red-800 underline underline-offset-4 disabled:opacity-40"
              disabled={readOnly}
            />
          </div>
          {readOnly && <p className="mt-3 text-sm text-coach-ink/75">Buttons are off while this shows demo data.</p>}
        </>
      )}

      {mode === "edit" && (
        <form className="mt-5 space-y-4" action={(fd) => act(() => updateBookingAction(fd), () => setMode("view"))}>
          <input type="hidden" name="id" value={b.id} />
          <ScheduleFields idPrefix="edit" booking={b} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="edit-phone" labelText="Phone">
              <input id="edit-phone" name="phone" type="tel" defaultValue={b.phone} className={input} />
            </Field>
            <Field id="edit-email" labelText="Email">
              <input id="edit-email" name="email" type="email" required defaultValue={b.email} className={input} />
            </Field>
          </div>
          <SendEmailField text="Email the guest the new details" />
          {result && !result.ok && <Feedback result={result} />}
          <div className="flex justify-end gap-2">
            <button type="button" className={btnGhost} onClick={() => setMode("view")}>
              Back
            </button>
            <button type="submit" className={btnPrimary} disabled={pending}>
              {pending ? "Saving…" : "Save changes"}
            </button>
          </div>
        </form>
      )}

      {mode === "refund" && (
        <RefundForm booking={b} cents={cents} pending={pending} result={result} onBack={() => setMode("view")} onRefund={(euros) => act(() => refundBookingAction(b.id, euros), () => setMode("view"))} />
      )}
    </Dialog>
  );
}

function RefundForm({
  booking: b,
  cents,
  pending,
  result,
  onBack,
  onRefund,
}: {
  booking: AdminBooking;
  cents: number;
  pending: boolean;
  result: ActionResult | null;
  onBack: () => void;
  onRefund: (euros: number) => void;
}) {
  const left = (cents - b.refunded_cents) / 100;
  const [amount, setAmount] = useState(left.toFixed(2));
  const value = Number(amount.replace(",", "."));
  const full = value >= left;
  const hours = (viennaInstant(b.date, b.time).getTime() - Date.now()) / 3_600_000;

  return (
    <form
      className="mt-5"
      onSubmit={(e) => {
        e.preventDefault();
        onRefund(value);
      }}
    >
      <p className="leading-relaxed">
        {hours > 24
          ? "The tour is more than 24 hours away, so your terms promise a full refund."
          : hours > 0
            ? "The tour is less than 24 hours away. Your terms let you keep the price, so the refund is your call."
            : "This tour is in the past, so the refund is your call."}
      </p>
      <label htmlFor="refund-amount" className={`${label} mt-4`}>
        Refund in euros
      </label>
      <input id="refund-amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} className={`${input} max-w-40 tabular-nums`} />
      <p className="mt-2 text-sm text-coach-ink/80">
        {full
          ? "Everything goes back to the guest, the booking is cancelled and they get an email."
          : "Only part goes back and the tour stays on. The guest gets no email."}
      </p>
      <Feedback result={result} />
      <div className="mt-5 flex justify-end gap-2">
        <button type="button" className={btnGhost} onClick={onBack}>
          Back
        </button>
        <button type="submit" className={btnDanger} disabled={pending || !(value > 0) || value > left}>
          {pending ? "Refunding…" : full ? `Cancel and refund ${formatEur(left, true)}` : `Refund ${formatEur(value || 0, true)}`}
        </button>
      </div>
    </form>
  );
}

export function CopyLink({
  url,
  message,
  booking,
  wa,
}: {
  url: string;
  message: string;
  booking?: AdminBooking;
  wa?: string | null;
}) {
  const [copied, setCopied] = useState(false);
  const text = booking
    ? `Hello ${booking.name}, here is the payment link for your Vienna Grand Tours booking on ${formatDate(booking.date)} at ${booking.time}: ${url}`
    : url;

  return (
    <div role="status" className="mt-4 rounded-xl border-2 border-brass p-4">
      <p className="font-semibold">{message}</p>
      <input readOnly value={url} aria-label="Payment link" className={`${input} mt-3`} onFocus={(e) => e.target.select()} />
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          className={btnGold}
          onClick={async () => {
            await navigator.clipboard.writeText(url);
            setCopied(true);
          }}
        >
          {copied ? "Copied" : "Copy link"}
        </button>
        {wa && (
          <a className={btnGhost} target="_blank" rel="noopener noreferrer" href={`https://wa.me/${wa}?text=${encodeURIComponent(text)}`}>
            Send by WhatsApp
          </a>
        )}
        {booking && (
          <a className={btnGhost} href={`mailto:${booking.email}?subject=${encodeURIComponent("Payment link for your Vienna tour")}&body=${encodeURIComponent(text)}`}>
            Send by email
          </a>
        )}
      </div>
    </div>
  );
}

function Row({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[7.5rem_1fr] gap-3 py-2">
      <dt className="text-coach-ink/75">{term}</dt>
      <dd className="min-w-0 font-medium">{children}</dd>
    </div>
  );
}
