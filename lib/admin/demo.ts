import type {
  AdminBooking,
  AdminMessage,
  AdminTestimonial,
  BlockedSlot,
  SitePhotoRow,
} from "./types";

import { addDaysIso, todayIso } from "./format";

/**
 * Stand-in data used when Supabase env vars are missing, mirroring the demo
 * fallback in app/api/bookings/route.ts. Every screen labels this clearly so
 * nobody mistakes it for real business data.
 */

function isoDay(offsetDays: number): string {
  return addDaysIso(todayIso(), offsetDays);
}

function isoStamp(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString();
}

function demoBooking(
  n: number,
  b: Pick<AdminBooking, "name" | "phone" | "tour_type" | "date" | "time" | "guest_count" | "language"> &
    Partial<AdminBooking>,
): AdminBooking {
  const price = { bronze: 25, silver: 39, gold: 49, diamond: 69 }[b.tour_type] ?? 0;
  const paid = (b.status ?? "confirmed") === "confirmed" || b.status === "completed";
  return {
    id: `demo-${n}`,
    email: `${b.name.split(" ")[0].toLowerCase()}@example.com`,
    notes: null,
    status: "confirmed",
    created_at: isoStamp(-n),
    amount_cents: price * b.guest_count * 100,
    payment_status: paid ? "paid" : "unpaid",
    refunded_cents: 0,
    paid_at: paid ? isoStamp(-n) : null,
    stripe_checkout_session_id: null,
    stripe_payment_intent_id: paid ? `pi_demo_${n}` : null,
    sumup_checkout_id: null,
    ...b,
  };
}

export const DEMO_BOOKINGS: AdminBooking[] = [
  demoBooking(1, { name: "Anna Kaufmann", phone: "+43 660 1234567", tour_type: "gold", date: isoDay(0), time: "10:00", guest_count: 4, language: "de", notes: "Anniversary trip. Would love a photo stop at the Rathaus." }),
  demoBooking(2, { name: "James Rowe", phone: "+44 7700 900123", tour_type: "silver", date: isoDay(0), time: "14:00", guest_count: 9, language: "en", notes: "Would love a photo stop at the Opera." }),
  demoBooking(3, { name: "Elena Moreno", phone: "+34 600 112233", tour_type: "diamond", date: isoDay(0), time: "14:00", guest_count: 6, language: "es" }),
  demoBooking(4, { name: "Mehmet Yılmaz", phone: "+90 532 000 0000", tour_type: "bronze", date: isoDay(1), time: "11:00", guest_count: 3, language: "tr" }),
  demoBooking(5, { name: "Sophie Bauer", phone: "+43 664 9988776", tour_type: "silver", date: isoDay(1), time: "15:00", guest_count: 5, language: "de", status: "pending", notes: "Called on the phone, wants a payment link." }),
  demoBooking(6, { name: "Giulia Ferri", phone: "+39 333 1234567", tour_type: "gold", date: isoDay(3), time: "12:00", guest_count: 7, language: "it" }),
  demoBooking(7, { name: "Wei Chen", phone: "+86 138 0000 0000", tour_type: "diamond", date: isoDay(4), time: "16:00", guest_count: 14, language: "zh" }),
  demoBooking(8, { name: "Laura Schmid", phone: "+49 170 1234567", tour_type: "silver", date: isoDay(6), time: "10:00", guest_count: 3, language: "de", status: "cancelled", payment_status: "refunded", refunded_cents: 11700 }),
  demoBooking(9, { name: "Tom Becker", phone: "+49 151 7654321", tour_type: "gold", date: isoDay(-2), time: "13:00", guest_count: 4, language: "de" }),
  demoBooking(10, { name: "Ana Costa", phone: "+351 912 345 678", tour_type: "bronze", date: isoDay(-4), time: "11:00", guest_count: 3, language: "pt", payment_status: "partially_refunded", refunded_cents: 2500 }),
];

