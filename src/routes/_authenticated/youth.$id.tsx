import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Download, Phone, Share2 } from "lucide-react";
import QRCode from "qrcode";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { PctBadge } from "@/components/app/PctBadge";
import { useYouth, yearRecordsQuery, yearSessionsQuery, type YouthRow } from "@/lib/queries";
import { attendancePct, GRADE_LABEL, monthStart, todayISO, yearStart } from "@/lib/attendance";

export const Route = createFileRoute("/_authenticated/youth/$id")({
  head: () => ({ meta: [{ title: "ملف الشاب — خدمة ثانوي" }, { name: "description", content: "بيانات الشاب وكارت الـ QR" }] }),
  component: YouthPage,
});

async function drawCard(canvas: HTMLCanvasElement, y: YouthRow) {
  const W = 1080, H = 1350;
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  const css = getComputedStyle(document.documentElement);
  const c = (v: string) => css.getPropertyValue(v).trim();
  ctx.fillStyle = c("--background"); ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = c("--primary"); ctx.beginPath(); ctx.arc(W, 0, 520, 0, Math.PI * 2); ctx.globalAlpha = 0.25; ctx.fill();
  ctx.fillStyle = c("--accent"); ctx.beginPath(); ctx.arc(0, H, 460, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
  await document.fonts.ready;
  ctx.direction = "rtl"; ctx.textAlign = "center";
  ctx.fillStyle = c("--primary"); ctx.font = "800 48px Cairo";
  ctx.fillText("خدمة ثانوي", W / 2, 140);
  const qr = await QRCode.toDataURL(y.qr_code_value, { width: 720, margin: 2, errorCorrectionLevel: "H" });
  const img = new Image(); img.src = qr; await img.decode();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath(); ctx.roundRect(160, 220, 760, 760, 48); ctx.fill();
  ctx.drawImage(img, 180, 240, 720, 720);
  ctx.fillStyle = c("--foreground"); ctx.font = "900 76px Cairo";
  ctx.fillText(y.full_name, W / 2, 1110);
  ctx.fillStyle = c("--muted-foreground"); ctx.font = "600 44px Cairo";
  ctx.fillText(GRADE_LABEL[y.grade], W / 2, 1190);
  return canvas;
}

function YouthPage() {
  const { id } = Route.useParams();
  const { data: youth = [], isLoading } = useYouth();
  const { data: sessions = [] } = useQuery(yearSessionsQuery);
  const { data: records = [] } = useQuery(yearRecordsQuery);
  const y = youth.find((v) => v.id === id);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [notes, setNotes] = useState("");
  const [birth, setBirth] = useState("");
  const qc = useQueryClient();

  useEffect(() => { if (y) { setNotes(y.notes ?? ""); setBirth(y.birth_date ?? ""); } }, [y]);
  useEffect(() => { if (y && canvasRef.current) void drawCard(canvasRef.current, y); }, [y]);

  if (isLoading) return <div className="h-64 animate-pulse rounded-2xl bg-card" />;
  if (!y) return <p className="text-muted-foreground">الشاب غير موجود أو مش في مجموعتك.</p>;

  const fileName = `QR-${y.full_name}.png`;
  async function download() {
    const a = document.createElement("a");
    a.href = canvasRef.current!.toDataURL("image/png");
    a.download = fileName; a.click();
  }
  async function share() {
    const blob = await new Promise<Blob | null>((r) => canvasRef.current!.toBlob(r, "image/png"));
    const file = blob && new File([blob], fileName, { type: "image/png" });
    if (file && navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: "كارت الحضور", text: `كارت الحضور بتاعك يا ${y!.full_name} 🎉` }).catch(() => {});
    } else download();
  }
  async function saveBirth() {
    const { error } = await supabase.from("youth").update({ birth_date: birth || null }).eq("id", y!.id);
    if (error) { toast.error(error.message); return; }
    toast.success("اتحفظ تاريخ الميلاد");
    qc.invalidateQueries({ queryKey: ["youth"] });
  }
  async function saveNotes() {
    const { error } = await supabase.from("youth").update({ notes }).eq("id", y!.id);
    if (error) { toast.error(error.message); return; }
    toast.success("اتحفظت الملاحظات");
    qc.invalidateQueries({ queryKey: ["youth"] });
  }

  return (
    <div className="space-y-5">
      <Link to="/group" className="inline-flex items-center gap-1 text-sm text-muted-foreground"><ArrowRight className="size-4" /> رجوع</Link>
      <div>
        <h1 className="text-2xl font-black">{y.full_name}</h1>
        <p className="text-muted-foreground">{GRADE_LABEL[y.grade]}{y.servant ? ` • الخادم: ${y.servant.full_name}` : ""}</p>
        <div className="mt-3 flex gap-2">
          <PctBadge pct={attendancePct(y, sessions, records, monthStart(), todayISO())} label="الشهر" />
          <PctBadge pct={attendancePct(y, sessions, records, yearStart(), todayISO())} label="السنة" />
        </div>
      </div>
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
        <div className="flex gap-2">
          <Input type="date" dir="ltr" value={birth} onChange={(e) => setBirth(e.target.value)} aria-label="تاريخ الميلاد" />
          <Button variant="outline" onClick={saveBirth}>حفظ</Button>
        </div>
      </div>
      <div className="space-y-2">
        <p className="font-bold">ملاحظات الافتقاد</p>
        <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={4} />
        <Button variant="outline" onClick={saveNotes}>حفظ</Button>
      </div>
    </div>
  );
}
