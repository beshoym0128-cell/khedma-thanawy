import { memo } from 'react';
import { PctBadge } from './PctBadge';
import { attendanceHistory, attendanceStats, formatStats, monthStart, todayISO, yearStart, type DayStatus, type RecordLite, type SessionLite } from '@/lib/attendance';

type Sessions = (SessionLite & { attendance_kind: string })[];

export const AttendanceSummary = memo(function AttendanceSummary({ youth, sessions, records }: { youth: { id: string; created_at: string }; sessions: Sessions; records: RecordLite[] }) {
  const today = todayISO();
  return <div className="grid gap-3 sm:grid-cols-2">
    {(['meeting', 'mass'] as const).map((kind) => {
      const month = attendanceStats(youth, sessions, records, monthStart(), today, kind);
      const year = attendanceStats(youth, sessions, records, yearStart(), today, kind);
      return <div key={kind} className="space-y-2">
        <p className="text-sm font-bold">{kind === 'mass' ? 'حضور القداس' : 'حضور الاجتماع/اليوم'}</p>
        <div className="flex flex-wrap gap-2">
          <PctBadge pct={month.pct} label={`الشهر: ${month.present} جمع`} /><PctBadge pct={year.pct} label={`السنة: ${year.present} جمع`} />
        </div>
        <p className="text-xs text-muted-foreground tabular-nums">السنة: {formatStats(year)} من {year.total}</p>
      </div>;
    })}
  </div>;
});

const mark = (s: DayStatus) => s === 'present' ? '✅ حاضر' : s === 'excused' ? '🟡 معتذر' : s === 'absent' ? '❌ غائب' : '—';

export function AttendanceHistory({ person, sessions, records }: { person: { id: string; created_at: string }; sessions: Sessions; records: RecordLite[] }) {
  const days = attendanceHistory(person, sessions, records, todayISO());
  return <div className="space-y-2">
    <p className="font-bold">سجل أيام الجمعة</p>
    {days.length === 0 ? <p className="text-sm text-muted-foreground">لا توجد أيام مسجلة بعد</p> :
      <div className="overflow-hidden rounded-xl border"><table className="w-full text-sm">
        <thead className="bg-muted text-xs"><tr><th className="p-2 text-start">التاريخ</th><th className="p-2 text-start">القداس</th><th className="p-2 text-start">الاجتماع</th></tr></thead>
        <tbody>{days.map((d) => <tr key={d.date} className="border-t">
          <td className="p-2 tabular-nums">{new Date(`${d.date}T12:00:00`).toLocaleDateString('ar-EG')}</td><td className="p-2">{mark(d.mass)}</td><td className="p-2">{mark(d.meeting)}</td>
        </tr>)}</tbody>
      </table></div>}
  </div>;
}
