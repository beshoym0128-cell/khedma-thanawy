import type { Grade } from './attendance';

export type AttendanceKind = 'mass' | 'meeting';
export const KIND_LABEL: Record<AttendanceKind, string> = { mass: 'حضور قداس', meeting: 'حضور اجتماع/يوم' };

export function normalizeNationalId(value: string): string | null {
  const digits = value.replace(/[٠-٩۰-۹]/g, (c) => String('٠١٢٣٤٥٦٧٨٩'.includes(c) ? '٠١٢٣٤٥٦٧٨٩'.indexOf(c) : '۰۱۲۳۴۵۶۷۸۹'.indexOf(c))).replace(/\s/g, '');
  if (!digits) return null;
  if (!/^[0-9]{14}$/.test(digits)) throw new Error('الرقم القومي يجب أن يتكوّن من 14 رقماً بالضبط دون حروف');
  return digits;
}

export function canViewStage(me: { hasFullAccess: boolean; stage: string | null } | null | undefined, grade: Grade) {
  return !!me && (me.hasFullAccess || me.stage === grade);
}

export function canManageSession(me: { isAdmin: boolean } | null | undefined) { return me?.isAdmin === true; }
export function canRecordAttendance(session: { is_open: boolean } | null | undefined) { return session?.is_open === true; }