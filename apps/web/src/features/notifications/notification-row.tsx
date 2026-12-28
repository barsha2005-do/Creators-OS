import type { NotificationDto } from "@postroom/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  CircleAlert,
  CircleCheck,
  Mail,
  MessageCircle,
  TrendingUp,
  Unplug,
  Users,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { PlatformBadge } from "@/components/badge";
import { api } from "@/lib/api";
import { formatAgo } from "@/lib/format";
import { keys } from "@/lib/queries";

const GOOD = "bg-primary-wash text-primary";
const BAD = "bg-danger-wash text-danger";
const NEWS = "bg-accent-wash text-accent";

const LOOKS: Record<NotificationDto["type"], { icon: LucideIcon; color: string }> = {
  post_published: { icon: CircleCheck, color: GOOD },
  milestone: { icon: TrendingUp, color: GOOD },
  team: { icon: Users, color: GOOD },
  post_failed: { icon: CircleAlert, color: BAD },
  channel_expired: { icon: Unplug, color: BAD },
  message: { icon: Mail, color: NEWS },
  comment: { icon: MessageCircle, color: NEWS },
};

export function useMarkRead() {
  const queryClient = useQueryClient();
  return useMutation({
    /** Without an address, everything is marked read. */
    mutationFn: (href?: string) => api("/notifications/read", "POST", { href }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.notifications }),
  });
}

export function NotificationRow({
  item,
  now,
  onOpen,
}: {
  item: NotificationDto;
  now: number;
  onOpen?: (() => void) | undefined;
}) {
  const markRead = useMarkRead();
  const { icon: Icon, color } = LOOKS[item.type];
  return (
    <Link
      href={item.href}
      onClick={() => {
        if (!item.read) markRead.mutate(item.href);
        onOpen?.();
      }}
      className="hover:bg-sunken/60 flex gap-3 rounded-lg p-3 -outline-offset-2 transition-colors"
    >
      <span className={`grid size-9 shrink-0 place-items-center rounded-lg ${color}`}>
        <Icon aria-hidden className="size-4" />
      </span>
      <span className="min-w-0 flex-1 text-sm">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className={item.read ? "" : "font-semibold"}>
            {!item.read && <span className="sr-only">Unread: </span>}
            {item.title}
          </span>
          {item.platform && <PlatformBadge platform={item.platform} />}
        </span>
        <span className="text-muted block truncate">{item.body}</span>
        <span className="text-muted block text-xs">{formatAgo(item.createdAt, now)}</span>
      </span>
      {!item.read && <span aria-hidden className="bg-accent mt-2 size-2 shrink-0 rounded-full" />}
    </Link>
  );
}
