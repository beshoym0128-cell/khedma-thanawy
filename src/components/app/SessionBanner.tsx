import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CalendarCheck2, Lock, Play } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useMe, useStartSession, useTodaySession } from "@/lib/queries";
import { useSessionSelection } from "@/lib/session-selection";
import { KIND_LABEL } from "@/lib/ministry";

export function SessionBanner() {
  const { date, kind, setDate, setKind } = useSessionSelection();
  const { data: me } = useMe();
  const { data: session, isLoading } = useTodaySession();
  const start = useStartSession();
  const qc = useQueryClient();
  const [title, setTitle] = useState("");
  const close = useMutation({ mutationFn: async () => {
    if (!session) return;
    const { error } = await supabase.from("attendance_sessions").update({ is_open: false }).eq("id", session.id).select("id").single();
    if (error) throw error;
  }, onSuccess: () => { qc.invalidateQueries({ queryKey: ["session"] }); qc.invalidateQueries({ queryKey: ["sessions"] }); toast.success("تم إغلاق اليوم"); }, onError: (e: Error) => toast.error(e.message) });
  return <section className="space-y-3 border-y border-border py-4">
    <div className="grid grid-cols-2 gap-2">
      <Button variant={kind === "mass" ? "default" : "outline"} aria-pressed={kind === "mass"} onClick={() => setKind("mass")}>حضور قداس</Button>
      <Button variant={kind === "meeting" ? "default" : "outline"} aria-pressed={kind === "meeting"} onClick={() => setKind("meeting")}>حضور اجتماع/يوم</Button>
    </div>
    <Input type="date" dir="ltr" aria-label="تاريخ الحضور" value={date} onChange={(e) => { if (e.target.value) setDate(e.target.value); }} />
    {isLoading ? <p className="text-sm text-muted-foreground">جاري التحميل…</p> : <>
      <div className="flex items-center gap-2"><CalendarCheck2 className="size-5 text-primary" /><p className="min-w-0 flex-1 break-words font-bold">{session?.title ?? KIND_LABEL[kind]}</p><span className={session?.is_open ? "text-success" : "text-muted-foreground"}>{session?.is_open ? "مفتوح" : "مغلق"}</span></div>
      {me?.isAdmin && (session?.is_open ? <Button variant="outline" className="w-full" disabled={close.isPending} onClick={() => close.mutate()}><Lock />إغلاق اليوم</Button> : <div className="flex gap-2"><Input aria-label="اسم اليوم" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={KIND_LABEL[kind]} /><Button variant="hero" disabled={start.isPending} onClick={() => start.mutate(title.trim() || KIND_LABEL[kind])}><Play />فتح اليوم</Button></div>)}
      {!me?.isAdmin && !session?.is_open && <p className="text-sm text-muted-foreground">التسجيل متوقف حتى يفتح أمين الخدمة هذا اليوم.</p>}
    </>}
  </section>;
}
