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

export function canAssignRole(actorRole: Role, targetRole: Role): boolean {
  return ROLE_RANK[targetRole] <= ROLE_RANK[actorRole];
}

export interface Me {
  id: string;
  email: string | null;
  full_name: string;
  phone: string | null;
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
export const useYouth =
