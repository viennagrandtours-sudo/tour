"use client";

import {
  MAX_GUESTS,
  MAX_GUESTS_PER_CAR,
  MIN_GUESTS,
  NARRATION_LANGUAGES,
  TIME_SLOTS,
  TOURS,
} from "@/lib/tours";
import { languageName } from "@/lib/admin/format";
import type { AdminBooking } from "@/lib/admin/types";
import { input, label, select, textarea } from "./styles";

export function Field({
  id,
  children,
  labelText,
  hint,
}: {
  id: string;
  children: React.ReactNode;
  labelText: string;
  hint?: string;
}) {
  return (
    <div>
      <label className={label} htmlFor={id}>
        {labelText}
      </label>
      {children}
      {hint ? <p className="mt-1 text-sm text-coach-ink/75">{hint}</p> : null}
    </div>
  );
}

/** Date / time / guests / notes — the fields both the add and edit forms share. */
export function ScheduleFields({
  idPrefix,
  date,
  booking,
}: {
  idPrefix: string;
  booking?: AdminBooking;
  date?: string;
}) {
  return (
    <>
      <div className="grid grid-cols-2 gap-4">
        <Field id={`${idPrefix}-date`} labelText="Date">
          <input
            id={`${idPrefix}-date`}
            name="date"
            type="date"
            required
            defaultValue={booking?.date ?? date}
            className={input}
          />
        </Field>

        <Field id={`${idPrefix}-time`} labelText="Time">
          <select
            id={`${idPrefix}-time`}
            name="time"
            required
            defaultValue={booking?.time ?? "10:00"}
            className={select}
          >
            {TIME_SLOTS.map((slot) => (
              <option key={slot} value={slot}>
                {slot}
              </option>
            ))}
            {booking?.time && !TIME_SLOTS.includes(booking.time as (typeof TIME_SLOTS)[number]) ? (
              <option value={booking.time}>{booking.time} (custom)</option>
            ) : null}
          </select>
        </Field>
      </div>

      <Field
        id={`${idPrefix}-guests`}
        labelText="Guests"
        hint={`${MAX_GUESTS_PER_CAR} fit in one car.`}
      >
        <input
          id={`${idPrefix}-guests`}
          name="guest_count"
          type="number"
          min={MIN_GUESTS}
          max={MAX_GUESTS + 7}
          required
          defaultValue={booking?.guest_count ?? MIN_GUESTS}
          className={input}
        />
      </Field>

      <Field id={`${idPrefix}-notes`} labelText="Notes">
        <textarea
          id={`${idPrefix}-notes`}
          name="notes"
          defaultValue={booking?.notes ?? ""}
          className={textarea}
          placeholder="Wishes, children’s ages, anything the guide should know"
        />
      </Field>
    </>
  );
}

export function SendEmailField({ text }: { text: string }) {
  return (
    <label className="flex items-center gap-2.5">
      <input type="checkbox" name="send_email" defaultChecked className="h-5 w-5 accent-coach" />
      {text}
    </label>
  );
}

/** Contact and tour, only needed when adding a booking by hand. */
export function GuestFields() {
  return (
    <>
      <Field id="add-name" labelText="Guest name">
        <input id="add-name" name="name" type="text" required className={input} />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="add-phone" labelText="Phone">
          <input id="add-phone" name="phone" type="tel" required placeholder="+43 …" className={input} />
        </Field>
        <Field id="add-email" labelText="Email">
          <input id="add-email" name="email" type="email" required className={input} />
        </Field>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="add-tour" labelText="Tour">
          <select id="add-tour" name="tour_type" required defaultValue="silver" className={select}>
            {TOURS.map((tour) => (
              <option key={tour.id} value={tour.id}>
                {tour.id.charAt(0).toUpperCase() + tour.id.slice(1)}, {tour.durationMinutes} min
              </option>
            ))}
          </select>
        </Field>
        <Field id="add-language" labelText="Guide speaks">
          <select id="add-language" name="language" required defaultValue="en" className={select}>
            {NARRATION_LANGUAGES.map((code) => (
              <option key={code} value={code}>
                {languageName(code)}
              </option>
            ))}
          </select>
        </Field>
      </div>
    </>
  );
}
