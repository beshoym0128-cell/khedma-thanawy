import { describe, expect, it } from "vitest";
import { attendancePct, attendancePctByKind, levelFor, waNumber } from "@/lib/attendance";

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

describe('independent mass and meeting attendance', () => {
  const y = { id: 'y', created_at: '2026-01-01' };
  const days = [
    { id: 'mass1', session_date: '2026-11-01', attendance_kind: 'mass' },
    { id: 'mass2', session_date: '2026-11-02', attendance_kind: 'mass' },
    { id: 'meeting1', session_date: '2026-11-01', attendance_kind: 'meeting' },
  ];
  const records = [{ session_id: 'mass1', youth_id: 'y', status: 'present' }, { session_id: 'meeting1', youth_id: 'y', status: 'present' }];
  it('mass percentage is 50% independently of meeting records', () => expect(attendancePctByKind(y, days, records, '2026-11-01', '2026-11-30', 'mass')).toBe(50));
  it('meeting percentage is 100% independently of mass records', () => expect(attendancePctByKind(y, days, records, '2026-11-01', '2026-11-30', 'meeting')).toBe(100));
  it('returns null when no mass was held, not a meeting percentage', () => expect(attendancePctByKind(y, days.filter((s) => s.attendance_kind === 'meeting'), records, '2026-11-01', '2026-11-30', 'mass')).toBeNull());
});

import { attendanceHistory, attendanceStats, formatStats } from "@/lib/attendance";
describe("friday counts and history", () => {
  const ks = [
    ...["a", "b", "c", "d", "e"].map((id, i) => ({ id, session_date: `2026-11-0${i + 1}`, attendance_kind: "mass" })),
    { id: "g", session_date: "2026-11-01", attendance_kind: "meeting" },
  ];
  const y = { id: "y", created_at: "2026-01-01" };
  const recs = ["a", "b", "c", "d"].map((session_id) => ({ session_id, youth_id: "y", status: "present" }));
  it("shows 4 Fridays as 80% for mass, separate from meeting", () => {
    expect(formatStats(attendanceStats(y, ks, recs, "2026-01-01", "2026-12-31", "mass"))).toBe("4 جمع (80%)");
    expect(attendanceStats(y, ks, recs, "2026-01-01", "2026-12-31", "meeting")).toEqual({ present: 0, total: 1, pct: 0 });
  });
  it("lists each date with separate mass and meeting status", () => {
    const h = attendanceHistory(y, ks, recs, "2026-12-31");
    expect(h[0]).toEqual({ date: "2026-11-05", mass: "absent", meeting: null });
    expect(h.at(-1)).toEqual({ date: "2026-11-01", mass: "present", meeting: "absent" });
  });
});
