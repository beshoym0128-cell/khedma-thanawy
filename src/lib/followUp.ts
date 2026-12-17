import { queryOptions, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { collectRows } from "./query-paging";
import { todayISO, yearStart } from "./attendance";

export interface FollowUpSession {
  id: string;
  session_date: string;
  attendance_kind: string;
  is_open?: boolean;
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
 * يحسب عدد أيام الغياب المتتالية من أحدث يوم للخلف (كل يوم بكل جلساته يُحسب يوماً واحداً)
 * يوقف العد بمجرد أول يوم مسجل فيه "present" أو "excused" (معتذر) في أي جلسة من جلساته
 * - الجلسة المفتوحة حالياً لا تُحسب غياباً
 * - الأيام قبل تاريخ انضمام الشخص (joinedAt) لا تُحسب
 */
export function calculateConsecutiveAbsences(
  personId: string,
  sessions: FollowUpSession[],
  records: FollowUpRecord[],
  joinedAt?: string | null,
): ConsecutiveAbsenceResult {
  // الجلسات المفتوحة لسه شغالة (محدش اتحسب غايب فيها) + نتجاهل أيام قبل انضمام الشخص
  const joined = joinedAt ? joinedAt.slice(0, 10) : null;
  sessions = sessions.filter(
    (s) => s.is_open !== true && (!joined || s.session_date >= joined),
  );

  if (!sessions.length) {
    return { consecutiveAbsences: 0 };
  }

  // خريطة سريعة لحالة الشخص في كل جلسة
  const statusBySession = new Map<string, string>();
  for (const r of records) {
    if (r.person_id === personId) {
      statusBySession.set(r.session_id, r.status);
    }
  }

  // تجميع الجلسات حسب تاريخ اليوم (session_date)
  const sessionsByDate = new Map<string, FollowUpSession[]>();
  for (const session of sessions) {
    const existing = sessionsByDate.get(session.session_date);
    if (existing) {
      existing.push(session);
    } else {
      sessionsByDate.set(session.session_date, [session]);
    }
  }

  // ترتيب الأيام تنازلياً من الأحدث للأقدم
  const sortedDates = Array.from(sessionsByDate.keys()).sort((a, b) =>
    b.localeCompare(a),
  );

  let consecutiveAbsences = 0;
  let lastAbsentDate: string | undefined;

  for (const date of sortedDates) {
    const daySessions = sessionsByDate.get(date) ?? [];
    const attendedAnySessionToday = daySessions.some((s) => {
      const st = statusBySession.get(s.id);
      return st === "present" || st === "excused";
    });

    if (attendedAnySessionToday) {
      break;
    }

    // يوم كامل غياب (سواء قداس أو اجتماع أو كليهما) يُحسب يوماً واحداً
    consecutiveAbsences += 1;
    if (!lastAbsentDate) {
      lastAbsentDate = date;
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
        .select("id, session_date, attendance_kind, is_open")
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
      // سجل حضور الخدام ممكن يتمنع على الخادم العادي (RLS)؛ نتجاهل الخطأ بدل ما الكارت كله يفشل
      collectRows((from, to) =>
        supabase
          .from("staff_attendance_records")
          .select("session_id, staff_id, status, attendance_sessions!inner(session_date)")
          .gte("attendance_sessions.session_date", yearStart())
          .lte("attendance_sessions.session_date", todayISO())
          .order("id")
          .range(from, to),
      ).catch(() => []),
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
