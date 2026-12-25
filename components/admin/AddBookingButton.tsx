"use client";

import { useState } from "react";
import { createBookingAction } from "@/lib/admin/booking-actions";
import { CopyLink } from "./BookingDialog";
import { GuestFields, ScheduleFields, SendEmailField } from "./BookingFormFields";
import { Dialog, Feedback, useActionFeedback } from "./client-ui";
import { btnGhost, btnGold, label } from "./styles";

const PAYMENT = [
  { value: "link", text: "Send a payment link", hint: "Confirms itself once the guest has paid." },
  { value: "later", text: "Pays on the day", hint: "Confirmed right away." },
  { value: "paid", text: "Has already paid", hint: "Cash, transfer or card reader." },
] as const;

export function AddBookingButton({ readOnly, date, className = btnGold }: { readOnly: boolean; date?: string; className?: string }) {
  const [open, setOpen] = useState(false);
  const [payment, setPayment] = useState<(typeof PAYMENT)[number]["value"]>("link");
  const { pending, result, run, setResult } = useActionFeedback();
  const done = result?.ok;

  function close() {
    setOpen(false);
    setResult(null);
  }

  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>
        Add booking
      </button>
      {open && (
        <Dialog open onClose={close} title="Add a booking" width="max-w-xl">
          {done ? (
            <>
              {result.url ? <CopyLink url={result.url} message={result.message} /> : <Feedback result={result} />}
              <div className="mt-5 text-end">
                <button type="button" className={btnGhost} onClick={close}>
                  Done
                </button>
              </div>
            </>
          ) : (
            <form className="space-y-4" action={(fd) => run(() => createBookingAction(fd))}>
              <GuestFields />
              <ScheduleFields idPrefix="add" date={date} />
              <fieldset>
                <legend className={label}>Payment</legend>
                <div className="grid gap-2 sm:grid-cols-3">
                  {PAYMENT.map((option) => (
                    <label key={option.value} className="cursor-pointer rounded-lg border border-coach/30 p-3 has-[:checked]:border-coach has-[:checked]:bg-paper-warm has-[:checked]:shadow-[inset_0_0_0_1px_#0E3B36]">
                      <input type="radio" name="payment" value={option.value} checked={payment === option.value} onChange={() => setPayment(option.value)} className="sr-only" />
                      <span className="block font-semibold">{option.text}</span>
                      <span className="block text-sm text-coach-ink/75">{option.hint}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
              {payment !== "link" && <SendEmailField text="Email the guest a confirmation" />}
              <Feedback result={result} />
              <div className="flex justify-end gap-2">
                <button type="button" className={btnGhost} onClick={close}>
                  Back
                </button>
                <button type="submit" className={btnGold} disabled={pending || readOnly}>
                  {pending ? "Saving…" : payment === "link" ? "Add and get link" : "Add booking"}
                </button>
              </div>
              {readOnly && <p className="text-sm text-coach-ink/75">Off while this shows demo data.</p>}
            </form>
          )}
        </Dialog>
      )}
    </>
  );
}
