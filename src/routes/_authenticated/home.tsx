import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { LogOut, QrCode, Settings2, UserX, UserCheck, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { SessionBanner } from "@/components/app/SessionBanner";
import { BirthdayCard } from "@/components/app/BirthdayCard";
import { useBirthdayNotification } from "@/components/app/BirthdayList";
import { ROLE_LABEL, sessionRecordsQuery, useMe, useTodaySession, useYouth } from "@/lib/queries";
import { type Grade } from "@/lib/attendance";
import { Brand } from "@/components/app/Brand";
import { canViewStage, gradeLabelForSector, SECTOR_LABEL } from "@/lib/ministry";
import { EditStaff } from "@/components/app/EditStaff";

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

  const mine = youth.filter((y) => {
    if (!me) return false;
    if (me.hasFullAccess) return true;
    if (me.isSectorLead && me.sector) {
      const sectorMatch = y.sector === me.sector;
      const stageMatch = !me.stage || me.stage === "all" || y.grade === me.stage;
      return sectorMatch && stageMatch;
    }
    return canViewStage(me, y.grade);
  });

  const presentIds = new Set(records.filter((r) => r.status === "present").map((r) => r.youth_id));
  const present = mine.filter((y) => presentIds.has(y.id)).length;

  const roleText = me ? (me.role === "servant" ? "خادم فصل" : ROLE_LABEL[me.role]) : "";
  const sectorText = me?.sector ? SECTOR_LABEL[me.sector] : "";
  const stageText =
    me && me.stage && me.stage !== "all"
      ? gradeLabelForSector(me.stage as Grade, me.sector)
      : "";
  const subtitle = [roleText, sectorText, stageText].filter(Boolean).join(" • ");

  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  return (
    <div className="space-y-5">
      <Brand compact />
      <header className="flex items-start justify-between">
        <div className="min-w-0 flex-1">
          <p className="text-sm text-muted-foreground">{subtitle}</p>
          <h1 className="break-words text-2xl font-black">أهلاً {me?.full_name || "بيك"} ✨</h1>
        </div>
        <div className="flex shrink-0">
          {me && <EditStaff staff={me} account />}
          <Button variant="ghost" size="icon" onClick={signOut} aria-label="خروج">
            <LogOut className="size-5" />
          </Button>
        </div>
      </header>

      <SessionBanner />

      <BirthdayCard />

      <div className="grid grid-cols-3 gap-3">
        <Stat
          icon={Users}
          label={me?.hasFullAccess ? "كل المخدومين" : me?.isSectorLead ? "مخدومي القطاع" : "مجموعتي"}
          value={mine.length}
          tone="text-foreground"
        />
        <Stat icon={UserCheck} label="حاضر" value={session ? present : "—"} tone="text-success" />
        <Stat icon={UserX} label="غائب" value={session ? mine.length - present : "—"} tone="text-destructive" />
      </div>

      <Button asChild variant="hero" size="lg" className="h-16 w-full text-lg">
        <Link to="/scan">
          <QrCode className="size-6" /> ابدأ مسح الحضور
        </Link>
      </Button>

      {(me?.hasFullAccess || me?.isSectorLead) && (
        <Link to="/manage" className="flex items-center gap-3 rounded-2xl bg-card p-4">
          <span className="grid size-11 place-items-center rounded-xl bg-accent/15 text-accent">
            <Settings2 className="size-5" />
          </span>
          <div className="flex-1">
            <p className="font-bold">إدارة الخدمة</p>
            <p className="text-sm text-muted-foreground">المخدومين، الخدام، والاستيراد</p>
          </div>
        </Link>
      )}
      {!me?.hasFullAccess && !me?.isSectorLead && mine.length === 0 && (
        <p className="rounded-2xl bg-card p-4 text-sm text-muted-foreground">
          لسه مفيش مخدومين متسجلين في مجموعتك. أمين الخدمة هيضيفهم ويوزعهم.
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
}: {
  icon: typeof Users;
  label: string;
  value: number | string;
  tone: string;
}) {
  return (
    <div className="rounded-2xl bg-card p-3">
      <Icon className={`size-5 ${tone}`} />
      <p className={`mt-2 text-2xl font-black tabular-nums ${tone}`}>{value}</p>
      <p className="text-xs text-muted-foreground">{label}</p>
    </div>
  );
}
