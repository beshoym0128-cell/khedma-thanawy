import { useState } from 'react';
import { SearchBox, matchesSearch } from './SearchBox';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { SessionBanner } from './SessionBanner';
import { servantsQuery, useMe, useTodaySession } from '@/lib/queries';
import { canManageSession, canViewStaff, gradeLabelForSector, SECTOR_LABEL, type SectorKey } from '@/lib/ministry';
import { type Grade } from '@/lib/attendance';

export type ManageSectorScope = SectorKey | 'all' | 'unassigned';

export function StaffAttendance({ sectorScope = 'all' }: { sectorScope?: ManageSectorScope }) {
  const { data: me } = useMe();
  return canManageSession(me) ? <AdminStaffAttendance sectorScope={sectorScope} /> : null;
}
function AdminStaffAttendance({ sectorScope }: { sectorScope: ManageSectorScope }) {
  const { data: me } = useMe();
  const { data: session } = useTodaySession();
  const { data: servants = [] } = useQuery(servantsQuery);
  const qc = useQueryClient();
  const [q, setQ] = useState('');
  const visibleServants = servants
    .filter((s) => canViewStaff(me, s))
    .filter((s) =>
      sectorScope === 'all' ? true : sectorScope === 'unassigned' ? !s.sector : s.sector === sectorScope,
    );
  const visibleIds = new Set(visibleServants.map((s) => s.id));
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
  const scopedRecords = records.filter((r) => visibleIds.has(r.staff_id));
  const present = scopedRecords.filter((r) => r.status === 'present').length;
  const excused = scopedRecords.filter((r) => r.status === 'excused').length;
  return <div className="space-y-3"><SessionBanner />
    <p className="text-sm text-muted-foreground">حاضر: {session ? present : "—"} • غائب: {session ? visibleServants.length - present - excused : "—"} • معتذر: {session ? excused : "—"}</p>
    {recordsError && <p role="alert" className="text-sm text-destructive">تعذر تحميل سجلات حضور الخدام</p>}
    <SearchBox value={q} onChange={setQ} placeholder="ابحث باسم الخادم…" />
    {visibleServants.filter((s) => matchesSearch(q, s.full_name, s.email)).map((s) => { const status = scopedRecords.find((r) => r.staff_id === s.id)?.status ?? 'absent'; return <div key={s.id} className="space-y-3 rounded-lg bg-card p-3">
      <div><p className="font-bold">{s.full_name}</p><p className="text-xs text-muted-foreground">{[s.sector ? SECTOR_LABEL[s.sector] : null, s.stage && s.stage !== 'all' ? gradeLabelForSector(s.stage as Grade, s.sector) : 'المرحلة غير محددة'].filter(Boolean).join(' • ')}</p></div>
      <div className="grid grid-cols-3 gap-2">{(['present', 'absent', 'excused'] as const).map((value) => <Button key={value} size="sm" variant={status === value ? 'default' : 'outline'} disabled={!session?.is_open || save.isPending || loadingRecords || !!recordsError} aria-pressed={status === value} onClick={() => save.mutate({ staffId: s.id, status: value })}>{value === 'present' ? 'حاضر' : value === 'absent' ? 'غائب' : 'معتذر'}</Button>)}</div>
    </div>; })}
  </div>;
}