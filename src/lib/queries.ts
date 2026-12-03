import { queryOptions, useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { todayISO, yearStart, type Grade } from "./attendance";
import { toast } from "sonner";
import { useSessionSelection } from "./session-selection";
import { canRecordAttendance, type AttendanceKind } from "./ministry";

export type Role = "admin" | "supervisor" | "servant";
export const ROLE_LABEL: Record<Role, string> = { admin: "أمين الخدمة", supervisor: "مشرف عام", servant: "خادم" };
export function topRole(roles: string[]): Role {
  if (roles.includes("admin")) return "admin";
  if (roles.includes("supervisor")) return "supervisor";
  return "servant";
}

export interface Me {
  id: string;
  email: string | null;
  full_name: string;
  phone: string | null;
  assigned_grade: string;
  stage: string | null;
  isAdmin: boolean;
  /** admin only: sees all grades and staff data */
  hasFullAccess: boolean;
  role: Role;
}

export const meQuery = queryOptions({
  queryKey: ["me"],
  queryFn: async (): Promise<Me | null> => {
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) return null;
    const [{ data: p, error: profileError }, { data: roles, error: rolesError }] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", u.user.id).maybeSingle(),
      supabase.from("user_roles").select("role").eq("user_id", u.user.id),
    ]);
    if (profileError) throw profileError;
    if (rolesError) throw rolesError;
    return {
      id: u.user.id,
      email: u.user.email ?? null,
      full_name: p?.full_name ?? "",
      phone: p?.phone ?? null,
      assigned_grade: p?.assigned_grade ?? "all",
      stage: p?.stage ?? null,
      isAdmin: !!roles?.some((r) => r.role === "admin"),
      hasFullAccess: !!roles?.some((r) => r.role === "admin"),
      role: topRole((roles ?? []).map((r) => r.role)),
    };
  },
});
export const useMe = () => useQuery(meQuery);

export interface YouthRow {
  id: string;
  full_name: string;
  phone: string | null;
  parent_phone: string | null;
  grade: Grade;
  servant_id: string | null;
  qr_code_value: string;
  notes: string | null;
  birth_date: string | null;
  national_id?: string | null;
  confession_father?: string | null;
  address?: string | null;
  photo_path?: string | null;
  created_at: string;
  servant: { full_name: string } | null;
}

export const youthQuery = queryOptions({
  queryKey: ["youth"],
  queryFn: async (): Promise<YouthRow[]> => {
    const rows: YouthRow[] = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await supabase.from("youth").select("*, servant:profiles!youth_servant_id_fkey(full_name)").order("full_name").order("id").range(from, from + 999);
      if (error) throw error;
      rows.push(...(data ?? []) as unknown as YouthRow[]);
      if (!data || data.length < 1000) break;
    }
    return rows;
  },
});
export const useYouth = () => useQuery(youthQuery);

export const selectedSessionQuery = (date: string, kind: AttendanceKind) => queryOptions({
  queryKey: ["session", date, kind],
  refetchInterval: 10000,
  queryFn: async () => {
    const { data, error } = await supabase.from("attendance_sessions").select("*").eq("session_date", date).eq("attendance_kind", kind).order("created_at", { ascending: false }).limit(1).maybeSingle();
    if (error) throw error;
    return data;
  },
});
export const todaySessionQuery = selectedSessionQuery(todayISO(), "meeting");
export const useTodaySession = () => {
  const { date, kind } = useSessionSelection();
  return useQuery(selectedSessionQuery(date, kind));
};
export function useStartSession() {
  const qc = useQueryClient();
  const { date, kind } = useSessionSelection();
  return useMutation({
    mutationFn: async (title: string) => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) throw new Error("يجب تسجيل الدخول");
      const { data, error } = await supabase.rpc("open_attendance_session", { _date: date, _kind: kind, _title: title });
      if (error) throw error;
      return data;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["session"] }); qc.invalidateQueries({ queryKey: ["sessions"] }); toast.success("تم فتح اليوم"); },
    onError: (e: Error) => toast.error(e.message),
  });
}

