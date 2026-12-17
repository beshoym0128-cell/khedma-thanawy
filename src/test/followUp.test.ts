import { describe, expect, it } from "vitest";
import { calculateConsecutiveAbsences } from "@/lib/followUp";

const s = (id: string, date: string, is_open = false) => ({
  id,
  session_date: date,
  attendance_kind: "mass",
  is_open,
});

describe("calculateConsecutiveAbsences", () => {
  const sessions = [s("3", "2026-12-18", true), s("2", "2026-12-11"), s("1", "2026-12-04")];

  it("لا يحسب اليوم المفتوح غياباً", () => {
    expect(calculateConsecutiveAbsences("p", sessions, []).consecutiveAbsences).toBe(2);
  });

  it("المعتذر يوقف العد", () => {
    const r = [{ session_id: "2", person_id: "p", status: "excused" }];
    expect(calculateConsecutiveAbsences("p", sessions, r).consecutiveAbsences).toBe(0);
  });

  it("لا يحسب أيام قبل الانضمام", () => {
    expect(
      calculateConsecutiveAbsences("p", sessions, [], "2026-12-10T10:00:00Z").consecutiveAbsences,
    ).toBe(1);
  });
});
