import { PLATFORM_IDS } from "@postroom/shared";
import { Link2 } from "lucide-react";
import { Panel } from "@/components/panel";
import { QueryBoundary } from "@/components/query-boundary";
import { useChannels, useUnavailablePlatforms } from "@/lib/queries";
import { useSession } from "@/lib/use-session";
import { ChannelRow } from "./channel-row";

const INTRO = {
  practice: "In practice mode you only need an account name. No password is asked for, and nothing is sent.",
  live: "You sign in on the platform's own site. Postroom never sees your password.",
};

export function ConnectedPlatforms() {
  const { publishingMode, canManage } = useSession();
  const channels = useChannels();
  const unavailable = useUnavailablePlatforms().data;
  const live = publishingMode === "live";
  return (
    <Panel title="Connected Platforms" icon={Link2} className="animate-rise">
      <p className="text-muted -mt-2 mb-4 text-sm">
        {canManage ? (live ? INTRO.live : INTRO.practice) : "Only admins can connect or disconnect accounts."}
      </p>
      <QueryBoundary query={channels}>
        {(items) => (
          <ul className="space-y-3">
            {PLATFORM_IDS.map((platform) => (
              <ChannelRow
                key={platform}
                platform={platform}
                live={live}
                canManage={canManage}
                unavailable={unavailable?.[platform]}
                channel={items.find((channel) => channel.platform === platform)}
              />
            ))}
          </ul>
        )}
      </QueryBoundary>
    </Panel>
  );
}
