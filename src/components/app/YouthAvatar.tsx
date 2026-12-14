import { cn } from "@/lib/utils";

export function YouthAvatar({
  youth,
  large = false,
}: {
  youth: { id: string; full_name: string };
  large?: boolean;
}) {
  const initial = youth.full_name.trim().charAt(0) || "•";

  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid shrink-0 place-items-center overflow-hidden rounded-full font-extrabold select-none",
        large
          ? "border-cyan-glow shadow-cyan-sm size-24 bg-gradient-to-br from-secondary via-primary/20 to-card text-3xl text-accent"
          : "size-11 bg-secondary/80 text-sm text-foreground ring-1 ring-primary/30",
      )}
    >
      {initial}
    </span>
  );
}
