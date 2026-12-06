import { useState } from "react";
import { SearchBox, matchesSearch } from "@/components/app/SearchBox";
import { createFileRoute } from "@tanstack/react-router";
import { BirthdayCard } from "@/components/app/BirthdayCard";
import { BirthdayRow, upcomingSorted, useVisibleYouth } from "@/components/app/BirthdayList";
import { birthdayWhen } from "@/lib/birthdays";

export const Route = createFileRoute("/_authenticated/birthdays")({
  head: () => ({ meta: [{ title: "أعياد الميلاد — خدمة ثانوي" }, { name: "description", content: "أعياد ميلاد مخدومين الخدمة خلال الأسبوع من السبت إلى الجمعة" }, { property: "og:title", content: "أعياد الميلاد — خدمة ثانوي" }, { property: "og:description", content: "أعياد ميلاد مخدومين الخدمة خلال الأسبوع من السبت إلى الجمعة" }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: BirthdaysPage,
});

function BirthdaysPage() {
  const { me, youth } = useVisibleYouth();
  const [q, setQ] = useState("");
  const list = upcomingSorted(youth).filter((y) => !birthdayWhen(y.birth_date)).filter((y) => matchesSearch(q, y.full_name, y.phone));
  const missing = youth.filter((y) => !y.birth_date).length;
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-black">أعياد الميلاد</h1>
      <SearchBox value={q} onChange={setQ} />
      <BirthdayCard query={q} />
      <h2 className="font-bold">القادمة</h2>
      {list.length === 0 ? <p className="text-sm text-muted-foreground">مفيش تواريخ ميلاد متسجلة.</p> : (
        <ul className="space-y-2">{list.map((y) => <BirthdayRow key={y.id} y={y} when={null} showGroup={!!me?.hasFullAccess} />)}</ul>
      )}
      {missing > 0 && <p className="text-xs text-muted-foreground">{missing} مخدوم من غير تاريخ ميلاد — ضيفه من ملف المخدوم.</p>}
    </div>
  );
}
