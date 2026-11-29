import { createFileRoute, Link } from "@tanstack/react-router";
import { QrCode, PhoneCall, BarChart3 } from "lucide-react";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "خدمة ثانوي — الحضور والافتقاد بالـ QR" },
      { name: "description", content: "سجّل حضور شباب ثانوي بالـ QR، وافتقد الغايبين بضغطة، وتابع نسب الحضور الشهرية والسنوية." },
      { property: "og:title", content: "خدمة ثانوي — الحضور والافتقاد بالـ QR" },
      { property: "og:description", content: "سجّل حضور شباب ثانوي بالـ QR، وافتقد الغايبين بضغطة." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Landing,
});

function Landing() {
  const items = [
    { icon: QrCode, t: "حضور بالـ QR", d: "مسح سريع على الباب" },
    { icon: PhoneCall, t: "افتقاد فوري", d: "اتصال أو واتساب للغايب" },
    { icon: BarChart3, t: "نسب الحضور", d: "شهري وسنوي لكل شاب" },
  ];
  return (
    <div className="mx-auto flex min-h-screen max-w-lg flex-col justify-between bg-hero px-6 py-12">
      <div>
        <span className="rounded-full bg-primary/15 px-3 py-1 text-xs font-bold text-primary">أولى • تانية • تالتة ثانوي</span>
        <h1 className="mt-6 text-5xl font-black leading-tight">
          ولا حد
          <br />
          <span className="text-primary">يغيب</span> من غير
          <br />
          ما نسأل عليه.
        </h1>
        <p className="mt-4 text-lg text-muted-foreground">نظام الحضور والافتقاد لخدمة ثانوي.</p>
      </div>
      <div className="my-10 space-y-3">
        {items.map(({ icon: Icon, t, d }) => (
          <div key={t} className="flex items-center gap-4 rounded-2xl bg-card p-4">
            <span className="grid size-11 place-items-center rounded-xl bg-accent/15 text-accent"><Icon className="size-5" /></span>
            <div><p className="font-bold">{t}</p><p className="text-sm text-muted-foreground">{d}</p></div>
          </div>
        ))}
      </div>
      <Button asChild variant="hero" size="lg" className="h-14 w-full text-lg">
        <Link to="/home">ادخل على الخدمة</Link>
      </Button>
    </div>
  );
}
