import { usePersistedState } from "@/lib/usePersistedState";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { LogOut, Phone, QrCode, Settings2, UserCheck, Users, UserX, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { BirthdayCard } from "@/components/app/BirthdayCard";
import { FollowUpCard } from "@/components/app/FollowUpCard";
import { useBirthdayNotification } from "@/components/app/BirthdayList";
import { ROLE_LABEL, sessionRecordsQuery, useMe, useTodaySession, useYouth } from "@/lib/queries";
import { type Grade } from "@/lib/attendance";
import { Brand } from "@/components/app/Brand";
import { canViewYouth, gradeLabelForSector, SECTOR_LABEL, SECTORS, type SectorKey } from "@/lib/ministry";
import { EditStaff } from "@/components/app/EditStaff";

type FilterGroup = "all" | "present" | "absent" | null;

export const Route = createFileRoute("/_authenticated/home")({
  head: () => ({
    meta: [
      { title: "الرئيسية — خدمة إعدادي وثانوي" },
      { name: "description", content: "ملخص حضور اليوم" },
      { property: "og:title", content: "الرئيسية — خدمة إعدادي وثانوي" },
      { property: "og:description", content: "ملخص حضور اليوم وأعياد الميلاد وإعدادات الحساب" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: HomePage,
});

function HomePage() {
  const { data: me } = useMe();
  const { data: youth = [] } = useYouth();
  const { data: session } = useTodaySession();
  const { data: records = [] } = useQuery(sessionRecordsQuery(session?.id));
  useBirthdayNotification();
  const qc = useQueryClient();
  const navigate = useNavigate();

  const [selectedGroup, setSelectedGroup] = usePersistedState<FilterGroup>("sanad.home.group", null);
  const [classKey, setClassKey] = usePersistedState<string>("sanad.home.class", "all");

  const mine = youth.filter((y) => canViewYouth(me, y));

  const presentIds = new Set(records.filter((r) => r.status === "present").map((r) => r.youth_id));
  // اللي سجّل "معتذر" مش بيتحسب غايب
  const excusedIds = new Set(records.filter((r) => r.status === "excused").map((r) => r.youth_id));
  const presentYouth = mine.filter((y) => presentIds.has(y.id));
  const absentYouth = mine.filter((y) => !presentIds.has(y.id) && !excusedIds.has(y.id));

  const presentCount = presentYouth.length;
  const absentCount = absentYouth.length;

  const roleText = me ? (me.role === "servant" ? "خادم فصل" : ROLE_LABEL[me.role]) : "";
  const sectorText = me?.sector ? SECTOR_LABEL[me.sector] : "";
  const stageText =
    me && me.stage && me.stage !== "all"
      ? gradeLabelForSector(me.stage as Grade, me.sector)
      : "";
  const subtitle = [roleText, sectorText, stageText].filter(Boolean).join(" • ");

  function toggleGroup(group: Exclude<FilterGroup, null>) {
    setSelectedGroup((prev) => (prev === group ? null : group));
  }

  const activeList =
    selectedGroup === "all"
      ? mine
      : selectedGroup === "present"
        ? presentYouth
        : selectedGroup === "absent"
          ? absentYouth
          : [];

  // الفصول (قطاع + سنة) الموجودة عند المستخدم، عشان يشوف كل فصل لوحده
  const classOf = (y: { sector?: string | null; grade: string }) => `${y.sector ?? ""}|${y.grade}`;
  const gradeOrder = ["1st", "2nd", "3rd"];
  const classKeys = Array.from(new Set(mine.map(classOf))).sort((a, b) => {
    const [sa, ga] = a.split("|");
    const [sb, gb] = b.split("|");
    const bySector = SECTORS.indexOf((sa ?? "") as SectorKey) - SECTORS.indexOf((sb ?? "") as SectorKey);
    return bySector !== 0 ? bySector : gradeOrder.indexOf(ga ?? "") - gradeOrder.indexOf(gb ?? "");
  });
  const multiSector = new Set(mine.map((y) => y.sector ?? "")).size > 1;
  const classLabel = (key: string) => {
    const [sec = "", grade = "1st"] = key.split("|");
    const base = gradeLabelForSector(grade as Grade, sec || me?.sector);
    return multiSector && sec ? `${base} • ${SECTOR_LABEL[sec as SectorKey]}` : base;
  };
  const activeClass = classKeys.includes(classKey) ? classKey : "all";
  const filteredList =
    activeClass === "all" ? activeList : activeList.filter((y: any) => classOf(y) === activeClass);
  const countInClass = (key: string) => activeList.filter((y: any) => classOf(y) === key).length;

  const activeTitleBase =
    selectedGroup === "all"
      ? "قائمة المجموعة"
      : selectedGroup === "present"
        ? "الحاضرون اليوم"
        : selectedGroup === "absent"
          ? "الغائبون اليوم"
          : "";
  const activeTitle = `${activeTitleBase} (${filteredList.length})`;

  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  return (
    <div className="space-y-5">
      <Brand compact />
      <header className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-sm text-muted-foreground">{subtitle}</p>
          <h1 className="break-words text-2xl font-black text-foreground">
            أهلاً {me?.full_name || "بيك"} ✨
          </h1>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {me && <EditStaff staff={me} account />}
          <Button
            variant="ghost"
            size="icon"
            onClick={signOut}
            aria-label="خروج"
            className="text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
          >
            <LogOut className="size-5" />
          </Button>
        </div>
      </header>

      <BirthdayCard />
      <FollowUpCard />

      <div className="grid grid-cols-3 gap-3">
        <Stat
          icon={Users}
          label={me?.hasFullAccess ? "كل المخدومين" : me?.isAdmin ? "مخدومي خدمتي" : "مجموعتي"}
          value={mine.length}
          tone="text-accent"
          active={selectedGroup === "all"}
          onClick={() => toggleGroup("all")}
        />
        <Stat
          icon={UserCheck}
          label="حاضر"
          value={session ? presentCount : "—"}
          tone="text-success"
          active={selectedGroup === "present"}
          disabled={!session}
          onClick={() => toggleGroup("present")}
        />
        <Stat
          icon={UserX}
          label="غائب"
          value={session ? absentCount : "—"}
          tone="text-destructive"
          active={selectedGroup === "absent"}
          disabled={!session}
          onClick={() => toggleGroup("absent")}
        />
      </div>

      {selectedGroup && session && (
        <section className="card-surface border-cyan-glow animate-pop space-y-3 rounded-2xl p-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-foreground">{activeTitle}</h2>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-8 text-muted-foreground hover:bg-secondary/70 hover:text-foreground"
              onClick={() => setSelectedGroup(null)}
              aria-label="إغلاق القائمة"
            >
              <X className="size-4" />
            </Button>
          </div>

          {classKeys.length > 1 && (
            <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
              {[["all", "الكل", activeList.length] as const, ...classKeys.map((k) => [k, classLabel(k), countInClass(k)] as const)].map(
                ([k, label, n]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setClassKey(k)}
                    className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                      activeClass === k
                        ? "border-transparent bg-primary text-primary-foreground"
                        : "border-border bg-card text-muted-foreground hover:border-primary/40"
                    }`}
                  >
                    {label} ({n})
                  </button>
                ),
              )}
            </div>
          )}

          {filteredList.length === 0 ? (
            <p className="py-3 text-center text-sm text-muted-foreground">
              مفيش أسماء في القائمة دي دلوقتي.
            </p>
          ) : (
            <ul className="max-h-72 space-y-2 overflow-y-auto pr-1">
              {filteredList.map((person: any) => {
                const gradeLabel = person.grade
                  ? gradeLabelForSector(person.grade as Grade, person.sector ?? me?.sector)
                  : "";
                const phone = person.phone || person.mobile || person.parent_phone || "";

                return (
                  <li
                    key={person.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-border/50 bg-background/65 px-3 py-2.5 transition hover:border-primary/40"
                  >
                    <Link
                      to="/youth/$id"
                      params={{ id: person.id }}
                      className="min-w-0 flex-1"
                    >
                      <p className="truncate font-bold text-foreground hover:text-accent hover:underline">
                        {person.full_name}
                      </p>
                      {gradeLabel && (
                        <p className="text-xs text-muted-foreground">{gradeLabel}</p>
                      )}
                    </Link>

                    {phone && (
                      <a
                        href={`tel:${phone}`}
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-primary/15 px-2.5 py-1.5 text-xs font-medium text-accent ring-1 ring-primary/25 transition hover:bg-primary/25"
                        dir="ltr"
                      >
                        <Phone className="size-3.5" />
                        <span>{phone}</span>
                      </a>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      <Button asChild variant="hero" size="lg" className="shadow-glow h-16 w-full text-lg">
        <Link to="/scan">
          <QrCode className="size-6" /> ابدأ مسح الحضور
        </Link>
      </Button>

      {me?.isAdmin && (
        <Link
          to="/manage"
          className="card-surface flex items-center gap-3 rounded-2xl p-4 transition hover:border-cyan-glow"
        >
          <span className="grid size-11 place-items-center rounded-xl bg-primary/15 text-accent ring-1 ring-primary/25">
            <Settings2 className="size-5" />
          </span>
          <div className="flex-1">
            <p className="font-bold text-foreground">إدارة الخدمة</p>
            <p className="text-sm text-muted-foreground">المخدومين، الخدام، والاستيراد</p>
          </div>
        </Link>
      )}
      {!me?.isAdmin && mine.length === 0 && (
        <p className="card-surface rounded-2xl p-4 text-sm text-muted-foreground">
          {me?.is_approved === false
            ? "حسابك لسه مستني موافقة أمين الخدمة. أول ما يوافق هتشوف مخدومين مجموعتك."
            : "لسه مفيش مخدومين متسجلين في مجموعتك. أمين الخدمة هيضيفهم ويوزعهم."}
        </p>
      )}
    </div>
  );
}

function Stat({
  icon: Icon,
  label,
  value,
  tone,
  active,
  disabled,
  onClick,
}: {
  icon: typeof Users;
  label: string;
  value: number | string;
  tone: string;
  active?: boolean;
  disabled?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`card-surface rounded-2xl p-3 text-right transition ${
        active
          ? "border-cyan-glow ring-2 ring-primary/70"
          : "hover:border-primary/40 active:scale-[0.98]"
      } ${disabled ? "cursor-default opacity-65" : "cursor-pointer"}`}
    >
      <Icon className={`size-5 ${tone}`} />
      <p className={`mt-2 text-2xl font-black tabular-nums ${tone}`}>{value}</p>
      <p className="text-xs text-muted-foreground">{label}</p>
    </button>
  );
}
