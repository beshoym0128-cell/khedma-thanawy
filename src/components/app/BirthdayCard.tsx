import { Link } from "@tanstack/react-router";
import { Bell, Cake } from "lucide-react";
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { SearchBox, matchesSearch } from "./SearchBox";
import { BirthdayRow, useBirthdayAlerts } from "./BirthdayList";

export function BirthdayCard({ query }: { query?: string }) {
  const { me, alerts: all } = useBirthdayAlerts();
  const [localQuery, setLocalQuery] = useState("");
  const q = query ?? localQuery;
  const alerts = all.filter((a) => matchesSearch(q, a.y.full_name, a.y.phone));
  const [perm, setPerm] = useState<string>("granted");
  useEffect(() => { if (typeof Notification !== "undefined") setPerm(Notification.permission); }, []);
  return (
    <section className="space-y-3 border-y border-accent/40 py-4">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 font-black"><Cake className="size-5 text-accent" /> أعياد ميلاد الأسبوع</h2>
        <Link to="/birthdays" className="text-sm font-semibold text-primary">الكل</Link>
      </div>
      {query === undefined && <SearchBox value={localQuery} onChange={setLocalQuery} />}
      {alerts.length === 0 ? (
        <p className="text-sm text-muted-foreground">لا توجد أعياد ميلاد هذا الأسبوع (السبت – الجمعة).</p>
      ) : (
        <ul className="space-y-2">{alerts.map((a) => <BirthdayRow key={a.y.id} y={a.y} when={a.when} showGroup={!!me?.hasFullAccess || !!me?.isAdmin} />)}</ul>
      )}
      {perm === "default" && (
        <Button variant="outline" size="sm" className="w-full" onClick={async () => setPerm(await Notification.requestPermission())}>
          <Bell className="size-4" /> فعّل تنبيهات أعياد الميلاد
        </Button>
      )}
    </section>
  );
}
