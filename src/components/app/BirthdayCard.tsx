import { Link } from "@tanstack/react-router";
import { Bell, Cake } from "lucide-react";
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { BirthdayRow, useBirthdayAlerts } from "./BirthdayList";

export function BirthdayCard() {
  const { me, alerts } = useBirthdayAlerts();
  const [perm, setPerm] = useState<string>("granted");
  useEffect(() => {
    if (typeof Notification !== "undefined") setPerm(Notification.permission);
  }, []);

  return (
    <section
      className={`card-surface space-y-3 rounded-2xl border p-4 transition ${
        alerts.length > 0 ? "border-cyan-glow" : "border-primary/30"
      }`}
    >
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 font-black text-foreground">
          <Cake className="size-5 text-accent" /> أعياد ميلاد الأسبوع
        </h2>
        <Link
          to="/birthdays"
          className="text-sm font-semibold text-accent transition hover:text-primary hover:underline"
        >
          الكل
        </Link>
      </div>
      {alerts.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          لا توجد أعياد ميلاد هذا الأسبوع (السبت – الجمعة).
        </p>
      ) : (
        <ul className="space-y-2">
          {alerts.map((a) => (
            <BirthdayRow
              key={`${a.y.kind}-${a.y.id}`}
              y={a.y}
              when={a.when}
              showGroup={!!me?.hasFullAccess || !!me?.isAdmin}
              viewerRole={me?.role}
            />
          ))}
        </ul>
      )}
      {perm === "default" && (
        <Button
          variant="outline"
          size="sm"
          className="w-full border-primary/35 bg-background/60 text-foreground hover:border-accent/60 hover:bg-secondary/70 hover:text-accent"
          onClick={async () => setPerm(await Notification.requestPermission())}
        >
          <Bell className="size-4 text-accent" /> فعّل تنبيهات أعياد الميلاد
        </Button>
      )}
    </section>
  );
}
