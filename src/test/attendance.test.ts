import { describe, expect, it } from "vitest";
import { attendancePct, levelFor, waNumber } from "@/lib/attendance";

const sessions = [
  { id: "a", session_date: "2026-11-06" },
  { id: "b", session_date: "2026-11-13" },
  { id: "c", session_date: "2026-11-20" },
  { id: "d", session_date: "2026-11-27" },
];

describe("attendance rules", () => {
  it("80% or more is green", () => expect(levelFor(80)).toBe("good"));
  it("50 to 79% is yellow", () => {
    expect(levelFor(50)).toBe("mid");
    expect(levelFor(79)).toBe("mid");
  });
  it("below 50% is red", () => expect(levelFor(49)).toBe("low"));

  it("counts only sessions since the youth joined", () => {
    const y = { id: "y", created_at: "2026-11-15T10:00:00Z" };
    const recs = [{ session_id: "c", youth_id: "y", status: "present" }];
    expect(attendancePct(y, sessions, recs, "2026-11-01", "2026-11-30")).toBe(50);
  });

  it("present / total * 100", () => {
    const y = { id: "y", created_at: "2026-01-01T00:00:00Z" };
    const recs = [
      { session_id: "a", youth_id: "y", status: "present" },
      { session_id: "b", youth_id: "y", status: "excused" },
      { session_id: "c", youth_id: "y", status: "present" },
      { session_id: "d", youth_id: "y", status: "present" },
    ];
    expect(attendancePct(y, sessions, recs, "2026-11-01", "2026-11-30")).toBe(75);
  });

  it("converts Egyptian numbers for WhatsApp", () => expect(waNumber("0101 234 5678")).toBe("201012345678"));
});
