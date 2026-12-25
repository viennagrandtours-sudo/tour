import { getSupabaseServer } from "@/lib/supabase";
import { supabaseConfigured } from "@/lib/supabase-env";
import {
  toAvailabilityPayload,
  toCarsLeft,
  type AvailabilityPayload,
  type CarUse,
} from "@/lib/availability";
import { viennaNow } from "@/lib/vienna-time";
import type { BlockedSlot } from "@/lib/admin/types";

/**
 * Dates and time slots the owner has blocked out in /admin/availability.
 * The public booking form consumes the derived shape via GET /api/availability.
 *
 * Server-only: this module reads Supabase. The pure helpers live in
 * lib/availability.ts and are re-exported below so existing server imports keep
 * working; client components must import them from lib/availability directly.
 */

export {
  EMPTY_AVAILABILITY,
  isSlotAvailable,
  toAvailabilityPayload,
  type AvailabilityPayload,
} from "@/lib/availability";

export async function getBlockedSlots(options?: {
  from?: string;
  to?: string;
}): Promise<BlockedSlot[]> {
  if (!supabaseConfigured()) return [];

  const supabase = getSupabaseServer();
  if (!supabase) return [];

  let query = supabase.from("blocked_slots").select("*").order("date", { ascending: true });
  if (options?.from) query = query.gte("date", options.from);
  if (options?.to) query = query.lte("date", options.to);

  try {
    const { data, error } = await query;
    if (error || !data) {
      if (error) console.error("Failed to read blocked_slots:", error);
      return [];
    }
    return data as BlockedSlot[];
  } catch (error) {
    // Never block the booking flow because availability could not be read —
    // but log it, since "fully available" is a silent fail-open otherwise.
    console.error("Failed to read blocked_slots:", error);
    return [];
  }
}

export async function getAvailability(options?: {
  from?: string;
  to?: string;
}): Promise<AvailabilityPayload> {
  const [slots, held] = await Promise.all([getBlockedSlots(options), getHeldCars(options)]);
  return { ...toAvailabilityPayload(slots), carsLeft: toCarsLeft(held) };
}

/** Bookings that occupy a car. Mirrors the capacity rule in create_booking_hold. */
async function getHeldCars(options?: { from?: string; to?: string }): Promise<CarUse[]> {
  const supabase = supabaseConfigured() ? getSupabaseServer() : null;
  if (!supabase) return [];

  const holdStart = new Date(Date.now() - 35 * 60_000).toISOString();
  let query = supabase
    .from("bookings")
    .select("date, time, guest_count")
    .gte("date", options?.from ?? viennaNow().date)
    .or(
      `status.in.(pending,confirmed,completed),and(status.eq.awaiting_payment,payment_status.eq.processing),and(status.eq.awaiting_payment,created_at.gt.${holdStart})`,
    )
    .limit(5000);
  if (options?.to) query = query.lte("date", options.to);

  try {
    const { data, error } = await query;
    if (error) console.error("Failed to read booked cars:", error);
    return (data as CarUse[] | null) ?? [];
  } catch (error) {
    // The booking function still enforces capacity, so showing a full slot as
    // open costs one error message, not an overbooked car.
    console.error("Failed to read booked cars:", error);
    return [];
  }
}
