import { useState } from 'react';
import { Download, LoaderCircle } from 'lucide-react';
import { toast } from 'sonner';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useMe, youthQuery } from '@/lib/queries';
import { createYearWorkbook } from '@/lib/year-export';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

export function YearExport() {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const [year, setYear] = useState(new Date().getFullYear());
  const [busy, setBusy] = useState(false);
  if (!me?.hasFullAccess) return null;
  async function download() {
    if (!Number.isInteger(year) || year < 1900 || year > 2100) { toast.error('اختر سنة صحيحة'); return; }
    setBusy(true);
    try {
      const youth = await qc.fetchQuery(youthQuery);
      const sessions = [];
      const records = [];
      for (let from = 0; ; from += 1000) {
        const { data, error } = await supabase.from('attendance_sessions').select('id, session_date, title, attendance_kind, is_open').gte('session_date', `${year}-01-01`).lte('session_date', `${year}-12-31`).order('session_date').order('id').range(from, from + 999);
        if (error) throw error; sessions.push(...(data ?? [])); if (!data || data.length < 1000) break;
      }
      for (let from = 0; ; from += 1000) {
        const { data, error } = await supabase.from('attendance_records').select('session_id, youth_id, status, check_in_method, timestamp, recorded_by, attendance_sessions!inner(session_date)').gte('attendance_sessions.session_date', `${year}-01-01`).lte('attendance_sessions.session_date', `${year}-12-31`).order('id').range(from, from + 999);
        if (error) throw error; records.push(...(data ?? [])); if (!data || data.length < 1000) break;
      }
      const book = await createYearWorkbook(year, youth, sessions, records);
      const bytes = await book.xlsx.writeBuffer();
      const blob = new Blob([new Uint8Array(bytes)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = `خدمة-ثانوي-${year}.xlsx`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 10000);
      toast.success('تم تصدير بيانات السنة');
    } catch (e) { toast.error(e instanceof Error ? e.message : 'تعذر التصدير'); } finally { setBusy(false); }
  }
  return <div className="flex flex-wrap items-center gap-2 border-y py-3"><Input aria-label="سنة التصدير" type="number" min={1900} max={2100} value={year} onChange={(e) => setYear(Number(e.target.value))} className="w-24" dir="ltr" /><Button variant="outline" disabled={busy} onClick={download} className="flex-1">{busy ? <LoaderCircle className="animate-spin" /> : <Download />}تصدير السنة Excel</Button></div>;
}