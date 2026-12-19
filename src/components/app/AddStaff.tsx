import { useId, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createClient } from "@supabase/supabase-js";
import { UserPlus, LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ROLE_LABEL, canAssignRole, useMe, type Role } from "@/lib/queries";
import { GRADES, type Grade } from "@/lib/attendance";
import { SECTORS, SECTOR_LABEL, gradeLabelForSector, type SectorKey } from "@/lib/ministry";

const ROLE_OPTIONS: Role[] = ["servant", "admin", "sector_lead", "developer"];

function createTransientAuthClient() {
  const url = import.meta.env["VITE_SUPABASE_URL"] as string;
  const key =
    (import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] as string) ||
    (import.meta.env["VITE_SUPABASE_ANON_KEY"] as string);
  return createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

function normalizePhone(value: string): string | null {
  const cleaned = value
    .replace(/[٠-٩۰-۹]/g, (c) =>
      String("٠١٢٣٤٥٦٧٨٩".includes(c) ? "٠١٢٣٤٥٦٧٨٩".indexOf(c) : "۰۱۲۳۴۵۶۷۸۹".indexOf(c)),
    )
    .trim();
  return cleaned ? cleaned : null;
}

export function AddStaff({
  defaultSector,
  onDone,
}: {
  defaultSector?: SectorKey | null;
  onDone?: () => void;
}) {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const prefix = useId();

  const [open, setOpen] = useState(false);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [sector, setSector] = useState<string>(defaultSector ?? "");
  const [grade, setGrade] = useState<string>("all");
  const [role, setRole] = useState<Role>("servant");
  const [error, setError] = useState("");

  const availableRoles = me ? ROLE_OPTIONS.filter((r) => canAssignRole(me.role, r)) : [];
  const defaultGrade = me?.stage && me.stage !== "all" ? me.stage : "all";
  const lockSector = !me?.hasFullAccess && !!me?.sector;
  const lockGrade = !me?.hasFullAccess && !!me?.stage && me.stage !== "all";

  const resetForm = () => {
    setFullName("");
    setEmail("");
    setPhone("");
    setPassword("");
    setSector(defaultSector ?? me?.sector ?? "");
    setGrade(defaultGrade);
    setRole(availableRoles.includes("servant") ? "servant" : availableRoles[0] ?? "servant");
    setError("");
  };

  const createStaff = useMutation({
    mutationFn: async () => {
      if (!me) throw new Error("يجب تسجيل الدخول");
      if (!fullName.trim()) throw new Error("اكتب اسم الخادم");
      if (!email.trim()) throw new Error("اكتب البريد الإلكتروني");
      if (password.length < 8) throw new Error("كلمة المرور يجب أن تكون 8 أحرف على الأقل");
      if (!canAssignRole(me.role, role)) {
        throw new Error("لا يمكنك تعيين رتبة أعلى من رتبتك الحالية");
      }

      const authClient = createTransientAuthClient();
      const { data: signUpData, error: signUpError } = await authClient.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            full_name: fullName.trim(),
          },
        },
      });

      if (signUpError) throw signUpError;
      const userId = signUpData.user?.id;
      if (!userId) {
        throw new Error("تعذر إنشاء حساب المستخدم");
      }

      const effectiveSector = lockSector ? me?.sector ?? "" : sector;
      const effectiveGrade = lockGrade ? defaultGrade : grade;
      const stageValue = effectiveGrade === "all" ? null : effectiveGrade;
      const sectorValue = effectiveSector || null;
      const phoneValue = normalizePhone(phone);

      const { error: profileError } = await supabase
        .from("profiles")
        .upsert(
          {
            id: userId,
            full_name: fullName.trim(),
            email: email.trim(),
            phone: phoneValue,
            sector: sectorValue,
            stage: stageValue,
            assigned_grade: effectiveGrade,
            is_approved: true,
            is_active: true,
          } as never,
          { onConflict: "id" },
        );

      if (profileError) throw profileError;

      const { error: roleDeleteError } = await supabase
        .from("user_roles")
        .delete()
        .eq("user_id", userId);
      if (roleDeleteError) throw roleDeleteError;

      const { error: roleInsertError } = await supabase
        .from("user_roles")
        .insert({
          user_id: userId,
          role,
        } as never);
      if (roleInsertError) throw roleInsertError;
    },
    onSuccess: async () => {
      await Promise.all(["me", "servants", "youth"].map((key) => qc.invalidateQueries({ queryKey: [key] })));
      onDone?.();
      setOpen(false);
      resetForm();
      toast.success("تم إضافة الخادم بنجاح");
    },
    onError: (e: Error) => {
      setError(e.message);
    },
  });

  if (!me || (!me.hasFullAccess && !me.isAdmin)) return null;

  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (createStaff.isPending) return;
        if (value) resetForm();
        setOpen(value);
      }}
    >
      <DialogTrigger asChild>
        <Button variant="hero" size="sm">
          <UserPlus className="size-4" />
          إضافة خادم
        </Button>
      </DialogTrigger>
      <DialogContent dir="rtl" className="max-h-[90dvh] overflow-y-auto" aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>إضافة خادم جديد</DialogTitle>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            setError("");
            createStaff.mutate();
          }}
        >
          <div className="space-y-1">
            <Label htmlFor={`${prefix}-name`}>اسم الخادم</Label>
            <Input
              id={`${prefix}-name`}
              required
              disabled={createStaff.isPending}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="مثال: مينا عادل"
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor={`${prefix}-email`}>البريد الإلكتروني</Label>
            <Input
              id={`${prefix}-email`}
              type="email"
              required
              dir="ltr"
              disabled={createStaff.isPending}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="servant@example.com"
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor={`${prefix}-phone`}>رقم التليفون</Label>
            <Input
              id={`${prefix}-phone`}
              type="tel"
              dir="ltr"
              inputMode="tel"
              disabled={createStaff.isPending}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="01xxxxxxxxx"
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor={`${prefix}-password`}>كلمة المرور</Label>
            <Input
              id={`${prefix}-password`}
              type="password"
              required
              minLength={8}
              dir="ltr"
              disabled={createStaff.isPending}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="8 أحرف أو أكثر"
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor={`${prefix}-sector`}>القطاع</Label>
            <select
              id={`${prefix}-sector`}
              className="h-10 w-full rounded-md border border-input bg-background px-2 text-sm disabled:opacity-60"
              value={sector}
              disabled={createStaff.isPending || lockSector}
              onChange={(e) => setSector(e.target.value)}
            >
              {!lockSector && <option value="">كل القطاعات / لم يحدد</option>}
              {(lockSector && me?.sector ? [me.sector] : SECTORS).map((s) => (
                <option key={s} value={s}>
                  {SECTOR_LABEL[s]}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <Label htmlFor={`${prefix}-grade`}>المرحلة</Label>
            <select
              id={`${prefix}-grade`}
              className="h-10 w-full rounded-md border border-input bg-background px-2 text-sm disabled:opacity-60"
              value={grade}
              disabled={createStaff.isPending || lockGrade}
              onChange={(e) => setGrade(e.target.value)}
            >
              <option value="all">لم تحدد مرحلة</option>
              {GRADES.map((g) => (
                <option key={g} value={g}>
                  {gradeLabelForSector(g as Grade, sector || null)}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <Label htmlFor={`${prefix}-role`}>الصلاحية</Label>
            <select
              id={`${prefix}-role`}
              className="h-10 w-full rounded-md border border-input bg-background px-2 text-sm"
              value={role}
              disabled={createStaff.isPending}
              onChange={(e) => {
                const nextRole = e.target.value as Role;
                if (availableRoles.includes(nextRole)) setRole(nextRole);
              }}
            >
              {availableRoles.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABEL[r]}
                </option>
              ))}
            </select>
          </div>

          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}

          <div className="flex gap-2">
            <Button type="submit" variant="hero" className="flex-1" disabled={createStaff.isPending}>
              {createStaff.isPending && <LoaderCircle className="size-4 animate-spin" />}
              حفظ الخادم
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={createStaff.isPending}
              onClick={() => setOpen(false)}
            >
              إلغاء
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
