import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Upload, ShieldCheck, ArrowRight, Users, UserCog, FolderKanban } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ROLE_LABEL, servantsQuery, useMe, useYouth, type YouthRow } from "@/lib/queries";
import { GRADES, type Grade } from "@/lib/attendance";
import { SECTORS, SECTOR_LABEL, canViewStaff, canViewYouth, gradeLabelForSector, type SectorKey } from "@/lib/ministry";
import { EditYouth } from "@/components/app/EditYouth";
import { EditStaff } from "@/components/app/EditStaff";
import { AddStaff } from "@/components/app/AddStaff";
import { DeleteYouth } from "@/components/app/DeleteYouth";
import { PagedList } from "@/components/app/PagedList";
import { YearExport } from "@/components/app/YearExport";
import { StaffAttendance, type ManageSectorScope } from "@/components/app/StaffAttendance";
import { YouthFields } from "@/components/app/YouthFields";
import { findDuplicateYouthName, youthForm, youthUpdate, type YouthForm } from "@/lib/editing";
import { SearchBox, matchesSearch } from "@/components/app/SearchBox";
import { YouthAvatar } from "@/components/app/YouthAvatar";

export const Route = createFileRoute("/_authenticated/manage")({
  validateSearch: (search: Record<string, unknown>): { sector?: ManageSectorScope } => {
    const raw = search["sector"];
    if (raw === "all" || raw === "unassigned" || (typeof raw === "string" && SECTORS.includes(raw as SectorKey))) {
      return { sector: raw as ManageSectorScope };
    }
    return {};
  },
  head: () => ({
    meta: [
      { title: "إدارة الخدمة — خدمة إعدادي وثانوي" },
      { name: "description", content: "إدارة المخدومين والخدام" },
      { property: "og:title", content: "إدارة الخدمة — خدمة إعدادي وثانوي" },
      { property: "og:description", content: "إدارة المخدومين والخدام وتعديل بياناتهم" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ManagePage,
});

const selectCls = "h-9 w-full rounded-md border border-input bg-background px-2 text-sm";

function isGeneralScopeRole(role: string | null | undefined) {
  return role === "sector_lead" || role === "developer";
}

function matchesSectorScope(
  itemSector: SectorKey | null | undefined,
  scope: ManageSectorScope,
  role?: string | null,
) {
  if (scope === "all") return true;
  if (scope === "unassigned") {
    if (isGeneralScopeRole(role)) return false;
    return !itemSector;
  }
  return itemSector === scope;
}

function scopeTitle(scope: ManageSectorScope) {
  if (scope === "all") return "كل القطاعات";
  if (scope === "unassigned") return "بدون قطاع محدد";
  return SECTOR_LABEL[scope];
}

function ManagePage() {
  const { data: me } = useMe();
  const { sector: selectedSector } = Route.useSearch();
  const navigate = Route.useNavigate();

  if (!me) return <p className="text-muted-foreground">جاري التحميل…</p>;
  const canManage = !!me.hasFullAccess || !!me.isAdmin;
  if (!canManage) return <p className="text-muted-foreground">الصفحة دي لأمين الخدمة أو أمين القطاع بس.</p>;

  if (me.hasFullAccess && !selectedSector) {
    return (
      <SectorHub
        onSelect={(sector) => {
          void navigate({ search: { sector } });
        }}
      />
    );
  }

  const activeScope: ManageSectorScope = me.hasFullAccess
    ? (selectedSector ?? "all")
    : (me.sector ?? "all");

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          {me.hasFullAccess && (
            <Button
              variant="ghost"
              size="sm"
              className="-ms-2 mb-1 text-muted-foreground"
              onClick={() => {
                void navigate({ search: {} });
              }}
            >
              <ArrowRight className="size-4" />
              رجوع للأقسام
            </Button>
          )}
          <h1 className="text-2xl font-black">
            {me.hasFullAccess || me.sector ? `إدارة ${scopeTitle(activeScope)}` : "إدارة الخدمة"}
          </h1>
        </div>
      </div>

      <YearExport />
      <Tabs defaultValue="youth">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="youth">المخدومين</TabsTrigger>
          <TabsTrigger value="servants">الخدام</TabsTrigger>
          <TabsTrigger value="staff-attendance">حضور الخدام</TabsTrigger>
        </TabsList>
        <TabsContent value="youth">
          <YouthAdmin sectorScope={activeScope} />
        </TabsContent>
        <TabsContent value="servants">
          <ServantsAdmin sectorScope={activeScope} />
        </TabsContent>
        <TabsContent value="staff-attendance">
          <StaffAttendance sectorScope={activeScope} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function SectorHub({ onSelect }: { onSelect: (scope: ManageSectorScope) => void }) {
  const { data: youth = [] } = useYouth();
  const { data: servants = [] } = useQuery(servantsQuery);

  const countFor = (scope: ManageSectorScope) => ({
    youth: youth.filter((y) => matchesSectorScope(y.sector, scope)).length,
    staff: servants.filter((s) => matchesSectorScope(s.sector, scope, s.role)).length,
  });

  const groups: { title: string; badge: string; sectors: SectorKey[] }[] = [
    { title: "قطاع إعدادي", badge: "المرحلة الإعدادية", sectors: ["prep_boys", "prep_girls"] },
    { title: "قطاع ثانوي", badge: "المرحلة الثانوية", sectors: ["sec_boys", "sec_girls"] },
  ];

  const unassigned = countFor("unassigned");

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-black">إدارة الخدمة</h1>
        <p className="text-sm text-muted-foreground">اختر القسم اللي حابب تدير مخدومينه وخدامه</p>
      </div>

      <YearExport />

      {unassigned.youth + unassigned.staff > 0 && (
        <button
          type="button"
          onClick={() => onSelect("unassigned")}
          className="flex w-full items-center justify-between gap-3 rounded-2xl border border-warning/40 bg-warning/10 p-4 text-start transition-colors hover:border-warning"
        >
          <div className="min-w-0">
            <p className="flex items-center gap-2 font-black text-warning">
              <UserCog className="size-4 shrink-0" />
              بيانات مسجلة بدون قطاع ({unassigned.youth} مخدوم • {unassigned.staff} خادم)
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              اضغط هنا لعرض الداتا القديمة ونقلها لقطاعها الصحيح
            </p>
          </div>
          <ArrowRight className="size-4 shrink-0 rotate-180 text-warning" />
        </button>
      )}

      {groups.map((group) => (
        <section key={group.title} className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-black">{group.title}</h2>
            <span className="text-xs text-muted-foreground">{group.badge}</span>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {group.sectors.map((sec) => {
              const counts = countFor(sec);
              const isBoys = sec.endsWith("boys");
              return (
                <button
                  key={sec}
                  type="button"
                  onClick={() => onSelect(sec)}
                  className="flex flex-col items-start gap-3 rounded-2xl border bg-card p-4 text-start transition-colors hover:border-primary/60 hover:bg-card/80"
                >
                  <span
                    className={`grid size-10 place-items-center rounded-xl ${
                      isBoys ? "bg-primary/15 text-primary" : "bg-accent/15 text-accent"
                    }`}
                  >
                    <Users className="size-5" />
                  </span>
                  <div className="w-full">
                    <p className="text-base font-black">{SECTOR_LABEL[sec]}</p>
                    <p className="mt-1 text-xs tabular-nums text-muted-foreground">
                      {counts.youth} مخدوم • {counts.staff} خادم
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      ))}

      <div className="space-y-2 border-t pt-4">
        <Button
          variant="secondary"
          className="h-auto w-full justify-between py-3"
          onClick={() => onSelect("all")}
        >
          <span className="flex items-center gap-2 font-bold">
            <FolderKanban className="size-4 text-primary" />
            عرض كل القطاعات معاً
          </span>
          <span className="text-xs tabular-nums text-muted-foreground">
            {youth.length} مخدوم • {servants.length} خادم
          </span>
        </Button>
      </div>
    </div>
  );
}

function YouthAdmin({ sectorScope }: { sectorScope: ManageSectorScope }) {
  const { data: me } = useMe();
  const { data: youth = [] } = useYouth();
  const { data: servants = [] } = useQuery(servantsQuery);
  const qc = useQueryClient();
  const refresh = async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ["youth"] }),
      qc.invalidateQueries({ queryKey: ["follow-up"] }),
    ]);
  };
  const [q, setQ] = useState("");
  const [sectorFilter, setSectorFilter] = useState<SectorKey | "all">("all");
  const [stage, setStage] = useState<Grade | "all">("all");
  const [bulkSector, setBulkSector] = useState<SectorKey>("sec_boys");
  const [movingBulk, setMovingBulk] = useState(false);

  const hasFullAccess = !!me?.hasFullAccess;
  const isFixedSector = sectorScope !== "all";
  const effectiveSector: SectorKey | "all" =
    sectorScope === "all"
      ? hasFullAccess
        ? sectorFilter
        : (me?.sector ?? "all")
      : sectorScope === "unassigned"
        ? "all"
        : sectorScope;

  const scopedYouth = youth
    .filter((y) => canViewYouth(me, y))
    .filter((y) => matchesSectorScope(y.sector, sectorScope));
  const assignableServants = servants.filter((s) =>
    canViewStaff(me, s) && (sectorScope === "all" || sectorScope === "unassigned" ? true : !s.sector || s.sector === sectorScope),
  );
  const canFilterGrades = hasFullAccess || !me?.stage || me.stage === "all";
  const defaultGrade: Grade = me?.stage && me.stage !== "all" ? (me.stage as Grade) : "1st";

  const shown = scopedYouth
    .filter((y) => sectorScope !== "all" || effectiveSector === "all" || y.sector === effectiveSector)
    .filter((y) => stage === "all" || y.grade === stage)
    .filter((y) => matchesSearch(q, y.full_name, y.phone, y.parent_phone, y.national_id));

  async function assign(id: string, servant_id: string) {
    const { error } = await supabase.from("youth").update({ servant_id: servant_id || null }).eq("id", id);
    if (error) toast.error(error.message);
    else void refresh();
  }

  async function moveAllShownToSector() {
    if (!shown.length) return;
    setMovingBulk(true);
    try {
      const ids = shown.map((y) => y.id);
      const { error } = await supabase
        .from("youth")
        .update({ sector: bulkSector } as never)
        .in("id", ids);
      if (error) throw error;
      toast.success(`تم نقل ${ids.length} مخدوم إلى ${SECTOR_LABEL[bulkSector]}`);
      await refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "تعذر نقل المخدومين — تأكد من وجود عمود sector في قاعدة البيانات");
    } finally {
      setMovingBulk(false);
    }
  }

  return (
    <div className="space-y-3 pt-2">
      <div className="grid grid-cols-2 gap-2">
        <AddYouth
          servants={assignableServants}
          defaultSector={effectiveSector === "all" ? (me?.sector ?? "sec_boys") : effectiveSector}
          defaultGrade={defaultGrade}
          canChangeSector={hasFullAccess && !isFixedSector}
          canChangeGrade={canFilterGrades}
          onDone={refresh}
        />
        <ImportYouth
          servants={assignableServants}
          defaultSector={effectiveSector === "all" ? (me?.sector ?? "sec_boys") : effectiveSector}
          canChangeSector={hasFullAccess && !isFixedSector}
          onDone={refresh}
        />
      </div>

      {hasFullAccess && sectorScope === "all" && (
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

      {canFilterGrades && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="فلترة المرحلة">
          {(["all", ...GRADES] as const).map((g) => (
            <Button
              key={g}
              size="sm"
              variant={stage === g ? "default" : "outline"}
              aria-pressed={stage === g}
              onClick={() => setStage(g)}
            >
              {g === "all" ? "كل المراحل" : gradeLabelForSector(g, effectiveSector === "all" ? null : effectiveSector)}
            </Button>
          ))}
        </div>
      )}

      <SearchBox value={q} onChange={setQ} placeholder="ابحث بالاسم أو الموبايل أو الرقم القومي…" />
      {hasFullAccess && sectorScope === "unassigned" && shown.length > 0 && (
        <div className="space-y-2 rounded-2xl border border-warning/40 bg-warning/10 p-3">
          <p className="text-xs font-bold text-warning">نقل سريع ({shown.length} مخدوم) لقطاع واحد:</p>
          <div className="flex gap-2">
            <select
              aria-label="القطاع المستهدف"
              className={selectCls}
              value={bulkSector}
              disabled={movingBulk}
              onChange={(e) => setBulkSector(e.target.value as SectorKey)}
            >
              {SECTORS.map((s) => (
                <option key={s} value={s}>
                  {SECTOR_LABEL[s]}
                </option>
              ))}
            </select>
            <Button variant="hero" size="sm" disabled={movingBulk} onClick={moveAllShownToSector}>
              نقل الكل
            </Button>
          </div>
        </div>
      )}
      <p className="text-sm text-muted-foreground">{shown.length} مخدوم</p>
      <PagedList key={`${sectorScope}:${q}:${effectiveSector}:${stage}`} items={shown}>
        {(y) => {
          const stageName = gradeLabelForSector(y.grade, y.sector);
          const sectorName = y.sector ? SECTOR_LABEL[y.sector] : "بدون قطاع";
          return (
            <li key={y.id} className="rounded-2xl bg-card p-3">
              <div className="flex items-center justify-between gap-2">
                <Link to="/youth/$id" params={{ id: y.id }} className="flex min-w-0 items-center gap-2 break-words font-bold">
                  <YouthAvatar youth={y} />
                  {y.full_name}
                </Link>
                <EditYouth youth={y} />
              </div>
              <p className="mb-2 text-xs text-muted-foreground">
                {stageName} • {sectorName}
              </p>
              <select
                aria-label="الخادم"
                className={selectCls}
                value={y.servant_id ?? ""}
                onChange={(e) => assign(y.id, e.target.value)}
              >
                <option value="">— بدون خادم —</option>
                {assignableServants.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.full_name || s.email}
                  </option>
                ))}
              </select>
              <div className="mt-3 flex justify-end">
                <DeleteYouth youth={y} />
              </div>
            </li>
          );
        }}
      </PagedList>
    </div>
  );
}

