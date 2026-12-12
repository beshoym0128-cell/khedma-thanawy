import * as XLSX from "xlsx";

export type StageName = "أولى ثانوي" | "تانية ثانوي" | "تالتة ثانوي";

export interface MakhdoomRow {
  fullName: string;
  stage: string;
  birthDate?: string | null;
  nationalId?: string | number | null;
  confessionFather?: string | null;
  address?: string | null;
  phone?: string | number | null;
  parentPhone?: string | number | null;
  servantName?: string | null;
}

export interface AttendanceDateStatus {
  label: string; // مثال: "قداس 2026-12-04" أو "اجتماع 2026-12-04"
  status: string; // "حاضر" أو "غائب"
}

export interface MakhdoomAttendanceRow {
  fullName: string;
  stage: string;
  massCount: number;
  massTotal: number;
  massPercent: number;
  meetingCount: number;
  meetingTotal: number;
  meetingPercent: number;
  dates: AttendanceDateStatus[];
}

export interface KhademAttendanceRow {
  name: string;
  email?: string | null;
  stage: string;
  massCount: number;
  massTotal: number;
  massPercent: number;
  meetingCount: number;
  meetingTotal: number;
  meetingPercent: number;
  dates: AttendanceDateStatus[];
}

export interface ExportSanadParams {
  isAdminOrManager: boolean;
  userStage?: string | null;
  availableStages?: string[];
  makhdomeen: MakhdoomRow[];
  makhdomeenAttendance: MakhdoomAttendanceRow[];
  khodamAttendance: KhademAttendanceRow[];
}

const DEFAULT_STAGES: string[] = ["أولى ثانوي", "تانية ثانوي", "تالتة ثانوي"];

function normalizeTextValue(val: string | number | null | undefined): string {
  if (val === null || val === undefined) return "";
  return String(val).trim();
}

function formatDateOnly(val: string | null | undefined): string {
  if (!val) return "";
  const cleaned = String(val).trim();
  const isoMatch = cleaned.match(/^(\d{4}-\d{2}-\d{2})/);
  if (isoMatch) return isoMatch[1];
  const parsed = new Date(cleaned);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().slice(0, 10);
  }
  return cleaned;
}

function setCellAsText(ws: XLSX.WorkSheet, cellRef: string, value: string) {
  ws[cellRef] = {
    t: "s",
    v: value,
    z: "@",
  };
}

function applyTextFormatToColumns(ws: XLSX.WorkSheet, colIndices: number[], startRow = 2) {
  const range = XLSX.utils.decode_range(ws["!ref"] || "A1");
  for (let r = startRow - 1; r <= range.e.r; r++) {
    for (const c of colIndices) {
      const ref = XLSX.utils.encode_cell({ r, c });
      const existing = ws[ref];
      const strVal = existing && existing.v !== undefined ? String(existing.v) : "";
      setCellAsText(ws, ref, strVal);
    }
  }
}

