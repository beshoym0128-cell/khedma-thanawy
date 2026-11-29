import { createFileRoute } from "@tanstack/react-router";
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { PctBadge } from "@/components/app/PctBadge";
import { useMe, useYouth, yearRecordsQuery, yearSessionsQuery } from "@/lib/queries";
import { attendancePct, GRADE_LABEL, GRADES, monthStart, todayISO, yearStart } from "@/lib/attendance";

export const Route = createFileRoute("/_authenticated/reports")({
  head: () => ({ meta: [{ title: "التقارير — خدمة ثانوي" }, { name: "description", content: "نسب الحضور الشهرية والسنوية" }, { property: "og:title", content: "التقارير — خدمة ثانوي" }, { property: "og:description", content: "نسب الحضور الشهرية والسنوية" }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: ReportsPage,
});

function avg(nums: (number | null)[]) {
  const v = nums.filter((n): n is number => n !== null);
  return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : 0;
}

function ReportsPage() {
  const { data: me } = useMe();
  const { data: youth = [] } = useYouth();
  const { data: sessions = [] } = useQuery(yearSessionsQuery);
  const { data: records = [] } = useQuery(yearRecordsQuery);
  const today = todayISO();

  const rows = useMemo(() => {
    const mine = me?.hasFullAccess ? youth : youth.filter((y) => y.servant_id === me?.id);
    return mine
      .map((y) => ({
        y,
        month: attendancePct(y, sessions, records, monthStart(), today),
        year: attendancePct(y, sessions, records, yearStart(), today),
      }))
      .sort((a, b) => (a.month ?? 101) - (b.month ?? 101));
  }, [youth, sessions, records, me, today]);

  const chart = GRADES.map((g) => ({
    name: GRADE_LABEL[g].replace(" ثانوي", ""),
    شهري: avg(rows.filter((r) => r.y.grade === g).map((r) => r.month)),
    سنوي: avg(rows.filter((r) => r.y.grade === g).map((r) => r.year)),
  }));

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-black">نسب الحضور</h1>
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-card p-4"><p className="text-xs text-muted-foreground">متوسط الشهر</p><p className="text-3xl font-black text-primary tabular-nums">{avg(rows.map((r) => r.month))}%</p></div>
        <div className="rounded-2xl bg-card p-4"><p className="text-xs text-muted-foreground">متوسط السنة</p><p className="text-3xl font-black text-accent tabular-nums">{avg(rows.map((r) => r.year))}%</p></div>
      </div>

      {me?.hasFullAccess && (
        <div className="rounded-2xl bg-card p-4">
          <p className="mb-3 font-bold">مقارنة السنين الدراسية</p>
          <div className="h-56" dir="ltr">
            <ResponsiveContainer>
              <BarChart data={chart}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="name" stroke="var(--muted-foreground)" fontSize={12} />
                <YAxis domain={[0, 100]} stroke="var(--muted-foreground)" fontSize={12} width={30} />
                <Tooltip contentStyle={{ background: "var(--popover)", border: "none", borderRadius: 12 }} />
                <Bar dataKey="شهري" fill="var(--chart-1)" radius={[6, 6, 0, 0]} />
                <Bar dataKey="سنوي" fill="var(--chart-2)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      <div className="flex gap-3 text-xs text-muted-foreground">
        <span>🟢 ٨٠٪ فأكثر</span><span>🟡 ٥٠–٧٩٪</span><span>🔴 أقل من ٥٠٪ — افتقاد عاجل</span>
      </div>
      <ul className="space-y-2">
        {rows.map(({ y, month, year }) => (
          <li key={y.id} className="flex items-center gap-3 rounded-2xl bg-card p-3">
            <div className="flex-1"><p className="font-bold">{y.full_name}</p><p className="text-xs text-muted-foreground">{GRADE_LABEL[y.grade]}</p></div>
            <div className="flex flex-col items-end gap-1"><PctBadge pct={month} label="الشهر" /><PctBadge pct={year} label="السنة" /></div>
          </li>
        ))}
        {rows.length === 0 && <p className="py-8 text-center text-muted-foreground">مفيش بيانات لسه</p>}
      </ul>
    </div>
  );
}
