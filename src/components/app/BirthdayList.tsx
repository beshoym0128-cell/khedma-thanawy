import { useEffect } from "react";
import { Link } from "@tanstack/react-router";
import { MessageCircle, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useMe, useYouth, type YouthRow } from "@/lib/queries";
import { todayISO, waNumber } from "@/lib/attendance";
import { birthdayWhen, daysUntilBirthday, formatBirthday, greeting, type BirthdayWhen } from "@/lib/birthdays";
import { canViewYouth, gradeLabelForSector, SECTOR_LABEL } from "@/lib/ministry";
import { YouthAvatar } from "./YouthAvatar";
import { cn } from "@/lib/utils";

export function useVisibleYouth() {
  const { data: me } = useMe();
  const { data: youth = [] } = useYouth();
  return { me, youth: youth.filter((y) => canViewYouth(me, y)) };
}

export function useBirthdayAlerts() {
  const { me, youth } = useVisibleYouth();
  const alerts = youth
    .map((y) => ({ y, when: birthdayWhen(y.birth_date) }))
    .filter((a): a is { y: YouthRow; when: BirthdayWhen } => a.when !== null)
    .sort((a, b) => (a.when === b.when ? 0 : a.when === "today" ? -1 : 1));
  return { me, youth, alerts };
}

/** One browser notification per user per day when there are today/tomorrow birthdays. */
export function useBirthdayNotification() {
  const { me, alerts } = useBirthdayAlerts();
  useEffect(() => {
    if (!me || alerts.length === 0 || typeof Notification === "undefined" || Notification.permission !== "granted") return;
    const key = `bday-notified:${me.id}:${todayISO()}`;
    if (localStorage.getItem(key)) return;
    localStorage.setItem(key, "1");
    const t = alerts.filter((a) => a.when === "today").map((a) => a.y.full_name);
    const m = alerts.filter((a) => a.when === "tomorrow").map((a) => a.y.full_name);
    const w = alerts.filter((a) => a.when === "week").map((a) => a.y.full_name);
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

export function BirthdayRow({ y, when, showGroup }: { y: YouthRow; when: BirthdayWhen | null; showGroup: boolean }) {
  const phone = y.phone || y.parent_phone;
  return (
    <li
      className={cn(
        "card-surface rounded-2xl border p-3 transition",
        when ? "border-cyan-glow" : "border-primary/25 hover:border-primary/45",
      )}
    >
      <div className="flex items-start gap-3">
        <YouthAvatar youth={y} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <Link
              to="/youth/$id"
              params={{ id: y.id }}
              className="truncate font-bold text-foreground transition hover:text-accent hover:underline"
            >
              {y.full_name}
            </Link>
            {when && <WhenBadge when={when} />}
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {y.birth_date ? formatBirthday(y.birth_date) : "غير مسجل"} • {gradeLabelForSector(y.grade, y.sector)}
            {showGroup && y.sector ? ` • ${SECTOR_LABEL[y.sector]}` : ""}
            {showGroup ? ` • ${y.servant?.full_name ?? "بدون خادم"}` : ""}
          </p>
        </div>
      </div>
      {phone && (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Button asChild variant="whatsapp" size="sm" className="shadow-sm">
            <a
              href={`https://wa.me/${waNumber(phone)}?text=${encodeURIComponent(greeting(y.full_name))}`}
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
