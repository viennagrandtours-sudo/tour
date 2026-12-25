import { describe, expect, it } from "vitest";
import { isDepartureOpen, viennaInstant, viennaNow } from "./vienna-time";

describe("Vienna time", () => {
  it("is already tomorrow in Vienna late in the UTC evening", () => {
    expect(viennaNow(new Date("2026-07-01T22:30:00Z"))).toEqual({ date: "2026-07-02", minutes: 30 });
    expect(viennaNow(new Date("2026-12-31T23:15:00Z"))).toEqual({ date: "2027-01-01", minutes: 15 });
  });

  it("closes a departure one hour before it leaves", () => {
    const at = (iso: string) => new Date(iso);
    expect(isDepartureOpen("2026-12-05", "11:00", at("2026-12-05T08:59:00Z"))).toBe(true); // 09:59
    expect(isDepartureOpen("2026-12-05", "11:00", at("2026-12-05T09:01:00Z"))).toBe(false); // 10:01
    expect(isDepartureOpen("2026-12-04", "17:00", at("2026-12-05T09:01:00Z"))).toBe(false);
    expect(isDepartureOpen("2026-12-06", "09:00", at("2026-12-05T21:00:00Z"))).toBe(true);
  });

  it("turns wall-clock time into the right instant in summer and winter", () => {
    expect(viennaInstant("2026-07-10", "11:00").toISOString()).toBe("2026-07-10T09:00:00.000Z");
    expect(viennaInstant("2026-12-05", "11:00").toISOString()).toBe("2026-12-05T10:00:00.000Z");
  });
});
