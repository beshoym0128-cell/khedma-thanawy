import { useId, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Pencil, Settings, LoaderCircle, CheckCircle2, UserX, UserCheck, PhoneCall } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ROLE_LABEL, canAssignRole, useMe, type Role } from "@/lib/queries";import { useId, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Pencil, Settings, LoaderCircle, CheckCircle2, UserX, UserCheck, PhoneCall } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ROLE_LABEL, canAssignRole, useMe, type Role } from "@/lib/queries";
import { GRADES, type Grade } from "@/lib/attendance";
import { SECTORS, SECTOR_LABEL, canViewStaff, gradeLabelForSector, type SectorKey } from "@/lib/ministry";
import { staffUpdate } from "@/lib/editing";
import { ChangePassword } from "./ChangePassword";

type Staff = {
  id: string;
  full_name: string;
  email: string | null;
  phone?: string | null;
  birth_date?: string | null;
  assigned_grade: string;
  stage?: string | null;
  sector?: SectorKey | null;
  role: Role;
  is_approved?: boolean;
  is_active?: boolean;
};

const ROLE_OPTIONS: Role[] = ["servant", "admin", "sector_lead", "developer"];

function isSectorGeneralRole(r: Role | string | null | undefined) {
  return r === "sector_lead" || r === "developer";
}

function normalizeDigits(value: string): string {
  return value.replace(/[٠-٩۰-۹]/g, (c) =>
    String("٠١٢٣٤٥٦٧٨٩".includes(c) ? "٠١٢٣٤٥٦٧٨٩".indexOf(c) : "۰۱۲۳۴۵٦٧٨٩".indexOf(c)),
  );
}

function normalizePhone(value: string): string | null {
  const cleaned = normalizeDigits(value).trim();
  return cleaned ? cleaned : null;
}

/** يحوّل قيمة تاريخ مخزنة (YYYY-MM-DD أو DD/MM/YYYY) إلى dd/mm/yyyy للعرض داخل حقل الإدخال */
function toDisplayBirthDateInput(raw: string | null | undefined): string {
  if (!raw) return "";
  const trimmed = normalizeDigits(raw).trim();
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
  if (isoMatch) {
    return `${isoMatch[3]}/${isoMatch[2]}/${isoMatch[1]}`;
  }
  return trimmed;
}

/** يحوّل إدخال dd/mm/yyyy إلى YYYY-MM-DD للتخزين في قاعدة البيانات */
function parseBirthDateToIso(raw: string): string | null {
  const cleaned = normalizeDigits(raw).trim();
  if (!cleaned) return null;

  const dmyMatch = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(cleaned);
  if (dmyMatch) {
    const day = Number(dmyMatch[1]);
    const month = Number(dmyMatch[2]);
    const year = Number(dmyMatch[3]);
    const dt = new Date(year, month - 1, day);
    if (
      month < 1 ||
      month > 12 ||
      day < 1 ||
      day > 31 ||
      dt.getFullYear() !== year ||
      dt.getMonth() !== month - 1 ||
      dt.getDate() !== day
    ) {
      throw new Error("تاريخ الميلاد غير صحيح، استخدم صيغة يوم/شهر/سنة dd/mm/yyyy");
    }
    return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  }

  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(cleaned);
  if (isoMatch) return cleaned;

  throw new Error("اكتب تاريخ الميلاد بصيغة dd/mm/yyyy مثال: 25/08/1995");
}

