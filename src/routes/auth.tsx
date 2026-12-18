import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Check, Eye, EyeOff, Loader2 } from "lucide-react";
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

type SubmitPhase = "idle" | "loading" | "success";

function translateAuthError(message: string): string {
  const text = message.toLowerCase();

  if (text.includes("weak and easy to guess") || text.includes("password is known to be weak")) {
    return "كلمة المرور ضعيفة أو شائعة وسهلة التخمين، اختر كلمة مرور أقوى تحتوي على حروف وأرقام أو رموز.";
  }

  if (text.includes("password should be at least")) {
    return "كلمة المرور قصيرة، يجب أن تكون 6 أحرف على الأقل.";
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

function getPasswordHint(password: string): { text: string; tone: string } {
  if (!password) {
    return {
      text: "يفضل كلمة مرور قوية وسهلة التذكر (6 أحرف فأكثر).",
      tone: "text-muted-foreground",
    };
  }
  const hasVariety = /[a-zA-Z]/.test(password) && /[0-9\W_]/.test(password);
  if (password.length >= 12 && hasVariety) {
    return { text: "قوية جداً — الطول مع التنوع ممتاز.", tone: "text-emerald-400" };
  }
  if (password.length >= 8) {
    return { text: "جيدة — يمكنك زيادة الطول لثبات أعلى.", tone: "text-amber-300" };
  }
  return { text: "قصيرة — زوّد الأحرف لتحسين الأمان.", tone: "text-muted-foreground" };
}

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [sector, setSector] = useState<SectorKey>("sec_boys");
  const [grade, setGrade] = useState<Grade>("1st");
  const [phase, setPhase] = useState<SubmitPhase>("idle");
  const [spotlight, setSpotlight] = useState({ x: 50, y: 20, active: false });
  const navTimerRef = useRef<number | null>(null);

  const busy = phase !== "idle";
  const pwHint = getPasswordHint(password);

  useEffect(() => {
    return () => {
      if (navTimerRef.current !== null) {
        window.clearTimeout(navTimerRef.current);
      }
    };
  }, []);

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setSpotlight({ x, y, active: true });
  }

  async function forgot() {
    if (!email.trim()) {
      toast.error("اكتب الإيميل الأول");
      return;
    }
    setPhase("loading");
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) toast.error(error.message);
      else toast.success("لو الإيميل مسجل هيوصلك لينك تغيير الباسورد");
    } finally {
      setPhase("idle");
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setPhase("loading");

    try {
      if (mode === "in") {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw error;

        setPhase("success");
        navTimerRef.current = window.setTimeout(() => {
          navigate({ to: "/home", replace: true });
        }, 550);
      } else {
        const cleanEmail = email.trim();
        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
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
                email: cleanEmail,
                phone: phone.trim() || null,
                sector,
                stage: grade,
                assigned_grade: grade,
              } as never,
              { onConflict: "id" },
            );
        }

        setPhase("success");
        if (data.session) {
          navTimerRef.current = window.setTimeout(() => {
            navigate({ to: "/home", replace: true });
          }, 550);
        } else {
          toast.success("تم إنشاء الحساب؛ راجع بريدك الإلكتروني لتأكيد الحساب");
          navTimerRef.current = window.setTimeout(() => {
            setPhase("idle");
          }, 900);
        }
      }
    } catch (err) {
      setPhase("idle");
      toast.error(err instanceof Error ? translateAuthError(err.message) : "حدث خطأ");
    }
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-sm flex-col justify-center bg-hero px-5 py-10">
      <div
        onPointerMove={handlePointerMove}
        onPointerLeave={() => setSpotlight((s) => ({ ...s, active: false }))}
        className="relative overflow-hidden rounded-3xl border border-border/60 bg-card/80 p-5 shadow-xl backdrop-blur-md"
      >
        {/* طبقة إضاءة ناعمة تتحرك مع المؤشر وتنبض عند النجاح */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-opacity duration-500"
          style={{
            opacity: phase === "success" ? 0.9 : spotlight.active ? 0.75 : 0.35,
            background:
              phase === "success"
                ? "radial-gradient(circle at 50% 85%, rgba(16, 185, 129, 0.24), transparent 65%)"
                : `radial-gradient(circle at ${spotlight.x}% ${spotlight.y}%, rgba(251, 191, 36, 0.16), transparent 60%)`,
          }}
        />

        <div className="relative z-10">
          <Brand compact />
          <p className="mb-6 mt-1 text-muted-foreground">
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
              <div className="relative">
                <Input
                  id="pw"
                  type={showPassword ? "text" : "password"}
                  dir="ltr"
                  required
                  minLength={6}
                  disabled={busy}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pe-10"
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
                  className="absolute inset-y-0 end-0 flex items-center px-3 text-muted-foreground transition hover:text-foreground disabled:opacity-50"
                >
                  {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
              {mode === "up" && (
                <p className={`text-xs transition-colors ${pwHint.tone}`}>{pwHint.text}</p>
              )}
            </div>

            <Button
              type="submit"
              variant={phase === "success" ? "secondary" : "hero"}
              size="lg"
              disabled={busy}
              className={`w-full gap-2 transition-all duration-300 ${
                phase === "success"
                  ? "bg-emerald-600 text-white hover:bg-emerald-600"
                  : phase === "loading"
                    ? "scale-[0.99] opacity-95"
                    : "active:scale-[0.98]"
              }`}
            >
              {phase === "loading" && <Loader2 className="size-4 animate-spin" />}
              {phase === "success" && <Check className="size-4" />}
              <span>
                {phase === "loading"
                  ? mode === "in"
                    ? "جاري الدخول..."
                    : "جاري إنشاء الحساب..."
                  : phase === "success"
                    ? mode === "in"
                      ? "تم الدخول"
                      : "تم إنشاء الحساب"
                    : mode === "in"
                      ? "دخول"
                      : "إنشاء حساب"}
              </span>
            </Button>
          </form>

          {mode === "in" && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void forgot()}
              className="mt-4 block w-full text-center text-sm text-primary"
            >
              نسيت الباسورد؟
            </button>
          )}

          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setPhase("idle");
              setMode((m) => (m === "in" ? "up" : "in"));
            }}
            className="mt-5 block w-full text-center text-sm text-muted-foreground underline-offset-4 hover:underline"
          >
            {mode === "in" ? "معندكش حساب؟ أنشئ حساب جديد" : "عندك حساب بالفعل؟ سجل دخول"}
          </button>
        </div>
      </div>
    </div>
  );
}
