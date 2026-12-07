import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Upload, ShieldCheck, ArrowRight, Users, Layers } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ROLE_LABEL, servantsQuery, useMe, useYouth, type YouthRow } from "@/lib/queries";
import { GRADES, type Grade } from "@/lib/attendance";
import { SECTORS, SECTOR_LABEL, gradeLabelForSector, type SectorKey } from "@/lib/ministry";
import { EditYouth } from "@/components/app/EditYouth";
import { EditStaff } from "@/components/app/EditStaff";
import { DeleteYouth } from "@/components/app/DeleteYouth";
import { PagedList } from "@/components/app/PagedList";
import { YearExport } from "@/components/app/YearExport";
import { StaffAttendance } from "@/components/app/StaffAttendance";
import { YouthFields } from "@/components/app/YouthFields";
import { findDuplicateYouthName, youthForm, youthUpdate, type YouthForm } from "@/lib/editing";
import { SearchBox, matchesSearch } from "@/components/app/SearchBox";
import { YouthAvatar } from "@/components/app/YouthAvatar";

export const Route = createFileRoute("/_authenticated/manage")({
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

type SelectedSector = SectorKey | "all";

const selectCls = "h-9 w-full rounded-md border border-input bg-background px-2 text-sm";

function ManagePage() {
  const { data: me } = useMe();
  const { data: youth = [] } = useYouth();
  const [selectedSector, setSelectedSector] = useState<SelectedSector | null>(null);

  if (!me) return <p className="text-muted-foreground">جاري التحميل…</p>;
  const canManage = !!me.hasFullAccess || !!me.isSectorLead;
  if (!canManage) return <p className="text-muted-foreground">الصفحة دي لأمين الخدمة أو أمين القطاع بس.</p>;

  const activeSector: SelectedSector | null = me.hasFullAccess
    ? selectedSector
    : selectedSector ?? (me.isSectorLead && me.sector ? me.sector : null);

  if (!activeSector) {
    return (
      <SectorPickerPage
        youth={youth}
        onSelectSector={(sector) => setSelectedSector(sector)}
      />
    );
  }

  const sectorTitle = activeSector === "all" ? "كل القطاعات" : SECTOR_LABEL[activeSector];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-black">إدارة الخدمة — {sectorTitle}</h1>
          <p className="text-xs text-muted-foreground">عرض كامل لبيانات ومراحل القطاع المختار</p>
        </div>
        {me.hasFullAccess && (
          <Button variant="outline" size="sm" onClick={() => setSelectedSector(null)}>
            <ArrowRight className="size-4" />
            تغيير القطاع
          </Button>
        )}
      </div>

      {me.hasFullAccess && <YearExport />}

      <Tabs defaultValue="youth">
        <TabsList className={`grid w-full ${me.isAdmin ? "grid-cols-3" : "grid-cols-2"}`}>
          <TabsTrigger value="youth">المخدومين</TabsTrigger>
          <TabsTrigger value="servants">الخدام</TabsTrigger>
          {me.isAdmin && <TabsTrigger value="staff-attendance">حضور الخدام</TabsTrigger>}
        </TabsList>
        <TabsContent value="youth">
          <YouthAdmin sector={activeSector} />
        </TabsContent>
        <TabsContent value="servants">
          <ServantsAdmin sectorFilter={activeSector} />
        </TabsContent>
        {me.isAdmin && (
          <TabsContent value="staff-attendance">
            <StaffAttendance />
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}

function SectorPickerPage({
  youth,
  onSelectSector,
}: {
  youth: YouthRow[];
  onSelectSector: (sector: SelectedSector) => void;
}) {
  const sectorCards = useMemo(() => {
    const cards: { key: SelectedSector; title: string; count: number; stagesSummary: string }[] =
      SECTORS.map((s) => {
        const list = youth.filter((y) => y.sector === s);
        const stageCounts = GRADES.map(
          (g) => `${gradeLabelForSector(g, s)}: ${list.filter((y) => y.grade === g).length}`
        ).join(" • ");
        return {
          key: s,
          title: SECTOR_LABEL[s],
          count: list.length,
          stagesSummary: stageCounts,
        };
      });

    cards.push({
      key: "all",
      title: "كل القطاعات",
      count: youth.length,
      stagesSummary: "عرض وإدارة بيانات كل المراحل والقطاعات معاً",
    });

    return cards;
  }, [youth]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-black">اختيار القطاع</h1>
        <p className="text-sm text-muted-foreground">
          اختر القطاع لعرض كل البيانات والمراحل الخاصة به في صفحة الإدارة
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {sectorCards.map((card) => (
          <button
            key={card.key}
            type="button"
            onClick={() => onSelectSector(card.key)}
            className="flex flex-col justify-between rounded-2xl border border-border bg-card p-4 text-right transition hover:border-primary/60 hover:bg-card/80"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-lg font-extrabold text-foreground">{card.title}</span>
              <span className="inline-flex items-center gap-1 rounded-full bg-primary/15 px-2.5 py-1 text-xs font-bold text-primary">
                <Users className="size-3.5" />
                {card.count} مخدوم
              </span>
            </div>
            <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
              <Layers className="size-3.5 shrink-0" />
              <span>{card.stagesSummary}</span>
            </p>
          </button>
        ))}
      </div>
    </div>
  );
}

function YouthAdmin({ sector }: { sector: SelectedSector }) {
  const { data: me } = useMe();
  const { data: youth = [] } = useYouth();
  const { data: servants = [] } = useQuery(servantsQuery);
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: ["youth"] });
  const [q, setQ] = useState("");
  const [stage, setStage] = useState<Grade | "all">("all");

  const effectiveSector: SelectedSector = me?.hasFullAccess
    ? sector
    : me?.isSectorLead && me.sector
      ? me.sector
      : sector;

  const scopedYouth = youth.filter((y) => {
    if (!me) return false;
    if (me.hasFullAccess) return true;
    if (me.isSectorLead && me.sector) return y.sector === me.sector;
    return false;
  });

  const sectorYouth = scopedYouth.filter(
    (y) => effectiveSector === "all" || y.sector === effectiveSector
  );

  const shown = sectorYouth
    .filter((y) => stage === "all" || y.grade === stage)
    .filter((y) => matchesSearch(q, y.full_name, y.phone, y.parent_phone, y.national_id));

  async function assign(id: string, servant_id: string) {
    const { error } = await supabase.from("youth").update({ servant_id: servant_id || null }).eq("id", id);
    if (error) toast.error(error.message);
    else refresh();
  }

  return (
    <div className="space-y-3 pt-2">
      <div className="grid grid-cols-2 gap-2">
        <AddYouth
          servants={servants}
          defaultSector={effectiveSector === "all" ? (me?.sector ?? "sec_boys") : effectiveSector}
          onDone={refresh}
        />
        <ImportYouth
          servants={servants}
          defaultSector={effectiveSector === "all" ? (me?.sector ?? "sec_boys") : effectiveSector}
          onDone={refresh}
        />
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="فلترة المرحلة">
        {(["all", ...GRADES] as const).map((g) => {
          const countForGrade =
            g === "all"
              ? sectorYouth.length
              : sectorYouth.filter((y) => y.grade === g).length;
          return (
            <Button
              key={g}
              size="sm"
              variant={stage === g ? "default" : "outline"}
              aria-pressed={stage === g}
              onClick={() => setStage(g)}
            >
              {g === "all"
                ? `كل المراحل (${countForGrade})`
                : `${gradeLabelForSector(g, effectiveSector === "all" ? null : effectiveSector)} (${countForGrade})`}
            </Button>
          );
        })}
      </div>

      <SearchBox value={q} onChange={setQ} placeholder="ابحث بالاسم أو الموبايل أو الرقم القومي…" />
      <p className="text-sm text-muted-foreground">{shown.length} مخدوم</p>
      <PagedList key={`${q}:${effectiveSector}:${stage}`} items={shown}>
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
                {servants.map((s) => (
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
  onDone,
}: {
  servants: ServantLite[];
  defaultSector: SectorKey;
  onDone: () => void;
}) {
  const [open, setOpen] = useState(false);
  const emptyRow = (): YouthRow => ({
    id: "",
    full_name: "",
    phone: null,
    parent_phone: null,
    grade: "1st",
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
      const payload = youthUpdate(f, { ...emptyRow(), id }, true);
      const { error } = await supabase.from("youth").insert({ id, ...payload } as never);
      if (error) throw error;
      toast.success("تمت الإضافة");
      setF(empty());
      setOpen(false);
      onDone();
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
            <YouthFields form={f} onChange={setF} servants={servants} fullAccess />
          </fieldset>
          <Button type="submit" variant="hero" disabled={busy} className="w-full">
            حفظ
          </Button>
        </form>
      </DialogContent>
    </Dialog
