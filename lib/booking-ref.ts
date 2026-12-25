/** Short booking reference guests can read out on the phone: 770C43B2. */
export function bookingRef(id: string): string {
  return id.replace(/^demo_/, "").slice(0, 8).toUpperCase();
}
