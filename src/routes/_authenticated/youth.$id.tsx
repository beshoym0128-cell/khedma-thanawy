import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Download, Phone, Share2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { EditYouth } from "@/components/app/EditYouth";
import { AttendanceHistory, AttendanceSummary } from "@/components/app/AttendanceSummary";
import { DeleteYouth } from "@/components/app/DeleteYouth";
import { YouthAvatar } from "@/components/app/YouthAvatar";
import { useYouth, useMe, personHistoryQuery, type YouthRow } from "@/lib/queries";
import { canViewYouth, gradeLabelForSector, SECTOR_LABEL } from "@/lib/ministry";

export const Route = createFileRoute("/_authenticated/youth/$id")({
  head: () => ({
    meta: [
      { title: "ملف المخدوم — خدمة إعدادي وثانوي" },
      { name: "description", content: "بيانات المخدوم وكارت الـ QR" },
      { property: "og:title", content: "ملف المخدوم — خدمة إعدادي وثانوي" },
      { property: "og:description", content: "بيانات المخدوم وتعديلها وكارت الحضور" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: YouthPage,
});

async function drawCard(canvas: HTMLCanvasElement, y: YouthRow) {
  const W = 1080, H = 1350;
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  const css = getComputedStyle(document.documentElement);
  const c = (v: string) => css.getPropertyValue(v).trim();
  ctx.fillStyle = c("--background"); ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = c("--primary"); ctx.beginPath(); ctx.arc(W, 0, 520, 0, Math.PI * 2); ctx.globalAlpha = 0.25; ctx.fill();
  ctx.fillStyle = c("--accent"); ctx.beginPath(); ctx.arc(0, H, 460, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
  await document.fonts.ready;
  ctx.direction = "rtl"; ctx.textAlign = "center";
  ctx.fillStyle = c("--primary"); ctx.font = "800 48px Cairo";
  ctx.fillText(y.sector ? `خدمة إعدادي وثانوي • ${SECTOR_LABEL[y.sector]}` : "خدمة إعدادي وثانوي", W / 2, 140);
  const { default: QRCode } = await import("qrcode");
  const qr = await QRCode.toDataURL(y.qr_code_value, { width: 720, margin: 2, errorCorrectionLevel: "H" });
  const img = new Image(); img.src = qr; await img.decode();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath(); ctx.roundRect(160, 220, 760, 760, 48); ctx.fill();
  ctx.drawImage(img, 180, 240, 720, 720);
  ctx.fillStyle = c("--foreground"); ctx.font = "900 76px Cairo";
  ctx.fillText(y.full_name, W / 2, 1110);
  ctx.fillStyle = c("--muted-foreground"); ctx.font = "600 44px Cairo";
  ctx.fillText(gradeLabelForSector(y.grade, y.sector), W / 2, 1190);
  return canvas;
}

function YouthPage() {
  const navigate = useNavigate();
  const { id } = Route.useParams();
  const { data: me } = useMe();
  const { data: youth = [], isLoading } = useYouth();
  const { data: history, isPending: historyPending, error: historyError } = useQuery(personHistoryQuery(id));
  const sessions = history?.sessions ?? [];
  const records = history?.records ?? [];
  const y = youth.find((v) => v.id === id);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => { if (y && canvasRef.current) void drawCard(canvasRef.current, y); }, [y]);

  if (isLoading) return <div className="h-64 animate-pulse rounded-2xl bg-card" />;
  if (!y || !canViewYouth(me, y)) return <p className="text-muted-foreground">المخدوم غير موجود أو خارج نطاق خدمتك.</p>;

  const fileName = `QR-${y.full_name}.png`;
  const youthName = y.full_name;
  async function download() {
    if (!canvasRef.current) return;
    const a = document.createElement("a");
    a.href = canvasRef.current.toDataURL("image/png");
    a.download = fileName; a.click();
  }
  async function share() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/png"));
    const file = blob && new File([blob], fileName, { type: "image/png" });
    if (file && navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: "كارت الحضور", text: `كارت الحضور بتاعك يا ${youthName} 🎉` }).catch(() => {});
    } else download();
  }

  const stageLabel = gradeLabelForSector(y.grade, y.sector);
  const metaLine = [
    stageLabel,
    y.sector ? SECTOR_LABEL[y.sector] : null,
    y.servant ? `الخادم: ${y.servant.full_name}` : null,
  ]
    .filter(Boolean)
    .join(" • ");

  return (
    <div className="space-y-5">
      <Link to="/group" className="inline-flex items-center gap-1 text-sm text-muted-foreground"><ArrowRight className="size-4" /> رجوع</Link>
      <div>
        <div className="flex items-start justify-between gap-3"><h1 className="min-w-0 break-words text-2xl font-black">{y.full_name}</h1><EditYouth youth={y} /></div>
        <p className="text-muted-foreground">{metaLine}</p>
        <div className="mt-3"><AttendanceSummary youth={y} sessions={sessions} records={records} /></div>
      </div>
      {historyPending ? <p className="text-muted-foreground">جاري تحميل سجل الحضور…</p> : historyError ? <p role="alert" className="text-destructive">تعذر تحميل الحضور</p> : <AttendanceHistory person={y} sessions={sessions} records={records} />}
      <YouthAvatar youth={y} large />
      <div className="grid grid-cols-2 gap-2 text-sm">
        {y.phone && <a href={`tel:${y.phone}`} className="flex items-center gap-2 rounded-xl bg-card p-3"><Phone className="size-4 text-primary" /><span dir="ltr">{y.phone}</span></a>}
        {y.parent_phone && <a href={`tel:${y.parent_phone}`} className="flex items-center gap-2 rounded-xl bg-card p-3"><Phone className="size-4 text-accent" />ولي الأمر</a>}
      </div>
      <div className="rounded-3xl bg-card p-3">
        <canvas ref={canvasRef} className="w-full rounded-2xl" />
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Button variant="whatsapp" onClick={share}><Share2 className="size-4" /> مشاركة</Button>
          <Button variant="secondary" onClick={download}><Download className="size-4" /> تحميل</Button>
        </div>
      </div>
      <div className="space-y-2">
        <p className="font-bold">تاريخ الميلاد</p>
        <p className="text-sm text-muted-foreground">{y.birth_date ? new Date(`${y.birth_date}T12:00:00`).toLocaleDateString("ar-EG") : "غير مسجل"}</p>
      </div>
      <div className="space-y-2">
        <p className="font-bold">ملاحظات الافتقاد</p>
        <p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">{y.notes || "لا توجد ملاحظات"}</p>
      </div>
      <dl className="space-y-2 text-sm">
        <div><dt className="font-bold">الرقم القومي</dt><dd className="text-muted-foreground" dir="ltr">{y.national_id || 'غير مسجل'}</dd></div>
        <div><dt className="font-bold">أب الاعتراف</dt><dd className="text-muted-foreground">{y.confession_father || 'غير مسجل'}</dd></div>
        <div><dt className="font-bold">العنوان</dt><dd className="break-words text-muted-foreground">{y.address || 'غير مسجل'}</dd></div>
      </dl>
      <DeleteYouth youth={y} onDeleted={() => { void navigate({ to: '/manage' }); }} />
    </div>
  );
}
