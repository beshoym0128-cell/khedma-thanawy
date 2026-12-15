import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { SearchBox, matchesSearch } from "@/components/app/SearchBox";
import { BirthdayCard } from "@/components/app/BirthdayCard";
import {
  BirthdayRow,
  upcomingSorted,
  useBirthdayAlerts,
  type BirthdayPerson,
} from "@/components/app/BirthdayList";
import { birthdayWhen } from "@/lib/birthdays";
import { SECTORS, SECTOR_LABEL, type SectorKey } from "@/lib/ministry";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/birthdays")({
  head: () => ({
    meta: [
      { title: "أعياد الميلاد — خدمة إعدادي وثانوي" },
      { name: "description", content: "أعياد ميلاد المخدومين والخدام خلال الأسبوع من السبت إلى الجمعة" },
      { property: "og:title", content: "أعياد الميلاد — خدمة إعدادي وثانوي" },
      { property: "og:description", content: "أعياد ميلاد المخدومين والخدام خلال الأسبوع من السبت إلى الجمعة" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: BirthdaysPage,
});

function BirthdaysPage() {
  const { me, people } = useBirthdayAlerts();
  const [q, setQ] = useState("");
  const [sectorFilter, setSectorFilter] = useState<SectorKey | "all">("all");

  const hasFullAccess = !!me?.hasFullAccess;
  const showGroup = hasFullAccess || !!me?.isAdmin;

  const filteredPeople = people.filter(
    (p) => !hasFullAccess || sectorFilter === "all" || p.sector === sectorFilter,
  );

  const list: BirthdayPerson[] = (
    upcomingSorted(filteredPeople as never) as unknown as BirthdayPerson[]
  )
    .filter((p) => !birthdayWhen(p.birth_date))
    .filter((p) => matchesSearch(q, p.full_name, p.phone));

  const missing = filteredPeople.filter((p) => !p.birth_date).length;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-black">أعياد الميلاد</h1>
      {hasFullAccess && (
        <div className="flex gap-2 overflow-x-auto">
          {(["all", ...SECTORS] as const).map((s) => (
            <Button
              variant="ghost"
              key={s}
              onClick={() => setSectorFilter(s)}
              className={cn(
                "shrink-0 rounded-full px-3 py-1.5 text-sm",
                sectorFilter === s ? "bg-primary text-primary-foreground" : "bg-card text-muted-foreground",
              )}
            >
              {s === "all" ? "كل القطاعات" : SECTOR_LABEL[s]}
            </Button>
          ))}
        </div>
      )}
      <SearchBox value={q} onChange={setQ} />
      <BirthdayCard />
      <h2 className="font-bold">القادمة</h2>
      {list.length === 0 ? (
        <p className="text-sm text-muted-foreground">مفيش تواريخ ميلاد متسجلة.</p>
      ) : (
        <ul className="space-y-2">
          {list.map((p) => (
            <BirthdayRow
              key={`${p.kind}-${p.id}`}
              y={p}
              when={null}
              showGroup={showGroup}
              viewerRole={me?.role}
            />
          ))}
        </ul>
      )}
      {missing > 0 && (
        <p className="text-xs text-muted-foreground">
          {missing} من غير تاريخ ميلاد — أضفه من ملف المخدوم أو تعديل بيانات الخادم.
        </p>
      )}
    </div>
  );
}
