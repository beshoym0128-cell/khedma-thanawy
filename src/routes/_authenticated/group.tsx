import { SearchBox, matchesSearch } from "@/components/app/SearchBox";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { MessageCircle, Phone, ChevronLeft, Plus } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { StatusChip } from "@/components/app/StatusChip";
import { servantsQuery, sessionRecordsQuery, useMe, useSetAttendance, useTodaySession, useYouth, type YouthRow } from "@/lib/queries";
import { usePersistedState } from "@/lib/usePersistedState";
import { GRADES, waNumber, type Grade } from "@/lib/attendance";
import { SECTORS, SECTOR_LABEL, canViewStaff, canViewYouth, gradeLabelForSector, type SectorKey } from "@/lib/ministry";
import { cn } from "@/lib/utils";
import { DeleteYouth } from "@/components/app/DeleteYouth";
import { YouthAvatar } from "@/components/app/YouthAvatar";
import { PagedList } from "@/components/app/PagedList";
import { EditYouth } from "@/components/app/EditYouth";
import { YouthFields } from "@/components/app/YouthFields";
import { youthForm, youthUpdate, type YouthForm } from "@/lib/editing";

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
  const [filter, setFilter] = usePersistedState<Filter>("sanad.group.filter", "all");
  const [sectorFilter, setSectorFilter] = usePersistedState<SectorKey | "all">("sanad.group.sector", "all");
  const [grade, setGrade] = usePersistedState<Grade | "all">("sanad.group.grade", "all");
  const [q, setQ] = usePersistedState("sanad.group.q", "");

  const effectiveSector: SectorKey | "all" = me?.hasFullAccess
    ? sectorFilter
    : me?.sector ?? "all";

  const mine = youth
    .filter((y) => canViewYouth(me, y))
    .filter((y) => effectiveSector === "all" || y.sector === effectiveSector)
    .filter((y) => grade === "all" || y.grade === grade)
    .filter((y) => matchesSearch(q, y.full_name, y.phone, y.parent_phone));

  const byYouth = useMemo(() => new Map(records.map((r) => [r.youth_id, r.status])), [records]);
  const statusOf = (id: string) => (byYouth.get(id) ?? "absent") as "present" | "absent" | "excused";
  const counts = {
    all: mine.length,
    present: mine.filter((y) => statusOf(y.id) === "present").length,
    absent: 0,
  };
  counts.absent = counts.all - counts.present;
  const list = mine.filter((y) =>
    filter === "all" ? true : filter === "present" ? statusOf(y.id) === "present" : statusOf(y.id) !== "present",
  );

  const tabs: [Filter, string][] = [
    ["all", "الكل"],
    ["present", "حاضر اليوم"],
    ["absent", "غائب اليوم"],
  ];
  const canFilterGrades = !!me?.hasFullAccess || (!!me?.isAdmin && (!me.stage || me.stage === "all"));
  const showMeta = !!me?.hasFullAccess || !!me?.isAdmin;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-black">
          {me?.hasFullAccess
            ? "كل المخدومين"
            : me?.isAdmin && me.sector
              ? `مخدومي ${SECTOR_LABEL[me.sector]}`
              : "مجموعتي"}
        </h1>
        {me && (
          <AddGroupYouth
            me={me}
            defaultSector={effectiveSector === "all" ? (me.sector ?? "sec_boys") : effectiveSector}
            defaultGrade={grade !== "all" ? grade : me.stage && me.stage !== "all" ? (me.stage as Grade) : "1st"}
            onAdded={() => {
              setFilter("all");
              setQ("");
            }}
          />
        )}
      </div>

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

      {canFilterGrades && (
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
                      {showMeta && y.servant ? ` • ${y.servant.full_name}` : ""}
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

function AddGroupYouth({
  me,
  defaultSector,
  defaultGrade,
  onAdded,
}: {
  me: NonNullable<ReturnType<typeof useMe>["data"]>;
  defaultSector: SectorKey;
  defaultGrade: Grade;
  onAdded: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const qc = useQueryClient();
  // قائمة الخادم المسؤول: لأمين الخدمة والمبرمج بس (وبصلاحيات العرض بتاعتهم)
  const { data: allServants = [] } = useQuery({ ...servantsQuery, enabled: !!me.isAdmin });
  const assignableServants = allServants.filter((s) => canViewStaff(me, s as never));

  const canChangeSector = !!me.hasFullAccess;
  const canChangeGrade = !!me.hasFullAccess || !!me.isAdmin || !me.stage || me.stage === "all";

  const emptyRow = (): YouthRow => ({
    id: "",
    full_name: "",
    phone: null,
    parent_phone: null,
    grade: defaultGrade,
    sector: defaultSector,
    servant_id: me.isAdmin ? null : me.id,
    birth_date: null,
    notes: null,
    qr_code_value: "",
    created_at: "",
    servant: null,
  });

  const [f, setF] = useState<YouthForm>(() => youthForm(emptyRow()));

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!f.full_name.trim()) {
      toast.error("اكتب اسم المخدوم الأول");
      return;
    }
    setBusy(true);
    try {
      const id = crypto.randomUUID();
      const base = emptyRow();
      const payload = youthUpdate(f, { ...base, id }, canChangeGrade, canChangeSector);
      const servantId = me.isAdmin ? (payload.servant_id ?? null) : me.id;
      const sectorVal = canChangeSector ? payload.sector : (me.sector ?? defaultSector);

      const newRow: YouthRow = {
        ...base,
        id,
        ...payload,
        sector: sectorVal,
        servant_id: servantId,
        servant: servantId
          ? { full_name: (servantId === me.id ? me.full_name : assignableServants.find((s) => s.id === servantId)?.full_name) || "" }
          : null,
      };

      const { error } = await supabase.from("youth").insert({
        id,
        ...payload,
        sector: sectorVal,
        servant_id: servantId,
      } as never);
      if (error) throw error;

      qc.setQueryData<YouthRow[]>(["youth"], (prev = []) => {
        const next = prev.filter((item) => item.id !== id);
        next.push(newRow);
        return next.sort((a, b) => a.full_name.localeCompare(b.full_name, "ar") || a.id.localeCompare(b.id));
      });

      toast.success("تمت إضافة المخدوم لمجموعتك");
      onAdded();
      setOpen(false);

      await Promise.all([
        qc.invalidateQueries({ queryKey: ["youth"] }),
        qc.invalidateQueries({ queryKey: ["follow-up"] }),
      ]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "تعذرت الإضافة");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(val) => {
        if (!busy) {
          if (val) setF(youthForm(emptyRow()));
          setOpen(val);
        }
      }}
    >
      <DialogTrigger asChild>
        <Button size="sm" variant="hero">
          <Plus className="size-4" />
          إضافة مخدوم
        </Button>
      </DialogTrigger>
      <DialogContent dir="rtl" className="max-h-[90dvh] overflow-y-auto sm:max-w-lg" aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>إضافة مخدوم جديد</DialogTitle>
        </DialogHeader>
        <form onSubmit={save} className="space-y-3">
          <fieldset disabled={busy}>
            <YouthFields
              form={f}
              onChange={setF}
              servants={assignableServants}
              fullAccess={!!me.hasFullAccess || !!me.isAdmin}
              canChangeSector={canChangeSector}
              canChangeGrade={canChangeGrade}
            />
          </fieldset>
          <Button type="submit" variant="hero" disabled={busy} className="w-full">
            حفظ
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
