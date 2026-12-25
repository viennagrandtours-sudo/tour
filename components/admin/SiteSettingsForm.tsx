"use client";

import { saveSiteSettingsAction } from "@/lib/admin/settings-actions";
import {
  isUnfilled,
  type ResolvedSiteSettings,
  type SiteSettingField,
} from "@/lib/site-settings";
import { Feedback, useActionFeedback } from "./client-ui";
import { btnPrimary, input, label } from "./styles";

export function SiteSettingsForm({
  fields,
  values,
  defaults,
  readOnly,
}: {
  fields: SiteSettingField[];
  values: ResolvedSiteSettings;
  defaults: ResolvedSiteSettings;
  readOnly: boolean;
}) {
  const { pending, result, run } = useActionFeedback();
  const unfilled = fields.filter((f) => isUnfilled(values[f.key]));
  const noMeetingPoint = !values.meeting_point_street?.trim();

  return (
    <form
      className="space-y-4"
      action={(formData) => run(() => saveSiteSettingsAction(formData))}
    >
      {unfilled.length > 0 ? (
        <p className="rounded-lg border-2 border-brass bg-white px-4 py-3">
          Not filled in yet: {unfilled.map((f) => f.label).join(", ")}. Guests see nothing where these are missing.
        </p>
      ) : null}

      {noMeetingPoint ? (
        <p className="rounded border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          <strong className="font-semibold">No meeting point.</strong> Fill it in below, so it is in every
          booking confirmation.
        </p>
      ) : null}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {fields.map((field) => {
          const current = values[field.key];
          const fallback = defaults[field.key];
          const needsFilling =
            isUnfilled(current) || (field.key === "meeting_point_street" && !current.trim());

          return (
            <div key={field.key}>
              <label className={label} htmlFor={`setting-${field.key}`}>
                {field.label}
                {needsFilling ? (
                  <span className="ml-1.5 font-normal normal-case tracking-normal text-amber-700">
                    (not filled in)
                  </span>
                ) : null}
              </label>
              <input
                id={`setting-${field.key}`}
                name={field.key}
                type={field.type}
                defaultValue={isUnfilled(current) ? "" : current}
                placeholder={isUnfilled(fallback) ? undefined : fallback || undefined}
                className={`${input} ${needsFilling ? "border-amber-400 bg-amber-50/50" : ""}`}
                aria-describedby={`setting-${field.key}-hint`}
              />
              <p id={`setting-${field.key}-hint`} className="mt-1 text-sm text-coach-ink/75">
                {field.hint}
              </p>
            </div>
          );
        })}
      </div>

      <Feedback result={result} />

      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" className={btnPrimary} disabled={pending || readOnly}>
          {pending ? "Saving…" : "Save"}
        </button>
        <p className="text-sm text-coach-ink/75">
          Changes reach the website within five minutes.
        </p>
      </div>
    </form>
  );
}
