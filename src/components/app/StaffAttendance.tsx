import { useState } from 'react';
import { SearchBox, matchesSearch } from './SearchBox';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { SessionBanner } from './SessionBanner';
import { servantsQuery, useMe, useTodaySession } from '@/lib/queries';
import { canManageSession } from '@/lib/ministry';
import { GRADE_LABEL, type Grade } from '@/lib/attendance';

export function StaffAttendance() {
  const { data: me } = useMe();
  return canManageSession(me) ? <AdminStaffAttendance /> : null;
}
function AdminStaffAttendance() {
  const { data: me } = useMe();
  const { data: session } = useTodaySession();
  const { data: servants = [] } = useQuery(servantsQuery);
  const qc = useQueryClient();
  const [q, setQ] = useState('');
  const { data: records = [], error: recordsError, isPending: loadingRecords } = useQuery({ queryKey: ['staff-attendance', session?.id], enabled: !!session?.id,
    queryFn: async () => {
      if (!session) return [];
      const all = [];
      for (let from = 0; ; from += 1000) {
        const { data, error } = await supabase.from('staff_attendance_records').select('*').eq('session_id', session.id).order('id').range(from, from + 999);
        if (error) throw error; all.push(...(data ?? [])); if (!data || data.length < 1000) break;
      }
      return all;
    } });
  const save = useMutation({ mutationFn: async ({ staffId, status }: { staffId: string; status: 'present' | 'absent' | 'excused' }) => {
    if (!session?.is_open || !me?.isAdmin) throw new Error('يجب فتح اليوم أولاً');
    const { error } = await supabase.from('staff_attendance_records').upsert({ session_id: session.id, staff_id: staffId, status, recorded_by: me.id, recorded_at: new Date().toISOString() }, { onConflict: 'session_id,staff_id' });
    if (error) throw error;
  }, onSuccess: () => { qc.invalidateQueries({ queryKey: ['staff-attendance'] }); toast.success('تم حفظ حضور الخادم'); }, onError: (e: Error) => toast.error(e.message) });
  const present = records.filter((r) => r.status === 'present').length;
  const excused = records.filter((r) => r.status === 'excused').length;
  return <div className="space-y-3"><SessionBanner />
    <p className="text-sm text-muted-foreground">حاضر: {session ? present : "—"} • غائب: {session ? servants.length - present - excused : "—"} • معتذر: {session ? excused : "—"}</p>
    {recordsError && <p role="alert" className="text-sm text-destructive">تعذر تحميل سجلات حضور الخدام</p>}
    <SearchBox value={q} onChange={setQ} placeholder="ابحث باسم الخادم…" />
    {servants.filter((s) => matchesSearch(q, s.full_name, s.email)).map((s) => { const status = records.find((r) => r.staff_id === s.id)?.status ?? 'absent'; return <div key={s.id} className="space-y-3 rounded-lg bg-card p-3">
      <div><p className="font-bold">{s.full_name}</p><p className="text-xs text-muted-foreground">{s.stage ? GRADE_LABEL[s.stage as Grade] : 'المرحلة غير محددة'}</p></div>
      <div className="grid grid-cols-3 gap-2">{(['present', 'absent', 'excused'] as const).map((value) => <Button key={value} size="sm" variant={status === value ? 'default' : 'outline'} disabled={!session?.is_open || save.isPending || loadingRecords || !!recordsError} aria-pressed={status === value} onClick={() => save.mutate({ staffId: s.id, status: value })}>{value === 'present' ? 'حاضر' : value === 'absent' ? 'غائب' : 'معتذر'}</Button>)}</div>
    </div>; })}
  </div>;
}