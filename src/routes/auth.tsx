import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Brand } from "@/components/app/Brand";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { GRADES, type Grade } from "@/lib/attendance";
import { SECTORS, SECTOR_LABEL, gradeLabelForSector, type SectorKey } from "@/lib/ministry";

/** يحوّل dd/mm/yyyy (بأرقام عربية أو إنجليزية) إلى YYYY-MM-DD، أو null لو مش صحيح */
function parseBirthDate(raw: string): string | null {
  const cleaned = raw
    .replace(/[٠-٩]/g, (c) => String("٠١٢٣٤٥٦٧٨٩".indexOf(c)))
    .replace(/[۰-۹]/g, (c) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(c)))
    .trim();
  const m = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(cleaned);
  if (!m) return null;
  const day = Number(m[1]);
  const month = Number(m[2]);
  const year = Number(m[3]);
  const dt = new Date(year, month - 1, day);
  if (dt.getFullYear() !== year || dt.getMonth() !== month - 1 || dt.getDate() !== day) return null;
  if (year < 1900 || dt > new Date()) return null;
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "تسجيل الدخول — سند" },
      { name: "description", content: "دخول الخدام والأمناء لنظام الحضور والافتقاد" },
      { property: "og:title", content: "تسجيل الدخول — سند" },
      { property: "og:description", content: "دخول الخدام والأمناء لنظام الحضور والافتقاد" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

const selectCls = "h-10 w-full rounded-md border border-input bg-background px-2 text-sm";

function translateAuthError(message: string): string {
  const text = message.toLowerCase();

  if (text.includes("weak and easy to guess") || text.includes("password is known to be weak")) {
    return "كلمة المرور ضعيفة أو شائعة وسهلة التخمين، اختر كلمة مرور أقوى تحتوي على حروف وأرقام أو رموز.";
  }

  if (text.includes("password should be at least")) {
    return "كلمة المرور قصيرة، يجب أن تكون 8 أحرف على الأقل.";
  }

  if (text.includes("user already registered") || text.includes("already been registered") || text.includes("already registered")) {
    return "هذا البريد الإلكتروني مسجل بالفعل، جرّب تسجيل الدخول.";
  }

  if (text.includes("invalid login credentials")) {
    return "البريد الإلكتروني أو كلمة المرور غير صحيحة.";
  }

  if (text.includes("email not confirmed")) {
    return "يرجى تأكيد البريد الإلكتروني أولاً قبل تسجيل الدخول.";
  }

  if (text.includes("invalid email")) {
    return "صيغة البريد الإلكتروني غير صحيحة.";
  }

  if (text.includes("rate limit") || text.includes("too many requests")) {
    return "محاولات كثيرة في وقت قصير، انتظر قليلاً ثم حاول مرة أخرى.";
  }

  return message || "حدث خطأ";
}

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [sector, setSector] = useState<SectorKey>("sec_boys");
  const [grade, setGrade] = useState<Grade>("1st");
  const [busy, setBusy] = useState(false);

  async function forgot() {
    if (!email.trim()) { toast.error("اكتب الإيميل الأول"); return; }
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/reset-password` });
    if (error) toast.error(error.message); else toast.success("لو الإيميل مسجل هيوصلك لينك تغيير الباسورد");
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "in") {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
        navigate({ to: "/home", replace: true });
      } else {
        const cleanEmail = email.trim();
        if (password.length < 8) throw new Error("كلمة المرور يجب أن تكون 8 أحرف على الأقل");
        if (!phone.trim()) throw new Error("رقم التليفون مطلوب");
        if (!birthDate.trim()) throw new Error("تاريخ الميلاد مطلوب");
        const birthIso = parseBirthDate(birthDate);
        if (!birthIso) throw new Error("تاريخ الميلاد لازم يكون بالشكل dd/mm/yyyy");
        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            emailRedirectTo: window.location.origin + "/home",
            data: {
              full_name: name.trim(),
              phone: phone.trim() || null,
              birth_date: birthIso,
              sector,
              stage: grade,
              assigned_grade: grade,
            },
          },
        });
        if (error) throw error;

        // القطاع والمرحلة بيتسجلوا مع الحساب نفسه (من بيانات التسجيل)، وأمين الخدمة بيوافق بعد كده
        if (data.session) {
          toast.success("تم إنشاء الحساب. هتشوف مخدوميك بعد ما أمين الخدمة يوافق على حسابك");
          navigate({ to: "/home", replace: true });
        }
        else toast.success("تم إنشاء الحساب؛ راجع بريدك الإلكتروني لتأكيد الحساب");
      }
    } catch (err) {
      toast.error(err instanceof Error ? translateAuthError(err.message) : "حدث خطأ");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-sm flex-col justify-center bg-hero px-5 py-10">
      <Brand compact />
      <p className="mb-8 mt-1 text-muted-foreground">
        {mode === "in" ? "أهلاً بيك يا خادم 👋" : "حساب خادم جديد"}
      </p>

      <form onSubmit={submit} className="space-y-4">
        {mode === "up" && (
          <>
            <div className="space-y-1.5">
              <Label htmlFor="n">الاسم</Label>
              <Input
                id="n"
                required
                disabled={busy}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="p">الموبايل</Label>
              <Input
                id="p"
                dir="ltr"
                required
                disabled={busy}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="bd">تاريخ الميلاد (dd/mm/yyyy)</Label>
              <Input
                id="bd"
                dir="ltr"
                required
                inputMode="numeric"
                placeholder="dd/mm/yyyy"
                disabled={busy}
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sec">القطاع</Label>
              <select
                id="sec"
                className={selectCls}
                disabled={busy}
                value={sector}
                onChange={(e) => setSector(e.target.value as SectorKey)}
              >
                {SECTORS.map((s) => (
                  <option key={s} value={s}>
                    {SECTOR_LABEL[s]}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="gr">المرحلة</Label>
              <select
                id="gr"
                className={selectCls}
                disabled={busy}
                value={grade}
                onChange={(e) => setGrade(e.target.value as Grade)}
              >
                {GRADES.map((g) => (
                  <option key={g} value={g}>
                    {gradeLabelForSector(g, sector)}
                  </option>
                ))}
              </select>
            </div>
          </>
        )}

        <div className="space-y-1.5">
          <Label htmlFor="e">البريد الإلكتروني</Label>
          <Input
            id="e"
            type="email"
            dir="ltr"
            required
            disabled={busy}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="pw">كلمة المرور</Label>
          <Input
            id="pw"
            type="password"
            dir="ltr"
            required
            minLength={mode === "up" ? 8 : undefined}
            disabled={busy}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>

        <Button type="submit" variant="hero" size="lg" className="w-full" disabled={busy}>
          {mode === "in" ? "دخول" : "إنشاء حساب"}
        </Button>
      </form>

      {mode === "in" && (
        <button type="button" disabled={busy} onClick={() => void forgot()} className="mt-4 text-center text-sm text-primary">
          نسيت الباسورد؟
        </button>
      )}

      <button
        type="button"
        disabled={busy}
        onClick={() => setMode((m) => (m === "in" ? "up" : "in"))}
        className="mt-6 text-center text-sm text-muted-foreground underline-offset-4 hover:underline"
      >
        {mode === "in" ? "معندكش حساب؟ أنشئ حساب جديد" : "عندك حساب بالفعل؟ سجل دخول"}
      </button>
    </div>
  );
}
