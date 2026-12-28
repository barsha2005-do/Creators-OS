import type { PostStatus } from "@postroom/shared";
import { CircleAlert, CircleCheck, Clock, PencilLine, Send, type LucideIcon } from "lucide-react";

const STATUSES: Record<PostStatus, { label: string; icon: LucideIcon; color: string }> = {
  draft: { label: "Draft", icon: PencilLine, color: "text-muted" },
  scheduled: { label: "Scheduled", icon: Clock, color: "text-accent" },
  publishing: { label: "Publishing", icon: Send, color: "text-accent" },
  published: { label: "Published", icon: CircleCheck, color: "text-primary" },
  partially_published: { label: "Partly published", icon: CircleAlert, color: "text-danger" },
  failed: { label: "Failed", icon: CircleAlert, color: "text-danger" },
};

export const statusLabel = (status: PostStatus) => STATUSES[status].label;

export function StatusLabel({ status }: { status: PostStatus }) {
  const { label, icon: Icon, color } = STATUSES[status];
  return (
    <span className={`inline-flex items-center gap-1.5 text-sm font-medium ${color}`}>
      <Icon aria-hidden className="size-4" />
      {label}
    </span>
  );
}
