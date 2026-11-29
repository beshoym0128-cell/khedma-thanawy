import { Link } from "@tanstack/react-router";
import { Bell, Cake } from "lucide-react";
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { BirthdayRow, useBirthdayAlerts } from "./BirthdayList";

export function BirthdayCard() {
  const { me, alerts } = useBirthdayAlerts();
  const [perm, setPerm] = useState<string>("granted");
  useEffect(() => { if (typeof Notification !== "undefined") setPerm(Notification.permission); }, []);
  return (
    <section className="space-y-3 rounded-2xl border border-accent/40 bg-accent/10 p-4">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 font-black"><Cake className="size-5 text-accent" /> أعياد ميلاد قريبة</h2>
        <Link to="/birthdays" className="text-sm font-semibold text-primary">الكل</Link>
      </div>
      {alerts.length === 0 ? (
        <p className="text-sm text-muted-foreground">مفيش أعياد ميلاد النهارده أو بكرة.</p>
      ) : (
        <ul className="space-y-2">{alerts.map((a) => <BirthdayRow key={a.y.id} y={a.y} when={a.when} showGroup={!!me?.hasFullAccess} />)}</ul>
      )}
      {perm === "default" && (
        <Button variant="outline" size="sm" className="w-full" onClick={async () => setPerm(await Notification.requestPermission())}>
          <Bell className="size-4" /> فعّل تنبيهات أعياد الميلاد
        </Button>
      )}
    </section>
  );
}
