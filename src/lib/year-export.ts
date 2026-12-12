import type { YouthRow } from './queries';
import { attendanceHistory, indexAttendanceRecords, attendanceStats, todayISO, type Grade } from './attendance';
import { KIND_LABEL, gradeLabelForSector, type SectorKey } from './ministry';

export type ExportSession = { id: string; session_date: string; title: string; attendance_kind: string; is_open: boolean };
export type ExportRecord = { session_id: string; youth_id: string; status: string; check_in_method: string; timestamp: string; recorded_by: string | null };
export const YOUTH_HEADERS = ['معرف المخدوم', 'الاسم بالكامل', 'المرحلة', 'تاريخ الميلاد', 'الرقم القومي', 'أب الاعتراف', 'العنوان', 'موبايل المخدوم', 'موبايل ولي الأمر', 'الخادم المسؤول', 'معرف الخادم', 'الملاحظات', 'رمز QR', 'تاريخ التسجيل', 'مسار الصورة الخاصة'];

export function youthExportValues(y: YouthRow) {
  return [y.id, y.full_name, gradeLabelForSector(y.grade, y.sector), y.birth_date ?? '', y.national_id ?? '', y.confession_father ?? '', y.address ?? '', y.phone ?? '', y.parent_phone ?? '', y.servant?.full_name ?? '', y.servant_id ?? '', y.notes ?? '', y.qr_code_value, y.created_at, y.photo_path ?? ''];
}

export type ExportStaff = { id: string; full_name: string; email: string | null; stage: string | null; sector?: SectorKey | null; created_at: string };
export type ExportStaffRecord = { session_id: string; staff_id: string; status: string };

const STATUS_AR: Record<string, string> = { present: 'حاضر', absent: 'غائب', excused: 'معتذر' };
const DEFAULT_STAGES = ['أولى ثانوي', 'تانية ثانوي', 'تالتة ثانوي'];

export async function createYearWorkbook(
  year: number,
  youth: YouthRow[],
  sessions: ExportSession[],
  records: ExportRecord[],
  staff: ExportStaff[] = [],
  staffRecords: ExportStaffRecord[] = []
) {
  const { default: ExcelJS } = await import('exceljs');
  const book = new ExcelJS.Workbook();
  book.creator = 'سند — خدمة إعدادي وثانوي';

  const addSheet = (name: string, headers: string[]) => {
    const sheet = book.addWorksheet(name, { views: [{ rightToLeft: true, state: 'frozen', ySplit: 1 }] });
    sheet.addRow(headers);
    sheet.columns = headers.map((header) => ({ width: header.includes('معرف') || header.includes('مسار') ? 38 : 25 }));
    sheet.getRow(1).font = { name: 'Arial', bold: true };
    sheet.getRow(1).height = 30;
    sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: headers.length } };
    return sheet;
  };

  const people = addSheet('بيانات المخدومين', YOUTH_HEADERS);
  const annual = sessions.filter((s) => s.session_date.startsWith(`${year}-`));
  const end = `${year}-12-31` < todayISO() ? `${year}-12-31` : todayISO();
  const dates = [...new Set(annual.filter((s) => s.session_date <= end).map((s) => s.session_date))].sort();
  const dateHeaders = dates.flatMap((d) => [`${d} قداس`, `${d} اجتماع`]);
  const statHeaders = ['عدد جمع الاجتماع', 'من إجمالي الاجتماع', 'نسبة الاجتماع السنوية %', 'عدد جمع القداس', 'من إجمالي القداس', 'نسبة القداس السنوية %'];

  const statValues = (p: { id: string; created_at: string }, recs: ExportRecord[] | { session_id: string; youth_id: string; status: string }[]) => {
    const m = attendanceStats(p, annual, recs, `${year}-01-01`, end, 'meeting');
    const q = attendanceStats(p, annual, recs, `${year}-01-01`, end, 'mass');
    return [m.present, m.total, m.pct ?? '', q.present, q.total, q.pct ?? ''];
  };

  const dateValues = (p: { id: string; created_at: string }, recs: { session_id: string; youth_id: string; status: string }[]) => {
    const byDate = new Map(attendanceHistory(p, annual, recs, end).map((d) => [d.date, d]));
    return dates.flatMap((d) => {
      const h = byDate.get(d);
      return [h?.mass ? STATUS_AR[h.mass] : '', h?.meeting ? STATUS_AR[h.meeting] : ''];
    });
  };

  const summary = addSheet(`نسب الحضور ${year}`, [...YOUTH_HEADERS, ...statHeaders, ...dateHeaders]);
  const byYouth = indexAttendanceRecords(records);

  for (const [i, y] of youth.entries()) {
    const own = byYouth.get(y.id) ?? [];
    people.addRow(youthExportValues(y));
    summary.addRow([...youthExportValues(y), ...statValues(y, own), ...dateValues(y, own)]);
    if (i % 25 === 0) await new Promise((resolve) => setTimeout(resolve, 0));
  }

  if (staff.length) {
    const recs = staffRecords.map((r) => ({ session_id: r.session_id, youth_id: r.staff_id, status: r.status }));
    const sheet = addSheet(`حضور الخدام ${year}`, ['معرف الخادم', 'الاسم', 'البريد', 'المرحلة', ...statHeaders, ...dateHeaders]);
    const byStaff = indexAttendanceRecords(recs);
    staff.forEach((p) => {
      const own = byStaff.get(p.id) ?? [];
      sheet.addRow([
        p.id,
        p.full_name,
        p.email ?? '',
        p.stage && p.stage !== 'all' ? gradeLabelForSector(p.stage as Grade, p.sector) : '',
        ...statValues(p, own),
        ...dateValues(p, own),
      ]);
    });
  }

  const attendance = addSheet(`حضور ${year}`, [...YOUTH_HEADERS, 'التاريخ', 'نوع الحضور', 'اسم اليوم', 'الحالة', 'طريقة التسجيل', 'وقت التسجيل', 'معرف المسجل']);
  const recordMap = new Map(records.map((r) => [`${r.session_id}:${r.youth_id}`, r]));

  for (const y of youth) {
    for (const session of annual.filter((s) => s.session_date <= end)) {
      const r = recordMap.get(`${session.id}:${y.id}`);
      if (!r && session.session_date < y.created_at.slice(0, 10)) continue;
      attendance.addRow([
        ...youthExportValues(y),
        session.session_date,
        session.attendance_kind === 'mass' ? KIND_LABEL.mass : KIND_LABEL.meeting,
        session.title,
        r?.status === 'present' ? 'حاضر' : r?.status === 'excused' ? 'معتذر' : 'غائب',
        r?.check_in_method === 'qr' ? 'QR' : r ? 'يدوي' : 'غير مسجل',
        r?.timestamp ?? '',
        r?.recorded_by ?? '',
      ]);
    }
  }

  const days = addSheet('الأيام', ['معرف اليوم', 'التاريخ', 'نوع الحضور', 'العنوان', 'حالة اليوم']);
  annual.forEach((s) => days.addRow([s.id, s.session_date, s.attendance_kind === 'mass' ? KIND_LABEL.mass : KIND_LABEL.meeting, s.title, s.is_open ? 'مفتوح' : 'مغلق']));

  for (const sheet of book.worksheets) {
    sheet.eachRow((row, index) => {
      if (index > 1) row.font = { name: 'Arial', size: 11 };
      row.eachCell({ includeEmpty: true }, (cell) => {
        cell.alignment = { horizontal: 'right', vertical: 'top', wrapText: true };
        cell.numFmt = typeof cell.value === 'number' ? '0' : '@';
      });
    });
  }

  return book;
}

