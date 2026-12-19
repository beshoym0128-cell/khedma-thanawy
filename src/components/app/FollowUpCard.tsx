import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { UserCheck, AlertTriangle, ChevronDown, ChevronUp, Phone, Check, Undo2 } from "lucide-react";
import { useMe, useYouth, servantsQuery } from "@/lib/queries";
import { useQuery } from "@tanstack/react-query";
import { canViewStaff, canViewYouth, gradeLabelForSector, SECTOR_LABEL, type SectorKey } from "@/lib/ministry";
import { type Grade } from "@/lib/attendance";
import {
  calculateConsecutiveAbsences,
  useFollowUpAttendance,
} from "@/lib/followUp";
import { Button } from "@/components/ui/button";
import { usePersistedState } from "@/lib/usePersistedState";

interface FollowUpItem {
  id: string;
  name: string;
  phone: string | null;
  kind: "youth" | "servant";
  gradeLabel?: string;
  sectorLabel?: string;
  gradeKey?: string;
  servantName?: string;
  consecutiveAbsences: number;
  lastAbsentDate?: string;
}

interface FilterOption {
  key: string;
  label: string;
  count: number;
}

interface UndoState {
  key: string;
  previous: string | undefined;
  name: string;
}

const MIN_CONSECUTIVE_ABSENCES = 2;
const STORAGE_KEY = "sanad_followed_up_v1";
const UNDO_DURATION_MS = 8000;

function CareChatBadgeIcon() {
  return (
    <span
      aria-hidden="true"
      className="grid size-11 shrink-0 place-items-center rounded-full bg-cyan-500/15 ring-1 ring-cyan-400/35"
    >
      <svg
        viewBox="6 6 36 36"
        className="size-10 overflow-visible"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id="sanadBubbleFront" x1="10" y1="8" x2="32" y2="30" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#E0F7FA" />
            <stop offset="100%" stopColor="#67E8F9" />
          </linearGradient>
          <linearGradient id="sanadBubbleBack" x1="22" y1="18" x2="40" y2="36" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#5EEAD4" />
            <stop offset="100%" stopColor="#0D9488" />
          </linearGradient>
        </defs>

        {/* فقاعة خلفية فيروزية */}
        <path
          d="M27 19.5C33.6 19.5 39 23.8 39 29.1C39 31.5 37.9 33.7 36.1 35.4L37.4 39.6L32.8 37.7C31 38.3 29 38.7 27 38.7C21.6 38.7 17 35.7 15.6 31.6"
          fill="url(#sanadBubbleBack)"
          stroke="#14B8A6"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* فقاعة أمامية سماوية */}
        <path
          d="M20.5 10C13.6 10 8 14.5 8 20.1C8 22.8 9.2 25.2 11.2 27L9.7 31.8L14.8 29.7C16.6 30.3 18.5 30.2 20.5 30.2C27.4 30.2 33 25.7 33 20.1C33 14.5 27.4 10 20.5 10Z"
          fill="url(#sanadBubbleFront)"
          stroke="#06B6D4"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />

        {/* قلب ناعم في المنتصف */}
        <path
          d="M20.5 24.4C20.5 24.4 15.4 21.1 15.4 17.5C15.4 15.8 16.7 14.5 18.3 14.5C19.3 14.5 20.1 15 20.5 15.8C20.9 15 21.7 14.5 22.7 14.5C24.3 14.5 25.6 15.8 25.6 17.5C25.6 21.1 20.5 24.4 20.5 24.4Z"
          fill="#0284C7"
        />
      </svg>
    </span>
  );
}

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

// ترتيب أزرار الفلتر: أولى ثم تانية ثم تالتة
function gradeRank(label: string): number {
  if (label.includes("أولى") || label.includes("اولى")) return 1;
  if (label.includes("تانية") || label.includes("ثانية")) return 2;
  if (label.includes("تالتة") || label.includes("ثالثة")) return 3;
  return 9;
}

// يدمج الصف مع المرحلة بدون تكرار: "أولى ثانوي" + "ثانوي أولاد" => "أولى ثانوي أولاد"
function withSector(gradeLabel: string, sectorLabel?: string): string {
  const gradeWords = gradeLabel.split(/\s+/).filter(Boolean);
  const extraWords = (sectorLabel ?? "")
    .split(/\s+/)
    .filter((w) => w && !gradeWords.includes(w));
  return [...gradeWords, ...extraWords].join(" ");
}

// "غاب مرتين" / "غاب 3 مرات" / "غاب 12 مرة" (العدد جلسات مش أيام)
function absencesLabel(n: number): string {
  if (n === 2) return "غاب مرتين";
  if (n >= 3 && n <= 10) return `غاب ${n} مرات`;
  return `غاب ${n} مرة`;
}

function formatDate(value?: string): string {
  if (!value) return "";
  const d = new Date(`${value.slice(0, 10)}T12:00:00`);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString("ar-EG", { day: "numeric", month: "long" });
}

