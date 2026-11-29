import { useId, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Pencil, Settings, LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ROLE_LABEL, useMe, type Role } from "@/lib/queries";
import { GRADES, GRADE_LABEL } from "@/lib/attendance";

type Staff = { id: string; full_name: string; email: string | null; assigned_grade: string; role: Role };

export function EditStaff({ staff, account = false }: { staff: Staff; account?: boolean }) {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(staff.full_name);
  const [grade, setGrade] = useState(staff.assigned_grade);
  const [role, setRole] = useState<Role>(staff.role);
  const [error, setError] = useState("");
  const prefix = useId();
  const manage = !!me?.hasFullAccess && !account;
  const save = useMutation({
    mutationFn: async () => {
      if (!name.trim()) throw new Error("اكتب اسم الخادم");
      const { error } = await supabase.rpc("edit_staff_profile", {
        _id: staff.id, _full_name: name.trim(),
        ...(manage ? { _assigned_grade: grade } : {}),
        ...(manage && staff.id !== me?.id && role !== staff.role ? { _role: role } : {}),
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      await Promise.all(["me", "servants", "youth"].map((key) => qc.invalidateQueries({ queryKey: [key] })));
      setOpen(false); toast.success("تم تعديل بيانات الخادم");
    },
    onError: (e: Error) => setError(e.message),
  });
  if (!me || (!me.hasFullAccess && me.id !== staff.id)) return null;
  return <Dialog open={open} onOpenChange={(value) => {
    if (save.isPending) return;
    if (value) { setName(staff.full_name); setGrade(staff.assigned_grade); setRole(staff.role); setError(""); }
    setOpen(value);
  }}>
    <DialogTrigger asChild><Button variant={account ? "ghost" : "outline"} size={account ? "icon" : "sm"} aria-label={account ? "إعدادات حسابي" : `تعديل ${staff.full_name}`} title={account ? "إعدادات حسابي" : "تعديل اسم الخادم"}>
      {account ? <Settings className="size-5" /> : <><Pencil className="size-4" /> تعديل</>}
    </Button></DialogTrigger>
    <DialogContent dir="rtl" className="max-h-[90dvh] overflow-y-auto" aria-describedby={undefined}>
      <DialogHeader><DialogTitle>{account ? "إعدادات حسابي" : "تعديل بيانات الخادم"}</DialogTitle></DialogHeader>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <div className="space-y-1"><Label htmlFor={`${prefix}-name`}>اسم الخادم</Label><Input id={`${prefix}-name`} required value={name} disabled={save.isPending} onChange={(e) => setName(e.target.value)} /></div>
        <div className="space-y-1"><Label>البريد الإلكتروني</Label><p className="break-all text-sm text-muted-foreground" dir="ltr">{staff.email}</p></div>
        {manage && <>
          <div className="space-y-1"><Label htmlFor={`${prefix}-grade`}>سنة الخادم</Label><select id={`${prefix}-grade`} className="h-10 w-full rounded-md border border-input bg-background px-2 text-sm" value={grade} disabled={save.isPending} onChange={(e) => setGrade(e.target.value)}><option value="all">كل السنين</option>{GRADES.map((g) => <option key={g} value={g}>{GRADE_LABEL[g]}</option>)}</select></div>
          <div className="space-y-1"><Label htmlFor={`${prefix}-role`}>الصلاحية</Label><select id={`${prefix}-role`} className="h-10 w-full rounded-md border border-input bg-background px-2 text-sm disabled:opacity-60" value={role} disabled={save.isPending || staff.id === me.id} onChange={(e) => {
            const value = e.target.value; if (value === "admin" || value === "supervisor" || value === "servant") setRole(value);
          }}>{(["servant", "supervisor", "admin"] as const).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</select></div>
        </>}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <div className="flex gap-2"><Button type="submit" variant="hero" className="flex-1" disabled={save.isPending}>{save.isPending && <LoaderCircle className="size-4 animate-spin" />}حفظ التعديلات</Button><Button type="button" variant="outline" disabled={save.isPending} onClick={() => setOpen(false)}>إلغاء</Button></div>
      </form>
    </DialogContent>
  </Dialog>;
}