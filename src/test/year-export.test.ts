import { describe, expect, it } from 'vitest';
import { createYearWorkbook } from '@/lib/year-export';
import type { YouthRow } from '@/lib/queries';

const youth: YouthRow = { id: 'y', full_name: 'مينا', phone: '01012345678', parent_phone: '01112345678', grade: '1st', servant_id: null, qr_code_value: 'same-qr', notes: 'ملاحظة', birth_date: '2009-01-01', national_id: '30001010123456', confession_father: 'أب الاعتراف', address: 'العنوان', photo_path: 'y/photo.png', created_at: '2025-01-01', servant: null };
const sessions = [
  { id: 'm1', session_date: '2025-01-01', attendance_kind: 'mass', title: 'قداس', is_open: false },
  { id: 'm2', session_date: '2025-01-02', attendance_kind: 'mass', title: 'قداس', is_open: false },
  { id: 'g1', session_date: '2025-01-01', attendance_kind: 'meeting', title: 'اجتماع', is_open: false },
];
const records = ['m1', 'g1'].map((session_id) => ({ session_id, youth_id: 'y', status: 'present', check_in_method: 'manual', timestamp: '2025-01-01T10:00:00Z', recorded_by: null }));
describe('yearly export rules', () => {
  it('exports independent 100% meeting and 50% mass values as numbers', async () => {
    const book = await createYearWorkbook(2025, [youth], sessions, records);
    const sheet = book.getWorksheet('نسب الحضور 2025');
    expect(sheet?.getRow(2).getCell(18).value).toBe(100);
    expect(sheet?.getRow(2).getCell(21).value).toBe(50);
  });
  it('exports Friday counts and per-date status columns', async () => {
    const sheet = (await createYearWorkbook(2025, [youth], sessions, records)).getWorksheet('نسب الحضور 2025');
    expect(sheet?.getRow(2).getCell(19).value).toBe(1);
    expect(sheet?.getRow(2).getCell(20).value).toBe(2);
    expect(sheet?.getRow(1).getCell(22).value).toBe('2025-01-01 قداس');
    expect(sheet?.getRow(2).getCell(24).value).toBe('غائب');
    expect(sheet?.getRow(2).getCell(3).value).toBe('أولى ثانوي');
  });
  it('preserves the complete national ID and youth details', async () => {
    const book = await createYearWorkbook(2025, [youth], sessions, records);
    const row = book.getWorksheet('بيانات المخدومين')?.getRow(2);
    expect(row?.getCell(5).value).toBe('30001010123456');
    expect(row?.getCell(4).value).toBe('2009-01-01');
    expect(row?.getCell(6).value).toBe('أب الاعتراف');
    expect(row?.getCell(7).value).toBe('العنوان');
    expect(row?.getCell(13).value).toBe('same-qr');
  });
});
