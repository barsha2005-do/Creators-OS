"use client";

import type { PostCountsDto, PostStatus } from "@postroom/shared";
import { Calendar, LayoutGrid } from "lucide-react";
import { useState } from "react";
import { Button, ButtonLink } from "@/components/button";
import { ChoiceTabs } from "@/components/choice-tabs";
import { EmptyState, PageHeader } from "@/components/panel";
import { Pager } from "@/components/pager";
import { QueryBoundary } from "@/components/query-boundary";
import { POSTS_PER_PAGE, usePostCounts, usePosts } from "@/lib/queries";
import { useNow } from "@/lib/use-now";
import { useSession } from "@/lib/use-session";
import { PostCalendar } from "./post-calendar";
import { PostCard } from "./post-card";
import { statusLabel } from "./post-status";

type Filter = PostStatus | "all";
const FILTERS: Filter[] = ["scheduled", "draft", "published", "partially_published", "failed", "all"];

function filterLabel(filter: Filter, counts: PostCountsDto | undefined): string {
  if (filter === "all") return "All";
  return counts ? `${statusLabel(filter)} (${counts[filter]})` : statusLabel(filter);
}

function PostGrid() {
  const { canEdit } = useSession();
  const [filter, setFilter] = useState<Filter>("scheduled");
  const [page, setPage] = useState(0);
  const counts = usePostCounts().data;
  const posts = usePosts(filter === "all" ? undefined : filter, page);
  const now = useNow();
  return (
    <>
      <div className="mb-5">
        <ChoiceTabs
          label="Show"
          value={filter}
          onChange={(next) => {
            setFilter(next);
            setPage(0);
          }}
          options={FILTERS.map((value) => ({ value, label: filterLabel(value, counts) }))}
        />
      </div>
      <QueryBoundary query={posts}>
        {(items) =>
          items.length === 0 ? (
            <div className="card">
              <EmptyState title={page > 0 ? "No more posts" : "Nothing here"}>
                <p>Write a post, choose its platforms, and give it a time.</p>
                {canEdit && (
                  <ButtonLink href="/create" className="mt-4">
                    Create a post
                  </ButtonLink>
                )}
              </EmptyState>
            </div>
          ) : (
            <ul className={`grid gap-4 sm:grid-cols-2 xl:grid-cols-3 ${posts.isPlaceholderData ? "opacity-60" : ""}`}>
              {items.map((post, index) => (
                <PostCard key={post.id} post={post} now={now} index={index} />
              ))}
            </ul>
          )
        }
      </QueryBoundary>
      <Pager page={page} hasMore={posts.data?.length === POSTS_PER_PAGE} onChange={setPage} />
    </>
  );
}

export function ScheduledPosts() {
  const [showCalendar, setShowCalendar] = useState(false);
  const queued = usePostCounts().data?.scheduled;
  return (
    <>
      <PageHeader
        title="Scheduled Posts"
        subtitle={queued === undefined ? "Your queue" : `${queued} ${queued === 1 ? "post" : "posts"} queued`}
        action={
          <Button variant="secondary" onClick={() => setShowCalendar(!showCalendar)}>
            {showCalendar ? <LayoutGrid aria-hidden className="size-4" /> : <Calendar aria-hidden className="size-4" />}
            {showCalendar ? "Card View" : "Calendar View"}
          </Button>
        }
      />
      {showCalendar ? <PostCalendar /> : <PostGrid />}
    </>
  );
}
