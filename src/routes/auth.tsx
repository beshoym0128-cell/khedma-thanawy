import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Brand } from "@/components/app/Brand";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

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

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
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
          options: { emailRedirectTo: window.location.origin + "/home", data: { full_name: name, phone } },
        });
        if (error) throw error;
        if (data.session) navigate({ to: "/home", replace: true });
        else toast.success("راجع بريدك الإلكتروني لتأكيد الحساب");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "حدث خطأ");
    } finally {
      setBusy(false);
    }
  }

  async function google() {
    setBusy(true);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: window.location.origin + "/home",
        },
      });
      if (error) throw error;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "تعذر الدخول بجوجل");
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-sm flex-col justify-center bg-hero px-5 py-10">
      <Brand compact />
      <p className="mb-8 mt-1 text-muted-foreground">{mode === "in" ? "أهلاً بيك يا خادم 👋" : "حساب خادم جديد"}</p>
      <form onSubmit={submit} className="space-y-4">
        {mode === "up" && (
          <>
            <div className="space-y-1.5"><Label htmlFor="n">الاسم</Label><Input id="n" required value={name} onChange={(e) => setName(e.target.value)} /></div>
            <div className="space-y-1.5"><Label htmlFor="p">الموبايل</Label><Input id="p" dir="ltr" value={phone} onChange={(e) => setPhone(e.target.value)} /></div>
          </>
        )}
        <div className="space-y-1.5"><Label htmlFor="e">البريد الإلكتروني</Label><Input id="e" type="email" dir="ltr" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        <div className="space-y-1.5"><Label htmlFor="pw">كلمة المرور</Label><Input id="pw" type="password" dir="ltr" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} /></div>
        <Button type="submit" variant="hero" size="lg" className="w-full" disabled={busy}>
          {mode === "in" ? "دخول" : "إنشاء حساب"}
        </Button>
      </form>
      <Button type="button" size="lg" onClick={google} disabled={busy} className="mt-3 w-full border border-[#747775] bg-[#FFFFFF] text-[#1F1F1F] hover:bg-[#FFFFFF]/90">
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.24-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>
        <span className="mr-2">دخول بحساب جوجل</span>
      </Button>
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