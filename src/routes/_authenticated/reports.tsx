import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AttendanceHistory, AttendanceSummary } from "@/components/app/AttendanceSummary";
import { SearchBox, matchesSearch } from "@/components/app/SearchBox";
import { PagedList } from "@/components/app/PagedList";
import { YearExport } from "@/components/app/YearExport";
import { Button } from "@/components/ui/button";
import { canViewStage, gradeLabelForSector, SECTOR_LABEL, SECTORS, type AttendanceKind, type SectorKey } from "@/lib/ministry";
import { servantsQuery, staffYearRecordsQuery, useMe, useYouth, yearRecordsQuery, yearSessionsQuery } from "@/lib/queries";
import { indexAttendanceRecords, attendanceStats, formatStats, GRADES, monthStart, todayISO, yearStart, type Grade } from "@/lib/attendance";

export const Route = createFileRoute("/_authenticated/reports")({
  head: () => ({
    meta: [
      { title: "التقارير — خدمة إعدادي وثانوي" },
      { name: "description", content: "نسب وعدد أيام حضور القداس والاجتماع لكل مرحلة" },
      { property: "og:title", content: "التقارير — خدمة إعدادي وثانوي" },
      { property: "og:description", content: "نسب وعدد أيام حضور القداس والاجتماع لكل مرحلة" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ReportsPage,
});

function avg(nums: (number | null)[]) {
  const v = nums.filter((n): n is number => n !== null);
  return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null;
}

function ReportsPage() {
  const { data: me } = useMe();
  const { data: youth = [] } = useYouth();
  const { data: sessions = [] } = useQuery(yearSessionsQuery);
  const { data: records = [] } = useQuery(yearRecordsQuery);
  const today = todayISO();
  const [kind, setKind] = useState<AttendanceKind>("meeting");
  const [sectorFilter, setSectorFilter] = useState<SectorKey | "all">("all");
  const [stage, setStage] = useState<Grade | "all" | "staff">("all");
  const hasFullAccess = !!me?.hasFullAccess;
  const isSectorLead = !!me?.isSectorLead && !!me.sector;
  const canFilterStages = hasFullAccess || isSectorLead;
  const [q, setQ] = useState("");

  const effectiveSector: SectorKey | "all" = hasFullAccess
    ? sectorFilter
    : isSectorLead && me?.sector
      ? me.sector
      : "all";

  const byPerson = useMemo(() => indexAttendanceRecords(records), [records]);

  const rows = useMemo(
    () =>
      youth
        .filter((y) => {
          if (!me) return false;
          if (hasFullAccess) return effectiveSector === "all" || y.sector === effectiveSector;
          if (isSectorLead && me.sector) {
            const sectorMatch = y.sector === me.sector;
            const stageMatch = !me.stage || me.stage === "all" || y.grade === me.stage;
            return sectorMatch && stageMatch;
          }
          return canViewStage(me, y.grade);
        })
        .filter((y) => matchesSearch(q, y.full_name, y.phone))
        .map((y) => ({
          y,
          month: attendanceStats(y, sessions, byPerson.get(y.id) ?? [], monthStart(), today, kind),
          year: attendanceStats(y, sessions, byPerson.get(y.id) ?? [], yearStart(), today, kind),
        }))
        .sort((a, b) => (a.month.pct ?? 101) - (b.month.pct ?? 101)),
    [youth, sessions, byPerson, me, hasFullAccess, isSectorLead, effectiveSector, today, kind, q],
  );

  const visibleGrades = GRADES.filter((g) => {
    if (canFilterStages) return stage === "all" || stage === g;
    return me?.stage === g;
  });

  const activeSectorForLabels = effectiveSector === "all" ? null : effectiveSector;

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-black">نسب الحضور</h1>
      {!canFilterStages && (
        <p className="text-sm text-muted-foreground">
          {me?.stage
            ? `بيانات ${gradeLabelForSector(me.stage as Grade, me.sector)} فقط`
            : "لم يحدد أمين الخدمة مرحلتك بعد"}
        </p>
      )}
      {isSectorLead && !hasFullAccess && me?.sector && (
        <p className="text-sm text-muted-foreground">بيانات {SECTOR_LABEL[me.sector]}</p>
      )}
      <div className="grid grid-cols-2 gap-2">
        <Button variant={kind === "meeting" ? "default" : "outline"} aria-pressed={kind === "meeting"} onClick={() => setKind("meeting")}>
          حضور اجتماع/يوم
        </Button>
        <Button variant={kind === "mass" ? "default" : "outline"} aria-pressed={kind === "mass"} onClick={() => setKind("mass")}>
          حضور قداس
        </Button>
      </div>

      {hasFullAccess && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="فلترة القطاع">
          {(["all", ...SECTORS] as const).map((s) => (
            <Button
              key={s}
              size="sm"
              variant={sectorFilter === s ? "default" : "outline"}
              aria-pressed={sectorFilter === s}
              onClick={() => setSectorFilter(s)}
            >
              {s === "all" ? "كل القطاعات" : SECTOR_LABEL[s]}
            </Button>
          ))}
        </div>
      )}

      {canFilterStages && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="فلترة المرحلة">
          {(["all", ...GRADES, ...(hasFullAccess ? (["staff"] as const) : [])] as const).map((g) => (
            <Button
              key={g}
              size="sm"
              variant={stage === g ? "default" : "outline"}
              aria-pressed={stage === g}
              onClick={() => setStage(g)}
            >
              {g === "all"
                ? "كل المراحل"
                : g === "staff"
                  ? "الخدام"
                  : gradeLabelForSector(g, activeSectorForLabels)}
            </Button>
          ))}
        </div>
      )}

      <SearchBox value={q} onChange={setQ} />
      {hasFullAccess && <YearExport />}
      <div className="flex gap-3 text-xs text-muted-foreground">
        <span>🟢 ٨٠٪ فأكثر</span>
        <span>🟡 ٥٠–٧٩٪</span>
        <span>🔴 أقل من ٥٠٪</span>
      </div>

      {stage === "staff" && hasFullAccess ? (
        <StaffSection kind={kind} q={q} />
      ) : (
        visibleGrades.map((g) => {
          const list = rows.filter((r) => r.y.grade === g);
          const m = avg(list.map((r) => r.month.pct));
          const yr = avg(list.map((r) => r.year.pct));
          const gradeTitle = gradeLabelForSector(g, activeSectorForLabels);
          return (
            <section key={g} aria-label={gradeTitle} className="space-y-2 rounded-3xl border p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-black">
                  {gradeTitle} <span className="text-sm font-normal text-muted-foreground">({list.length})</span>
                </h2>
                <p className="text-xs tabular-nums text-muted-foreground">
                  متوسط الشهر {m ?? "—"}% • السنة {yr ?? "—"}%
                </p>
              </div>
              <PagedList key={`${g}:${effectiveSector}:${q}`} items={list}>
                {({ y, year }) => (
                  <li key={y.id} className="space-y-3 rounded-2xl bg-card p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <Link to="/youth/$id" params={{ id: y.id }} className="font-bold text-primary">
                          {y.full_name}
                        </Link>
                        {hasFullAccess && y.sector && (
                          <p className="text-xs text-muted-foreground">
                            {SECTOR_LABEL[y.sector]} • {gradeLabelForSector(y.grade, y.sector)}
                          </p>
                        )}
                      </div>
                      <span className="text-xs tabular-nums text-muted-foreground">{formatStats(year)}</span>
                    </div>
                    <AttendanceSummary youth={y} sessions={sessions} records={byPerson.get(y.id) ?? []} />
                  </li>
                )}
              </PagedList>
              {list.length === 0 && (
                <p className="py-4 text-center text-sm text-muted-foreground">لا يوجد مخدومين في هذه المرحلة</p>
              )}
            </section>
          );
        })
      )}
      {!canFilterStages && !me?.stage && (
        <p className="py-8 text-center text-muted-foreground">مفيش بيانات لسه</p>
      )}
    </div>
  );
}

function StaffSection({ kind, q }: { kind: AttendanceKind; q: string }) {
  const { data: all = [] } = useQuery(servantsQuery);
  const staff = all.filter((s) => matchesSearch(q, s.full_name, s.email));
  const { data: sessions = [] } = useQuery(yearSessionsQuery);
  const { data: records = [] } = useQuery(staffYearRecordsQuery);
  const [open, setOpen] = useState<string | null>(null);
  return (
    <section aria-label="الخدام" className="space-y-2 rounded-3xl border p-3">
      <h2 className="text-lg font-black">
        حضور الخدام <span className="text-sm font-normal text-muted-foreground">({staff.length})</span>
      </h2>
      <ul className="space-y-2">
        {staff.map((s) => {
          const year = attendanceStats(s, sessions, records, yearStart(), todayISO(), kind);
          const sectorKey = (s as { sector?: SectorKey | null }).sector ?? null;
          return (
            <li key={s.id} className="space-y-3 rounded-2xl bg-card p-3">
              <Button
                variant="ghost"
                className="h-auto w-full items-start justify-between gap-2 whitespace-normal text-start"
                aria-expanded={open === s.id}
                onClick={() => setOpen(open === s.id ? null : s.id)}
              >
                <span>
                  <span className="block font-bold">{s.full_name || s.email}</span>
                  <span className="text-xs text-muted-foreground">
                    {sectorKey ? `${SECTOR_LABEL[sectorKey]} • ` : ""}
                    {s.stage && s.stage !== "all" ? gradeLabelForSector(s.stage as Grade, sectorKey) : "بدون مرحلة"}
                  </span>
                </span>
                <span className="text-xs tabular-nums text-muted-foreground">{formatStats(year)}</span>
              </Button>
              <Link to="/staff/$id" params={{ id: s.id }} className="inline-block text-sm text-primary">
                فتح ملف الخادم
              </Link>
              {open === s.id && (
                <>
                  <AttendanceSummary youth={s} sessions={sessions} records={records} />
                  <AttendanceHistory person={s} sessions={sessions} records={records} />
                </>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
