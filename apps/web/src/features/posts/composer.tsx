"use client";

import { PLATFORMS, type PlatformId, type PostDto, type SavePostInput } from "@postroom/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Clock, Send, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/button";
import { Confirm } from "@/components/confirm";
import { Field } from "@/components/field";
import { Panel } from "@/components/panel";
import { QueryBoundary } from "@/components/query-boundary";
import { useToast } from "@/components/toast";
import { CaptionWriter } from "@/features/ai/caption-writer";
import { api, ApiError, errorMessage } from "@/lib/api";
import { formatDateTime, toLocalInput } from "@/lib/format";
import { keys, useChannels } from "@/lib/queries";
import { HashtagSuggestions } from "./hashtag-suggestions";
import { LivePreview } from "./live-preview";
import { MediaField } from "./media-field";
import { PlatformPicker } from "./platform-picker";
import { SchedulePicker } from "./schedule-picker";
import { useDeletePost } from "./use-delete-post";

type Action = "now" | "schedule" | "draft";

/** Writes a new post, or edits one that has not gone out. */
export function Composer({ post, startAt = 0 }: { post?: PostDto; startAt?: number }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const toast = useToast();
  const channels = useChannels();

  const [title, setTitle] = useState(post?.title ?? "");
  const [body, setBody] = useState(post?.body ?? "");
  const [community, setCommunity] = useState(post?.community ?? "");
  const [media, setMedia] = useState(post?.media ?? []);
  const [madeForKids, setMadeForKids] = useState(post?.madeForKids ?? false);
  const [platforms, setPlatforms] = useState<PlatformId[]>(post?.targets.map((target) => target.platform) ?? []);
  const [localTime, setLocalTime] = useState(() => {
    if (post?.scheduledAt) return toLocalInput(new Date(post.scheduledAt));
    return startAt > Date.now() ? toLocalInput(new Date(startAt)) : "";
  });
  const [timeError, setTimeError] = useState<string>();
  const [uploading, setUploading] = useState(false);
  const [showWriter, setShowWriter] = useState(false);
  const [aiTags, setAiTags] = useState<string[]>([]);
  const [confirming, setConfirming] = useState<"publish" | "delete" | null>(null);

  const save = useMutation({
    mutationFn: ({ action }: { action: Action }) => {
      const at = { now: () => new Date().toISOString(), schedule: () => new Date(localTime).toISOString(), draft: () => null };
      const input: SavePostInput = {
        title,
        body,
        community,
        mediaIds: media.map((item) => item.id),
        madeForKids,
        platforms,
        scheduledAt: at[action](),
      };
      return post ? api<PostDto>(`/posts/${post.id}`, "PUT", input) : api<PostDto>("/posts", "POST", input);
    },
    onSuccess: async (saved, { action }) => {
      if (action === "now") toast("Publishing now");
      else if (action === "draft") toast("Draft saved");
      else toast(`Scheduled for ${formatDateTime(saved.scheduledAt!)}`);
      // The post's own page shows how publishing goes on each platform.
      router.push(action === "now" ? `/posts/${saved.id}` : "/scheduled");
      queryClient.setQueryData([...keys.posts, "detail", saved.id], saved);
      await queryClient.invalidateQueries({ queryKey: [...keys.posts, "list"] });
    },
    onError: (error) => toast(errorMessage(error), "error"),
    onSettled: () => setConfirming(null),
  });
  const remove = useDeletePost(post?.id ?? "", () => router.push("/scheduled"));

  const fields = save.error instanceof ApiError ? save.error.fields : {};
  const busy = save.isPending || remove.isPending || uploading;
  const needsTitle = platforms.some((platform) => PLATFORMS[platform].maxTitle !== null);
  const needsCommunity = platforms.some((platform) => PLATFORMS[platform].requiresCommunity);
  const tightest = platforms.length > 0 ? Math.min(...platforms.map((platform) => PLATFORMS[platform].maxBody)) : null;
  const length = [...body.trim()].length;
  const isTooLong = tightest !== null && length > tightest;

  const addTags = (tags: string[]) =>
    setBody((current) => (current.trim() ? `${current.trimEnd()} ${tags.join(" ")}` : tags.join(" ")));

  function schedule() {
    if (!localTime) return setTimeError("Pick a date and time, or set a timer");
    setTimeError(undefined);
    save.mutate({ action: "schedule" });
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (!busy) schedule();
      }}
      className="grid grid-cols-1 items-start gap-5 lg:grid-cols-3"
    >
      <div className="space-y-5 lg:col-span-2">
        <Panel
          title="Caption"
          action={
            <Button variant="secondary" size="small" aria-expanded={showWriter} onClick={() => setShowWriter(!showWriter)}>
              <Sparkles aria-hidden className="size-4" />
              AI Generate
            </Button>
          }
        >
          <div className="space-y-4">
            {showWriter && (
              <div className="border-line rounded-lg border p-4">
                <CaptionWriter
                  startTopic={body}
                  platforms={platforms}
                  useLabel="Use this caption"
                  onUse={(caption, hashtags) => {
                    setBody(caption);
                    setAiTags(hashtags);
                    setShowWriter(false);
                  }}
                />
              </div>
            )}
            {(needsTitle || title) && (
              <Field label="Title" hint="Used by YouTube, Reddit and Pinterest" error={fields.title}>
                {(control) => (
                  <input
                    {...control}
                    className="input"
                    maxLength={300}
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                  />
                )}
              </Field>
            )}
            {needsCommunity && (
              <Field label="Subreddit" hint="For example, r/pottery" error={fields.community}>
                {(control) => (
                  <input
                    {...control}
                    className="input"
                    value={community}
                    onChange={(event) => setCommunity(event.target.value)}
                  />
                )}
              </Field>
            )}
            <Field
              label="Caption text"
              error={fields.body}
              hint={
                <span className={`tabular-nums ${isTooLong ? "text-danger" : ""}`}>
                  {tightest === null
                    ? `${length} characters`
                    : `${length} of ${tightest.toLocaleString("en")} characters, the shortest limit you selected`}
                </span>
              }
            >
              {(control) => (
                <textarea
                  {...control}
                  rows={6}
                  className="input resize-y"
                  placeholder="Write your caption…"
                  value={body}
                  onChange={(event) => setBody(event.target.value)}
                />
              )}
            </Field>
          </div>
        </Panel>
        <Panel title="Media">
          <MediaField media={media} onChange={setMedia} onBusyChange={setUploading} />
          {platforms.includes("youtube") && (
            <label className="mt-4 flex items-start gap-3 text-sm">
              <input
                type="checkbox"
                className="accent-primary mt-0.5 size-4"
                checked={madeForKids}
                onChange={(event) => setMadeForKids(event.target.checked)}
              />
              <span>
                <span className="font-medium">Made for kids</span>
                <span className="text-muted block">YouTube requires you to say so for every video.</span>
              </span>
            </label>
          )}
        </Panel>
        <Panel title="Platforms">
          <QueryBoundary query={channels}>
            {(items) => (
              <PlatformPicker
                channels={items}
                selected={platforms}
                content={{ title, body, community, media }}
                error={fields.platforms}
                onChange={setPlatforms}
              />
            )}
          </QueryBoundary>
        </Panel>
        <Panel title="Schedule">
          <SchedulePicker
            localTime={localTime}
            error={timeError ?? fields.scheduledAt}
            onChange={(value) => {
              setLocalTime(value);
              setTimeError(undefined);
            }}
          />
        </Panel>
      </div>

      <div className="space-y-5 lg:sticky lg:top-20">
        <HashtagSuggestions body={body} extra={aiTags} onAdd={(tag) => addTags([tag])} />
        <Panel title="Live Preview">
          <LivePreview title={needsTitle ? title : ""} body={body} media={media} platforms={platforms} />
        </Panel>
        <div className="grid gap-2">
          {confirming === "publish" ? (
            <Confirm
              tone="primary"
              question="It goes out within seconds and cannot be edited here afterwards."
              action="Publish now"
              busy={busy}
              onConfirm={() => save.mutate({ action: "now" })}
              onCancel={() => setConfirming(null)}
            />
          ) : (
            <Button disabled={busy} onClick={() => setConfirming("publish")}>
              <Send aria-hidden className="size-4" />
              Publish Now
            </Button>
          )}
          <Button type="submit" variant="secondary" disabled={busy}>
            <Clock aria-hidden className="size-4" />
            {post?.status === "scheduled" ? "Save schedule" : "Schedule"}
          </Button>
          <Button variant="quiet" disabled={busy} onClick={() => save.mutate({ action: "draft" })}>
            {post?.status === "scheduled" ? "Unschedule and save as draft" : "Save draft"}
          </Button>
          {post && confirming !== "delete" && (
            <Button variant="danger" disabled={busy} onClick={() => setConfirming("delete")}>
              Delete post
            </Button>
          )}
          {confirming === "delete" && (
            <Confirm
              question="Delete this post for good?"
              action="Delete"
              busy={busy}
              onConfirm={() => remove.mutate()}
              onCancel={() => setConfirming(null)}
            />
          )}
        </div>
      </div>
    </form>
  );
}
