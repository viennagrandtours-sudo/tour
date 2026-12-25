import { describe, expect, it } from "vitest";
import { routing } from "@/i18n/routing";
import {
  buildConfirmationEmail,
  buildOwnerNotification,
  buildRefundEmail,
  emailLocale,
  loadEmailMessages,
  type EmailBooking,
} from "./booking-email";
import { codeDefaults } from "./site-settings";
import type { Locale } from "@/i18n/routing";

const booking: EmailBooking = {
  id: "770c43b2-0c06-4ed0-ac27-2cf0608eb69a",
  name: "Anna Gruber",
  email: "anna@example.com",
  phone: "+43 660 1234567",
  tour_type: "gold",
  date: "2026-10-03",
  time: "14:00:00",
  guest_count: 4,
  language: "de",
  locale: "en",
  amount_cents: 19600,
  payment_status: "paid",
};

const confirm = async (over: Partial<EmailBooking> = {}, locale: Locale = "en", settings = codeDefaults()) =>
  buildConfirmationEmail({ ...booking, ...over }, locale, settings, await loadEmailMessages(locale));

describe("emailLocale", () => {
  it("uses the language the guest booked in, then the guide's language, then English", () => {
    expect(emailLocale({ locale: "es", language: "de" })).toBe("es");
    expect(emailLocale({ locale: null, language: "tr" })).toBe("tr");
    expect(emailLocale({ locale: "xx", language: "xx" })).toBe("en");
  });
});

describe("buildConfirmationEmail", () => {
  it("has everything the guest needs on the day", async () => {
    const { subject, text } = await confirm();
    expect(subject).toMatch(/^Your Vienna tour is booked: Saturday,? 3 October 2026, 14:00$/);
    for (const line of [
      "Hello Anna Gruber,",
      "Booking reference: 770C43B2",
      "Tour: Gold, 1.5 hours",
      "Departure: 14:00",
      "Guests: 4",
      "Paid: €196",
      "Meeting point: Führichgasse 10, 1010 Wien",
      "query=F%C3%BChrichgasse%2010%2C%201010%20Wien",
      "We do not provide child seats",
    ]) {
      expect(text).toContain(line);
    }
    expect(text).not.toContain("Rüdigergasse"); // the business address, not the meeting point
  });

  it.each(routing.locales)("renders completely in %s", async (locale) => {
    const mail = await confirm({}, locale);
    expect(mail.text).toContain("770C43B2");
    // An unresolved message shows up as its key or a raw {placeholder}.
    expect(mail.text + mail.html + mail.subject).not.toMatch(/\bemail\.\w|\btours\.\w|\{\w+\}/);
    expect(mail.html).toContain(`lang="${locale}" dir="${locale === "ar" ? "rtl" : "ltr"}"`);
  });

  it("only says paid when it is", async () => {
    expect((await confirm({ payment_status: "unpaid" })).text).not.toContain("Paid:");
  });

  it("promises the place separately when no street is set, and never prints placeholders", async () => {
    for (const street of ["", "[Straße]"]) {
      const { text } = await confirm({}, "en", { ...codeDefaults(), meeting_point_street: street });
      expect(text).toContain("We’ll send you the exact place before your tour.");
      expect(text).not.toContain("google.com/maps");
      expect(text).not.toContain("[");
    }
  });

  it("escapes what guests type", async () => {
    const { html } = await confirm({ name: '<img src=x onerror="alert(1)">' });
    expect(html).not.toContain("<img");
  });
});

describe("other emails", () => {
  it("tells the guest how much was refunded", async () => {
    const mail = buildRefundEmail(booking, 19600, "de", codeDefaults(), await loadEmailMessages("de"));
    expect(mail.text).toMatch(/Erstattet: €\s196/);
  });

  it("gives the owner the guest's contact details and a link to the booking", () => {
    const mail = buildOwnerNotification({ ...booking, notes: "Birthday" }, "paid");
    expect(mail.subject).toContain("New booking: Anna Gruber");
    for (const s of ["+43 660 1234567", "anna@example.com", "Notes: Birthday", `/admin/bookings?open=${booking.id}`]) {
      expect(mail.text).toContain(s);
    }
    expect(buildOwnerNotification(booking, "held").subject).toContain("(not paid)");
  });
});
