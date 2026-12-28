"use client";

import { PLATFORMS, type PlatformId } from "@postroom/shared";
import { PenLine } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Avatar } from "@/components/avatar";
import { Badge, PlatformBadge } from "@/components/badge";
import { Button, ButtonLink } from "@/components/button";
import { ChoiceTabs } from "@/components/choice-tabs";
import { PageHeader } from "@/components/panel";
import { errorMessage } from "@/lib/api";
import { formatAgo } from "@/lib/format";
import { useNow } from "@/lib/use-now";
import { useInbox, type InboxItem } from "./use-inbox";

const ROLE_LABELS = { creator: "Creator", brand: "Brand", collaborator: "Collaborator" };

type Tab = "all" | "direct" | PlatformId;

function ConversationItem({ item, active, now }: { item: InboxItem; active: boolean; now: number }) {
  return (
    <li>
      <Link
        href={item.href}
        aria-current={active ? "page" : undefined}
        className="aria-[current]:bg-primary-wash hover:bg-sunken/60 flex gap-3 px-4 py-3 -outline-offset-2"
      >
        <Avatar name={item.contact.name} />
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline justify-between gap-3">
            <span className="truncate text-sm font-semibold">{item.contact.name}</span>
            <span className="text-muted shrink-0 text-xs">{formatAgo(item.lastMessageAt, now)}</span>
          </span>
          <span className="flex items-center gap-2 text-sm">
            <span className={`min-w-0 flex-1 truncate ${item.unread > 0 ? "font-medium" : "text-muted"}`}>
              {item.lastMessage}
            </span>
            {item.unread > 0 && (
              <span className="bg-accent size-2 shrink-0 rounded-full">
                <span className="sr-only">{item.unread} unread</span>
              </span>
            )}
          </span>
          <span className="mt-1 block">
            {item.platform ? (
              <PlatformBadge platform={item.platform} />
            ) : (
              <Badge tone="accent">{ROLE_LABELS[item.role ?? "creator"]}</Badge>
            )}
          </span>
        </span>
      </Link>
    </li>
  );
}

/** The list beside the open conversation. Phones show one at a time. */
export function InboxLayout({ children }: { children: ReactNode }) {
  const { id: openId } = useParams<{ id?: string }>();
  const { items, isLoading, failed } = useInbox();
  const [tab, setTab] = useState<Tab>("all");
  const now = useNow(30_000);

  const platforms = [...new Set(items.flatMap(({ platform }) => platform ?? []))].sort();
  // The last conversation of a platform can disappear while its tab is open.
  const current = tab === "all" || tab === "direct" || platforms.includes(tab) ? tab : "all";
  const shown = items.filter(
    ({ platform }) => current === "all" || (current === "direct" ? platform === null : platform === current),
  );

  return (
    <>
      <div className={openId ? "max-lg:hidden" : ""}>
        <PageHeader
          title="Unified Inbox"
          subtitle="All messages in one place"
          action={
            openId && (
              <ButtonLink href="/inbox" variant="secondary">
                <PenLine aria-hidden className="size-4" />
                New message
              </ButtonLink>
            )
          }
        />
        {platforms.length > 0 && (
          <div className="mb-4">
            <ChoiceTabs<Tab>
              label="Show messages from"
              value={current}
              onChange={setTab}
              options={[
                { value: "all", label: "All" },
                { value: "direct", label: "Brands & collabs" },
                ...platforms.map((platform) => ({ value: platform, label: PLATFORMS[platform].name })),
              ]}
            />
          </div>
        )}
      </div>
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-3">
        <section
          aria-label="Conversations"
          className={`bg-surface shadow-card overflow-hidden rounded-xl lg:max-h-[38rem] lg:overflow-y-auto ${openId ? "max-lg:hidden" : ""}`}
        >
          {failed && (
            <div role="alert" className="p-4 text-center text-sm">
              <p className="mb-2">{errorMessage(failed.error)}</p>
              <Button variant="secondary" size="small" onClick={() => failed.refetch()}>
                Try again
              </Button>
            </div>
          )}
          {shown.length > 0 ? (
            <ul className="divide-line divide-y">
              {shown.map((item) => (
                <ConversationItem key={item.id} item={item} active={item.id === openId} now={now} />
              ))}
            </ul>
          ) : (
            !failed && (
              <p role="status" className="text-muted p-6 text-center">
                {isLoading ? "Loading…" : "No conversations yet."}
              </p>
            )
          )}
        </section>
        <div className="min-w-0 lg:col-span-2">{children}</div>
      </div>
    </>
  );
}
