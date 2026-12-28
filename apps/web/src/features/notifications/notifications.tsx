"use client";

import { useState } from "react";
import { Button } from "@/components/button";
import { ChoiceTabs } from "@/components/choice-tabs";
import { EmptyState, PageHeader } from "@/components/panel";
import { Pager } from "@/components/pager";
import { QueryBoundary } from "@/components/query-boundary";
import { NOTIFICATIONS_PER_PAGE, useNotifications, useUnreadCounts } from "@/lib/queries";
import { useNow } from "@/lib/use-now";
import { NotificationRow, useMarkRead } from "./notification-row";

type Show = "all" | "unread";

export function Notifications() {
  const [show, setShow] = useState<Show>("all");
  const [page, setPage] = useState(0);
  const notifications = useNotifications({ unread: show === "unread", page });
  const unread = useUnreadCounts().data?.notifications ?? 0;
  const markRead = useMarkRead();
  const now = useNow(30_000);

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        title="Notifications"
        subtitle="All platforms, one feed"
        action={
          <Button
            variant="secondary"
            disabled={unread === 0 || markRead.isPending}
            onClick={() => {
              markRead.mutate(undefined);
              setPage(0);
            }}
          >
            Mark all as read
          </Button>
        }
      />
      <div className="mb-4">
        <ChoiceTabs<Show>
          label="Show"
          value={show}
          onChange={(next) => {
            setShow(next);
            setPage(0);
          }}
          options={[
            { value: "all", label: "All" },
            { value: "unread", label: unread > 0 ? `Unread (${unread})` : "Unread" },
          ]}
        />
      </div>
      <QueryBoundary query={notifications}>
        {(items) =>
          items.length === 0 ? (
            <div className="card">
              <EmptyState title={show === "unread" ? "Nothing unread" : "All quiet"}>
                Published and failed posts, comments, milestones and messages show up here.
              </EmptyState>
            </div>
          ) : (
            <ul className={`space-y-3 ${notifications.isPlaceholderData ? "opacity-60" : ""}`}>
              {items.map((item, index) => (
                <li
                  key={item.id}
                  className="bg-surface shadow-card animate-rise rounded-xl p-1"
                  style={{ "--i": Math.min(index, 8) }}
                >
                  <NotificationRow item={item} now={now} />
                </li>
              ))}
            </ul>
          )
        }
      </QueryBoundary>
      <Pager page={page} hasMore={notifications.data?.length === NOTIFICATIONS_PER_PAGE} onChange={setPage} />
    </div>
  );
}
