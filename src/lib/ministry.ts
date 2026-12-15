import type { Grade } from './attendance';

export type SectorKey = 'prep_boys' | 'prep_girls' | 'sec_boys' | 'sec_girls';

export const SECTORS: SectorKey[] = ['prep_boys', 'prep_girls', 'sec_boys', 'sec_girls'];

export const SECTOR_LABEL: Record<SectorKey, string> = {
  prep_boys: 'إعدادي أولاد',
  prep_girls: 'إعدادي بنات',
  sec_boys: 'ثانوي أولاد',
  sec_girls: 'ثانوي بنات',
};

export function gradeLabelForSector(grade: Grade, sector?: string | null): string {
  const isPrep = sector === 'prep_boys' || sector === 'prep_girls';
  if (grade === '1st') return isPrep ? 'أولى إعدادي' : 'أولى ثانوي';
  if (grade === '2nd') return isPrep ? 'تانية إعدادي' : 'تانية ثانوي';
  return isPrep ? 'تالتة إعدادي' : 'تالتة ثانوي';
}

export type AttendanceKind = 'mass' | 'meeting';
export const KIND_LABEL: Record<AttendanceKind, string> = {
  mass: 'حضور قداس',
  meeting: 'حضور اجتماع/يوم',
};

export function normalizeNationalId(value: string): string | null {
  const digits = value
    .replace(/[٠-٩۰-۹]/g, (c) =>
      String('٠١٢٣٤٥٦٧٨٩'.includes(c) ? '٠١٢٣٤٥٦٧٨٩'.indexOf(c) : '۰۱۲۳۴۵۶۷۸۹'.indexOf(c)),
    )
    .replace(/\s/g, '');
  if (!digits) return null;
  if (!/^[0-9]{14}$/.test(digits)) {
    throw new Error('الرقم القومي يجب أن يتكوّن من 14 رقماً بالضبط دون حروف');
  }
  return digits;
}

export function canViewStage(
  me: { hasFullAccess: boolean; stage: string | null } | null | undefined,
  grade: Grade,
) {
  return !!me && (me.hasFullAccess || me.stage === grade);
}

export function canViewYouth(
  me:
    | {
        hasFullAccess: boolean;
        isAdmin?: boolean;
        sector?: SectorKey | null;
        stage: string | null;
      }
    | null
    | undefined,
  youth: { grade: Grade; sector?: SectorKey | null },
): boolean {
  if (!me) return false;
  if (me.hasFullAccess) return true;
  if (me.sector && youth.sector && youth.sector !== me.sector) return false;
  if (me.isAdmin) {
    return !me.stage || me.stage === 'all' || youth.grade === me.stage;
  }
  return !!me.stage && me.stage !== 'all' && youth.grade === me.stage;
}

export function canViewStaff(
  me:
    | {
        id: string;
        hasFullAccess: boolean;
        isAdmin?: boolean;
        sector?: SectorKey | null;
        stage?: string | null;
        assigned_grade?: string | null;
      }
    | null
    | undefined,
  staff: {
    id: string;
    sector?: SectorKey | null;
    stage?: string | null;
    assigned_grade?: string | null;
    role?: string;
  },
): boolean {
  if (!me) return false;
  if (me.hasFullAccess) return true;
  if (!me.isAdmin) return staff.id === me.id;
  if (staff.role === 'developer' || staff.role === 'sector_lead') return false;
  if (me.sector && staff.sector && staff.sector !== me.sector) return false;

  const myStage = me.stage && me.stage !== 'all' ? me.stage : null;
  const staffStage =
    staff.stage && staff.stage !== 'all'
      ? staff.stage
      : staff.assigned_grade && staff.assigned_grade !== 'all'
        ? staff.assigned_grade
        : null;

  if (myStage && staffStage && staffStage !== myStage) {
    return false;
  }
  return true;
}

export function canManageSession(me: { isAdmin: boolean } | null | undefined) {
  return me?.isAdmin === true;
}

export function canRecordAttendance(session: { is_open: boolean } | null | undefined) {
  return session?.is_open === true;
}
