import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { UserCheck, AlertTriangle, ChevronDown, ChevronUp, Phone, Check } from "lucide-react";
import { useMe, useYouth, servantsQuery } from "@/lib/queries";
import { useQuery } from "@tanstack/react-query";
import { canViewYouth, gradeLabelForSector, SECTOR_LABEL, type SectorKey } from "@/lib/ministry";
import { type Grade } from "@/lib/attendance";
import {
  calculateConsecutiveAbsences,
  useFollowUpAttendance,
} from "@/lib/followUp";
import { Button } from "@/components/ui/button";

interface FollowUpItem {
  id: string;
  name: string;
  phone: string | null;
  kind: "youth" | "servant";
  gradeLabel?: string;
  sectorLabel?: string;
  consecutiveAbsences: number;
  lastAbsentDate?: string;
}

const MIN_CONSECUTIVE_ABSENCES = 2;
const STORAGE_KEY = "sanad_followed_up_v1";

function loadFollowedUpMap(): Record<string, string> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

function saveFollowedUpMap(map: Record<string, string>) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // تجاهل أخطاء التخزين المحلي
  }
}

function cleanGradeLabel(rawGrade: string, sectorLabel?: string): string {
  if (!rawGrade) return "";
  if (!sectorLabel) return rawGrade.trim();
  return rawGrade
    .replace(sectorLabel, "")
    .replace(/[•\-–|]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function FollowUpCard() {
  const { data: me } = useMe();
  const { data: youth = [] } = useYouth();
  const { data: servants = [] } = useQuery({
    ...servantsQuery,
    enabled: !!me?.isAdmin,
  });
  const { data: attendance, isLoading } = useFollowUpAttendance();
  const [expanded, setExpanded] = useState(false);
  const [followedUpMap, setFollowedUpMap] = useState<Record<string, string>>(() =>
    loadFollowedUpMap(),
  );

  function handleMarkFollowedUp(item: FollowUpItem) {
    const key = `${item.kind}:${item.id}`;
    const cycleToken = item.lastAbsentDate || "current";
    setFollowedUpMap((prev) => {
      const next = { ...prev, [key]: cycleToken };
      saveFollowedUpMap(next);
      return next;
    });
  }

  const items = useMemo<FollowUpItem[]>(() => {
    if (!me || !attendance) return [];

    const { sessions, youthRecords, staffRecords } = attendance;
    if (!sessions.length) return [];

    const result: FollowUpItem[] = [];

    const visibleYouth = youth.filter((y) => canViewYouth(me, y));
    for (const y of visibleYouth) {
      const { consecutiveAbsences, lastAbsentDate } = calculateConsecutiveAbsences(
        y.id,
        sessions,
        youthRecords,
      );
      const key = `youth:${y.id}`;
      const cycleToken = lastAbsentDate || "current";
      const alreadyFollowedUpForThisAbsence = followedUpMap[key] === cycleToken;

      if (consecutiveAbsences >= MIN_CONSECUTIVE_ABSENCES && !alreadyFollowedUpForThisAbsence) {
        const sectorText = y.sector ? SECTOR_LABEL[y.sector as SectorKey] : undefined;
        const rawGrade = y.grade
          ? gradeLabelForSector(y.grade as Grade, y.sector ?? me?.sector)
          : "";
        const gradeText = cleanGradeLabel(rawGrade, sectorText);

        result.push({
          id: y.id,
          name: y.full_name,
          phone: y.phone,
          kind: "youth",
          gradeLabel: gradeText || undefined,
          sectorLabel: sectorText,
          consecutiveAbsences,
          lastAbsentDate,
        });
      }
    }

    if (me.isAdmin) {
      const visibleStaff = servants.filter((s) => {
        if (me.hasFullAccess) return true;
        if (me.sector && s.sector) return s.sector === me.sector;
        return true;
      });

      for (const s of visibleStaff) {
        const { consecutiveAbsences, lastAbsentDate } = calculateConsecutiveAbsences(
          s.id,
          sessions,
          staffRecords,
        );
        const key = `servant:${s.id}`;
        const cycleToken = lastAbsentDate || "current";
        const alreadyFollowedUpForThisAbsence = followedUpMap[key] === cycleToken;

        if (consecutiveAbsences >= MIN_CONSECUTIVE_ABSENCES && !alreadyFollowedUpForThisAbsence) {
          result.push({
            id: s.id,
            name: s.full_name || "خادم",
            phone: s.phone ?? null,
            kind: "servant",
            sectorLabel: s.sector ? SECTOR_LABEL[s.sector as SectorKey] : undefined,
            consecutiveAbsences,
            lastAbsentDate,
          });
        }
      }
    }

    return result.sort((a, b) => b.consecutiveAbsences - a.consecutiveAbsences);
  }, [me, youth, servants, attendance, followedUpMap]);

  if (isLoading) {
    return (
      <div className="card-surface rounded-2xl border border-primary/25 p-4">
        <p className="text-sm text-muted-foreground">جاري فحص سجل المتابعة والافتقاد...</p>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="card-surface flex items-center gap-3 rounded-2xl border border-primary/25 p-4">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-success/15 text-success ring-1 ring-success/25">
          <UserCheck className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-bold text-foreground">الافتقاد والمتابعة</p>
          <p className="text-xs text-muted-foreground">
            مفيش حد محتاج افتقاد حالياً (غياب يومين متتاليين أو أكتر).
          </p>
        </div>
      </div>
    );
  }

  const visibleItems = expanded ? items : items.slice(0, 3);

  return (
    <div className="card-surface border-cyan-glow space-y-3 rounded-2xl p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-destructive/15 text-destructive ring-1 ring-destructive/25">
            <AlertTriangle className="size-5" />
          </span>
          <div>
            <h2 className="font-bold text-foreground">محتاجين افتقاد ومتابعة</h2>
            <p className="text-xs text-muted-foreground">
              غياب يومين متتاليين أو أكتر ({items.length})
            </p>
          </div>
        </div>

        {items.length > 3 && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setExpanded((prev) => !prev)}
            className="gap-1 text-xs text-accent hover:bg-secondary/70 hover:text-foreground"
          >
            {expanded ? (
              <>
                أقل <ChevronUp className="size-4" />
              </>
            ) : (
              <>
                عرض الكل ({items.length}) <ChevronDown className="size-4" />
              </>
            )}
          </Button>
        )}
      </div>

      <ul className="space-y-2">
        {visibleItems.map((person) => (
          <li
            key={`${person.kind}-${person.id}`}
            className="flex items-center justify-between gap-2 rounded-xl border border-border/50 bg-background/65 px-3 py-2.5 transition hover:border-primary/40"
          >
            <div className="min-w-0 flex-1">
              {person.kind === "youth" ? (
                <Link
                  to="/youth/$id"
                  params={{ id: person.id }}
                  className="block truncate font-bold text-foreground hover:text-accent hover:underline"
                >
                  {person.name}
                </Link>
              ) : (
                <p className="truncate font-bold text-foreground">{person.name}</p>
              )}
              <p className="truncate text-xs text-muted-foreground">
                {person.kind === "servant" ? "خادم" : "مخدوم"}
                {person.gradeLabel ? ` • ${person.gradeLabel}` : ""}
                {person.sectorLabel ? ` ${person.sectorLabel}` : ""}
                {person.lastAbsentDate ? ` • ${person.lastAbsentDate}` : ""}
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              {person.phone && (
                <a
                  href={`tel:${person.phone}`}
                  aria-label={`اتصال بـ ${person.name}`}
                  className="grid size-8 place-items-center rounded-lg bg-primary/15 text-accent ring-1 ring-primary/25 transition hover:bg-primary/25"
                >
                  <Phone className="size-4" />
                </a>
              )}

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleMarkFollowedUp(person)}
                className="h-8 gap-1 rounded-lg border-success/30 bg-success/10 px-2.5 text-xs font-semibold text-success hover:bg-success/20 hover:text-success"
              >
                <Check className="size-3.5" />
                تم الافتقاد
              </Button>

              <span className="rounded-full bg-destructive/15 px-2.5 py-1 text-xs font-bold tabular-nums text-destructive ring-1 ring-destructive/25">
                {person.consecutiveAbsences} أيام
              </span>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
