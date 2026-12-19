import { queryOptions, useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { collectRows } from "./query-paging";
import { todayISO, yearStart, type Grade } from "./attendance";
import { toast } from "sonner";
import { useSessionSelection } from "./session-selection";
import { canRecordAttendance, type AttendanceKind, type SectorKey } from "./ministry";

export type Role = "admin" | "sector_lead" | "servant" | "developer";
export const ROLE_LABEL: Record<Role, string> = {
  admin: "أمين خدمة",
  sector_lead: "أمين عام القطاع",
  servant: "خادم",
  developer: "مبرمج",
};

export function hasGlobalAccess(roles: string[]) {
  return roles.includes("sector_lead") || roles.includes("developer");
}

export function topRole(roles: string[]): Role {
  if (roles.includes("developer")) return "developer";
  if (roles.includes("sector_lead")) return "sector_lead";
  if (roles.includes("admin")) return "admin";
  return "servant";
}

export const ROLE_RANK: Record<Role, number> = {
  servant: 0,
  admin: 1,
  sector_lead: 2,
  developer: 3,
};

/** المبرمج وأمين عام القطاع بس بيعيّنوا أي رتبة (منهم أمناء الخدمة). أمين الخدمة بيتعامل مع الخدام العاديين بس. */
export function canAssignRole(actorRole: Role, targetRole: Role): boolean {
  if (actorRole === "developer" || actorRole === "sector_lead") return true;
  if (actorRole === "admin") return targetRole === "servant";
  return false;
}

export interface Me {
  id: string;
  email: string | null;
  full_name: string;
  phone: string | null;
  birth_date?: string | null;
  /** false = الحساب لسه مستني موافقة أمين الخدمة */
  is_approved?: boolean;
  assigned_grade: string;
  stage: string | null;
  sector: SectorKey | null;
  isAdmin: boolean;
  isSectorLead: boolean;
  /** Sector lead or developer: sees all sectors, grades, and staff data */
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
    const roleList = (roles ?? []).map((r) => String(r.role));
    const profileRecord = p as Record<string, unknown> | null;
    const profileSector = (profileRecord?.["sector"] as SectorKey | null) ?? null;
    const isSectorLead = roleList.includes("sector_lead");
    const isDeveloper = roleList.includes("developer");
    const isAdmin = roleList.includes("admin") || isSectorLead || isDeveloper;
    return {
      id: u.user.id,
      email: u.user.email ?? null,
      full_name: p?.full_name ?? "",
      phone: p?.phone ?? null,
      birth_date: (profileRecord?.["birth_date"] as string | null | undefined) ?? null,
      is_approved: (profileRecord?.["is_approved"] as boolean | undefined) ?? true,
      assigned_grade: p?.assigned_grade ?? "all",
      stage: p?.stage ?? null,
      sector: profileSector,
      isAdmin,
      isSectorLead,
      hasFullAccess: hasGlobalAccess(roleList),
      role: topRole(roleList),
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
  sector?: SectorKey | null;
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
      const { data, error } = await supabase
        .from("youth")
        .select("*, servant:profiles!youth_servant_id_fkey(full_name)")
        .order("full_name")
        .order("id")
        .range(from, from + 999);
      if (error) throw error;
      rows.push(...((data ?? []) as unknown as YouthRow[]));
      if (!data || data.length < 1000) break;
    }
    if (rows.some((y) => y.servant_id && !y.servant)) {
      const names = await collectRows((from, to) =>
        supabase.rpc("youth_servant_names").order("youth_id").range(from, to),
      );
      const byYouth = new Map(names.map((n) => [n.youth_id, n.full_name]));
      for (const y of rows) {
        const name = byYouth.get(y.id);
        if (!y.servant && name) y.servant = { full_name: name };
      }
    }
    return rows;
  },
});
export const useYouth = () => useQuery(youthQuery);

export const selectedSessionQuery = (date: string, kind: AttendanceKind) =>
  queryOptions({
    queryKey: ["session", date, kind],
    staleTime: 10_000,
    refetchInterval: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("attendance_sessions")
        .select("*")
        .eq("session_date", date)
        .eq("attendance_kind", kind)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
export const todaySessionQuery = selectedSessionQuery(todayISO(), "meeting");

export const useTodaySession = () => {
  const { date, kind } = useSessionSelection();
  const primary = useQuery(selectedSessionQuery(date, kind));
  const fallbackOpen = useQuery({
    queryKey: ["session", date, "open-fallback"],
    enabled: !primary.isLoading && !primary.data?.is_open,
    staleTime: 5_000,
    refetchInterval: 10_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("attendance_sessions")
        .select("*")
        .eq("session_date", date)
        .eq("is_open", true)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  if (primary.data?.is_open) return primary;
  if (fallbackOpen.data?.is_open) {
    return {
      ...primary,
      data: fallbackOpen.data,
      isLoading: primary.isLoading || fallbackOpen.isLoading,
    };
  }
  return {
    ...primary,
    isLoading: primary.isLoading || fallbackOpen.isLoading,
  };
};

function isFridayDate(dateISO: string): boolean {
  const [y, m, d] = dateISO.split("-").map(Number);
  if (!y || !m || !d) return false;
  return new Date(y, m - 1, d).getDay() === 5;
}

export function useStartSession() {
  const qc = useQueryClient();
  const { date, kind } = useSessionSelection();
  return useMutation({
    mutationFn: async (title: string) => {
      if (!isFridayDate(date)) {
        throw new Error("فتح اليوم متاح يوم الجمعة فقط");
      }
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) throw new Error("يجب تسجيل الدخول");
      const { data, error } = await supabase.rpc("open_attendance_session", {
        _date: date,
        _kind: kind,
        _title: title,
      });
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["session"] });
      qc.invalidateQueries({ queryKey: ["sessions"] });
      toast.success("تم فتح اليوم");
    },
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
        const { data, error } = await supabase
          .from("attendance_records")
          .select("*")
          .eq("session_id", sessionId)
          .order("id")
          .range(from, from + 999);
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
      const { data, error } = await supabase
        .from("attendance_sessions")
        .select("id, session_date, title, attendance_kind, is_open")
        .gte("session_date", yearStart())
        .lte("session_date", todayISO())
        .order("session_date")
        .order("id")
        .range(from, from + 999);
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
        .lte("attendance_sessions.session_date", todayISO())
        .order("id")
        .range(from, from + 999);
      if (error) throw error;
      all.push(
        ...(data ?? []).map((r) => ({
          session_id: r.session_id,
          youth_id: r.youth_id,
          status: r.status,
        })),
      );
      if (!data || data.length < 1000) break;
    }
    return all;
  },
});

