export type Grade = "1st" | "2nd" | "3rd";

export const GRADE_LABEL: Record<Grade, string> = {
  "1st": "أولى ثانوي",
  "2nd": "تانية ثانوي",
  "3rd": "تالتة ثانوي",
};

export const GRADES: Grade[] = ["1st", "2nd", "3rd"];

export type Level = "good" | "mid" | "low";

/** Green >= 80, Yellow 50–79, Red < 50 */
export function levelFor(pct: number): Level {
  if (pct >= 80) return "good";
  if (pct >= 50) return "mid";
  return "low";
}

export interface SessionLite { id: string; session_date: string }
export interface RecordLite { session_id: string; youth_id: string; status: string }

/**
 * Attendance % = present sessions / total sessions held since the youth joined (within the period) * 100.
 * Returns null when no sessions count yet.
 */
export function attendancePct(
  youth: { id: string; created_at: string },
  sessions: SessionLite[],
  records: RecordLite[],
  periodStart: string, // yyyy-mm-dd
  periodEnd: string, // yyyy-mm-dd inclusive
): number | null {
  const joined = youth.created_at.slice(0, 10);
  const from = joined > periodStart ? joined : periodStart;
  const eligible = sessions.filter((s) => s.session_date >= from && s.session_date <= periodEnd);
  if (eligible.length === 0) return null;
  const ids = new Set(eligible.map((s) => s.id));
  const present = new Set(
    records
      .filter((r) => r.youth_id === youth.id && r.status === "present" && ids.has(r.session_id))
      .map((r) => r.session_id),
  );
  return Math.round((present.size / eligible.length) * 100);
}

export function todayISO(d = new Date()) {
  const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return z.toISOString().slice(0, 10);
}

export function monthStart(d = new Date()) {
  return todayISO(new Date(d.getFullYear(), d.getMonth(), 1));
}
export function yearStart(d = new Date()) {
  return todayISO(new Date(d.getFullYear(), 0, 1));
}

/** Egyptian local numbers (01xxxxxxxxx) -> international 20xxxxxxxxxx for wa.me */
export function waNumber(phone: string) {
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("00")) return digits.slice(2);
  if (digits.startsWith("0")) return "20" + digits.slice(1);
  return digits;
}

/** Independent denominators: a mass record never contributes to meeting attendance. */
export function attendancePctByKind(
  youth: { id: string; created_at: string },
  sessions: (SessionLite & { attendance_kind: string })[],
  records: RecordLite[],
  periodStart: string,
  periodEnd: string,
  kind: 'mass' | 'meeting',
): number | null {
  return attendancePct(youth, sessions.filter((s) => s.attendance_kind === kind), records, periodStart, periodEnd);
}
