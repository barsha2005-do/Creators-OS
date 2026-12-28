"use client";

import type { InsightsDto, PostDto, SavePostInput } from "@postroom/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Clock, Hash, Lightbulb, Sparkles, TrendingUp, type LucideIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { Badge } from "@/components/badge";
import { EmptyState, PageHeader, Panel } from "@/components/panel";
import { QueryBoundary } from "@/components/query-boundary";
import { useToast } from "@/components/toast";
import { api, errorMessage } from "@/lib/api";
import { formatHour, formatPercent, weekdayName } from "@/lib/format";
import { keys, useInsights } from "@/lib/queries";
import { useSession } from "@/lib/use-session";
import { CaptionWriter } from "./caption-writer";

const TRENDS = {
  above: "Higher than your earlier posts",
  usual: "In line with your earlier posts",
  below: "Lower than your earlier posts",
};

function Card({
  icon: Icon,
  title,
  index,
  children,
}: {
  icon: LucideIcon;
  title: string;
  index: number;
  children: ReactNode;
}) {
  return (
    <section className="card animate-rise" style={{ "--i": index }}>
      <h2 className="text-muted mb-3 flex items-center gap-2 text-sm font-medium tracking-normal">
        <Icon aria-hidden className="text-primary size-4" />
        {title}
      </h2>
      {children}
    </section>
  );
}

function Forecast({ insights }: { insights: InsightsDto }) {
  const { forecast, bestTimes, hashtags } = insights;
  const [best] = bestTimes;
  return (
    <div className="grid gap-4 md:grid-cols-3">
      <Card index={0} icon={TrendingUp} title="Predicted Engagement">
        {forecast ? (
          <>
            <p className="text-2xl font-bold tracking-tight tabular-nums">
              {formatPercent(forecast.low)} – {formatPercent(forecast.high)}
            </p>
            <p className="text-muted mt-1 text-sm">{TRENDS[forecast.trend]}</p>
          </>
        ) : (
          <p className="text-muted text-sm">Publish at least five posts to get a forecast.</p>
        )}
      </Card>
      <Card index={1} icon={Clock} title="Best Time to Post">
        {best ? (
          <>
            <p className="text-2xl font-bold tracking-tight">{formatHour(best.hour)}</p>
            <p className="text-muted mt-1 text-sm">
              {weekdayName(best.weekday)}s, {formatPercent(best.rate)} engagement
            </p>
          </>
        ) : (
          <p className="text-muted text-sm">Needs at least five posts with views.</p>
        )}
      </Card>
      <Card index={2} icon={Hash} title="Suggested Hashtags">
        {hashtags.length > 0 ? (
          <p className="flex flex-wrap gap-1.5">
            {hashtags.slice(0, 6).map(({ tag }) => (
              <Badge key={tag}>{tag}</Badge>
            ))}
          </p>
        ) : (
          <p className="text-muted text-sm">Your best hashtags show up once you use some.</p>
        )}
      </Card>
    </div>
  );
}

export function AiAssistant() {
  const { canEdit } = useSession();
  const router = useRouter();
  const queryClient = useQueryClient();
  const toast = useToast();
  const insights = useInsights();
  const saveDraft = useMutation({
    mutationFn: (body: string) =>
      api<PostDto>("/posts", "POST", { body, platforms: [], scheduledAt: null } satisfies SavePostInput),
    onSuccess: async ({ id }) => {
      toast("Saved as a draft");
      router.push(`/posts/${id}`);
      await queryClient.invalidateQueries({ queryKey: [...keys.posts, "list"] });
    },
    onError: (error) => toast(errorMessage(error), "error"),
  });

  return (
    <>
      <PageHeader title="AI Assistant" subtitle="AI-powered tools to optimize your content" />
      <div className="space-y-5">
        <QueryBoundary query={insights}>{(data) => <Forecast insights={data} />}</QueryBoundary>
        <div className="grid items-start gap-5 lg:grid-cols-2">
          <Panel title="Caption Generator" icon={Sparkles} className="animate-rise">
            {canEdit ? (
              <CaptionWriter
                useLabel="Save as draft"
                onUse={(caption, hashtags) => {
                  if (!saveDraft.isPending) saveDraft.mutate([caption, hashtags.join(" ")].filter(Boolean).join("\n\n"));
                }}
              />
            ) : (
              <p className="text-muted text-sm">Only editors can write captions.</p>
            )}
          </Panel>
          <Panel title="Content Improvement Tips" icon={Lightbulb} className="animate-rise">
            <QueryBoundary query={insights}>
              {({ tips }) =>
                tips.length === 0 ? (
                  <EmptyState title="Nothing stands out">
                    Tips show up here when your numbers point to something worth changing.
                  </EmptyState>
                ) : (
                  <ul className="space-y-3">
                    {tips.map(({ title, detail }) => (
                      <li key={title} className="well text-sm">
                        <p className="font-medium">{title}</p>
                        <p className="text-muted">{detail}</p>
                      </li>
                    ))}
                  </ul>
                )
              }
            </QueryBoundary>
          </Panel>
        </div>
        <p className="text-muted text-sm">
          The forecast, times, hashtags and tips are worked out from your own posts. Only the caption generator uses an AI
          model: it is sent your topic and a few of your best captions.
        </p>
      </div>
    </>
  );
}
