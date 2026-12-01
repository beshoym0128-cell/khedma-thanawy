import type { YouthRow } from './queries';
import { attendancePctByKind, GRADE_LABEL, todayISO } from './attendance';
import { KIND_LABEL } from './ministry';

export type ExportSession = { id: string; session_date: string; title: string; attendance_kind: string; is_open: boolean };
export type ExportRecord = { session_id: string; youth_id: string; status: string; check_in_method: string; timestamp: string; recorded_by: string | null };
export const YOUTH_HEADERS = ['معرف الشاب', 'الاسم بالكامل', 'المرحلة', 'تاريخ الميلاد', 'الرقم القومي', 'أب الاعتراف', 'العنوان', 'موبايل الشاب', 'موبايل ولي الأمر', 'الخادم المسؤول', 'معرف الخادم', 'الملاحظات', 'رمز QR', 'تاريخ التسجيل', 'مسار الصورة الخاصة'];
export function youthExportValues(y: YouthRow) {
  return [y.id, y.full_name, GRADE_LABEL[y.grade], y.birth_date ?? '', y.national_id ?? '', y.confession_father ?? '', y.address ?? '', y.phone ?? '', y.parent_phone ?? '', y.servant?.full_name ?? '', y.servant_id ?? '', y.notes ?? '', y.qr_code_value, y.created_at, y.photo_path ?? ''];
}
export async function createYearWorkbook(year: number, youth: YouthRow[], sessions: ExportSession[], records: ExportRecord[]) {
  const { default: ExcelJS } = await import('exceljs');
  const book = new ExcelJS.Workbook();
  book.creator = 'خدمة ثانوي';
  const addSheet = (name: string, headers: string[]) => {
    const sheet = book.addWorksheet(name, { views: [{ rightToLeft: true, state: 'frozen', ySplit: 1 }] });
    sheet.addRow(headers);
    sheet.columns = headers.map((header) => ({ width: header.includes('معرف') || header.includes('مسار') ? 38 : 25 }));
    sheet.getRow(1).font = { name: 'Arial', bold: true };
    sheet.getRow(1).height = 30;
    sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: headers.length } };
    return sheet;
  };
  const people = addSheet('بيانات الشباب', YOUTH_HEADERS);
  const annual = sessions.filter((s) => s.session_date.startsWith(`${year}-`));
  const end = `${year}-12-31` < todayISO() ? `${year}-12-31` : todayISO();
  const summary = addSheet(`نسب الحضور ${year}`, [...YOUTH_HEADERS, 'نسبة الاجتماع السنوية %', 'نسبة القداس السنوية %']);
  youth.forEach((y) => {
    people.addRow(youthExportValues(y));
    summary.addRow([...youthExportValues(y), attendancePctByKind(y, annual, records, `${year}-01-01`, end, 'meeting'), attendancePctByKind(y, annual, records, `${year}-01-01`, end, 'mass')]);
  });
  const attendance = addSheet(`حضور ${year}`, [...YOUTH_HEADERS, 'التاريخ', 'نوع الحضور', 'اسم اليوم', 'الحالة', 'طريقة التسجيل', 'وقت التسجيل', 'معرف المسجل']);
  const recordMap = new Map(records.map((r) => [`${r.session_id}:${r.youth_id}`, r]));
  for (const y of youth) for (const session of annual.filter((s) => s.session_date <= end)) {
    const r = recordMap.get(`${session.id}:${y.id}`);
    if (!r && session.session_date < y.created_at.slice(0, 10)) continue;
    attendance.addRow([...youthExportValues(y), session.session_date, session.attendance_kind === 'mass' ? KIND_LABEL.mass : KIND_LABEL.meeting, session.title,
      r?.status === 'present' ? 'حاضر' : r?.status === 'excused' ? 'معتذر' : 'غائب', r?.check_in_method === 'qr' ? 'QR' : r ? 'يدوي' : 'غير مسجل', r?.timestamp ?? '', r?.recorded_by ?? '']);
  }
  const days = addSheet('الأيام', ['معرف اليوم', 'التاريخ', 'نوع الحضور', 'العنوان', 'حالة اليوم']);
  annual.forEach((s) => days.addRow([s.id, s.session_date, s.attendance_kind === 'mass' ? KIND_LABEL.mass : KIND_LABEL.meeting, s.title, s.is_open ? 'مفتوح' : 'مغلق']));
  for (const sheet of book.worksheets) sheet.eachRow((row, index) => {
    if (index > 1) row.font = { name: 'Arial', size: 11 };
    row.eachCell({ includeEmpty: true }, (cell) => { cell.alignment = { horizontal: 'right', vertical: 'top', wrapText: true }; cell.numFmt = typeof cell.value === 'number' ? '0' : '@'; });
  });
  return book;
}