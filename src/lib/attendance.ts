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

export interface AttendanceStats { present: number; total: number; pct: number | null }
type KindSession = SessionLite & { attendance_kind: string };

/** Present count and percentage over sessions of one kind since the person joined. */
export function attendanceStats(person: { id: string; created_at: string }, sessions: KindSession[], records: RecordLite[], periodStart: string, periodEnd: string, kind: 'mass' | 'meeting'): AttendanceStats {
  const joined = person.created_at.slice(0, 10);
  const from = joined > periodStart ? joined : periodStart;
  const eligible = sessions.filter((s) => s.attendance_kind === kind && s.session_date >= from && s.session_date <= periodEnd);
  const ids = new Set(eligible.map((s) => s.id));
  const present = new Set(records.filter((r) => r.youth_id === person.id && r.status === 'present' && ids.has(r.session_id)).map((r) => r.session_id)).size;
  return { present, total: eligible.length, pct: eligible.length ? Math.round((present / eligible.length) * 100) : null };
}

export function formatStats(s: AttendanceStats) {
  return s.pct === null ? '—' : `${s.present} ${s.present >= 3 && s.present <= 10 ? 'جمع' : 'جمعة'} (${s.pct}%)`;
}

export type DayStatus = 'present' | 'absent' | 'excused' | null;
export interface HistoryDay { date: string; mass: DayStatus; meeting: DayStatus }

/** One row per recorded date (newest first); null when that kind had no session that day. */
export function attendanceHistory(person: { id: string; created_at: string }, sessions: KindSession[], records: RecordLite[], periodEnd: string): HistoryDay[] {
  const joined = person.created_at.slice(0, 10);
  const byDate = new Map<string, HistoryDay>();
  const status = new Map(records.filter((r) => r.youth_id === person.id).map((r) => [r.session_id, r.status]));
  for (const s of sessions) {
    if (s.session_date > periodEnd) continue;
    const st = status.get(s.id);
    if (!st && s.session_date < joined) continue;
    const day = byDate.get(s.session_date) ?? { date: s.session_date, mass: null, meeting: null };
    const value: DayStatus = st === 'present' ? 'present' : st === 'excused' ? 'excused' : 'absent';
    if (s.attendance_kind === 'mass') day.mass = value; else day.meeting = value;
    byDate.set(s.session_date, day);
  }
  return [...byDate.values()].sort((a, b) => b.date.localeCompare(a.date));
}

/** Build once per response so each person's calculations scan only their own records. */
export function indexAttendanceRecords<T extends RecordLite>(records: T[]): Map<string, T[]> {
  const result = new Map<string, T[]>();
  for (const r of records) {
    const list = result.get(r.youth_id) ?? [];
    list.push(r);
    result.set(r.youth_id, list);
  }
  return result;
}