export function FollowUpCard() {
  const { data: me, isLoading: meLoading } = useMe();
  const { data: youth = [], isLoading: youthLoading } = useYouth();
  const { data: servants = [], isLoading: servantsLoading } = useQuery({
    ...servantsQuery,
    enabled: !!me?.isAdmin,
  });
  const {
    data: attendance,
    isLoading: attendanceLoading,
    isError,
  } = useFollowUpAttendance();

  const [expanded, setExpanded] = usePersistedState<boolean>("sanad.followup.expanded", false);
  const [filter, setFilter] = usePersistedState<string>("sanad.followup.filter", "all");
  const [followedUpMap, setFollowedUpMap] = useState<Record<string, string>>(() =>
    loadFollowedUpMap(),
  );
  const [undo, setUndo] = useState<UndoState | null>(null);

  // نخفي شريط التراجع تلقائياً بعد فترة
  useEffect(() => {
    if (!undo) return;
    const t = setTimeout(() => setUndo(null), UNDO_DURATION_MS);
    return () => clearTimeout(t);
  }, [undo]);

  const isLoading =
    meLoading || youthLoading || attendanceLoading || (!!me?.isAdmin && servantsLoading);

  function handleMarkFollowedUp(item: FollowUpItem) {
    const key = `${item.kind}:${item.id}`;
    const cycleToken = item.lastAbsentDate || "current";
    setFollowedUpMap((prev) => {
      const next = { ...prev, [key]: cycleToken };
      saveFollowedUpMap(next);
      return next;
    });
    setUndo({ key, previous: followedUpMap[key], name: item.name });
  }

  function handleUndo() {
    if (!undo) return;
    const { key, previous } = undo;
    setFollowedUpMap((prev) => {
      const next = { ...prev };
      if (previous === undefined) delete next[key];
      else next[key] = previous;
      saveFollowedUpMap(next);
      return next;
    });
    setUndo(null);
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
        y.created_at,
      );
      const key = `youth:${y.id}`;
      const cycleToken = lastAbsentDate || "current";
      const alreadyFollowedUp = followedUpMap[key] === cycleToken;

      if (consecutiveAbsences >= MIN_CONSECUTIVE_ABSENCES && !alreadyFollowedUp) {
        const sectorText = y.sector ? SECTOR_LABEL[y.sector as SectorKey] : undefined;
        const rawGrade = y.grade
          ? gradeLabelForSector(y.grade as Grade, y.sector ?? me.sector)
          : "";
        const gradeText = cleanGradeLabel(rawGrade, sectorText);
        const fullGradeLabel = withSector(gradeText, sectorText);

        result.push({
          id: y.id,
          name: y.full_name,
          phone: y.phone || y.parent_phone || null,
          kind: "youth",
          gradeLabel: fullGradeLabel || undefined,
          gradeKey: gradeText || undefined,
          servantName: y.servant?.full_name || undefined,
          consecutiveAbsences,
          lastAbsentDate,
        });
      }
    }

    if (me.isAdmin) {
      const visibleStaff = servants.filter((s) => canViewStaff(me, s as never));

      for (const s of visibleStaff) {
        const { consecutiveAbsences, lastAbsentDate } = calculateConsecutiveAbsences(
          s.id,
          sessions,
          staffRecords,
          s.created_at,
        );
        const key = `servant:${s.id}`;
        const cycleToken = lastAbsentDate || "current";
        const alreadyFollowedUp = followedUpMap[key] === cycleToken;

        if (consecutiveAbsences >= MIN_CONSECUTIVE_ABSENCES && !alreadyFollowedUp) {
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

    // الأكتر غياباً أولاً، وعند التعادل الأحدث غياباً أولاً
    return result.sort((a, b) => {
      if (b.consecutiveAbsences !== a.consecutiveAbsences) {
        return b.consecutiveAbsences - a.consecutiveAbsences;
      }
      return (b.lastAbsentDate ?? "").localeCompare(a.lastAbsentDate ?? "");
    });
  }, [me, youth, servants, attendance, followedUpMap]);

  const filterOptions = useMemo<FilterOption[]>(() => {
    const counts = new Map<string, number>();
    let servantCount = 0;
    for (const it of items) {
      if (it.kind === "servant") servantCount += 1;
      else if (it.gradeKey) counts.set(it.gradeKey, (counts.get(it.gradeKey) ?? 0) + 1);
    }
    const grades: FilterOption[] = [...counts.entries()]
      .sort(([a], [b]) => gradeRank(a) - gradeRank(b) || a.localeCompare(b, "ar"))
      .map(([key, count]) => ({ key, label: key, count }));
    const options: FilterOption[] = [{ key: "all", label: "الكل", count: items.length }, ...grades];
    if (servantCount > 0) options.push({ key: "servants", label: "الخدام", count: servantCount });
    return options;
  }, [items]);

  // لو الفلتر المختار اختفى (كل اللي فيه اتفتقدوا) نرجع للكل
  const activeFilter = filterOptions.some((o) => o.key === filter) ? filter : "all";

  const filteredItems = useMemo<FollowUpItem[]>(() => {
    if (activeFilter === "all") return items;
    if (activeFilter === "servants") return items.filter((i) => i.kind === "servant");
    return items.filter((i) => i.kind === "youth" && i.gradeKey === activeFilter);
  }, [items, activeFilter]);

  const undoBar = undo ? (
    <div
      role="status"
      className="flex items-center justify-between gap-2 rounded-xl border border-success/30 bg-success/10 px-3 py-2 text-xs"
    >
      <span className="min-w-0 truncate text-foreground">
        اتسجّل افتقاد <span className="font-bold">{undo.name}</span>
      </span>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={handleUndo}
        className="h-7 shrink-0 gap-1 px-2 text-xs font-semibold text-success hover:bg-success/20 hover:text-success"
      >
        <Undo2 className="size-3.5" />
        تراجع
      </Button>
    </div>
  ) : null;

  if (isLoading) {
    return (
      <div className="card-surface rounded-2xl border border-primary/25 p-4">
        <p className="text-sm text-muted-foreground">جاري فحص سجل المتابعة والافتقاد...</p>
      </div>
    );
  }

  // مهم: نمنع ظهور "مفيش حد محتاج افتقاد" لما التحميل يفشل
  if (isError) {
    return (
      <div
        role="alert"
        className="card-surface flex items-center gap-3 rounded-2xl border border-destructive/30 p-4"
      >
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-destructive/15 text-destructive ring-1 ring-destructive/25">
          <AlertTriangle className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-bold text-foreground">تعذّر تحميل سجل الغياب</p>
          <p className="text-xs text-muted-foreground">
            قائمة الافتقاد مش ظاهرة دلوقتي. حدّث الصفحة وجرّب تاني.
          </p>
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="space-y-2">
        {undoBar}
        <div className="card-surface flex items-center gap-3 rounded-2xl border border-primary/25 p-4">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-success/15 text-success ring-1 ring-success/25">
            <UserCheck className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-bold text-foreground">الافتقاد</p>
            <p className="text-xs text-muted-foreground">
              مفيش حد محتاج افتقاد حالياً (غياب مرتين متتاليتين أو أكتر).
            </p>
          </div>
        </div>
      </div>
    );
  }

  const visibleItems = expanded ? filteredItems : filteredItems.slice(0, 3);

  return (
    <div className="card-surface border-cyan-glow space-y-3 rounded-2xl p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <CareChatBadgeIcon />
          <div>
            <h2 className="font-bold text-foreground">محتاجين افتقاد</h2>
            <p className="text-xs text-muted-foreground">
              غياب مرتين متتاليتين أو أكتر ({filteredItems.length})
            </p>
          </div>
        </div>

        {filteredItems.length > 3 && (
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
                عرض الكل ({filteredItems.length}) <ChevronDown className="size-4" />
              </>
            )}
          </Button>
        )}
      </div>

      {filterOptions.length > 2 && (
        <div
          role="group"
          aria-label="تصفية حسب الصف"
          className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1"
        >
          {filterOptions.map((opt) => {
            const selected = opt.key === activeFilter;
            return (
              <button
                key={opt.key}
                type="button"
                aria-pressed={selected}
                onClick={() => {
                  setFilter(opt.key);
                  setExpanded(false);
                }}
                className={
                  "shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 transition " +
                  (selected
                    ? "bg-primary text-primary-foreground ring-primary"
                    : "bg-secondary/50 text-muted-foreground ring-border/50 hover:text-foreground")
                }
              >
                {opt.label}
                <span className="ms-1 tabular-nums opacity-80">{opt.count}</span>
              </button>
            );
          })}
        </div>
      )}

      {undoBar}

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
              <p className="break-words text-xs leading-relaxed text-muted-foreground">
                {person.kind === "servant" ? "خادم" : "مخدوم"}
                {person.gradeLabel ? ` • ${person.gradeLabel}` : ""}
                {person.sectorLabel ? ` ${person.sectorLabel}` : ""}
                {person.lastAbsentDate ? ` • آخر غياب ${formatDate(person.lastAbsentDate)}` : ""}
              </p>
              {person.kind === "youth" && (
                <p className="truncate text-xs text-muted-foreground">
                  الخادم: <span className="font-semibold text-foreground/80">{person.servantName ?? "بدون خادم"}</span>
                </p>
              )}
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

              <span className="rounded-full bg-destructive/15 px-2.5 py-1 text-xs font-bold text-destructive ring-1 ring-destructive/25">
                {absencesLabel(person.consecutiveAbsences)}
              </span>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
