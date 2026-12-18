import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { LogOut, Phone, QrCode, Settings2, UserCheck, Users, UserX, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { BirthdayCard } from "@/components/app/BirthdayCard";
import { FollowUpCard } from "@/components/app/FollowUpCard";
import { useBirthdayNotification } from "@/components/app/BirthdayList";
import { ROLE_LABEL, sessionRecordsQuery, useMe, useTodaySession, useYouth } from "@/lib/queries";
import { type Grade } from "@/lib/attendance";
import { Brand } from "@/components/app/Brand";
import { canViewYouth, gradeLabelForSector, SECTOR_LABEL, SECTORS, type SectorKey } from "@/lib/ministry";
import { EditStaff } from "@/components/app/EditStaff";

type FilterGroup = "all" | "present" | "absent" | null;

export const Route = createFileRoute("/_authenticated/home")({
  head: () => ({
    meta: [
      { title: "الرئيسية — خدمة إعدادي وثانوي" },
      { name: "description", content: "ملخص حضور اليوم" },
      { property: "og:title", content: "الرئيسية — خدمة إعدادي وثانوي" },
      { property: "og:description", content: "ملخص حضور اليوم وأعياد الميلاد وإعدادات الحساب" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: HomePage,
});

function HomePage() {
  const { data: me } = useMe();
  const { data: youth = [] } = useYouth();
  const { data: session } = useTodaySession();
  const { data: records = [] } = useQuery(sessionRecordsQuery(session?.id));
  useBirthdayNotification();
  const qc = useQueryClient();
  const navigate = useNavigate();

  const [selectedGroup, setSelectedGroup] = useState<FilterGroup>(null);
  const [classKey, setClassKey] = useState<string>("all");

  const mine = youth.filter((y) => canViewYouth(me, y));

  const presentIds = new Set(records.filter((r) => r.status === "present").map((r) => r.youth_id));
  const presentYouth = mine.filter((y) => presentIds.has(y.id));
  const absentYouth = mine.filter((y) => !presentIds.has(y.id));

  const presentCount = presentYouth.length;
  const absentCount = absentYouth.length;

  const roleText = me ? (me.role === "servant" ? "خادم فصل" : ROLE_LABEL[me.role]) : "";
  const sectorText = me?.sector ? SECTOR_LABEL[me.sector] : "";
  const stageText =
    me && me.stage && me.stage !== "all"
      ? gradeLabelForSector(me.stage as Grade, me.sector)
      : "";
  const subtitle = [roleText, sectorText, stageText].filter(Boolean).join(" • ");

  function toggleGroup(group: Exclude<FilterGroup, null>) {
    setSelectedGroup((prev) => (prev === group ? null : group));
  }

  const activeList =
    selectedGroup === "all"
      ? mine
      : selectedGroup === "present"
        ? presentYouth
        : selectedGroup === "absent"
          ? absentYouth
          : [];

  // الفصول (قطاع + سنة) الموجودة عند المستخدم، عشان يشوف كل فصل لوحده
  const classOf = (y: { sector?: string | null; grade: string }) => `${y.sector ?? ""}|${y.grade}`;
  const gradeOrder = ["1st", "2nd", "3rd"];
  const classKeys = Array.from(new Set(mine.map(classOf))).sort((a, b) => {
    const [sa, ga] = a.split("|");
    const [sb, gb] = b.split("|");
    const bySector = SECTORS.indexOf((sa ?? "") as SectorKey) - SECTORS.indexOf((sb ?? "") as SectorKey);
    return bySector !== 0 ? bySector : gradeOrder.indexOf(ga ?? "") - gradeOrder.indexOf(gb ?? "");
  });
  const multiSector = new Set(mine.map((y) => y.sector ?? "")).size > 1;
  const classLabel
