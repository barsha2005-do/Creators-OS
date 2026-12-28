import type { PostDto } from "@postroom/shared";
import { Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { PlatformBadges } from "@/components/badge";
import { Button, ButtonLink } from "@/components/button";
import { Confirm } from "@/components/confirm";
import { formatCountdown, formatDateTime } from "@/lib/format";
import { useSession } from "@/lib/use-session";
import { postLabel } from "./post-label";
import { StatusLabel } from "./post-status";
import { useDeletePost } from "./use-delete-post";

function timing(post: PostDto, now: number): string {
  if (!post.scheduledAt) return `Edited ${formatDateTime(post.updatedAt)}`;
  if (post.status !== "scheduled") return formatDateTime(post.scheduledAt);
  const remaining = Date.parse(post.scheduledAt) - now;
  return remaining > 0 ? `Goes out in ${formatCountdown(remaining)}` : "Going out now";
}

export function PostCard({ post, now, index }: { post: PostDto; now: number; index: number }) {
  const { canEdit } = useSession();
  const [confirming, setConfirming] = useState(false);
  const remove = useDeletePost(post.id);
  const isOpen = post.status === "scheduled" || post.status === "draft" || post.status === "failed";
  const label = postLabel(post);

  return (
    <li className="card animate-rise flex flex-col hover:shadow-lift transition-shadow" style={{ "--i": Math.min(index, 8) }}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <PlatformBadges platforms={post.targets.map(({ platform }) => platform)} />
        {post.status === "scheduled" && post.scheduledAt ? (
          <span className="text-muted text-xs tabular-nums">{formatDateTime(post.scheduledAt)}</span>
        ) : (
          <StatusLabel status={post.status} />
        )}
      </div>
      <h2 className="line-clamp-2 text-base wrap-anywhere">
        <Link href={`/posts/${post.id}`} className="hover:underline">
          {label}
        </Link>
      </h2>
      {post.title && post.body && <p className="text-muted mt-1 line-clamp-2 text-sm wrap-anywhere">{post.body}</p>}
      <p className="text-muted mt-2 mb-4 text-sm tabular-nums">{timing(post, now)}</p>
      <div className="border-line mt-auto border-t pt-3">
        {canEdit && isOpen ? (
          confirming ? (
            <Confirm
              question="Delete this post for good?"
              action="Delete"
              busy={remove.isPending}
              onConfirm={() => remove.mutate()}
              onCancel={() => setConfirming(false)}
            />
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <ButtonLink href={`/posts/${post.id}`} variant="secondary" size="small" aria-label={`Edit ${label}`}>
                <Pencil aria-hidden className="size-3.5" />
                Edit
              </ButtonLink>
              <Button variant="danger" size="small" aria-label={`Delete ${label}`} onClick={() => setConfirming(true)}>
                <Trash2 aria-hidden className="size-3.5" />
                Delete
              </Button>
            </div>
          )
        ) : (
          <ButtonLink
            href={`/posts/${post.id}`}
            variant="secondary"
            size="small"
            className="w-full"
            aria-label={`View ${label}`}
          >
            View
          </ButtonLink>
        )}
      </div>
    </li>
  );
}