async function downloadWorkbook(book: Awaited<ReturnType<typeof createYearWorkbook>>, fileName: string) {
  const buffer = await book.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export interface ExportYearByRoleParams {
  year: number;
  isAdminOrManager: boolean;
  userStage?: string | null;
  stages?: string[];
  youth: YouthRow[];
  sessions: ExportSession[];
  records: ExportRecord[];
  staff?: ExportStaff[];
  staffRecords?: ExportStaffRecord[];
}

export async function exportYearWorkbooksByRole(params: ExportYearByRoleParams) {
  const {
    year,
    isAdminOrManager,
    userStage,
    stages = DEFAULT_STAGES,
    youth,
    sessions,
    records,
    staff = [],
    staffRecords = [],
  } = params;

  const getYouthStageLabel = (y: YouthRow) => String(gradeLabelForSector(y.grade, y.sector) ?? '').trim();
  const getStaffStageLabel = (s: ExportStaff) =>
    s.stage && s.stage !== 'all' ? String(gradeLabelForSector(s.stage as Grade, s.sector) ?? '').trim() : '';

  const exportSingleStage = async (stageLabel: string) => {
    const cleanStage = stageLabel.trim();
    if (!cleanStage) return;

    const stageYouth = youth.filter((y) => getYouthStageLabel(y) === cleanStage);
    const stageYouthIds = new Set(stageYouth.map((y) => y.id));
    const stageRecords = records.filter((r) => stageYouthIds.has(r.youth_id));

    const stageStaff = staff.filter((s) => getStaffStageLabel(s) === cleanStage);
    const stageStaffIds = new Set(stageStaff.map((s) => s.id));
    const stageStaffRecords = staffRecords.filter((r) => stageStaffIds.has(r.staff_id));

    const book = await createYearWorkbook(
      year,
      stageYouth,
      sessions,
      stageRecords,
      stageStaff,
      stageStaffRecords
    );
    await downloadWorkbook(book, `سند - ${cleanStage} - ${year}.xlsx`);
  };

  if (!isAdminOrManager) {
    const targetStage = String(userStage ?? '').trim();
    if (!targetStage) {
      throw new Error('لا توجد مرحلة محددة للمستخدم الحالي لتصدير الملف.');
    }
    await exportSingleStage(targetStage);
    return;
  }

  for (const stage of stages) {
    await exportSingleStage(stage);
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
}
