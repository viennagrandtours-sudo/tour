import { describe, expect, it } from "vitest";
import {
  buildConfirmationEmail,
  buildOwnerNotification,
  resolveEmailLocale,
  type ConfirmationBooking,
} from "./booking-email";
import { codeDefaults } from "./site-settings";

const booking: ConfirmationBooking = {
  id: "b1a2c3",
  name: "Anna Gruber",
  email: "anna@example.com",
  tour_type: "gold",
  date: "2026-10-03",
  time: "14:00:00",
  guest_count: 4,
  language: "de",
};

const settings = {
  ...codeDefaults(),
  meeting_point_street: "Schubertring 1",
  meeting_point_city: "1010 Wien",
  meeting_point_country: "Austria",
  contact_phone: "[Telefonnummer]",
};

describe("resolveEmailLocale", () => {
  it("prefers the site locale hint", () => {
    expect(resolveEmailLocale("en", "de")).toBe("en");
    expect(resolveEmailLocale("de", "en")).toBe("de");
  });

  it("falls back to the narration language, then English", () => {
    expect(resolveEmailLocale(undefined, "de")).toBe("de");
    expect(resolveEmailLocale(undefined, "it")).toBe("en");
    expect(resolveEmailLocale("es", "de")).toBe("en");
  });
});

describe("buildConfirmationEmail", () => {
  it("includes the booking details and meeting point in English", () => {
    const mail = buildConfirmationEmail({ ...booking, language: "en" }, "en", settings);
    expect(mail.subject).toContain("b1a2c3");
    expect(mail.text).toContain("Hello Anna Gruber,");
    expect(mail.text).toContain("Tour: Gold · 90 minutes");
    expect(mail.text).toContain("Date: Saturday, 3 October 2026");
    expect(mail.text).toContain("Departure: 14:00");
    expect(mail.text).toContain("Guests: 4");
    expect(mail.text).toContain("Language: English");
    expect(mail.text).toContain("Meeting point: Schubertring 1, 1010 Wien, Austria");
  });

  it("writes German copy", () => {
    const mail = buildConfirmationEmail(booking, "de", settings);
    expect(mail.subject).toContain("Ihre Buchung ist bestätigt");
    expect(mail.text).toContain("Guten Tag Anna Gruber,");
    expect(mail.text).toContain("Datum: Samstag, 3. Oktober 2026");
    expect(mail.text).toContain("Abfahrt: 14:00 Uhr");
    expect(mail.text).toContain("Treffpunkt: Schubertring 1, 1010 Wien, Austria");
  });

  it("never prints unfilled [placeholder] values", () => {
    const mail = buildConfirmationEmail(booking, "en", {
      ...settings,
      meeting_point_street: "[Straße]",
      meeting_point_city: "[PLZ Ort]",
      meeting_point_country: "[Land]",
    });
    expect(mail.text).not.toContain("[");
    expect(mail.text).toContain("we will send you the exact meeting point separately");
  });
});

describe("meeting point", () => {
  it("uses Führichgasse 10 by default, with a map link, never the business address", () => {
    const mail = buildConfirmationEmail(booking, "en", codeDefaults());
    expect(mail.text).not.toContain("Rüdigergasse");
    expect(mail.text).toContain("Meeting point: Führichgasse 10, 1010 Wien");
    expect(mail.text).toContain(
      "Map: https://www.google.com/maps/search/?api=1&query=F%C3%BChrichgasse%2010%2C%201010%20Wien",
    );
  });

  it("says it will follow separately when the meeting point is cleared", () => {
    const mail = buildConfirmationEmail(booking, "en", {
      ...codeDefaults(),
      meeting_point_street: "",
      meeting_point_city: "",
    });
    expect(mail.text).toContain("we will send you the exact meeting point separately");
    expect(mail.text).not.toContain("Map:");
  });

  it("needs a street, not just a city", () => {
    const mail = buildConfirmationEmail(booking, "de", {
      ...settings,
      meeting_point_street: "",
    });
    expect(mail.text).not.toContain("Treffpunkt: 1010 Wien");
    expect(mail.text).toContain("Den genauen Treffpunkt schicken wir Ihnen");
  });
});

describe("child seats", () => {
  it("tells guests to bring their own instead of promising one", () => {
    const en = buildConfirmationEmail(booking, "en", settings).text;
    const de = buildConfirmationEmail(booking, "de", settings).text;
    expect(en).toContain("We do not provide child seats");
    expect(en).not.toContain("it will be in the car");
    expect(de).toContain("Kindersitze stellen wir nicht zur Verfügung");
    expect(de).not.toContain("liegt er bereit");
  });
});

describe("buildOwnerNotification", () => {
  const full = { ...booking, phone: "+43 660 1234567", notes: "Celebrating a birthday" };

  it("gives the owner everything needed to contact the guest", () => {
    const mail = buildOwnerNotification(full, "paid");
    expect(mail.subject).toBe("New booking: Anna Gruber · Saturday, 3 October 2026 14:00 · 4 guests");
    expect(mail.text).toContain("Paid online");
    expect(mail.text).toContain("Email: anna@example.com");
    expect(mail.text).toContain("Phone: +43 660 1234567");
    expect(mail.text).toContain("Notes: Celebrating a birthday");
    expect(mail.text).toContain("Tour: Gold · 90 minutes");
    expect(mail.text).toContain("/admin/bookings");
  });

  it("flags held bookings that still need a payment link", () => {
    const mail = buildOwnerNotification({ ...full, notes: null }, "held");
    expect(mail.subject).toContain("(awaiting payment)");
    expect(mail.text).toContain("Not paid yet");
    expect(mail.text).toContain("Notes: —");
  });
});
