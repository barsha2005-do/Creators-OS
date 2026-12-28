import type { PostDto } from "@postroom/shared";
import { Panel } from "@/components/panel";
import { formatDateTime } from "@/lib/format";
import { MediaPreview } from "./media-preview";
import { StatusLabel } from "./post-status";
import { TargetResults } from "./target-results";

export function PostDetails({ post }: { post: PostDto }) {
  return (
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <Panel>
        <p className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-1">
          <StatusLabel status={post.status} />
          {post.scheduledAt && <span className="text-muted text-sm">{formatDateTime(post.scheduledAt)}</span>}
        </p>
        {post.title && <h2 className="mb-2">{post.title}</h2>}
        {post.community && <p className="text-muted mb-2 text-sm">r/{post.community}</p>}
        <p className="wrap-anywhere whitespace-pre-wrap">{post.body}</p>
        {post.media.length > 0 && (
          <div className={`mt-5 grid gap-3 ${post.media.length > 1 ? "sm:grid-cols-2" : ""}`}>
            {post.media.map((item) => (
              <MediaPreview key={item.id} media={item} />
            ))}
          </div>
        )}
      </Panel>
      <TargetResults post={post} />
    </div>
  );
}