export const servantsQuery = queryOptions({
  queryKey: ["servants"],
  queryFn: async () => {
    const [profiles, roles] = await Promise.all([
      collectRows((from, to) =>
        supabase.from("profiles").select("*").order("full_name").order("id").range(from, to),
      ),
      collectRows((from, to) =>
        supabase.from("user_roles").select("user_id, role").order("id").range(from, to),
      ),
    ]);
    const byUser = new Map<string, string[]>();
    for (const r of roles) {
      const list = byUser.get(r.user_id) ?? [];
      list.push(String(r.role));
      byUser.set(r.user_id, list);
    }
    return (profiles ?? []).map((p) => {
      const rec = p as Record<string, unknown>;
      return {
        ...p,
        sector: (rec["sector"] as SectorKey | null | undefined) ?? null,
        is_approved: (rec["is_approved"] as boolean | undefined) ?? true,
        is_active: (rec["is_active"] as boolean | undefined) ?? true,
        role: topRole(byUser.get(p.id) ?? []),
      };
    });
  },
});

export function useSetAttendance(sessionId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      youthId,
      status,
    }: {
      youthId: string;
      status: "present" | "absent" | "excused" | null;
    }) => {
      if (!sessionId) throw new Error("افتح اليوم أولاً");
      const { data: session, error: sessionError } = await supabase
        .from("attendance_sessions")
        .select("is_open")
        .eq("id", sessionId)
        .single();
      if (sessionError) throw sessionError;
      if (!canRecordAttendance(session)) {
        throw new Error("اليوم مغلق؛ يجب أن يفتحه أمين الخدمة أولاً");
      }
      if (status === null) {
        const { error } = await supabase
          .from("attendance_records")
          .delete()
          .eq("session_id", sessionId)
          .eq("youth_id", youthId);
        if (error) throw error;
        return;
      }
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) throw new Error("يجب تسجيل الدخول");
      const { error } = await supabase.from("attendance_records").upsert(
        {
          session_id: sessionId,
          youth_id: youthId,
          status,
          check_in_method: "manual",
          recorded_by: u.user.id,
        },
        { onConflict: "session_id,youth_id" },
      );
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["records"] }),
    onError: (e: Error) => {
      qc.invalidateQueries({ queryKey: ["session"] });
      toast.error(e.message);
    },
  });
}

export const staffYearRecordsQuery = queryOptions({
  queryKey: ["staff-attendance", "year"],
  queryFn: async () => {
    const all: { session_id: string; youth_id: string; status: string }[] = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await supabase
        .from("staff_attendance_records")
        .select("session_id, staff_id, status, attendance_sessions!inner(session_date)")
        .gte("attendance_sessions.session_date", yearStart())
        .order("id")
        .range(from, from + 999);
      if (error) throw error;
      all.push(
        ...(data ?? []).map((r) => ({
          session_id: r.session_id,
          youth_id: r.staff_id,
          status: r.status,
        })),
      );
      if (!data || data.length < 1000) break;
    }
    return all;
  },
});

export const personHistoryQuery = (id: string, staff = false) =>
  queryOptions({
    queryKey: [staff ? "staff-attendance" : "records", "history", id],
    queryFn: async () => {
      const sessions = await collectRows((from, to) =>
        supabase
          .from("attendance_sessions")
          .select("id, session_date, attendance_kind")
          .lte("session_date", todayISO())
          .order("session_date", { ascending: false })
          .order("id")
          .range(from, to),
      );
      const records = staff
        ? (
            await collectRows((from, to) =>
              supabase
                .from("staff_attendance_records")
                .select("session_id, staff_id, status")
                .eq("staff_id", id)
                .order("id")
                .range(from, to),
            )
          ).map((r) => ({
            session_id: r.session_id,
            youth_id: r.staff_id,
            status: r.status,
          }))
        : await collectRows((from, to) =>
            supabase
              .from("attendance_records")
              .select("session_id, youth_id, status")
              .eq("youth_id", id)
              .order("id")
              .range(from, to),
          );
      return { sessions, records };
    },
  });
