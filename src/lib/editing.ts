import { canAssignRole, type Me, type Role, type YouthRow } from "./queries";
import type { Grade } from "./attendance";
import { canViewYouth, normalizeNationalId, type SectorKey } from "./ministry";

export function canEditYouth(
  me: Me | null | undefined,
  youth: Pick<YouthRow, "grade" | "servant_id" | "sector">,
) {
  if (!me) return false;
  if (me.hasFullAccess) return true;
  if (me.isAdmin) return canViewYouth(me, youth);
  return canViewYouth(me, youth) && youth.servant_id === me.id;
}

export type YouthForm = {
  full_name: string;
  phone: string;
  parent_phone: string;
  grade: Grade;
  sector?: SectorKey | undefined;
  servant_id: string;
  birth_date: string;
  notes: string;
  national_id?: string | undefined;
  confession_father?: string | undefined;
  address?: string | undefined;
  photo_path?: string | undefined;
};

export function youthForm(youth: YouthRow): YouthForm {
  return {
    full_name: youth.full_name,
    phone: youth.phone ?? "",
    parent_phone: youth.parent_phone ?? "",
    grade: youth.grade,
    sector: (youth.sector as SectorKey | undefined) ?? undefined,
    servant_id: youth.servant_id ?? "",
    birth_date: youth.birth_date ?? "",
    notes: youth.notes ?? "",
    national_id: youth.national_id ?? "",
    confession_father: youth.confession_father ?? "",
    address: youth.address ?? "",
    photo_path: youth.photo_path ?? "",
  };
}

// Allowlist: QR, row identity, creation date, and attendance never enter updates.
export function youthUpdate(
  form: YouthForm,
  youth: YouthRow,
  fullAccess: boolean,
  canChangeSector = fullAccess,
) {
  return {
    full_name: form.full_name.trim(),
    phone: form.phone.trim() || null,
    parent_phone: form.parent_phone.trim() || null,
    grade: fullAccess ? form.grade : youth.grade,
    ...(canChangeSector && form.sector ? { sector: form.sector } : !youth.sector && form.sector ? { sector: form.sector } : {}),
    servant_id: fullAccess ? form.servant_id || null : youth.servant_id,
    birth_date: form.birth_date || null,
    notes: form.notes.trim() || null,
    national_id: normalizeNationalId(form.national_id ?? ""),
    confession_father: form.confession_father?.trim() || null,
    address: form.address?.trim() || null,
    photo_path: form.photo_path || null,
  };
}

export function staffUpdate(
  me: Me,
  staff: { id: string; role: Role },
  form: { name: string; grade: string; role: Role },
  account: boolean,
) {
  const canManage = me.hasFullAccess || me.isAdmin;
  if (!canManage && me.id !== staff.id) {
    throw new Error("غير مسموح بتعديل هذا الخادم");
  }
  const manage = canManage && !account;
  if (manage && staff.id !== me.id && !canAssignRole(me.role, staff.role)) {
    throw new Error("غير مسموح بتعديل خادم برتبة أعلى من رتبتك");
  }
  if (manage && staff.id !== me.id && form.role !== staff.role && !canAssignRole(me.role, form.role)) {
    throw new Error("لا يمكنك تعيين رتبة أعلى من رتبتك الحالية");
  }
  return {
    _id: staff.id,
    _full_name: form.name.trim(),
    ...(manage ? { _assigned_grade: form.grade } : {}),
    ...(manage && staff.id !== me.id && form.role !== staff.role ? { _role: form.role } : {}),
  };
}

export function normalizedYouthName(name: string) {
  return name.replace(/[ـًٌٍَُِّْ]/g, "").trim().replace(/\s+/g, " ").toLowerCase();
}

export function findDuplicateYouthName(
  rows: { full_name: string; grade: Grade; sector?: SectorKey | string | null }[],
): string | null {
  const seen = new Set<string>();
  for (const row of rows) {
    const sectorPart = row.sector ?? "default";
    const key = `${sectorPart}:${row.grade}:${normalizedYouthName(row.full_name)}`;
    if (seen.has(key)) return row.full_name;
    seen.add(key);
  }
  return null;
}
