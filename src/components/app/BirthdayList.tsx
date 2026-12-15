import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { MessageCircle, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { servantsQuery, useMe, useYouth, type Role, type YouthRow } from "@/lib/queries";
import { todayISO, waNumber, type Grade } from "@/lib/attendance";
import {
  birthdayWhen,
  daysUntilBirthday,
  formatBirthday,
  formatBirthDateShortOrFull,
  greeting,
  type BirthdayWhen,
} from "@/lib/birthdays";
import {
  canViewStaff,
  canViewYouth,
  gradeLabelForSector,
  SECTOR_LABEL,
  type SectorKey,
} from "@/lib/ministry";
import { YouthAvatar } from "./YouthAvatar";
import { cn } from "@/lib/utils";

export type BirthdayPerson = {
  id: string;
  kind: "youth" | "staff";
  full_name: string;
  phone: string | null;
  parent_phone?: string | null;
  birth_date: string | null;
  grade?: YouthRow["grade"] | null;
  sector?: SectorKey | null;
  servant_name?: string | null;
  role_label?: string | null;
  photo_path?: string | null;
};

function mapYouthToPerson(y: YouthRow): BirthdayPerson {
  return {
    id: y.id,
    kind: "youth",
    full_name: y.full_name,
    phone: y.phone,
    parent_phone: y.parent_phone,
    birth_date: y.birth_date,
    grade: y.grade,
    sector: y.sector ?? null,
    servant_name: y.servant?.full_name ?? "بدون خادم",
    photo_path: y.photo_path ?? null,
  };
}

function resolveStaffGrade(s: Record<string, unknown>): Grade | null {
  const rawStage = typeof s["stage"] === "string" ? s["stage"] : null;
  const rawAssigned = typeof s["assigned_grade"] === "string" ? s["assigned_grade"] : null;
  const candidate =
    rawStage && rawStage !== "all"
      ? rawStage
      : rawAssigned && rawAssigned !== "all"
        ? rawAssigned
        : null;
  if (candidate === "1st" || candidate === "2nd" || candidate === "3rd") {
    return candidate;
  }
  return null;
}

export function useVisibleYouth() {
  const { data: me } = useMe();
  const { data: youth = [] } = useYouth();
  return { me, youth: youth.filter((y) => canViewYouth(me, y)) };
}

export function useBirthdayAlerts() {
  const { me, youth } = useVisibleYouth();
  const { data: allServants = [] } = useQuery({ ...servantsQuery, enabled: !!me });

  const visibleStaff: BirthdayPerson[] = allServants
    .filter((s) => canViewStaff(me, s as never))
    .map((s) => {
      const rec = s as Record<string, unknown>;
      return {
        id: s.id,
        kind: "staff" as const,
        full_name: s.full_name,
        phone: s.phone ?? null,
        birth_date: (rec["birth_date"] as string | null | undefined) ?? null,
        grade: resolveStaffGrade(rec),
        sector: s.sector ?? null,
        servant_name: "خادم",
        photo_path: (rec["photo_path"] as string | null | undefined) ?? null,
      };
    });

  const people: BirthdayPerson[] = [...youth.map(mapYouthToPerson), ...visibleStaff];

  const alerts = people
    .map((p) => ({ p, y: p, when: birthdayWhen(p.birth_date) }))
    .filter((a): a is { p: BirthdayPerson; y: BirthdayPerson; when: BirthdayWhen } => a.when !== null)
    .sort((a, b) => (a.when === b.when ? 0 : a.when === "today" ? -1 : 1));

  return { me, youth, people, alerts };
}

/** One browser notification per user per day when there are today/tomorrow birthdays. */
export function useBirthdayNotification() {
  const { me, alerts } = useBirthdayAlerts();
  useEffect(() => {
    if (!me || alerts.length === 0 || typeof Notification === "undefined" || Notification.permission !== "granted") return;
    const key = `bday-notified:${me.id}:${todayISO()}`;
    if (localStorage.getItem(key)) return;
    localStorage.setItem(key, "1");
    const t = alerts.filter((a) => a.when === "today").map((a) => a.p.full_name);
    const m = alerts.filter((a) => a.when === "tomorrow").map((a) => a.p.full_name);
    const w = alerts.filter((a) => a.when === "week").map((a) => a.p.full_name);
    const body = [
      t.length ? `النهارده: ${t.join("، ")}` : "",
      m.length ? `بكرة: ${m.join("، ")}` : "",
      w.length ? `هذا الأسبوع: ${w.join("، ")}` : "",
    ]
      .filter(Boolean)
      .join("\n");
    try {
      new Notification("🎂 أعياد ميلاد قريبة", { body, icon: "/icon-192.png", lang: "ar", dir: "rtl" });
    } catch {
      /* ignore */
    }
  }, [me, alerts.length]); // eslint-disable-line react-hooks/exhaustive-deps
}

export function WhenBadge({ when }: { when: BirthdayWhen }) {
  return (
    <span
      className={cn(
        "shrink-0 rounded-full px-2.5 py-0.5 text-xs font-black",
        when === "today"
          ? "btn-cyan-gradient text-primary-foreground"
          : "bg-accent/20 text-accent ring-1 ring-accent/40",
      )}
    >
      {when === "today" ? "اليوم" : when === "tomorrow" ? "غداً" : "هذا الأسبوع"}
    </span>
  );
}

export function BirthdayRow({
  y,
  when,
  showGroup,
  viewerRole,
}: {
  y: YouthRow | BirthdayPerson;
  when: BirthdayWhen | null;
  showGroup: boolean;
  viewerRole?: Role | string | null;
}) {
  const { data: me } = useMe();
  const effectiveRole = viewerRole ?? me?.role;
  const person: BirthdayPerson = "kind" in y ? y : mapYouthToPerson(y);
  const phone = person.phone || person.parent_phone;
  const birthShortOrFull = person.birth_date
    ? formatBirthDateShortOrFull(person.birth_date, effectiveRole)
    : "";

  return (
    <li
      className={cn(
        "card-surface rounded-2xl border p-3 transition",
        when ? "border-cyan-glow" : "border-primary/25 hover:border-primary/45",
      )}
    >
      <div className="flex items-start gap-3">
        <YouthAvatar youth={person as unknown as YouthRow} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            {person.kind === "youth" ? (
              <Link
                to="/youth/$id"
                params={{ id: person.id }}
                className="truncate font-bold text-foreground transition hover:text-accent hover:underline"
              >
                {person.full_name}
              </Link>
            ) : (
              <span className="truncate font-bold text-foreground">{person.full_name}</span>
            )}
            {when && <WhenBadge when={when} />}
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {person.birth_date
              ? `${formatBirthday(person.birth_date)} (${birthShortOrFull})`
              : "غير مسجل"}
            {person.kind === "youth" && person.grade
              ? ` • ${gradeLabelForSector(person.grade, person.sector)}`
              : person.grade
                ? ` • خادم • ${gradeLabelForSector(person.grade, person.sector)}`
                : " • خادم"}
            {showGroup && person.sector ? ` • ${SECTOR_LABEL[person.sector]}` : ""}
            {showGroup && person.kind === "youth" ? ` • ${person.servant_name ?? "بدون خادم"}` : ""}
          </p>
        </div>
      </div>
      {phone && (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Button asChild variant="whatsapp" size="sm" className="shadow-sm">
            <a
              href={`https://wa.me/${waNumber(phone)}?text=${encodeURIComponent(greeting(person.full_name))}`}
              target="_blank"
              rel="noreferrer"
            >
              <MessageCircle className="size-4" /> تهنئة واتساب
            </a>
          </Button>
          <Button
            asChild
            variant="secondary"
            size="sm"
            className="border border-primary/30 bg-background/70 text-foreground hover:border-accent/50 hover:bg-secondary/80 hover:text-accent"
          >
            <a href={`tel:${phone}`}>
              <Phone className="size-4 text-accent" /> اتصال
            </a>
          </Button>
        </div>
      )}
    </li>
  );
}

export function upcomingSorted(youth: YouthRow[]) {
  return youth
    .filter((y) => y.birth_date)
    .sort((a, b) => daysUntilBirthday(a.birth_date ?? "") - daysUntilBirthday(b.birth_date ?? ""));
}
