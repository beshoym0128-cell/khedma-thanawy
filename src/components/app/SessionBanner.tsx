import { useState } from "react";
import { CalendarCheck2, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useStartSession, useTodaySession } from "@/lib/queries";

export function SessionBanner() {
  const { data: session, isLoading } = useTodaySession();
  const start = useStartSession();
  const [title, setTitle] = useState("اجتماع الجمعة");
  if (isLoading) return <div className="h-24 animate-pulse rounded-2xl bg-card" />;
  if (session)
    return (
      <div className="flex items-center gap-3 rounded-2xl border border-primary/30 bg-primary/10 p-4">
        <CalendarCheck2 className="size-6 text-primary" />
        <div>
          <p className="text-xs text-muted-foreground">الاجتماع الحالي</p>
          <p className="font-bold">{session.title}</p>
        </div>
      </div>
    );
  return (
    <div className="space-y-3 rounded-2xl border border-accent/40 bg-accent/10 p-4">
      <p className="font-bold">لم يبدأ اجتماع اليوم بعد</p>
      <div className="flex gap-2">
        <Input value={title} onChange={(e) => setTitle(e.target.value)} aria-label="اسم الاجتماع" />
        <Button variant="hero" onClick={() => start.mutate(title || "اجتماع")} disabled={start.isPending}>
          <Play className="size-4" /> ابدأ
        </Button>
      </div>
    </div>
  );
}
