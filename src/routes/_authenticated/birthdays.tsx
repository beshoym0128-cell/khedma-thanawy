import { useState } from "react";
import { SearchBox, matchesSearch } from "@/components/app/SearchBox";
import { createFileRoute } from "@tanstack/react-router";
import { BirthdayCard } from "@/components/app/BirthdayCard";
import { BirthdayRow, upcomingSorted, useVisibleYouth } from "@/components/app/BirthdayList";
import { birthdayWhen } from "@/lib/birthdays";
import { SECTORS, SECTOR_LABEL, type SectorKey } from "@/lib/ministry";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/birthdays")({
  head: () => ({
    meta: [
      { title: "أعياد الميلاد — خدمة إعدادي وثانوي" },
      { name: "description", content: "أعياد ميلاد المخدومين خلال الأسبوع من السبت إلى الجمعة" },
      { property: "og:title", content: "أعياد الميلاد — خدمة إعدادي وثانوي" },
      { property: "og:description", content: "أعياد ميلاد المخدومين خلال الأسبوع من السبت إلى الجمعة" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: BirthdaysPage,
});

function BirthdaysPage() {
  const { me, youth } = useVisibleYouth();
  const [q, setQ] = useState("");
  const [sectorFilter, setSectorFilter] = useState<SectorKey | "all">("all");

  const hasFullAccess = !!me?.hasFullAccess;
  const showGroup = hasFullAccess || !!me?.isSectorLead;

  const filteredYouth = youth.filter(
    (y) => !hasFullAccess || sectorFilter === "all" || y.sector === sectorFilter,
  );

  const list = upcomingSorted(filteredYouth)
    .filter((y) => !birthdayWhen(y.birth_date))
    .filter((y) => matchesSearch(q, y.full_name, y.phone));
  const missing = filteredYouth.filter((y) => !y.birth_date).length;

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
      <BirthdayCard query={q} />
      <h2 className="font-bold">القادمة</h2>
      {list.length === 0 ? (
        <p className="text-sm text-muted-foreground">مفيش تواريخ ميلاد متسجلة.</p>
      ) : (
        <ul className="space-y-2">
          {list.map((y) => (
            <BirthdayRow key={y.id} y={y} when={null} showGroup={showGroup} />
          ))}
        </ul>
      )}
      {missing > 0 && (
        <p className="text-xs text-muted-foreground">
          {missing} مخدوم من غير تاريخ ميلاد — ضيفه من ملف المخدوم.
        </p>
      )}
    </div>
  );
}
