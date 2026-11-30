import { useState } from "react";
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
import { YouthFields } from "./YouthFields";
import { uploadYouthPhoto, removeYouthPhoto } from "@/lib/youth-photos";
import { canEditYouth, youthForm, youthUpdate } from "@/lib/editing";

export function EditYouth({ youth }: { youth: YouthRow }) {
  const { data: me } = useMe();
  const { data: servants = [] } = useQuery(servantsQuery);
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(() => youthForm(youth));
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const save = useMutation({
    mutationFn: async () => {
      if (!canEditYouth(me, youth)) throw new Error("غير مسموح بتعديل هذا الشاب");
      if (!form.full_name.trim()) throw new Error("اكتب اسم الشاب");
      const payload = youthUpdate(form, youth, !!me?.hasFullAccess);
      const uploaded = file ? await uploadYouthPhoto(youth.id, file) : null;
      if (uploaded) payload.photo_path = uploaded;
      const { error } = await supabase.from("youth").update(payload).eq("id", youth.id).select("id").single();
      if (error) { if (uploaded) await removeYouthPhoto(uploaded); throw error; }
      if (youth.photo_path && youth.photo_path !== payload.photo_path) {
        const cleanupError = await removeYouthPhoto(youth.photo_path);
        if (cleanupError) toast.warning("تم حفظ البيانات؛ تعذر حذف ملف الصورة القديمة");
      }
    },
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ["youth"] }); setOpen(false); toast.success("تم تعديل بيانات الشاب"); },
    onError: (e: Error) => setError(e.message),
  });
  if (!canEditYouth(me, youth)) return null;
  return <Dialog open={open} onOpenChange={(value) => { if (save.isPending) return; if (value) { setForm(youthForm(youth)); setFile(null); setError(""); } setOpen(value); }}>
    <DialogTrigger asChild><Button variant="outline" size="sm" aria-label={`تعديل ${youth.full_name}`}><Pencil className="size-4" /> تعديل</Button></DialogTrigger>
    <DialogContent dir="rtl" className="max-h-[90dvh] overflow-y-auto sm:max-w-lg" aria-describedby={undefined}>
      <DialogHeader><DialogTitle>تعديل بيانات الشاب</DialogTitle></DialogHeader>
      <form onSubmit={(e) => { e.preventDefault(); save.mutate(); }} className="space-y-3">
        <fieldset disabled={save.isPending} className="space-y-3">
          <YouthFields form={form} onChange={setForm} servants={servants} fullAccess={!!me?.hasFullAccess} file={file} onFile={setFile} />
        </fieldset>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <div className="flex gap-2"><Button type="submit" variant="hero" className="flex-1" disabled={save.isPending}>{save.isPending && <LoaderCircle className="size-4 animate-spin" />}حفظ التعديلات</Button><Button type="button" variant="outline" disabled={save.isPending} onClick={() => setOpen(false)}>إلغاء</Button></div>
      </form>
    </DialogContent>
  </Dialog>;
}