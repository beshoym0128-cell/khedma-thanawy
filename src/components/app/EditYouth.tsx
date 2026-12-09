import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { servantsQuery, useMe, type YouthRow } from "@/lib/queries";
import { canViewStaff } from "@/lib/ministry";
import { YouthFields } from "./YouthFields";
import { canEditYouth, youthForm, youthUpdate } from "@/lib/editing";

export function EditYouth({ youth }: { youth: YouthRow }) {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const { data: allServants = [] } = useQuery({ ...servantsQuery, enabled: open && !!me?.isAdmin });
  const servants = allServants.filter((s) => canViewStaff(me, s));
  const [form, setForm] = useState(() => youthForm(youth));
  const [error, setError] = useState("");
  const canAssign = !!me?.hasFullAccess || !!me?.isAdmin;
  const canChangeSector = !!me?.hasFullAccess;
  const canChangeGrade = !!me?.hasFullAccess || (!!me?.isAdmin && (!me.stage || me.stage === "all"));
  const save = useMutation({
    mutationFn: async () => {
      if (!canEditYouth(me, youth)) throw new Error("غير مسموح بتعديل هذا المخدوم");
      if (!form.full_name.trim()) throw new Error("اكتب اسم المخدوم");
      const payload = youthUpdate(form, youth, canAssign, canChangeSector);
      const { error } = await supabase
        .from("youth")
        .update(payload as never)
        .eq("id", youth.id)
        .select("id")
        .single();
      if (error) throw error;
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["youth"] });
      setOpen(false);
      toast.success("تم تعديل بيانات المخدوم");
    },
    onError: (e: Error) => setError(e.message),
  });
  if (!canEditYouth(me, youth)) return null;
  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (save.isPending) return;
        if (value) {
          setForm(youthForm(youth));
          setError("");
        }
        setOpen(value);
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" aria-label={`تعديل ${youth.full_name}`}>
          <Pencil className="size-4" /> تعديل
        </Button>
      </DialogTrigger>
      <DialogContent dir="rtl" className="max-h-[90dvh] overflow-y-auto sm:max-w-lg" aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>تعديل بيانات المخدوم</DialogTitle>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate();
          }}
          className="space-y-3"
        >
          <fieldset disabled={save.isPending} className="space-y-3">
            <YouthFields
              form={form}
              onChange={setForm}
              servants={servants}
              fullAccess={canAssign}
              canChangeSector={canChangeSector}
              canChangeGrade={canChangeGrade}
            />
          </fieldset>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <div className="flex gap-2">
            <Button type="submit" variant="hero" className="flex-1" disabled={save.isPending}>
              {save.isPending && <LoaderCircle className="size-4 animate-spin" />}
              حفظ التعديلات
            </Button>
            <Button type="button" variant="outline" disabled={save.isPending} onClick={() => setOpen(false)}>
              إلغاء
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}