function buildMakhdomeenSheet(rows: MakhdoomRow[]): XLSX.WorkSheet {
  const headers = [
    "الاسم بالكامل",
    "المرحلة",
    "تاريخ الميلاد",
    "الرقم القومي",
    "أب الاعتراف",
    "العنوان",
    "موبايل المخدوم",
    "موبايل ولي الأمر",
    "الخادم المسؤول",
  ];

  const dataRows = rows.map((item) => [
    normalizeTextValue(item.fullName),
    normalizeTextValue(item.stage),
    formatDateOnly(item.birthDate),
    normalizeTextValue(item.nationalId),
    normalizeTextValue(item.confessionFather),
    normalizeTextValue(item.address),
    normalizeTextValue(item.phone),
    normalizeTextValue(item.parentPhone),
    normalizeTextValue(item.servantName),
  ]);

  const ws = XLSX.utils.aoa_to_sheet([headers, ...dataRows]);

  // منع تكسير تاريخ الميلاد والرقم القومي وأرقام الموبايل
  // الأعمدة (0-indexed): 2 = تاريخ الميلاد، 3 = الرقم القومي، 6 = موبايل المخدوم، 7 = موبايل ولي الأمر
  applyTextFormatToColumns(ws, [2, 3, 6, 7], 2);

  ws["!cols"] = [
    { wch: 24 }, // الاسم بالكامل
    { wch: 15 }, // المرحلة
    { wch: 14 }, // تاريخ الميلاد
    { wch: 18 }, // الرقم القومي
    { wch: 18 }, // أب الاعتراف
    { wch: 32 }, // العنوان
    { wch: 16 }, // موبايل المخدوم
    { wch: 16 }, // موبايل ولي الأمر
    { wch: 20 }, // الخادم المسؤول
  ];

  ws["!autofilter"] = {
    ref: XLSX.utils.encode_range({
      s: { c: 0, r: 0 },
      e: { c: headers.length - 1, r: Math.max(dataRows.length, 1) },
    }),
  };

  return ws;
}

function buildMakhdomeenAttendanceSheet(rows: MakhdoomAttendanceRow[]): XLSX.WorkSheet {
  const dynamicDateLabels: string[] = [];
  for (const row of rows) {
    for (const d of row.dates || []) {
      if (d.label && !dynamicDateLabels.includes(d.label)) {
        dynamicDateLabels.push(d.label);
      }
    }
  }

  const headers = [
    "الاسم بالكامل",
    "المرحلة",
    "عدد جمع الاجتماع",
    "من إجمالي الاجتماع",
    "نسبة الاجتماع السنوية %",
    "عدد جمع القداس",
    "من إجمالي القداس",
    "نسبة القداس السنوية %",
    ...dynamicDateLabels,
  ];

  const dataRows = rows.map((item) => {
    const dateMap = new Map<string, string>();
    for (const d of item.dates || []) {
      dateMap.set(d.label, normalizeTextValue(d.status));
    }

    return [
      normalizeTextValue(item.fullName),
      normalizeTextValue(item.stage),
      Number(item.meetingCount ?? 0),
      Number(item.meetingTotal ?? 0),
      Number(item.meetingPercent ?? 0),
      Number(item.massCount ?? 0),
      Number(item.massTotal ?? 0),
      Number(item.massPercent ?? 0),
      ...dynamicDateLabels.map((label) => dateMap.get(label) ?? ""),
    ];
  });

  const ws = XLSX.utils.aoa_to_sheet([headers, ...dataRows]);

  ws["!cols"] = [
    { wch: 24 },
    { wch: 15 },
    { wch: 16 },
    { wch: 17 },
    { wch: 22 },
    { wch: 15 },
    { wch: 16 },
    { wch: 20 },
    ...dynamicDateLabels.map(() => ({ wch: 18 })),
  ];

  ws["!autofilter"] = {
    ref: XLSX.utils.encode_range({
      s: { c: 0, r: 0 },
      e: { c: headers.length - 1, r: Math.max(dataRows.length, 1) },
    }),
  };

  return ws;
}