export const sessionRecordsQuery = (sessionId: string | undefined) =>
  queryOptions({
    queryKey: ["records", sessionId],
    enabled: !!sessionId,
    queryFn: async () => {
      if (!sessionId) return [];
      const rows = [];
      for (let from = 0; ; from += 1000) {
        const { data, error } = await supabase.from("attendance_records").select("*").eq("session_id", sessionId).order("id").range(from, from + 999);
        if (error) throw error;
        rows.push(...(data ?? []));
        if (!data || data.length < 1000) break;
      }
      return rows;
    },
  });

export const yearSessionsQuery = queryOptions({
  queryKey: ["sessions", "year"],
  queryFn: async () => {
    const rows = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await supabase.from("attendance_sessions").select("id, session_date, title, attendance_kind, is_open").gte("session_date", yearStart()).lte("session_date", todayISO()).order("session_date").order("id").range(from, from + 999);
      if (error) throw error;
      rows.push(...(data ?? []));
      if (!data || data.length < 1000) break;
    }
    return rows;
  },
});

export const yearRecordsQuery = queryOptions({
  queryKey: ["records", "year"],
  queryFn: async () => {
    const all: { session_id: string; youth_id: string; status: string }[] = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await supabase
        .from("attendance_records")
        .select("session_id, youth_id, status, attendance_sessions!inner(session_date)")
        .gte("attendance_sessions.session_date", yearStart())
        .order("id")
        .range(from, from + 999);
      if (error) throw error;
      all.push(...(data ?? []).map((r) => ({ session_id: r.session_id, youth_id: r.youth_id, status: r.status })));
      if (!data || data.length < 1000) break;
    }
    return all;
  },
});

export const servantsQuery = queryOptions({
  queryKey: ["servants"],
  queryFn: async () => {
    const [{ data: profiles, error }, { data: roles, error: rolesError }] = await Promise.all([
      supabase.from("profiles").select("*").order("full_name"),
      supabase.from("user_roles").select("user_id, role"),
    ]);
    if (error) throw error;
    if (rolesError) throw rolesError;
    return (profiles ?? []).map((p) => ({
      ...p,
      role: topRole((roles ?? []).filter((r) => r.user_id === p.id).map((r) => r.role)),
    }));
  },
});

export function useSetAttendance(sessionId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ youthId, status }: { youthId: string; status: "present" | "absent" | "excused" | null }) => {
      if (!sessionId) throw new Error("افتح اليوم أولاً");
      const { data: session, error: sessionError } = await supabase.from("attendance_sessions").select("is_open").eq("id", sessionId).single();
      if (sessionError) throw sessionError;
      if (!canRecordAttendance(session)) throw new Error("اليوم مغلق؛ يجب أن يفتحه أمين الخدمة أولاً");
      if (status === null) {
        const { error } = await supabase.from("attendance_records").delete().eq("session_id", sessionId).eq("youth_id", youthId);
        if (error) throw error;
        return;
      }
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) throw new Error("يجب تسجيل الدخول");
      const { error } = await supabase.from("attendance_records").upsert(
        { session_id: sessionId, youth_id: youthId, status, check_in_method: "manual", recorded_by: u.user.id, timestamp: new Date().toISOString() },
        { onConflict: "session_id,youth_id" },
      );
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["records"] }),
    onError: (e: Error) => toast.error(e.message),
  });
}

/** Admin-only (RLS): staff attendance this year, shaped like youth records with youth_id = staff id. */
export const staffYearRecordsQuery = queryOptions({
  queryKey: ["staff-attendance", "year"],
  queryFn: async () => {
    const all: { session_id: string; youth_id: string; status: string }[] = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await supabase.from("staff_attendance_records").select("session_id, staff_id, status, attendance_sessions!inner(session_date)").gte("attendance_sessions.session_date", yearStart()).order("id").range(from, from + 999);
      if (error) throw error;
      all.push(...(data ?? []).map((r) => ({ session_id: r.session_id, youth_id: r.staff_id, status: r.status })));
      if (!data || data.length < 1000) break;
    }
    return all;
  },
});
