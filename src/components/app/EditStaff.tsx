import { useId, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Pencil, Settings, LoaderCircle, CheckCircle2, UserX, UserCheck } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ROLE_LABEL, canAssignRole, useMe, type Role } from "@/lib/queries";
import { GRADES, type Grade } from "@/lib/attendance";
import { SECTORS, SECTOR_LABEL, gradeLabelForSector, type SectorKey } from "@/lib/ministry";
import { staffUpdate } from "@/lib/editing";

type Staff = {
  id: string;
  full_name: string;
  email: string | null;
  assigned_grade: string;
  stage?: string | null;
  sector?: SectorKey | null;
  role: Role;
  is_approved?: boolean;
  is_active?: boolean;
};

const ROLE_OPTIONS: Role[] = ["servant", "admin", "sector_lead", "developer"];

export function EditStaff({ staff, account = false }: { staff: Staff; account?: boolean }) {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(staff.full_name);
  const [grade, setGrade] = useState(staff.stage ?? staff.assigned_grade ?? "all");
  const [sector, setSector] = useState<string>(staff.sector ?? "");
  const [role, setRole] = useState<Role>(staff.role);
  const [isApproved, setIsApproved] = useState(staff.is_approved ?? true);
  const [isActive, setIsActive] = useState(staff.is_active ?? true);
  const [error, setError] = useState("");
  const prefix = useId();

  const hasAllSectorsAccess = !!me?.hasFullAccess || !!me?.isSectorLead;
  const canManageStaff =
    !account &&
    !!me &&
    (hasAllSectorsAccess ||
      (!!me.isAdmin && (!me.sector || !staff.sector || staff.sector === me.sector)));

  const availableRoles = me ? ROLE_OPTIONS.filter((r) => canAssignRole(me.role, r)) : [];

  const refreshStaffData = async () => {
    await Promise.all(["me", "servants", "youth"].map((key) => qc.invalidateQueries({ queryKey: [key] })));
  };

  const save = useMutation({
    mutationFn: async () => {
      if (!name.trim()) throw new Error("اكتب اسم الخادم");
      if (!me) throw new Error("يجب تسجيل الدخول");
      if (canManageStaff && staff.id !== me.id && !canAssignRole(me.role, role)) {
        throw new Error("لا يمكنك تعيين رتبة أعلى من رتبتك الحالية");
      }

      const stageValue = grade === "all" ? null : grade;
      const nextSector = canManageStaff ? sector || null : staff.sector ?? null;

      const actorForUpdate = canManageStaff && !me.hasFullAccess ? { ...me, hasFullAccess: true } : me;
      const payload = staffUpdate(actorForUpdate, staff, { name, grade, role }, account);
      const safeRole: "admin" | "supervisor" | "servant" =
        payload._role === "admin" || payload._role === "supervisor" || payload._role === "servant"
          ? payload._role
          : "servant";

      const { error: rpcError } = await supabase.rpc("edit_staff_profile", {
        ...payload,
        _role: safeRole,
      });
      if (rpcError) throw rpcError;

      const { error: profileError } = await supabase
        .from("profiles")
        .update({
          full_name: name.trim(),
          stage: stageValue,
          assigned_grade: stageValue ?? "all",
          ...(canManageStaff ? { sector: nextSector } : {}),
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

  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (busy) return;
        if (value) {
          setName(staff.full_name);
          setGrade(staff.stage ?? staff.assigned_grade ?? "all");
          setSector(staff.sector ?? "");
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
          {canManageStaff && (
            <>
              <div className="space-y-1">
                <Label htmlFor={`${prefix}-sector`}>القطاع</Label>
                <select
                  id={`${prefix}-sector`}
                  className="h-10 w-full rounded-md border border-input bg-background px-2 text-sm disabled:opacity-60"
                  value={sector}
                  disabled={busy || (!hasAllSectorsAccess && !!me.sector)}
                  onChange={(e) => setSector(e.target.value)}
                >
                  {hasAllSectorsAccess && <option value="">كل القطاعات / لم يحدد</option>}
                  {(hasAllSectorsAccess ? SECTORS : me.sector ? [me.sector] : SECTORS).map((s) => (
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
              <div className="space-y-1">
                <Label htmlFor={`${prefix}-role`}>الصلاحية</Label>
                <select
                  id={`${prefix}-role`}
                  className="h-10 w-full rounded-md border border-input bg-background px-2 text-sm disabled:opacity-60"
                  value={role}
                  disabled={busy || staff.id === me.id}
                  onChange={(e) => {
                    const value = e.target.value as Role;
                    if (availableRoles.includes(value)) setRole(value);
                  }}
                >
                  {availableRoles.map((r) => (
                    <option key={r} value={r}>
                      {ROLE_LABEL[r]}
                    </option>
                  ))}
                </select>
              </div>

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
      </DialogContent>
    </Dialog>
  );
}
