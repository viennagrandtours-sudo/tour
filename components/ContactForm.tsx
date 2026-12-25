"use client";

import { FormEvent, useState } from "react";
import { useTranslations } from "next-intl";

export default function ContactForm({ contactEmail }: { contactEmail: string }) {
  const t = useTranslations("contact");
  const b = useTranslations("booking");
  const [state, setState] = useState<"idle" | "sending" | "error">("idle");
  const [sentTo, setSentTo] = useState<string | null>(null);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    setState("sending");
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error(String(res.status));
      setSentTo(data.email);
    } catch {
      setState("error");
    }
  }

  return (
    <section id="ask" className="coachline coachline-green bg-paper-warm p-8 sm:p-9">
      <h2 className="font-display text-subtitle text-coach">{t("title")}</h2>
      {sentTo ? (
        <p role="status" className="mt-3 text-lg">
          {t("sent", { email: sentTo })}
        </p>
      ) : (
        <>
          <p className="mt-1.5">{t("sub")}</p>
          <form onSubmit={onSubmit} className="mt-6 relative z-[1] space-y-4">
            <div>
              <label htmlFor="ask-name" className="field-label">
                {b("name")}
              </label>
              <input id="ask-name" name="name" autoComplete="name" required maxLength={200} className="field" />
            </div>
            <div>
              <label htmlFor="ask-email" className="field-label">
                {b("email")}
              </label>
              <input id="ask-email" name="email" type="email" autoComplete="email" required maxLength={200} className="field" />
            </div>
            <div>
              <label htmlFor="ask-message" className="field-label">
                {t("message")}
              </label>
              <textarea id="ask-message" name="message" rows={4} required maxLength={4000} className="field" />
            </div>
            {state === "error" && (
              <p role="alert" className="field-error">
                {t("error", { email: contactEmail })}
              </p>
            )}
            <button type="submit" className="btn-quiet w-full" disabled={state === "sending"}>
              {state === "sending" ? t("sending") : t("send")}
            </button>
          </form>
        </>
      )}
    </section>
  );
}
