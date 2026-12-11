import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Camera,
  CameraOff,
  CheckCircle2,
  XCircle,
  AlertCircle,
  UserCheck,
  Users,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { SearchBox, matchesSearch } from "@/components/app/SearchBox";
import { SessionBanner } from "@/components/app/SessionBanner";
import {
  servantsQuery,
  sessionRecordsQuery,
  useMe,
  useSetAttendance,
  useTodaySession,
  useYouth,
} from "@/lib/queries";
import { type Grade } from "@/lib/attendance";
import {
  canRecordAttendance,
  canViewYouth,
  gradeLabelForSector,
  SECTOR_LABEL,
  type SectorKey,
} from "@/lib/ministry";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/scan")({
  head: () => ({
    meta: [
      { title: "مسح QR — خدمة إعدادي وثانوي" },
      { name: "description", content: "تسجيل الحضور بالـ QR" },
      { property: "og:title", content: "مسح QR — خدمة إعدادي وثانوي" },
      { property: "og:description", content: "تسجيل الحضور بالـ QR" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ScanPage,
});

type Feedback = {
  kind: "ok" | "duplicate" | "not_found";
  name?: string | undefined;
  grade?: Grade | undefined;
  sector?: SectorKey | null | undefined;
  servant?: string | null | undefined;
};

type AttendanceTab = "youth" | "staff";

function beep(ok: boolean) {
  try {
    const ctx = new AudioContext();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.value = ok ? 880 : 220;
    o.connect(g);
    g.connect(ctx.destination);
    g.gain.setValueAtTime(0.2, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + (ok ? 0.25 : 0.5));
    o.start();
    o.stop(ctx.currentTime + 0.5);
    navigator.vibrate?.(ok ? 80 : [60, 60, 60]);
  } catch {
    /* ignore */
  }
}

function ScanPage() {
  const { data: me } = useMe();
  const { data: session, isLoading: loadingSession } = useTodaySession();
  const [tab, setTab] = useState<AttendanceTab>("youth");
  const [running, setRunning] = useState(false);
  const [fb, setFb] = useState<Feedback | null>(null);
  const qc = useQueryClient();
  const scannerRef = useRef<{ stop: () => Promise<void>; clear: () => void } | null>(null);
  const lastRef = useRef<{ code: string; at: number }>({ code: "", at: 0 });
  const sessionId = session?.is_open ? session.id : undefined;

  const canManageStaff = !!me?.isAdmin;

  // إيقاف الكاميرا تلقائياً لو انتقلنا لتبويب الخدام
  useEffect(() => {
    if (tab !== "youth" && running) {
      setRunning(false);
    }
  }, [tab, running]);

  useEffect(() => {
    if (!running || !sessionId || tab !== "youth") return;
    let cancelled = false;
    (async () => {
      const { Html5Qrcode } = await import("html5-qrcode");
      if (cancelled) return;
      const s = new Html5Qrcode("qr-reader");
      scannerRef.current = s;
      try {
        await s.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 240, height: 240 } },
          async (code) => {
            const now = Date.now();
            if (lastRef.current.code === code && now - lastRef.current.at < 3000) return;
            lastRef.current = { code, at: now };
            const { data, error } = await supabase.rpc("check_in_by_qr", {
              _session_id: sessionId,
              _code: code.trim(),
            });
            if (error) {
              setFb({ kind: "not_found" });
              beep(false);
              return;
            }
            const r = data as {
              result: Feedback["kind"];
              name?: string;
              grade?: Grade;
              sector?: SectorKey | null;
              servant?: string | null;
            };
            setFb({
              kind: r.result,
              name: r.name,
              grade: r.grade,
              sector: r.sector,
              servant: r.servant,
            });
            beep(r.result === "ok");
            qc.invalidateQueries({ queryKey: ["records"] });
            qc.invalidateQueries({ queryKey: ["follow-up"] });
          },
          () => {},
        );
      } catch {
        setFb({ kind: "not_found", name: "تعذر فتح الكاميرا — اسمح بالوصول للكاميرا" });
        setRunning(false);
      }
    })();
    return () => {
      cancelled = true;
      const s = scannerRef.current;
      scannerRef.current = null;
      s?.stop()
        .then(() => s.clear())
        .catch(() => {});
    };
  }, [running, sessionId, tab, qc]);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-black">تسجيل الحضور</h1>
      <SessionBanner />

      {canManageStaff && (
        <div className="grid grid-cols-2 gap-2 rounded-2xl bg-card p-1.5">
          <button
            type="button"
            onClick={() => setTab("youth")}
            className={cn(
              "flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-bold transition",
              tab === "youth"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Users className="size-4" /> المخدومين
          </button>
          <button
            type="button"
            onClick={() => setTab("staff")}
            className={cn(
              "flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-bold transition",
              tab === "staff"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <ShieldCheck className="size-4" /> الخدام
          </button>
        </div>
      )}

      {loadingSession && (
        <p className="rounded-2xl bg-card p-4 text-sm text-muted-foreground">
          جاري التحقق من حالة اليوم...
        </p>
      )}

      {!loadingSession && !session && (
        <p className="rounded-2xl bg-card p-4 text-sm text-muted-foreground">
          {me?.isAdmin
            ? "افتح اليوم من الزر بالأعلى قبل تسجيل حضور المخدومين أو الخدام."
            : "التسجيل متوقف حالياً حتى يفتح أمين الخدمة اليوم."}
        </p>
      )}

      {session && tab === "youth" && (
        <>
          <div className="relative overflow-hidden rounded-3xl border-2 border-primary/40 bg-card">
            <div id="qr-reader" className={cn("w-full", !running && "hidden")} />
            {!running && (
              <div className="grid aspect-square place-items-center text-muted-foreground">
                <Camera className="size-16 opacity-40" />
              </div>
            )}
          </div>
          <Button
            variant={running ? "secondary" : "hero"}
            size="lg"
            className="w-full"
            disabled={!session.is_open && !running}
            onClick={() => setRunning((r) => !r)}
          >
            {running ? (
              <>
                <CameraOff className="size-5" /> إيقاف الكاميرا
              </>
            ) : (
              <>
                <Camera className="size-5" /> افتح الكاميرا
              </>
            )}
          </Button>
          {fb && <FeedbackCard fb={fb} />}
          <ManualCheckIn sessionId={session.id} open={session.is_open} />
        </>
      )}

      {session && tab === "staff" && canManageStaff && (
        <StaffCheckIn sessionId={session.id} open={session.is_open} />
      )}
    </div>
  );
}

function FeedbackCard({ fb }: { fb: Feedback }) {
  const cfg = {
    ok: { icon: CheckCircle2, cls: "bg-success text-success-foreground", title: "تم تسجيل الحضور" },
    duplicate: {
      icon: AlertCircle,
      cls: "bg-warning text-warning-foreground",
      title: "متسجل قبل كده",
    },
    not_found: {
      icon: XCircle,
      cls: "bg-destructive text-destructive-foreground",
      title: "كود غير معروف",
    },
  }[fb.kind];
  const Icon = cfg.icon;
  const stageLabel = fb.grade ? gradeLabelForSector(fb.grade, fb.sector ?? null) : null;
  const sectorLabel = fb.sector ? SECTOR_LABEL[fb.sector] : null;
  const metaLine = [stageLabel, sectorLabel, fb.servant ? `الخادم: ${fb.servant}` : null]
    .filter(Boolean)
    .join(" • ");

  return (
    <div
      key={`${fb.kind}${fb.name}${Date.now()}`}
      className={cn("animate-pop flex items-center gap-4 rounded-2xl p-4", cfg.cls)}
    >
      <Icon className="size-10 shrink-0" />
      <div>
        <p className="text-sm font-semibold opacity-80">{cfg.title}</p>
        {fb.name && <p className="text-xl font-black">{fb.name}</p>}
        {metaLine && <p className="text-sm opacity-90">{metaLine}</p>}
      </div>
    </div>
  );
}

function ManualCheckIn({ sessionId, open }: { sessionId: string; open: boolean }) {
  const [q, setQ] = useState("");
  const { data: me } = useMe();
  const { data: youth = [] } = useYouth();
  const { data: records = [] } = useQuery(sessionRecordsQuery(sessionId));
  const set = useSetAttendance(sessionId);
  const qc = useQueryClient();

  const allowedYouth = youth.filter((y) => canViewYouth(me, y));
  const list = q.trim() ? allowedYouth.filter((y) => matchesSearch(q, y.full_name, y.phone)) : [];

  function togglePresent(youthId: string, fullName: string, currentlyPresent: boolean) {
    set.mutate(
      { youthId, status: currentlyPresent ? null : "present" },
      {
        onSuccess: () => {
          qc.invalidateQueries({ queryKey: ["follow-up"] });
          toast.success(
            currentlyPresent ? `تم إلغاء تسجيل ${fullName}` : `تم تسجيل حضور ${fullName}`,
          );
        },
      },
    );
  }

  return (
    <div className="space-y-3 rounded-2xl bg-card p-4">
      <p className="font-bold">نسي الكارت؟ سجّل يدوي</p>
      <SearchBox value={q} onChange={setQ} />
      {!q.trim() && (
        <p className="text-xs text-muted-foreground">اكتب اسم أو موبايل المخدوم لتسجيله يدوياً.</p>
      )}
      {q.trim() && list.length === 0 && (
        <p className="text-xs text-muted-foreground">لا يوجد مخدوم مطابق في نطاق خدمتك.</p>
      )}
      {list.slice(0, 15).map((y) => {
        const present = records.some((r) => r.youth_id === y.id && r.status === "present");
        const stageName = gradeLabelForSector(y.grade, y.sector);
        const sectorName = y.sector && me?.hasFullAccess ? ` • ${SECTOR_LABEL[y.sector]}` : "";
        return (
          <div
            key={y.id}
            className="flex items-center justify-between gap-2 rounded-xl bg-muted/50 px-3 py-2"
          >
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{y.full_name}</p>
              <p className="text-xs text-muted-foreground">
                {stageName}
                {sectorName}
              </p>
            </div>
            <Button
              size="sm"
              variant={present ? "secondary" : "hero"}
              disabled={!open || set.isPending}
              onClick={() => togglePresent(y.id, y.full_name, present)}
            >
              {present ? (
                <>
                  <CheckCircle2 className="size-4 text-success" /> حاضر
                </>
              ) : (
                <>
                  <UserCheck className="size-4" /> تسجيل حضور
                </>
              )}
            </Button>
          </div>
        );
      })}
    </div>
  );
}

function StaffCheckIn({ sessionId, open }: { sessionId: string; open: boolean }) {
  const [q, setQ] = useState("");
  const { data: me } = useMe();
  const { data: servants = [] } = useQuery(servantsQuery);
  const qc = useQueryClient();

  const { data: staffRecords = [] } = useQuery({
    queryKey: ["staff-attendance", "session", sessionId],
    enabled: !!sessionId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("staff_attendance_records")
        .select("staff_id, status")
        .eq("session_id", sessionId);
      if (error) throw error;
      return data ?? [];
    },
  });

  const setStaffAttendance = useMutation({
    mutationFn: async ({
      staffId,
      present,
    }: {
      staffId: string;
      present: boolean;
    }) => {
      if (!sessionId) throw new Error("افتح اليوم أولاً");
      const { data: sessionRow, error: sessionError } = await supabase
        .from("attendance_sessions")
        .select("is_open")
        .eq("id", sessionId)
        .single();
      if (sessionError) throw sessionError;
      if (!canRecordAttendance(sessionRow)) {
        throw new Error("اليوم مغلق؛ يجب أن يفتحه أمين الخدمة أولاً");
      }

      if (present) {
        const { error } = await supabase
          .from("staff_attendance_records")
          .delete()
          .eq("session_id", sessionId)
          .eq("staff_id", staffId);
        if (error) throw error;
        return;
      }

      const { data: u } = await supabase.auth.getUser();
      if (!u.user) throw new Error("يجب تسجيل الدخول");

      const { error } = await supabase.from("staff_attendance_records").upsert(
        {
          session_id: sessionId,
          staff_id: staffId,
          status: "present",
          recorded_by: u.user.id,
          recorded_at: new Date().toISOString(),
        },
        { onConflict: "session_id,staff_id" },
      );
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["staff-attendance", "session", sessionId] });
      qc.invalidateQueries({ queryKey: ["staff-attendance", "year"] });
      qc.invalidateQueries({ queryKey: ["follow-up"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const allowedStaff = servants.filter((s) => {
    if (s.is_active === false) return false;
    if (me?.hasFullAccess) return true;
    if (me?.sector && s.sector) return s.sector === me.sector;
    return true;
  });

  const filtered = q.trim()
    ? allowedStaff.filter((s) => matchesSearch(q, s.full_name, s.phone))
    : allowedStaff;

  const presentIds = new Set(
    staffRecords.filter((r) => r.status === "present").map((r) => r.staff_id),
  );

  function toggleStaff(staffId: string, fullName: string, currentlyPresent: boolean) {
    setStaffAttendance.mutate(
      { staffId, present: currentlyPresent },
      {
        onSuccess: () => {
          toast.success(
            currentlyPresent
              ? `تم إلغاء تسجيل حضور ${fullName}`
              : `تم تسجيل حضور الخادم ${fullName}`,
          );
        },
      },
    );
  }

  return (
    <div className="space-y-3 rounded-2xl bg-card p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="font-bold">حضور الخدام</p>
        <span className="text-xs font-semibold tabular-nums text-muted-foreground">
          حاضر: {presentIds.size} / {allowedStaff.length}
        </span>
      </div>
      <SearchBox value={q} onChange={setQ} />

      {filtered.length === 0 ? (
        <p className="text-xs text-muted-foreground">لا يوجد خدام مطابقون في نطاق خدمتك.</p>
      ) : (
        <div className="space-y-2">
          {filtered.map((s) => {
            const isPresent = presentIds.has(s.id);
            const sectorLabel =
              s.sector && me?.hasFullAccess ? SECTOR_LABEL[s.sector as SectorKey] : null;
            return (
              <div
                key={s.id}
                className="flex items-center justify-between gap-2 rounded-xl bg-muted/50 px-3 py-2"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{s.full_name || "خادم"}</p>
                  {sectorLabel && (
                    <p className="text-xs text-muted-foreground">{sectorLabel}</p>
                  )}
                </div>
                <Button
                  size="sm"
                  variant={isPresent ? "secondary" : "hero"}
                  disabled={!open || setStaffAttendance.isPending}
                  onClick={() => toggleStaff(s.id, s.full_name || "خادم", isPresent)}
                >
                  {isPresent ? (
                    <>
                      <CheckCircle2 className="size-4 text-success" /> حاضر
                    </>
                  ) : (
                    <>
                      <UserCheck className="size-4" /> تسجيل حضور
                    </>
                  )}
                </Button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
