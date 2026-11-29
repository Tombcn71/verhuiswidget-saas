import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const STYLE: Record<string, string> = {
  nieuw: "bg-brand-50 text-brand-700 border-brand-100",
  gecontacteerd: "bg-amber-50 text-amber-800 border-amber-200",
  akkoord: "bg-violet-50 text-violet-700 border-violet-200",
  gewonnen: "bg-emerald-50 text-emerald-700 border-emerald-200",
  verloren: "bg-muted text-muted-foreground",
};

/** Status van een lead als gekleurd label. */
export function StatusBadge({ status }: { status: string }) {
  return (
    <Badge variant="outline" className={cn("capitalize", STYLE[status])}>
      {status === "akkoord" ? "klant akkoord" : status}
    </Badge>
  );
}
