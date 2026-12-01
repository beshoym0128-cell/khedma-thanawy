import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Camera, CameraOff, CheckCircle2, Search, XCircle, AlertCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SessionBanner } from "@/components/app/SessionBanner";
import { sessionRecordsQuery, useSetAttendance, useTodaySession, useYouth } from "@/lib/queries";
import { GRADE_LABEL, type Grade } from "@/lib/attendance";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/scan")({
  head: () => ({ meta: [{ title: "مسح QR — خدمة ثانوي" }, { name: "description", content: "تسجيل الحضور بالـ QR" }, { property: "og:title", content: "مسح QR — خدمة ثانوي" }, { property: "og:description", content: "تسجيل الحضور بالـ QR" }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: ScanPage,
});

type Feedback = { kind: "ok" | "duplicate" | "not_found"; name?: string | undefined; grade?: Grade | undefined; servant?: string | null | undefined };

function beep(ok: boolean) {
  try {
    const ctx = new AudioContext();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.value = ok ? 880 : 220;
    o.connect(g); g.connect(ctx.destination);
    g.gain.setValueAtTime(0.2, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + (ok ? 0.25 : 0.5));
    o.start(); o.stop(ctx.currentTime + 0.5);
    navigator.vibrate?.(ok ? 80 : [60, 60, 60]);
  } catch { /* ignore */ }
}

function ScanPage() {
  const { data: session } = useTodaySession();
  const [running, setRunning] = useState(false);
  const [fb, setFb] = useState<Feedback | null>(null);
  const qc = useQueryClient();
  const scannerRef = useRef<{ stop: () => Promise<void>; clear: () => void } | null>(null);
  const lastRef = useRef<{ code: string; at: number }>({ code: "", at: 0 });
  const sessionId = session?.is_open ? session.id : undefined;

  useEffect(() => {
    if (!running || !sessionId) return;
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
            const { data, error } = await supabase.rpc("check_in_by_qr", { _session_id: sessionId, _code: code.trim() });
            if (error) { setFb({ kind: "not_found" }); beep(false); return; }
            const r = data as { result: Feedback["kind"]; name?: string; grade?: Grade; servant?: string | null };
            setFb({ kind: r.result, name: r.name, grade: r.grade, servant: r.servant });
            beep(r.result === "ok");
            qc.invalidateQueries({ queryKey: ["records"] });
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
      s?.stop().then(() => s.clear()).catch(() => {});
    };
  }, [running, sessionId, qc]);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-black">تسجيل الحضور</h1>
      <SessionBanner />
      {session && (
        <>
          <div className="relative overflow-hidden rounded-3xl border-2 border-primary/40 bg-card">
            <div id="qr-reader" className={cn("w-full", !running && "hidden")} />
            {!running && (
              <div className="grid aspect-square place-items-center text-muted-foreground"><Camera className="size-16 opacity-40" /></div>
            )}
          </div>
          <Button variant={running ? "secondary" : "hero"} size="lg" className="w-full" disabled={!session.is_open && !running} onClick={() => setRunning((r) => !r)}>
            {running ? <><CameraOff className="size-5" /> إيقاف الكاميرا</> : <><Camera className="size-5" /> افتح الكاميرا</>}
          </Button>
          {fb && <FeedbackCard fb={fb} />}
          <ManualCheckIn sessionId={session.id} open={session.is_open} />
        </>
      )}
    </div>
  );
}

function FeedbackCard({ fb }: { fb: Feedback }) {
  const cfg = {
    ok: { icon: CheckCircle2, cls: "bg-success text-success-foreground", title: "تم تسجيل الحضور" },
    duplicate: { icon: AlertCircle, cls: "bg-warning text-warning-foreground", title: "متسجل قبل كده" },
    not_found: { icon: XCircle, cls: "bg-destructive text-destructive-foreground", title: "كود غير معروف" },
  }[fb.kind];
  const Icon = cfg.icon;
  return (
    <div key={`${fb.kind}${fb.name}${Date.now()}`} className={cn("animate-pop flex items-center gap-4 rounded-2xl p-4", cfg.cls)}>
      <Icon className="size-10 shrink-0" />
      <div>
        <p className="text-sm font-semibold opacity-80">{cfg.title}</p>
        {fb.name && <p className="text-xl font-black">{fb.name}</p>}
        {fb.grade && <p className="text-sm opacity-90">{GRADE_LABEL[fb.grade]}{fb.servant ? ` • الخادم: ${fb.servant}` : ""}</p>}
      </div>
    </div>
  );
}

function ManualCheckIn({ sessionId, open }: { sessionId: string; open: boolean }) {
  const [q, setQ] = useState("");
  const { data: youth = [] } = useYouth();
  const { data: records = [] } = useQuery(sessionRecordsQuery(sessionId));
  const set = useSetAttendance(sessionId);
  const list = q.trim() ? youth.filter((y) => y.full_name.includes(q.trim()) || y.phone?.includes(q.trim())) : [];
  return (
    <div className="space-y-3 rounded-2xl bg-card p-4">
      <p className="font-bold">نسي الكارت؟ سجّل يدوي</p>
      <div className="relative">
        <Search className="absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input className="pr-9" placeholder="ابحث بالاسم أو الموبايل" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {list.slice(0, 15).map((y) => {
        const present = records.some((r) => r.youth_id === y.id && r.status === "present");
        return (
          <div key={y.id} className="flex items-center justify-between gap-2 rounded-xl bg-muted/50 px-3 py-2">
            <div><p className="font-semibold">{y.full_name}</p><p className="text-xs text-muted-foreground">{GRADE_LABEL[y.grade]}</p></div>
            <Button size="sm" variant={present ? "success" : "outline"} disabled={!open || set.isPending} onClick={() => set.mutate({ youthId: y.id, status: present ? null : "present" })}>
              {present ? "حاضر ✓" : "سجّل حضور"}
            </Button>
          </div>
        );
      })}
      {q.trim() && list.length === 0 && <p className="text-sm text-muted-foreground">مفيش نتائج في مجموعتك</p>}
    </div>
  );
}
