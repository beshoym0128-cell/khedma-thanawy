import { useState } from 'react';
import { Download, LoaderCircle } from 'lucide-react';
import { toast } from 'sonner';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { servantsQuery, useMe, youthQuery } from '@/lib/queries';
import { canViewStaff, canViewYouth, gradeLabelForSector, SECTOR_LABEL } from '@/lib/ministry';
import { collectRows } from '@/lib/query-paging';
import { type Grade } from '@/lib/attendance';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

/** Full-access exports all sectors & staff; admin exports their own service & staff; servant exports their stage. */
export function YearExport() {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const [year, setYear] = useState(new Date().getFullYear());
  const [busy, setBusy] = useState(false);
  if (!me || (!me.isAdmin && !me.stage)) return null;
  async function download() {
    if (!me) return;
    if (!Number.isInteger(year) || year < 1900 || year > 2100) { toast.error('اختر سنة صحيحة'); return; }
    setBusy(true);
    try {
      const [allYouth, sessions, records, allStaff, staffRecords, exporter] = await Promise.all([
        qc.fetchQuery(youthQuery),
        collectRows((from, to) => supabase.from('attendance_sessions').select('id, session_date, title, attendance_kind, is_open').gte('session_date', `${year}-01-01`).lte('session_date', `${year}-12-31`).order('session_date').order('id').range(from, to)),
        collectRows((from, to) => supabase.from('attendance_records').select('session_id, youth_id, status, check_in_method, timestamp, recorded_by, attendance_sessions!inner(session_date)').gte('attendance_sessions.session_date', `${year}-01-01`).lte('attendance_sessions.session_date', `${year}-12-31`).order('id').range(from, to)),
        me.isAdmin ? qc.fetchQuery(servantsQuery) : Promise.resolve([]),
        me.isAdmin ? collectRows((from, to) => supabase.from('staff_attendance_records').select('session_id, staff_id, status, attendance_sessions!inner(session_date)').gte('attendance_sessions.session_date', `${year}-01-01`).lte('attendance_sessions.session_date', `${year}-12-31`).order('id').range(from, to)) : Promise.resolve([]),
        import('@/lib/year-export'),
      ]);
      const youth = allYouth.filter((y) => canViewYouth(me, y));
      const ids = new Set(youth.map((y) => y.id));
      const staff = allStaff.filter((s) => canViewStaff(me, s));
      const staffIds = new Set(staff.map((s) => s.id));
      const book = await exporter.createYearWorkbook(year, youth, sessions, records.filter((r) => ids.has(r.youth_id)), staff, staffRecords.filter((r) => staffIds.has(r.staff_id)));
      const bytes = await book.xlsx.writeBuffer();
      const blob = new Blob([new Uint8Array(bytes)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const scope = me.hasFullAccess
        ? 'الكل'
        : me.isAdmin
          ? (me.sector ? SECTOR_LABEL[me.sector] : 'خدمتي')
          : gradeLabelForSector(me.stage as Grade, me.sector);
      const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = `سند-${scope}-${year}.xlsx`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 10000);
      toast.success('تم تصدير بيانات السنة');
    } catch (e) { toast.error(e instanceof Error ? e.message : 'تعذر التصدير'); } finally { setBusy(false); }
  }
  const label = me.hasFullAccess
    ? 'تصدير السنة Excel (كل القطاعات والخدام)'
    : me.isAdmin
      ? 'تصدير السنة Excel (خدمتي والخدام)'
      : 'تصدير مرحلتي Excel';
  return <div className="flex flex-wrap items-center gap-2 border-y py-3"><Input aria-label="سنة التصدير" type="number" min={1900} max={2100} value={year} onChange={(e) => setYear(Number(e.target.value))} className="w-24" dir="ltr" /><Button variant="outline" disabled={busy} onClick={download} className="h-auto min-h-10 min-w-0 flex-1 whitespace-normal py-2 text-start">{busy ? <LoaderCircle className="animate-spin" /> : <Download />}{label}</Button></div>;
}