type ServantLite = { id: string; full_name: string; email: string | null };

function AddYouth({
  servants,
  defaultSector,
  defaultGrade,
  canChangeSector,
  canChangeGrade,
  onDone,
}: {
  servants: ServantLite[];
  defaultSector: SectorKey;
  defaultGrade: Grade;
  canChangeSector: boolean;
  canChangeGrade: boolean;
  onDone: () => void | Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const emptyRow = (): YouthRow => ({
    id: "",
    full_name: "",
    phone: null,
    parent_phone: null,
    grade: defaultGrade,
    sector: defaultSector,
    servant_id: null,
    birth_date: null,
    notes: null,
    qr_code_value: "",
    created_at: "",
    servant: null,
  });
  const empty = (): YouthForm => youthForm(emptyRow());
  const [f, setF] = useState<YouthForm>(empty);
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const id = crypto.randomUUID();
      const payload = youthUpdate(f, { ...emptyRow(), id }, canChangeGrade, canChangeSector);
      const { error } = await supabase.from("youth").insert({ id, ...payload } as never);
      if (error) throw error;
      toast.success("تمت الإضافة");
      setF(empty());
      setOpen(false);
      await onDone();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "تعذرت الإضافة");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (!busy) {
          if (value) setF(empty());
          setOpen(value);
        }
      }}
    >
      <DialogTrigger asChild>
        <Button variant="hero">
          <Plus className="size-4" />
          إضافة مخدوم
        </Button>
      </DialogTrigger>
      <DialogContent dir="rtl" className="max-h-[90dvh] overflow-y-auto sm:max-w-lg" aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>مخدوم جديد</DialogTitle>
        </DialogHeader>
        <form onSubmit={save} className="space-y-3">
          <fieldset disabled={busy}>
            <YouthFields
              form={f}
              onChange={setF}
              servants={servants}
              fullAccess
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

const gradeMap: Record<string, Grade> = {
  "1": "1st",
  "1st": "1st",
  أولى: "1st",
  اولى: "1st",
  "2": "2nd",
  "2nd": "2nd",
  تانية: "2nd",
  ثانية: "2nd",
  "3": "3rd",
  "3rd": "3rd",
  تالتة: "3rd",
  ثالثة: "3rd",
};

const sectorMap
