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

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [sector, setSector] = useState<SectorKey>("sec_boys");
  const [grade, setGrade] = useState<Grade>("1st");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "in") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        navigate({ to: "/home", replace: true });
      } else {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: window.location.origin + "/home",
            data: {
              full_name: name.trim(),
              phone: phone.trim() || null,
              sector,
              stage: grade,
              assigned_grade: grade,
            },
          },
        });
        if (error) throw error;

        const userId = data.user?.id;
        if (data.session && userId) {
          await supabase
            .from("profiles")
            .upsert(
              {
                id: userId,
                full_name: name.trim(),
                email: email.trim(),
                phone: phone.trim() || null,
                sector,
                stage: grade,
                assigned_grade: grade,
              } as never,
              { onConflict: "id" },
            );
        }

        if (data.session) navigate({ to: "/home", replace: true });
        else toast.success("تم إنشاء الحساب؛ راجع بريدك الإلكتروني لتأكيد الحساب");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "حدث خطأ");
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
                disabled={busy}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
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
            minLength={6}
            disabled={busy}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        <Button type="submit" variant="hero" size="lg" className="w-full" disabled={busy}>
          {mode === "in" ? "دخول" : "إنشاء حساب"}
        </Button>
      </form>
      <button
        type="button"
        onClick={() => setMode((m) => (m === "in" ? "up" : "in"))}
        className="mt-6 text-center text-sm text-muted-foreground underline-offset-4 hover:underline"
      >
        {mode === "in" ? "معندكش حساب؟ أنشئ حساب جديد" : "عندك حساب بالفعل؟ سجل دخول"}
      </button>
    </div>
  );
}
