import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import { useMe, servantsQuery, personHistoryQuery, ROLE_LABEL } from "@/lib/queries";
import { type Grade } from "@/lib/attendance";
import { gradeLabelForSector, SECTOR_LABEL, type SectorKey } from "@/lib/ministry";
import { AttendanceSummary, AttendanceHistory } from "@/components/app/AttendanceSummary";
import { EditStaff } from "@/components/app/EditStaff";

export const Route = createFileRoute("/_authenticated/staff/$id")({
  head: () => ({
    meta: [
      { title: "ملف الخادم — خدمة إعدادي وثانوي" },
      { name: "description", content: "بيانات الخادم وسجل حضور القداس والاجتماع وعدد الجمع والنسب" },
      { property: "og:title", content: "ملف الخادم — خدمة إعدادي وثانوي" },
      { property: "og:description", content: "ملف الخادم وحضوره، للأمناء والإدارة" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: StaffPage,
});

function StaffPage() {
  const { data: me } = useMe();
  const { id } = Route.useParams();
  const canViewStaff = !!me?.isAdmin || !!me?.hasFullAccess || !!me?.isSectorLead;
  return canViewStaff ? (
    <AdminStaffProfile id={id} />
  ) : (
    <p className="text-muted-foreground">ملفات الخدام متاحة للأمناء فقط.</p>
  );
}

function AdminStaffProfile({ id }: { id: string }) {
  const { data: me } = useMe();
  const { data: staff, isPending } = useQuery(servantsQuery);
  const { data: history, isPending: historyPending, error } = useQuery(personHistoryQuery(id, true));
  const person = staff?.find((s) => s.id === id);

  if (isPending) return <p className="text-muted-foreground">جاري تحميل الملف…</p>;
  if (!person) return <p className="text-muted-foreground">الخادم غير موجود.</p>;

  const personSector = (person as { sector?: SectorKey | null }).sector ?? null;
  if (!me?.hasFullAccess && !me?.isAdmin && me?.isSectorLead && me.sector && personSector !== me.sector) {
    return <p className="text-muted-foreground">الخادم ده خارج قطاعك.</p>;
  }

  const stageText =
    person.stage && person.stage !== "all"
      ? gradeLabelForSector(person.stage as Grade, personSector)
      : "لم تحدد مرحلة";

  const roleMeta = [
    ROLE_LABEL[person.role],
    personSector ? SECTOR_LABEL[personSector] : null,
    stageText,
  ]
    .filter(Boolean)
    .join(" • ");

  return (
    <div className="space-y-5">
      <Link to="/reports" className="inline-flex items-center gap-1 text-sm text-muted-foreground">
        <ArrowRight className="size-4" />
        التقارير
      </Link>
      <div className="flex items-start justify-between gap-3">
        <h1 className="min-w-0 break-words text-2xl font-black">{person.full_name || "ملف الخادم"}</h1>
        <EditStaff staff={person} />
      </div>
      <p className="text-sm text-muted-foreground">{roleMeta}</p>
      <dl className="space-y-2 text-sm">
        <div>
          <dt>البريد الإلكتروني</dt>
          <dd dir="ltr" className="break-all text-muted-foreground">
            {person.email || "غير مسجل"}
          </dd>
        </div>
        <div>
          <dt>الموبايل</dt>
          <dd dir="ltr" className="text-muted-foreground">
            {person.phone || "غير مسجل"}
          </dd>
        </div>
      </dl>
      {historyPending ? (
        <p className="text-muted-foreground">جاري تحميل الحضور…</p>
      ) : error ? (
        <p role="alert" className="text-destructive">
          تعذر تحميل الحضور
        </p>
      ) : (
        history && (
          <>
            <AttendanceSummary youth={person} sessions={history.sessions} records={history.records} />
            <AttendanceHistory person={person} sessions={history.sessions} records={history.records} />
          </>
        )
      )}
    </div>
  );
}