function buildKhodamAttendanceSheet(rows: KhademAttendanceRow[]): XLSX.WorkSheet {
  const dynamicDateLabels: string[] = [];
  for (const row of rows) {
    for (const d of row.dates || []) {
      if (d.label && !dynamicDateLabels.includes(d.label)) {
        dynamicDateLabels.push(d.label);
      }
    }
  }

  const headers = [
    "الاسم",
    "البريد",
    "المرحلة",
    "عدد جمع الاجتماع",
    "من إجمالي الاجتماع",
    "نسبة الاجتماع السنوية %",
    "عدد جمع القداس",
    "من إجمالي القداس",
    "نسبة القداس السنوية %",
    ...dynamicDateLabels,
  ];

  const dataRows = rows.map((item) => {
    const dateMap = new Map<string, string>();
    for (const d of item.dates || []) {
      dateMap.set(d.label, normalizeTextValue(d.status));
    }

    return [
      normalizeTextValue(item.name),
      normalizeTextValue(item.email),
      normalizeTextValue(item.stage),
      Number(item.meetingCount ?? 0),
      Number(item.meetingTotal ?? 0),
      Number(item.meetingPercent ?? 0),
      Number(item.massCount ?? 0),
      Number(item.massTotal ?? 0),
      Number(item.massPercent ?? 0),
      ...dynamicDateLabels.map((label) => dateMap.get(label) ?? ""),
    ];
  });

  const ws = XLSX.utils.aoa_to_sheet([headers, ...dataRows]);

  ws["!cols"] = [
    { wch: 22 },
    { wch: 30 },
    { wch: 15 },
    { wch: 16 },
    { wch: 17 },
    { wch: 22 },
    { wch: 15 },
    { wch: 16 },
    { wch: 20 },
    ...dynamicDateLabels.map(() => ({ wch: 18 })),
  ];

  ws["!autofilter"] = {
    ref: XLSX.utils.encode_range({
      s: { c: 0, r: 0 },
      e: { c: headers.length - 1, r: Math.max(dataRows.length, 1) },
    }),
  };

  return ws;
}

function createWorkbookForStage(
  stage: string,
  makhdomeen: MakhdoomRow[],
  makhdomeenAttendance: MakhdoomAttendanceRow[],
  khodamAttendance: KhademAttendanceRow[]
): XLSX.WorkBook {
  const filteredMakhdomeen = makhdomeen.filter(
    (r) => normalizeTextValue(r.stage) === normalizeTextValue(stage)
  );
  const filteredMakhdomeenAtt = makhdomeenAttendance.filter(
    (r) => normalizeTextValue(r.stage) === normalizeTextValue(stage)
  );
  const filteredKhodamAtt = khodamAttendance.filter(
    (r) => normalizeTextValue(r.stage) === normalizeTextValue(stage)
  );

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, buildMakhdomeenSheet(filteredMakhdomeen), "بيانات المخدومين");
  XLSX.utils.book_append_sheet(
    wb,
    buildMakhdomeenAttendanceSheet(filteredMakhdomeenAtt),
    "نسب الحضور 2026"
  );
  XLSX.utils.book_append_sheet(
    wb,
    buildKhodamAttendanceSheet(filteredKhodamAtt),
    "حضور الخدام 2026"
  );

  return wb;
}

export function exportSanadExcelFiles(params: ExportSanadParams): void {
  const {
    isAdminOrManager,
    userStage,
    availableStages,
    makhdomeen,
    makhdomeenAttendance,
    khodamAttendance,
  } = params;

  if (!isAdminOrManager) {
    const targetStage = normalizeTextValue(userStage);
    if (!targetStage) {
      throw new Error("لا توجد مرحلة محددة للمستخدم الحالي لتصدير الملف.");
    }

    const wb = createWorkbookForStage(
      targetStage,
      makhdomeen,
      makhdomeenAttendance,
      khodamAttendance
    );
    XLSX.writeFile(wb, `سند - ${targetStage}.xlsx`);
    return;
  }

  // الأدمن / المبرمج / المسؤول العام: ملف إكسيل منفصل لكل مرحلة لوحدها
  const stagesToExport =
    availableStages && availableStages.length > 0 ? availableStages : DEFAULT_STAGES;

  stagesToExport.forEach((stage, index) => {
    const cleanStage = normalizeTextValue(stage);
    if (!cleanStage) return;

    const wb = createWorkbookForStage(
      cleanStage,
      makhdomeen,
      makhdomeenAttendance,
      khodamAttendance
    );

    setTimeout(() => {
      XLSX.writeFile(wb, `سند - ${cleanStage}.xlsx`);
    }, index * 250);
  });
}
