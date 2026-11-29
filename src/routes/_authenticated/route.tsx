import { createFileRoute, Link, Outlet, redirect, useLocation } from "@tanstack/react-router";
import { BarChart3, Home, QrCode, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth" });
  },
  component: AppShell,
});

const tabs = [
  { to: "/home", label: "الرئيسية", icon: Home },
  { to: "/scan", label: "مسح QR", icon: QrCode },
  { to: "/group", label: "مجموعتي", icon: Users },
  { to: "/reports", label: "التقارير", icon: BarChart3 },
] as const;

function AppShell() {
  const { pathname } = useLocation();
  return (
    <div className="mx-auto min-h-screen max-w-lg bg-hero">
      <main className="px-4 pb-28 pt-5">
        <Outlet />
      </main>
      <nav className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t bg-background/85 backdrop-blur-lg">
        <div className="mx-auto grid max-w-lg grid-cols-4">
          {tabs.map((t) => {
            const active = pathname.startsWith(t.to);
            const Icon = t.icon;
            return (
              <Link
                key={t.to}
                to={t.to}
                className={cn(
                  "flex flex-col items-center gap-1 py-2.5 text-[11px] font-semibold transition-colors",
                  active ? "text-primary" : "text-muted-foreground",
                )}
              >
                <span className={cn("grid size-10 place-items-center rounded-2xl transition-all", active && "bg-primary text-primary-foreground shadow-glow")}>
                  <Icon className="size-5" />
                </span>
                {t.label}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