export const DEMO_TESTIMONIALS: AdminTestimonial[] = [
  {
    id: "demo-t1",
    author_name: "Anna K.",
    rating: 5,
    quote: "Warm, personal, and the perfect way to see Vienna without rushing.",
    locale: "en",
    published: true,
    featured: true,
    sort_order: 1,
    is_sample: true,
    created_at: isoStamp(-40),
  },
  {
    id: "demo-t2",
    author_name: "James R.",
    rating: 5,
    quote:
      "Beautiful vehicle, great stories in English — felt like a local friend was driving.",
    locale: "en",
    published: true,
    featured: false,
    sort_order: 2,
    is_sample: true,
    created_at: isoStamp(-30),
  },
  {
    id: "demo-t3",
    author_name: "Elena M.",
    rating: 5,
    quote:
      "Wir haben die 1,5-Stunden-Tour gebucht und wünschten, sie wäre länger.",
    locale: "de",
    published: false,
    featured: false,
    sort_order: 3,
    is_sample: true,
    created_at: isoStamp(-20),
  },
];

export const DEMO_MESSAGES: AdminMessage[] = [
  {
    id: "demo-m1",
    name: "Hotel Sacher Concierge",
    email: "concierge@example.com",
    message:
      "Do you offer a standing arrangement for hotel guests? We would send roughly two groups a week.",
    status: "new",
    created_at: isoStamp(-1),
  },
  {
    id: "demo-m2",
    name: "Peter Gruber",
    email: "p.gruber@example.com",
    message: "Is the vehicle wheelchair accessible? Asking for my mother.",
    status: "read",
    created_at: isoStamp(-4),
  },
  {
    id: "demo-m3",
    name: "Laura Fischer",
    email: "laura.f@example.com",
    message: "Could we book a private tour for a company offsite in September?",
    status: "handled",
    created_at: isoStamp(-11),
  },
];

/**
 * Two example photo rows so /admin/photos shows what an edited slot and an
 * owner-added gallery photo look like. Neither has a storage_path, because demo
 * mode has no Supabase Storage to upload to.
 */
export const DEMO_SITE_PHOTOS: SitePhotoRow[] = [
  {
    id: "demo-p1",
    slot_key: "c1",
    category: "city",
    storage_path: null,
    title: "Stephansdom rooftops at sunset",
    alt_en: "Sunset over Vienna's rooftops with the spire of St. Stephen's Cathedral",
    alt_de: "Sonnenuntergang über den Dächern Wiens mit dem Turm des Stephansdoms",
    alt_es: "",
    alt_tr: "",
    caption_en: "The Old Town roofline, ten minutes before the lights come on.",
    caption_de: "Die Dächer der Altstadt, zehn Minuten vor dem Einschalten der Lichter.",
    caption_es: "",
    caption_tr: "",
    sort_order: 13,
    published: true,
    created_at: isoStamp(-14),
    updated_at: isoStamp(-2),
  },
  {
    id: "demo-p2",
    slot_key: null,
    category: "landmarks",
    storage_path: null,
    title: "Schönbrunn gates at opening time",
    alt_en: "The dark green vintage electric car outside the gates of Schönbrunn Palace",
    alt_de: "Der dunkelgrüne Oldtimer-Elektrowagen vor den Toren von Schloss Schönbrunn",
    alt_es: "",
    alt_tr: "",
    caption_en: "",
    caption_de: "",
    caption_es: "",
    caption_tr: "",
    sort_order: 30,
    published: false,
    created_at: isoStamp(-5),
    updated_at: isoStamp(-5),
  },
];

export const DEMO_BLOCKED_SLOTS: BlockedSlot[] = [
  {
    id: "demo-b1",
    date: isoDay(7),
    start_time: null,
    end_time: null,
    reason: "Vehicle service",
    created_at: isoStamp(-2),
  },
  {
    id: "demo-b2",
    date: isoDay(12),
    start_time: "09:00",
    end_time: "13:00",
    reason: "Private event",
    created_at: isoStamp(-2),
  },
];
