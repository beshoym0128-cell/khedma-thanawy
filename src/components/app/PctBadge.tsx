import { levelFor } from "@/lib/attendance";
import { cn } from "@/lib/utils";

const styles = {
  good: "bg-success/15 text-success ring-success/30",
  mid: "bg-warning/15 text-warning ring-warning/30",
  low: "bg-destructive/15 text-destructive ring-destructive/30",
};

export function PctBadge({ pct, label }: { pct: number | null; label?: string }) {
  if (pct === null)
    return <span className="rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground">{label ? `${label}: ` : ""}—</span>;
  return (
    <span className={cn("rounded-full px-2.5 py-1 text-xs font-bold ring-1 tabular-nums", styles[levelFor(pct)])}>
      {label ? `${label}: ` : ""}
      {pct}%
    </span>
  );
}
