import { queryOptions, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { collectRows } from "./query-paging";
import { todayISO, yearStart } from "./attendance";

export interface FollowUpSession {
  id: string;
  session_date: string;
  attendance_kind: string;
}

export interface FollowUpRecord {
  session_id: string;
  person_id: string;
  status: string;
}

export interface ConsecutiveAbsenceResult {
  consecutiveAbsences: number;
  lastAbsentDate?: string;
}

/**
 * يحسب عدد مرات الغياب المتتالية من أحدث جلسة للخلف
 * يوقف العد بمجرد أول جلسة مسجل فيها "present"
 */
export function calculateConsecutiveAbsences(
  personId: string,
  sessions: FollowUpSession[],
  records: FollowUpRecord[],
): ConsecutiveAbsenceResult {
  if (!sessions.length) {
    return { consecutiveAbsences: 0 };
  }

  // ترتيب الجلسات تنازلياً (الأحدث أولاً، ثم الأحدث من حيث id في نفس اليوم)
  const sortedSessions = [...sessions].sort((a, b) => {
    const dateDiff = new Date(b.session_date).getTime() - new Date(a.session_date).getTime();
    if (dateDiff !== 0) return dateDiff;
    return b.id.localeCompare(a.id);
  });

  // خريطة سريعة لحالة الشخص في كل جلسة
  const statusBySession = new Map<string, string>();
  for (const r of records) {
    if (r.person_id === personId) {
      statusBySession.set(r.session_id, r.status);
    }
  }

  let consecutiveAbsences = 0;
  let lastAbsentDate: string | undefined;

  for (const session of sortedSessions) {
    const status = statusBySession.get(session.id);

    if (status === "present") {
      break;
    }

    // يُعتبر غياباً إذا كان مسجلاً "absent" أو لم يُسجّل له حضور في الجلسة
    consecutiveAbsences += 1;
    if (!lastAbsentDate) {
      lastAbsentDate = session.session_date;
    }
  }

  return { consecutiveAbsences, lastAbsentDate };
}

/**
 * يجلب جلسات السنة حتى اليوم مع سجلات المخدومين والخدام لحساب الافتقاد
 */
export const followUpAttendanceQuery = queryOptions({
  queryKey: ["follow-up", "attendance"],
  staleTime: 30_000,
  queryFn: async () => {
    const sessions = await collectRows((from, to) =>
      supabase
        .from("attendance_sessions")
        .select("id, session_date, attendance_kind")
        .gte("session_date", yearStart())
        .lte("session_date", todayISO())
        .order("session_date", { ascending: false })
        .order("id")
        .range(from, to),
    );

    const [youthRecords, staffRecords] = await Promise.all([
      collectRows((from, to) =>
        supabase
          .from("attendance_records")
          .select("session_id, youth_id, status, attendance_sessions!inner(session_date)")
          .gte("attendance_sessions.session_date", yearStart())
          .lte("attendance_sessions.session_date", todayISO())
          .order("id")
          .range(from, to),
      ),
      collectRows((from, to) =>
        supabase
          .from("staff_attendance_records")
          .select("session_id, staff_id, status, attendance_sessions!inner(session_date)")
          .gte("attendance_sessions.session_date", yearStart())
          .lte("attendance_sessions.session_date", todayISO())
          .order("id")
          .range(from, to),
      ),
    ]);

    const normalizedYouthRecords: FollowUpRecord[] = (youthRecords ?? []).map((r) => ({
      session_id: r.session_id,
      person_id: r.youth_id,
      status: r.status,
    }));

    const normalizedStaffRecords: FollowUpRecord[] = (staffRecords ?? []).map((r) => ({
      session_id: r.session_id,
      person_id: r.staff_id,
      status: r.status,
    }));

    return {
      sessions: sessions as FollowUpSession[],
      youthRecords: normalizedYouthRecords,
      staffRecords: normalizedStaffRecords,
    };
  },
});

export const useFollowUpAttendance = () => useQuery(followUpAttendanceQuery);
