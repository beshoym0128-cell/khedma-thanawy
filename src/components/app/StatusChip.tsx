import { cn } from "@/lib/utils";

const map = {
  present: ["حاضر", "bg-success/15 text-success"],
  absent: ["غائب", "bg-destructive/15 text-destructive"],
  excused: ["معتذر", "bg-warning/15 text-warning"],
} as const;

export function StatusChip({ status }: { status: keyof typeof map }) {
  const [label, cls] = map[status];
  return <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-semibold", cls)}>{label}</span>;
}
