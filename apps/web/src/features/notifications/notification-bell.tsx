import { Bell } from "lucide-react";
import { useCallback, useRef, useState } from "react";
import { ButtonLink } from "@/components/button";
import { EmptyState } from "@/components/panel";
import { QueryBoundary } from "@/components/query-boundary";
import { useNotifications, useUnreadCounts } from "@/lib/queries";
import { useDismiss } from "@/lib/use-dismiss";
import { useNow } from "@/lib/use-now";
import { NotificationRow, useMarkRead } from "./notification-row";

function NotificationPanel({ onClose }: { onClose: () => void }) {
  const notifications = useNotifications({ limit: 8 });
  const now = useNow(30_000);
  const markRead = useMarkRead();
  return (
    <div
      role="dialog"
      aria-label="Notifications"
      className="bg-surface shadow-lift fixed inset-x-4 top-16 z-40 rounded-xl p-2 sm:absolute sm:inset-x-auto sm:top-12 sm:right-0 sm:w-96"
    >
      <header className="flex items-center justify-between py-1 pr-2 pl-3">
        <h2 className="text-base">Notifications</h2>
        <button
          type="button"
          onClick={() => markRead.mutate(undefined)}
          disabled={markRead.isPending || !notifications.data?.some((item) => !item.read)}
          className="text-primary text-sm font-medium disabled:opacity-50"
        >
          Mark all as read
        </button>
      </header>
      <div className="max-h-[26rem] overflow-y-auto">
        <QueryBoundary query={notifications}>
          {(items) =>
            items.length === 0 ? (
              <EmptyState title="All quiet">Alerts about your posts and messages show up here.</EmptyState>
            ) : (
              <ul>
                {items.map((item) => (
                  <li key={item.id}>
                    <NotificationRow item={item} now={now} onOpen={onClose} />
                  </li>
                ))}
              </ul>
            )
          }
        </QueryBoundary>
      </div>
      <ButtonLink href="/notifications" variant="quiet" className="mt-1 w-full" onClick={onClose}>
        View all
      </ButtonLink>
    </div>
  );
}

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  const unread = useUnreadCounts().data?.notifications ?? 0;
  const close = useCallback(() => setOpen(false), []);
  useDismiss(container, open, close);

  return (
    <div ref={container} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
        onClick={() => setOpen(!open)}
        className="hover:bg-sunken relative grid size-10 place-items-center rounded-lg"
      >
        <Bell aria-hidden className="size-4" />
        {unread > 0 && <span aria-hidden className="bg-accent absolute top-2 right-2 size-2 rounded-full" />}
      </button>
      {open && <NotificationPanel onClose={close} />}
    </div>
  );
}
