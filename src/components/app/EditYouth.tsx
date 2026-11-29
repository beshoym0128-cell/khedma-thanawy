import { useState, useId } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { servantsQuery, useMe, type YouthRow } from "@/lib/queries";
import { GRADE_LABEL, GRADES } from "@/lib/attendance";
import { canEditYouth, youthForm, youthUpdate } from "@/lib/editing";

export function EditYouth({ youth }: { youth: YouthRow }) {
  const { data: me } = useMe();
  const { data: servants = [] } = useQuery(servantsQuery);
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(() => youthForm(youth));
  const prefix = useId();
  const [error, setError] = useState("");
  const save = useMutation({
    mutationFn: async () => {
      if (!canEditYouth(me, youth)) throw new Error("غير مسموح بتعديل هذا الشاب");
      if (!form.full_name.trim()) throw new Error("اكتب اسم الشاب");
      const { error } = await supabase.from("youth").update(youthUpdate(form, youth, !!me?.hasFullAccess)).eq("id", youth.id).select("id").single();
      if (error) throw error;
    },
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ["youth"] }); setOpen(false); toast.success("تم تعديل بيانات الشاب"); },
    onError: (e: Error) => setError(e.message),
  });
  if (!canEditYouth(me, youth)) return null;
  const field = (key: "full_name" | "phone" | "parent_phone" | "birth_date", label: string, type = "text") => (
    <div className="space-y-1"><Label htmlFor={`${prefix}-${key}`}>{label}</Label>
      <Input id={`${prefix}-${key}`} type={type} dir={key === "full_name" ? "rtl" : "ltr"} required={key === "full_name"}
        value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} /></div>
  );
  return <Dialog open={open} onOpenChange={(value) => { if (save.isPending) return; if (value) { setForm(youthForm(youth)); setError(""); } setOpen(value); }}>
    <DialogTrigger asChild><Button variant="outline" size="sm" aria-label={`تعديل ${youth.full_name}`}><Pencil className="size-4" /> تعديل</Button></DialogTrigger>
    <DialogContent dir="rtl" className="max-h-[90dvh] overflow-y-auto sm:max-w-lg" aria-describedby={undefined}>
      <DialogHeader><DialogTitle>تعديل بيانات الشاب</DialogTitle></DialogHeader>
      <form onSubmit={(e) => { e.preventDefault(); save.mutate(); }} className="space-y-3">
        <fieldset disabled={save.isPending} className="space-y-3">
          {field("full_name", "الاسم الكامل")}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">{field("phone", "موبايل الشاب", "tel")}{field("parent_phone", "موبايل ولي الأمر", "tel")}</div>
          <div className="space-y-1"><Label htmlFor={`${prefix}-grade`}>السنة</Label>
            <select id={`${prefix}-grade`} className="h-10 w-full rounded-md border border-input bg-background px-2 text-sm" value={form.grade} onChange={(e) => {
              const grade = GRADES.find((g) => g === e.target.value); if (grade) setForm({ ...form, grade });
            }}>{GRADES.map((g) => <option key={g} value={g}>{GRADE_LABEL[g]}</option>)}</select></div>
          <div className="space-y-1"><Label htmlFor={`${prefix}-servant`}>الخادم المسؤول</Label>
            <select id={`${prefix}-servant`} disabled={!me?.hasFullAccess} className="h-10 w-full rounded-md border border-input bg-background px-2 text-sm disabled:opacity-60" value={form.servant_id} onChange={(e) => setForm({ ...form, servant_id: e.target.value })}>
              <option value="">— بدون خادم —</option>{servants.map((s) => <option key={s.id} value={s.id}>{s.full_name || s.email}</option>)}
            </select></div>
          {field("birth_date", "تاريخ الميلاد (اختياري)", "date")}
          <div className="space-y-1"><Label htmlFor={`${prefix}-notes`}>ملاحظات الافتقاد</Label><Textarea id={`${prefix}-notes`} rows={3} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
        </fieldset>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <div className="flex gap-2"><Button type="submit" variant="hero" className="flex-1" disabled={save.isPending}>{save.isPending && <LoaderCircle className="size-4 animate-spin" />}حفظ التعديلات</Button><Button type="button" variant="outline" disabled={save.isPending} onClick={() => setOpen(false)}>إلغاء</Button></div>
      </form>
    </DialogContent>
  </Dialog>;
}