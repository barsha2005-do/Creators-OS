"use client";

import type { PostDto } from "@postroom/shared";
import { PageHeader } from "@/components/panel";
import { QueryBoundary } from "@/components/query-boundary";
import { usePost } from "@/lib/queries";
import { useSession } from "@/lib/use-session";
import { Composer } from "./composer";
import { PostDetails } from "./post-details";
import { TargetResults } from "./target-results";

const TITLES: Record<PostDto["status"], string> = {
  draft: "Edit draft",
  scheduled: "Edit scheduled post",
  publishing: "Publishing now",
  published: "Published post",
  partially_published: "Partly published post",
  failed: "Post that failed",
};

function PostContent({ post }: { post: PostDto }) {
  const session = useSession();
  const isOpen = post.status === "draft" || post.status === "scheduled" || post.status === "failed";
  const canEdit = session.canEdit && isOpen;
  return (
    <>
      <PageHeader title={canEdit || !isOpen ? TITLES[post.status] : "Post"} />
      {canEdit ? (
        <div className="space-y-5">
          {post.status === "failed" && <TargetResults post={post} />}
          <Composer post={post} />
        </div>
      ) : (
        <PostDetails post={post} />
      )}
    </>
  );
}

export function PostPage({ id }: { id: string }) {
  return <QueryBoundary query={usePost(id)}>{(post) => <PostContent post={post} />}</QueryBoundary>;
}
