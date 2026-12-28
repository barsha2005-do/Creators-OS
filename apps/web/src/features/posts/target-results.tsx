"use client";

import { PLATFORMS, type PostDto } from "@postroom/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CircleAlert, CircleCheck, Clock } from "lucide-react";
import { Button } from "@/components/button";
import { Panel } from "@/components/panel";
import { PlatformIcon } from "@/components/platform-icon";
import { useToast } from "@/components/toast";
import { api, errorMessage } from "@/lib/api";
import { keys } from "@/lib/queries";
import { useSession } from "@/lib/use-session";

const RESULTS = {
  pending: { label: "Waiting", icon: Clock, color: "text-muted" },
  published: { label: "Published", icon: CircleCheck, color: "text-primary" },
  failed: { label: "Failed", icon: CircleAlert, color: "text-danger" },
};

/** How the post fared on each platform, with a way to retry the failures. */
export function TargetResults({ post }: { post: PostDto }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const retry = useMutation({
    mutationFn: () => api<PostDto>(`/posts/${post.id}/retry`, "POST"),
    onSuccess: () => {
      toast("Trying again now");
      return queryClient.invalidateQueries({ queryKey: keys.posts });
    },
    onError: (error) => toast(errorMessage(error), "error"),
  });
  const { canEdit } = useSession();
  const canRetry = canEdit && (post.status === "failed" || post.status === "partially_published");

  return (
    <Panel
      title="Platforms"
      action={
        canRetry && (
          <Button variant="secondary" size="small" onClick={() => retry.mutate()} disabled={retry.isPending}>
            Retry failed platforms
          </Button>
        )
      }
    >
      <ul className="divide-line divide-y">
        {post.targets.map(({ platform, status, error, url }) => {
          const { label, icon: Icon, color } = RESULTS[status];
          return (
            <li key={platform} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-3">
              <PlatformIcon platform={platform} />
              <span className="font-medium">{PLATFORMS[platform].name}</span>
              <span className={`ml-auto inline-flex items-center gap-1.5 text-sm font-medium ${color}`}>
                <Icon aria-hidden className="size-4" />
                {label}
              </span>
              {error && <p className="text-danger w-full text-sm">{error}</p>}
              {url && (
                <a href={url} target="_blank" rel="noreferrer" className="text-primary w-full text-sm underline">
                  View on {PLATFORMS[platform].name}
                </a>
              )}
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}
