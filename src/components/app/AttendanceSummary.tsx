import { PctBadge } from './PctBadge';
import { attendancePctByKind, monthStart, todayISO, yearStart, type RecordLite, type SessionLite } from '@/lib/attendance';

export function AttendanceSummary({ youth, sessions, records }: {
  youth: { id: string; created_at: string };
  sessions: (SessionLite & { attendance_kind: string })[];
  records: RecordLite[];
}) {
  const today = todayISO();
  return <div className="grid gap-3 sm:grid-cols-2">
    {(['meeting', 'mass'] as const).map((kind) => <div key={kind} className="space-y-2">
      <p className="text-sm font-bold">{kind === 'mass' ? 'حضور القداس' : 'حضور الاجتماع/اليوم'}</p>
      <div className="flex flex-wrap gap-2">
        <PctBadge pct={attendancePctByKind(youth, sessions, records, monthStart(), today, kind)} label="الشهر" />
        <PctBadge pct={attendancePctByKind(youth, sessions, records, yearStart(), today, kind)} label="السنة" />
      </div>
    </div>)}
  </div>;
}