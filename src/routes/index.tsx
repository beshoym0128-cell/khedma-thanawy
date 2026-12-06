import { createFileRoute, Link } from "@tanstack/react-router";
import { Brand } from "@/components/app/Brand";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "خدمة إعدادي وثانوي — الحضور والافتقاد بالـ QR" },
      {
        name: "description",
        content: "سجّل حضور المخدومين بالـ QR، وافتقد الغايبين بضغطة، وتابع نسب الحضور الشهرية والسنوية.",
      },
      { property: "og:title", content: "خدمة إعدادي وثانوي — الحضور والافتقاد بالـ QR" },
      {
        property: "og:description",
        content: "سجّل حضور المخدومين بالـ QR، وافتقد الغايبين بضغطة.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Landing,
});

function Landing() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col items-center justify-center gap-8 px-6 py-8">
      <Brand />
      <p className="text-center text-sm text-muted-foreground">
        إعدادي أولاد وبنات • ثانوي أولاد وبنات
      </p>
      <Button asChild variant="hero" size="lg" className="h-14 w-full text-lg">
        <Link to="/home">ادخل على الخدمة</Link>
      </Button>
    </div>
  );
}
