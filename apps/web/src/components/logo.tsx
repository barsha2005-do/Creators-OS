import { Send } from "lucide-react";

export function Logo({ compact = false, className = "" }: { compact?: boolean; className?: string }) {
  return (
    <span className={`flex w-fit items-center gap-2.5 ${className}`}>
      <span aria-hidden className="bg-primary text-on-primary grid size-8 shrink-0 place-items-center rounded-lg">
        <Send className="size-4" />
      </span>
      <span className={compact ? "sr-only" : "text-lg font-bold tracking-tight"}>Postroom</span>
    </span>
  );
}