/** يحدد صيغة عرض تاريخ الميلاد: dd/mm/yyyy للمبرمج وأمين عام القطاع، و dd/mm للباقي */
export function formatBirthDateForViewer(
  raw: string | null | undefined,
  viewerRole: Role | string | null | undefined,
): string {
  if (!raw) return "";
  const cleaned = normalizeDigits(raw).trim();
  let day = "";
  let month = "";
  let year = "";

  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(cleaned);
  const dmyMatch = /^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/.exec(cleaned);

  if (isoMatch) {
    year = isoMatch[1];
    month = isoMatch[2].padStart(2, "0");
    day = isoMatch[3].padStart(2, "0");
  } else if (dmyMatch) {
    day = dmyMatch[1].padStart(2, "0");
    month = dmyMatch[2].padStart(2, "0");
    year = dmyMatch[3];
  } else {
    return cleaned;
  }

  const canSeeFullYear = viewerRole === "developer" || viewerRole === "sector_lead";
  return canSeeFullYear && year ? `${day}/${month}/${year}` : `${day}/${month}`;
}

export function EditStaff({ staff, account = false }: { staff: Staff; account?: boolean }) {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(staff.full_name);
  const [phone, setPhone] = useState(staff.phone ?? "");
  const [birthDate, setBirthDate] = useState(() => toDisplayBirthDateInput(staff.birth_date));
  const [grade, setGrade] = useState(staff.stage ?? staff.assigned_grade ?? "all");
  const [sector, setSector] = useState<string>(staff.sector ?? "");
  const [role, setRole] = useState<Role>(staff.role);
  const [isApproved, setIsApproved] = useState(staff.is_approved ?? true);
  const [isActive, setIsActive] = useState(staff.is_active ?? true);
  const [error, setError] = useState("");
  const prefix = useId();

  const hasFullAccess = !!me?.hasFullAccess;
  const canManageStaff =
    !account &&
    !!me &&
    (hasFullAccess ||
      (!!me.isAdmin && canViewStaff(me, staff) && canAssignRole(me.role, staff.role)));

  const availableRoles = me ? ROLE_OPTIONS.filter((r) => canAssignRole(me.role, r)) : [];
  const isGeneralLead = isSectorGeneralRole(role);

  const refreshStaffData = async () => {
    await qc.invalidateQueries();
  };

  const save = useMutation({
    mutationFn: async () => {
      if (!name.trim()) throw new Error("اكتب اسم الخادم");
      if (!me) throw new Error("يجب تسجيل الدخول");
      if (canManageStaff && staff.id !== me.id && !canAssignRole(me.role, role)) {
        throw new Error("لا يمكنك تعيين رتبة أعلى من رتبتك الحالية");
      }

      const nextBirthDateIso = parseBirthDateToIso(birthDate);
      const generalRole = isSectorGeneralRole(role);
      const stageValue = generalRole || grade === "all" ? null : grade;
      const assignedGradeValue = generalRole || grade === "all" ? "all" : grade;
      const nextSector = generalRole
        ? null
        : canManageStaff && hasFullAccess
          ? sector || null
          : staff.sector ?? me.sector ?? null;
      const nextPhone = normalizePhone(phone);

      const payload = staffUpdate(
        me,
        staff,
        {
          name,
          grade: generalRole ? "all" : grade,
          role,
        },
        account,
      );
      const rpcPayload =
        payload._role !== undefined
          ? {
              ...payload,
              _role: payload._role as never,
            }
          : payload;

      const { error: rpcError } = await supabase.rpc("edit_staff_profile", rpcPayload as never);
      if (rpcError) throw rpcError;

      const { error: profileError } = await supabase
        .from("profiles")
        .update({
          full_name: name.trim(),
          phone: nextPhone,
          birth_date: nextBirthDateIso,
          ...(canManageStaff
            ? {
                stage: stageValue,
                assigned_grade: assignedGradeValue,
                sector: nextSector,
              }
            : {}),
        } as never)
        .eq("id", staff.id);
      if (profileError) throw profileError;
    },
    onSuccess: async () => {
      await refreshStaffData();
      setOpen(false);
      toast.success("تم تعديل بيانات الخادم");
    },
    onError: (e: Error) => setError(e.message),
  });

  const statusMutation = useMutation({
    mutationFn: async (patch: { is_approved?: boolean; is_active?: boolean; successMsg: string }) => {
      if (!me) throw new Error("يجب تسجيل الدخول");
      const updatePayload: { is_approved?: boolean; is_active?: boolean } = {};
      if (typeof patch.is_approved === "boolean") updatePayload.is_approved = patch.is_approved;
      if (typeof patch.is_active === "boolean") updatePayload.is_active = patch.is_active;

      const { error } = await supabase
        .from("profiles")
        .update(updatePayload)
        .eq("id", staff.id);

      if (error) throw error;
      return { ...updatePayload, successMsg: patch.successMsg };
    },
    onSuccess: async (res) => {
      if (typeof res.is_approved === "boolean") setIsApproved(res.is_approved);
      if (typeof res.is_active === "boolean") setIsActive(res.is_active);
      await refreshStaffData();
      toast.success(res.successMsg);
    },
    onError: (e: Error) => setError(e.message),
  });

  const busy = save.isPending || statusMutation.isPending;

  if (!me || (!canManageStaff && me.id !== staff.id)) return null;

  const activeCallPhone = normalizePhone(phone) ?? normalizePhone(staff.phone ?? "");
  const formattedBirthPreview = formatBirthDateForViewer(birthDate || staff.birth_date, me.role);

  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (busy) return;
        if (value) {
          setName(staff.full_name);
          setPhone(staff.phone ?? "");
          setBirthDate(toDisplayBirthDateInput(staff.birth_date));
          setGrade(isSectorGeneralRole(staff.role) ? "all" : (staff.stage ?? staff.assigned_grade ?? "all"));
          setSector(isSectorGeneralRole(staff.role) ? "" : (staff.sector ?? ""));
          const initialRole = canAssignRole(me.role, staff.role) ? staff.role : availableRoles[0] ?? "servant";
          setRole(initialRole);
          setIsApproved(staff.is_approved ?? true);
          setIsActive(staff.is_active ?? true);
          setError("");
        }
        setOpen(value);
      }}
    >
      <DialogTrigger asChild>
        <Button
          variant={account ? "ghost" : "outline"}
          size={account ? "icon" : "sm"}
          aria-label={account ? "إعدادات حسابي" : `تعديل ${staff.full_name}`}
          title={account ? "إعدادات حسابي" : "تعديل بيانات الخادم"}
        >
          {account ? <Settings className="size-5" /> : <><Pencil className="size-4" /> تعديل</>}
        </Button>
      </DialogTrigger>
      <DialogContent dir="rtl" className="max-h-[90dvh] overflow-y-auto" aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>{account ? "إعدادات حسابي" : "تعديل بيانات الخادم"}</DialogTitle>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate();
          }}
        >
          <div className="space-y-1">
            <Label htmlFor={`${prefix}-name`}>اسم الخادم</Label>
            <Input
              id={`${prefix}-name`}
              required
              value={name}
              disabled={busy}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label>البريد الإلكتروني</Label>
            <p className="break-all text-sm text-muted-foreground" dir="ltr">
              {staff.email}
            </p>
          </div>
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <Label htmlFor={`${prefix}-phone`}>رقم التليفون</Label>
              {activeCallPhone && (
                <a
                  href={`tel:${activeCallPhone}`}
                  className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                  dir="ltr"
                >
                  <PhoneCall className="size-3.5" />
                  {activeCallPhone}
                </a>
              )}
            </div>
            <Input
              id={`${prefix}-phone`}
              type="tel"
              dir="ltr"
              inputMode="tel"
              placeholder="01xxxxxxxxx"
              value={phone}
              disabled={busy}
              onChange={(e) => setPhone(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <Label htmlFor={`${prefix}-birth-date`}>تاريخ الميلاد (dd/mm/yyyy)</Label>
              {formattedBirthPreview && (
                <span className="text-xs text-muted-foreground" dir="ltr">
                  الظاهر: {formattedBirthPreview}
                </span>
              )}
            </div>
            <Input
              id={`${prefix}-birth-date`}
              type="text"
              dir="ltr"
              inputMode="numeric"
              placeholder="dd/mm/yyyy"
              value={birthDate}
              disabled={busy}
              onChange={(e) => setBirthDate(e.target.value)}
            />
          </div>
          {canManageStaff && (
            <>
              <div className="space-y-1">
                <Label htmlFor={`${prefix}-role`}>الصلاحية</Label>
                <select
                  id={`${prefix}-role`}
                  className="h-10 w-full rounded-md border border-input bg-background px-2 text-sm disabled:opacity-60"
                  value={role}
                  disabled={busy || staff.id === me.id}
                  onChange={(e) => {
                    const value = e.target.value as Role;
                    if (availableRoles.includes(value)) {
                      setRole(value);
                      if (isSectorGeneralRole(value)) {
                        setSector("");
                        setGrade("all");
                      }
                    }
                  }}
                >
                  {availableRoles.map((r) => (
                    <option key={r} value={r}>
                      {ROLE_LABEL[r]}
                    </option>
                  ))}
                </select>
              </div>

              {isGeneralLead ? (
                <p className="rounded-lg border bg-muted/40 p-3 text-xs text-muted-foreground">
                  صلاحية عامة (أمين عام القطاع / المبرمج): تشمل كل القطاعات والمراحل تلقائياً ولا ترتبط بقطاع أو مرحلة محددة.
                </p>
              ) : (
                <>
                  <div className="space-y-1">
                    <Label htmlFor={`${prefix}-sector`}>القطاع</Label>
                    <select
                      id={`${prefix}-sector`}
                      className="h-10 w-full rounded-md border border-input bg-background px-2 text-sm disabled:opacity-60"
                      value={sector}
                      disabled={busy || (!hasFullAccess && !!me.sector)}
                      onChange={(e) => setSector(e.target.value)}
                    >
                      {hasFullAccess && <option value="">كل القطاعات / لم يحدد</option>}
                      {(hasFullAccess ? SECTORS : me.sector ? [me.sector] : SECTORS).map((s) => (
                        <option key={s} value={s}>
                          {SECTOR_LABEL[s]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor={`${prefix}-grade`}>مرحلة الخادم</Label>
                    <select
                      id={`${prefix}-grade`}
                      className="h-10 w-full rounded-md border border-input bg-background px-2 text-sm"
                      value={grade}
                      disabled={busy}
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
                </>
              )}

              {staff.id !== me.id && (
                <div className="space-y-2 rounded-lg border p-3">
                  <p className="text-xs font-medium text-muted-foreground">
                    إدارة حالة الحساب (يُحفظ سجل الحضور التاريخي بالكامل)
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {!isApproved && (
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={busy}
                        onClick={() =>
                          statusMutation.mutate({
                            is_approved: true,
                            is_active: true,
                            successMsg: "تمت الموافقة على حساب الخادم",
                          })
                        }
                      >
                        <CheckCircle2 className="size-4" />
                        موافقة على الحساب
                      </Button>
                    )}

                    {isActive ? (
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        disabled={busy}
                        onClick={() =>
                          statusMutation.mutate({
                            is_active: false,
                            successMsg: "تم تعطيل الحساب مع الحفاظ على سجل الحضور",
                          })
                        }
                      >
                        <UserX className="size-4" />
                        تعطيل الحساب
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={busy}
                        onClick={() =>
                          statusMutation.mutate({
                            is_active: true,
                            is_approved: true,
                            successMsg: "تم إعادة تفعيل الحساب",
                          })
                        }
                      >
                        <UserCheck className="size-4" />
                        إعادة تفعيل الحساب
                      </Button>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <div className="flex gap-2">
            <Button type="submit" variant="hero" className="flex-1" disabled={busy}>
              {save.isPending && <LoaderCircle className="size-4 animate-spin" />}
              حفظ التعديلات
            </Button>
            <Button type="button" variant="outline" disabled={busy} onClick={() => setOpen(false)}>
              إلغاء
            </Button>
          </div>
        </form>
        {account && <ChangePassword />}
      </DialogContent>
    </Dialog>
  );
}
import { GRADES, type Grade } from "@/lib/attendance";
import { SECTORS, SECTOR_LABEL, canViewStaff, gradeLabelForSector, type SectorKey } from "@/lib/ministry";
import { staffUpdate } from "@/lib/editing";
import { ChangePassword } from "./ChangePassword";

type Staff = {
  id: string;
  full_name: string;
  email: string | null;
  phone?: string | null;
  assigned_grade: string;
  stage?: string | null;
  sector?: SectorKey | null;
  role: Role;
  is_approved?: boolean;
  is_active?: boolean;
};

const ROLE_OPTIONS: Role[] = ["servant", "admin", "sector_lead", "developer"];

function isSectorGeneralRole(r: Role | string | null | undefined) {
  return r === "sector_lead" || r === "developer";
}

function normalizePhone(value: string): string | null {
  const cleaned = value
    .replace(/[٠-٩۰-۹]/g, (c) =>
      String("٠١٢٣٤٥٦٧٨٩".includes(c) ? "٠١٢٣٤٥٦٧٨٩".indexOf(c) : "۰۱۲۳۴۵۶۷۸۹".indexOf(c)),
    )
    .trim();
  return cleaned ? cleaned : null;
}

export function EditStaff({ staff, account = false }: { staff: Staff; account?: boolean }) {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(staff.full_name);
  const [phone, setPhone] = useState(staff.phone ?? "");
  const [grade, setGrade] = useState(staff.stage ?? staff.assigned_grade ?? "all");
  const [sector, setSector] = useState<string>(staff.sector ?? "");
  const [role, setRole] = useState<Role>(staff.role);
  const [isApproved, setIsApproved] = useState(staff.is_approved ?? true);
  const [isActive, setIsActive] = useState(staff.is_active ?? true);
  const [error, setError] = useState("");
  const prefix = useId();

  const hasFullAccess = !!me?.hasFullAccess;
  const canManageStaff =
    !account &&
    !!me &&
    (hasFullAccess ||
      (!!me.isAdmin && canViewStaff(me, staff) && canAssignRole(me.role, staff.role)));

  const availableRoles = me ? ROLE_OPTIONS.filter((r) => canAssignRole(me.role, r)) : [];
  const isGeneralLead = isSectorGeneralRole(role);

  const refreshStaffData = async () => {
    await qc.invalidateQueries();
  };

  const save = useMutation({
    mutationFn: async () => {
      if (!name.trim()) throw new Error("اكتب اسم الخادم");
      if (!me) throw new Error("يجب تسجيل الدخول");
      if (canManageStaff && staff.id !== me.id && !canAssignRole(me.role, role)) {
        throw new Error("لا يمكنك تعيين رتبة أعلى من رتبتك الحالية");
      }

      const generalRole = isSectorGeneralRole(role);
      const stageValue = generalRole || grade === "all" ? null : grade;
      const assignedGradeValue = generalRole || grade === "all" ? "all" : grade;
      const nextSector = generalRole
        ? null
        : canManageStaff && hasFullAccess
          ? sector || null
          : staff.sector ?? me.sector ?? null;
      const nextPhone = normalizePhone(phone);

      const payload = staffUpdate(
        me,
        staff,
        {
          name,
          grade: generalRole ? "all" : grade,
          role,
        },
        account,
      );
      const rpcPayload =
        payload._role !== undefined
          ? {
              ...payload,
              _role: payload._role as never,
            }
          : payload;

      const { error: rpcError } = await supabase.rpc("edit_staff_profile", rpcPayload as never);
      if (rpcError) throw rpcError;

      const { error: profileError } = await supabase
        .from("profiles")
        .update({
          full_name: name.trim(),
          phone: nextPhone,
          ...(canManageStaff
            ? {
                stage: stageValue,
                assigned_grade: assignedGradeValue,
                sector: nextSector,
              }
            : {}),
        } as never)
        .eq("id", staff.id);
      if (profileError) throw profileError;
    },
    onSuccess: async () => {
      await refreshStaffData();
      setOpen(false);
      toast.success("تم تعديل بيانات الخادم");
    },
    onError: (e: Error) => setError(e.message),
  });

  const statusMutation = useMutation({
    mutationFn: async (patch: { is_approved?: boolean; is_active?: boolean; successMsg: string }) => {
      if (!me) throw new Error("يجب تسجيل الدخول");
      const updatePayload: { is_approved?: boolean; is_active?: boolean } = {};
      if (typeof patch.is_approved === "boolean") updatePayload.is_approved = patch.is_approved;
      if (typeof patch.is_active === "boolean") updatePayload.is_active = patch.is_active;

      const { error } = await supabase
        .from("profiles")
        .update(updatePayload)
        .eq("id", staff.id);

      if (error) throw error;
      return { ...updatePayload, successMsg: patch.successMsg };
    },
    onSuccess: async (res) => {
      if (typeof res.is_approved === "boolean") setIsApproved(res.is_approved);
      if (typeof res.is_active === "boolean") setIsActive(res.is_active);
      await refreshStaffData();
      toast.success(res.successMsg);
    },
    onError: (e: Error) => setError(e.message),
  });

  const busy = save.isPending || statusMutation.isPending;

  if (!me || (!canManageStaff && me.id !== staff.id)) return null;

  const activeCallPhone = normalizePhone(phone) ?? normalizePhone(staff.phone ?? "");

  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (busy) return;
        if (value) {
          setName(staff.full_name);
          setPhone(staff.phone ?? "");
          setGrade(isSectorGeneralRole(staff.role) ? "all" : (staff.stage ?? staff.assigned_grade ?? "all"));
          setSector(isSectorGeneralRole(staff.role) ? "" : (staff.sector ?? ""));
          const initialRole = canAssignRole(me.role, staff.role) ? staff.role : availableRoles[0] ?? "servant";
          setRole(initialRole);
          setIsApproved(staff.is_approved ?? true);
          setIsActive(staff.is_active ?? true);
          setError("");
        }
        setOpen(value);
      }}
    >
      <DialogTrigger asChild>
        <Button
          variant={account ? "ghost" : "outline"}
          size={account ? "icon" : "sm"}
          aria-label={account ? "إعدادات حسابي" : `تعديل ${staff.full_name}`}
          title={account ? "إعدادات حسابي" : "تعديل بيانات الخادم"}
        >
          {account ? <Settings className="size-5" /> : <><Pencil className="size-4" /> تعديل</>}
        </Button>
      </DialogTrigger>
      <DialogContent dir="rtl" className="max-h-[90dvh] overflow-y-auto" aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>{account ? "إعدادات حسابي" : "تعديل بيانات الخادم"}</DialogTitle>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate();
          }}
        >
          <div className="space-y-1">
            <Label htmlFor={`${prefix}-name`}>اسم الخادم</Label>
            <Input
              id={`${prefix}-name`}
              required
              value={name}
              disabled={busy}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label>البريد الإلكتروني</Label>
            <p className="break-all text-sm text-muted-foreground" dir="ltr">
              {staff.email}
            </p>
          </div>
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <Label htmlFor={`${prefix}-phone`}>رقم التليفون</Label>
              {activeCallPhone && (
                <a
                  href={`tel:${activeCallPhone}`}
                  className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                  dir="ltr"
                >
                  <PhoneCall className="size-3.5" />
                  {activeCallPhone}
                </a>
              )}
            </div>
            <Input
              id={`${prefix}-phone`}
              type="tel"
              dir="ltr"
              inputMode="tel"
              placeholder="01xxxxxxxxx"
              value={phone}
              disabled={busy}
              onChange={(e) => setPhone(e.target.value)}
            />
          </div>
          {canManageStaff && (
            <>
              <div className="space-y-1">
                <Label htmlFor={`${prefix}-role`}>الصلاحية</Label>
                <select
                  id={`${prefix}-role`}
                  className="h-10 w-full rounded-md border border-input bg-background px-2 text-sm disabled:opacity-60"
                  value={role}
                  disabled={busy || staff.id === me.id}
                  onChange={(e) => {
                    const value = e.target.value as Role;
                    if (availableRoles.includes(value)) {
                      setRole(value);
                      if (isSectorGeneralRole(value)) {
                        setSector("");
                        setGrade("all");
                      }
                    }
                  }}
                >
                  {availableRoles.map((r) => (
                    <option key={r} value={r}>
                      {ROLE_LABEL[r]}
                    </option>
                  ))}
                </select>
              </div>

              {isGeneralLead ? (
                <p className="rounded-lg border bg-muted/40 p-3 text-xs text-muted-foreground">
                  صلاحية عامة (أمين عام القطاع / المبرمج): تشمل كل القطاعات والمراحل تلقائياً ولا ترتبط بقطاع أو مرحلة محددة.
                </p>
              ) : (
                <>
                  <div className="space-y-1">
                    <Label htmlFor={`${prefix}-sector`}>القطاع</Label>
                    <select
                      id={`${prefix}-sector`}
                      className="h-10 w-full rounded-md border border-input bg-background px-2 text-sm disabled:opacity-60"
                      value={sector}
                      disabled={busy || (!hasFullAccess && !!me.sector)}
                      onChange={(e) => setSector(e.target.value)}
                    >
                      {hasFullAccess && <option value="">كل القطاعات / لم يحدد</option>}
                      {(hasFullAccess ? SECTORS : me.sector ? [me.sector] : SECTORS).map((s) => (
                        <option key={s} value={s}>
                          {SECTOR_LABEL[s]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor={`${prefix}-grade`}>مرحلة الخادم</Label>
                    <select
                      id={`${prefix}-grade`}
                      className="h-10 w-full rounded-md border border-input bg-background px-2 text-sm"
                      value={grade}
                      disabled={busy}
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
                </>
              )}

              {staff.id !== me.id && (
                <div className="space-y-2 rounded-lg border p-3">
                  <p className="text-xs font-medium text-muted-foreground">
                    إدارة حالة الحساب (يُحفظ سجل الحضور التاريخي بالكامل)
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {!isApproved && (
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={busy}
                        onClick={() =>
                          statusMutation.mutate({
                            is_approved: true,
                            is_active: true,
                            successMsg: "تمت الموافقة على حساب الخادم",
                          })
                        }
                      >
                        <CheckCircle2 className="size-4" />
                        موافقة على الحساب
                      </Button>
                    )}

                    {isActive ? (
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        disabled={busy}
                        onClick={() =>
                          statusMutation.mutate({
                            is_active: false,
                            successMsg: "تم تعطيل الحساب مع الحفاظ على سجل الحضور",
                          })
                        }
                      >
                        <UserX className="size-4" />
                        تعطيل الحساب
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={busy}
                        onClick={() =>
                          statusMutation.mutate({
                            is_active: true,
                            is_approved: true,
                            successMsg: "تم إعادة تفعيل الحساب",
                          })
                        }
                      >
                        <UserCheck className="size-4" />
                        إعادة تفعيل الحساب
                      </Button>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <div className="flex gap-2">
            <Button type="submit" variant="hero" className="flex-1" disabled={busy}>
              {save.isPending && <LoaderCircle className="size-4 animate-spin" />}
              حفظ التعديلات
            </Button>
            <Button type="button" variant="outline" disabled={busy} onClick={() => setOpen(false)}>
              إلغاء
            </Button>
          </div>
        </form>
        {account && <ChangePassword />}
      </DialogContent>
    </Dialog>
  );
}
