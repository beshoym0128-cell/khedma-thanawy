import { SearchBox, matchesSearch } from "@/components/app/SearchBox";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { MessageCircle, Phone, ChevronLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusChip } from "@/components/app/StatusChip";
import { SessionBanner } from "@/components/app/SessionBanner";
import { sessionRecordsQuery, useMe, useSetAttendance, useTodaySession, useYouth } from "@/lib/queries";
import { GRADES, waNumber, type Grade } from "@/lib/attendance";
import { SECTORS, SECTOR_LABEL, canViewStage, gradeLabelForSector, type SectorKey } from "@/lib/ministry";
import { cn } from "@/lib/utils";
import { DeleteYouth } from "@/components/app/DeleteYouth";
import { YouthAvatar } from "@/components/app/YouthAvatar";
import { PagedList } from "@/components/app/PagedList";
import { EditYouth } from "@/components/app/EditYouth";

export const Route = createFileRoute("/_authenticated/group")({
  head: () => ({
    meta: [
      { title: "مجموعتي — خدمة إعدادي وثانوي" },
      { name: "description", content: "متابعة الحضور والافتقاد الفوري" },
      { property: "og:title", content: "مجموعتي — خدمة إعدادي وثانوي" },
      { property: "og:description", content: "متابعة الحضور وتعديل بيانات مخدومين المجموعة" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: GroupPage,
});

type Filter = "all" | "present" | "absent";

function GroupPage() {
  const { data: me } = useMe();
  const { data: youth = [] } = useYouth();
  const { data: session } = useTodaySession();
  const { data: records = [] } = useQuery(sessionRecordsQuery(session?.id));
  const set = useSetAttendance(session?.id);
  const [filter, setFilter] = useState<Filter>("all");
  const [sectorFilter, setSectorFilter] = useState<SectorKey | "all">("all");
  const [grade, setGrade] = useState<Grade | "all">("all");
  const [q, setQ] = useState("");

  const effectiveSector: SectorKey | "all" = me?.hasFullAccess
    ? sectorFilter
    : me?.isSectorLead && me.sector
      ? me.sector
      : "all";

  const mine = youth
    .filter((y) => {
      if (!me) return false;
      if (me.hasFullAccess) return true;
      if (me.isSectorLead && me.sector) {
        const sectorMatch = y.sector === me.sector;
        const stageMatch = !me.stage || me.stage === "all" || y.grade === me.stage;
        return sectorMatch && stageMatch;
      }
      return canViewStage(me, y.grade);
    })
    .filter((y) => effectiveSector === "all" || y.sector === effectiveSector)
    .filter((y) => grade === "all" || y.grade === grade)
    .filter((y) => matchesSearch(q, y.full_name, y.phone, y.parent_phone));

  const byYouth = useMemo(() => new Map(records.map((r) => [r.youth_id, r.status])), [records]);
  const statusOf = (id: string) => (byYouth.get(id) ?? "absent") as "present" | "absent" | "excused";
  const counts = { all: mine.length, present: mine.filter((y) => statusOf(y.id) === "present").length, absent: 0 };
  counts.absent = counts.all - counts.present;
  const list = mine.filter((y) => filter === "all" || (filter === "present" ? statusOf(y.id) === "present" : statusOf(y.id) !== "present"));

  const tabs: [Filter, string][] = [["all", "الكل"], ["present", "حاضر اليوم"], ["absent", "غائب اليوم"]];
  const canFilterAll = !!me?.hasFullAccess || !!me?.isSectorLead;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-black">
        {me?.hasFullAccess ? "كل المخدومين" : me?.isSectorLead && me.sector ? `مخدومي ${SECTOR_LABEL[me.sector]}` : "مجموعتي"}
      </h1>
      <SessionBanner />
      <SearchBox value={q} onChange={setQ} />

      {me?.hasFullAccess && (
        <div className="flex gap-2 overflow-x-auto">
          {(["all", ...SECTORS] as const).map((s) => (
            <Button
              variant="ghost"
              key={s}
              onClick={() => setSectorFilter(s)}
              className={cn(
                "shrink-0 rounded-full px-3 py-1.5 text-sm",
                sectorFilter === s ? "bg-primary text-primary-foreground" : "bg-card text-muted-foreground",
              )}
            >
              {s === "all" ? "كل القطاعات" : SECTOR_LABEL[s]}
            </Button>
          ))}
        </div>
      )}

      {canFilterAll && (
        <div className="flex gap-2 overflow-x-auto">
          {(["all", ...GRADES] as const).map((g) => (
            <Button
              variant="ghost"
              key={g}
              onClick={() => setGrade(g)}
              className={cn(
                "shrink-0 rounded-full px-3 py-1.5 text-sm",
                grade === g ? "bg-accent text-accent-foreground" : "bg-card text-muted-foreground",
              )}
            >
              {g === "all" ? "كل السنين" : gradeLabelForSector(g, effectiveSector === "all" ? null : effectiveSector)}
            </Button>
          ))}
        </div>
      )}

      <div className="grid grid-cols-3 gap-1 rounded-2xl bg-card p-1">
        {tabs.map(([k, l]) => (
          <Button
            variant="ghost"
            key={k}
            onClick={() => setFilter(k)}
            className={cn(
              "rounded-xl py-2 text-sm font-semibold transition-colors",
              filter === k ? "bg-primary text-primary-foreground" : "text-muted-foreground",
            )}
          >
            {l} <span className="tabular-nums opacity-70">({counts[k]})</span>
          </Button>
        ))}
      </div>

      <PagedList key={`${q}:${effectiveSector}:${grade}:${filter}`} items={list}>
        {(y) => {
          const st = session ? statusOf(y.id) : null;
          const phone = y.phone || y.parent_phone;
          const msg = encodeURIComponent(
            `سلام ونعمة يا ${y.full_name.split(" ")[0]} 🙏 وحشتنا النهارده في ${session?.title ?? "الاجتماع"}، طمنا عليك؟`,
          );
          const stageName = gradeLabelForSector(y.grade, y.sector);
          const sectorName = y.sector ? SECTOR_LABEL[y.sector] : null;
          return (
            <li key={y.id} className="rounded-2xl bg-card p-3">
              <div className="flex items-center gap-3">
                <Link to="/youth/$id" params={{ id: y.id }} className="flex min-w-0 flex-1 items-center gap-3">
                  <YouthAvatar youth={y} />
                  <div className="min-w-0 flex-1">
                    <p className="break-words font-bold">{y.full_name}</p>
                    <p className="text-xs text-muted-foreground">
                      {stageName}
                      {me?.hasFullAccess && sectorName ? ` • ${sectorName}` : ""}
                      {canFilterAll && y.servant ? ` • ${y.servant.full_name}` : ""}
                    </p>
                  </div>
                </Link>
                {st && <StatusChip status={st} />}
                <ChevronLeft className="size-4 text-muted-foreground" />
              </div>
              <div className="mt-3 flex flex-wrap justify-end gap-2">
                <EditYouth youth={y} />
                <DeleteYouth youth={y} />
              </div>
              {st && st !== "present" && (
                <div className="mt-3 flex gap-2">
                  {phone ? (
                    <>
                      <Button asChild size="sm" variant="secondary" className="flex-1">
                        <a href={`tel:${phone}`}>
                          <Phone className="size-4" /> اتصال
                        </a>
                      </Button>
                      <Button asChild size="sm" variant="whatsapp" className="flex-1">
                        <a href={`https://wa.me/${waNumber(phone)}?text=${msg}`} target="_blank" rel="noreferrer">
                          <MessageCircle className="size-4" /> واتساب
                        </a>
                      </Button>
                    </>
                  ) : (
                    <p className="flex-1 text-xs text-muted-foreground">مفيش رقم مسجل</p>
                  )}
                  {st === "absent" ? (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={!session?.is_open || set.isPending}
                      onClick={() => set.mutate({ youthId: y.id, status: "excused" })}
                    >
                      معتذر
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={!session?.is_open || set.isPending}
                      onClick={() => set.mutate({ youthId: y.id, status: null })}
                    >
                      إلغاء العذر
                    </Button>
                  )}
                </div>
              )}
            </li>
          );
        }}
      </PagedList>
      {list.length === 0 && <p className="py-8 text-center text-muted-foreground">مفيش حد هنا</p>}
    </div>
  );
}
