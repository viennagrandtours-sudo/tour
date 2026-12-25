"use client";

import {
  resetTourSettingAction,
  saveTourSettingAction,
} from "@/lib/admin/settings-actions";
import type { Tour } from "@/lib/tours";
import type { ResolvedTour } from "@/lib/tour-settings";
import { formatEur } from "@/lib/admin/format";
import { tourName } from "./BookingDialog";
import { ConfirmButton, Feedback, useActionFeedback } from "./client-ui";
import { Pill } from "./ui";
import { btnGhost, btnPrimary, input, label } from "./styles";

/** Standard prices live in lib/tours.ts; saving here overrides them in tour_settings. */
export function TourSettingsManager({
  tours,
  defaults,
  readOnly,
}: {
  tours: ResolvedTour[];
  defaults: Tour[];
  readOnly: boolean;
}) {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      {tours.map((tour) => (
        <TierCard
          key={tour.id}
          tour={tour}
          fallback={defaults.find((d) => d.id === tour.id)}
          readOnly={readOnly}
        />
      ))}
    </div>
  );
}

function TierCard({
  tour,
  fallback,
  readOnly,
}: {
  tour: ResolvedTour;
  fallback?: Tour;
  readOnly: boolean;
}) {
  const { pending, result, run } = useActionFeedback();
  const changed =
    fallback &&
    (fallback.pricePerPerson !== tour.pricePerPerson ||
      fallback.minGuests !== tour.minGuests ||
      !tour.active);

  return (
    <section
      className={`rounded-xl border bg-white p-4 ${
        tour.active ? "border-coach/10" : "border-red-200 bg-red-50/30"
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-display text-xl font-semibold text-coach">{tourName(tour.id)}</h2>
          <p className="text-sm text-coach-ink/75">{tour.durationMinutes} minute tour</p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {tour.active ? <Pill tone="brass">On sale</Pill> : <Pill>Hidden</Pill>}
          
        </div>
      </div>


      <form
        className="mt-3 space-y-3"
        action={(formData) => run(() => saveTourSettingAction(formData))}
      >
        <input type="hidden" name="tour_type" value={tour.id} />

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={label} htmlFor={`price-${tour.id}`}>
              Price per person (€)
            </label>
            <input
              id={`price-${tour.id}`}
              name="price_eur"
              type="number"
              min={0}
              step="1"
              defaultValue={tour.pricePerPerson}
              className={input}
              required
            />
          </div>
          <div>
            <label className={label} htmlFor={`min-${tour.id}`}>
              Smallest group
            </label>
            <input
              id={`min-${tour.id}`}
              name="min_guests"
              type="number"
              min={3}
              max={7}
              defaultValue={tour.minGuests}
              className={input}
              required
            />
          </div>
        </div>

        <label className="flex items-start gap-2 rounded border border-coach/15 bg-white px-3 py-2.5 text-sm">
          <input
            type="checkbox"
            name="active"
            defaultChecked={tour.active}
            className="mt-0.5 h-4 w-4 accent-coach"
          />
          <span>
            <span className="font-semibold text-coach">Sell this tour</span>
            <span className="block text-sm text-coach-ink/75">
              Untick to take it off the website.
            </span>
          </span>
        </label>

        <Feedback result={result} />

        <div className="flex flex-wrap gap-2">
          <button type="submit" className={btnPrimary} disabled={pending || readOnly}>
            {pending ? "Saving…" : "Save"}
          </button>
          {changed && fallback ? (
            <ConfirmButton
              label="Back to standard"
              title={`Reset ${tourName(tour.id)}?`}
              body={`${tourName(tour.id)} goes back to ${formatEur(fallback.pricePerPerson)} per person and is on sale.`}
              confirmLabel="Reset"
              onConfirm={() => resetTourSettingAction(tour.id)}
              className={btnGhost}
              disabled={readOnly}
            />
          ) : null}
        </div>
      </form>
    </section>
  );
}
