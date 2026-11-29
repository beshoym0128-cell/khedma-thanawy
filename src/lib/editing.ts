import type { Me, YouthRow } from "./queries";
import type { Grade } from "./attendance";

export function canEditYouth(me: Me | null | undefined, youth: Pick<YouthRow, "servant_id">) {
  return !!me && (me.hasFullAccess || youth.servant_id === me.id);
}

export type YouthForm = {
  full_name: string; phone: string; parent_phone: string; grade: Grade;
  servant_id: string; birth_date: string; notes: string;
};

export function youthForm(youth: YouthRow): YouthForm {
  return { full_name: youth.full_name, phone: youth.phone ?? "", parent_phone: youth.parent_phone ?? "",
    grade: youth.grade, servant_id: youth.servant_id ?? "", birth_date: youth.birth_date ?? "", notes: youth.notes ?? "" };
}

// Allowlist: QR, row identity, creation date, and attendance never enter updates.
export function youthUpdate(form: YouthForm, youth: YouthRow, fullAccess: boolean) {
  return { full_name: form.full_name.trim(), phone: form.phone.trim() || null,
    parent_phone: form.parent_phone.trim() || null, grade: form.grade,
    servant_id: fullAccess ? form.servant_id || null : youth.servant_id,
    birth_date: form.birth_date || null, notes: form.notes.trim() || null };
}