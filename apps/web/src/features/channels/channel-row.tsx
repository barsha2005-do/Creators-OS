import { PLATFORMS, type ChannelDto, type PlatformId } from "@postroom/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/button";
import { Confirm } from "@/components/confirm";
import { PlatformIcon } from "@/components/platform-icon";
import { Switch } from "@/components/switch";
import { useToast } from "@/components/toast";
import { api, errorMessage } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { keys } from "@/lib/queries";
import { DestinationPicker } from "./destination-picker";
import { PracticeConnectForm } from "./practice-connect-form";

/** One platform, switched on by connecting an account and off by disconnecting it. */
export function ChannelRow({
  platform,
  channel,
  live,
  unavailable,
  canManage,
}: {
  platform: PlatformId;
  channel: ChannelDto | undefined;
  live: boolean;
  /** Why this platform cannot be connected, if it cannot. */
  unavailable: string | undefined;
  canManage: boolean;
}) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [asking, setAsking] = useState<"connect" | "disconnect" | null>(null);
  const { name, metricsNote } = PLATFORMS[platform];
  const needsReconnect = channel?.status === "reconnect";
  const isConnected = channel?.status === "connected";
  const onError = (error: Error) => toast(errorMessage(error), "error");

  const signIn = useMutation({
    mutationFn: () => api<{ url: string }>(`/channels/${platform}/authorize`, "POST"),
    onSuccess: ({ url }) => window.location.assign(url),
    onError,
  });
  const disconnect = useMutation({
    mutationFn: (id: string) => api(`/channels/${id}`, "DELETE"),
    onSuccess: async () => {
      setAsking(null);
      await queryClient.invalidateQueries({ queryKey: keys.channels });
      toast(`${name} disconnected`);
    },
    onError,
  });
  // Stays busy while the browser leaves for the platform.
  const isLeaving = signIn.isPending || signIn.isSuccess;
  const connect = () => (live ? signIn.mutate() : setAsking("connect"));

  return (
    <li className="well">
      <div className="flex items-center gap-3">
        <PlatformIcon platform={platform} className={`size-5 ${channel ? "text-primary" : "text-muted"}`} />
        <div className="min-w-0 flex-1 text-sm">
          <h3 className="font-medium tracking-normal">{name}</h3>
          <p className={`text-muted ${channel ? "truncate" : ""}`}>
            {channel ? `@${channel.handle}` : (unavailable ?? "Not connected")}
          </p>
        </div>
        <Switch
          label={`${name} connected`}
          checked={channel !== undefined}
          disabled={!canManage || isLeaving || disconnect.isPending || (!channel && unavailable !== undefined)}
          onChange={(on) => (on ? connect() : setAsking("disconnect"))}
        />
      </div>
      {asking === "connect" && !channel && <PracticeConnectForm platform={platform} onDone={() => setAsking(null)} />}
      {asking === "disconnect" && channel && (
        <div className="mt-3">
          <Confirm
            question={`Disconnect ${name}? Scheduled posts will not go out there.`}
            action="Disconnect"
            busy={disconnect.isPending}
            onConfirm={() => disconnect.mutate(channel.id)}
            onCancel={() => setAsking(null)}
          />
        </div>
      )}
      {needsReconnect && (
        <div className="mt-3 flex items-center justify-between gap-3 text-sm">
          <p className={unavailable ? "text-muted" : "text-danger"}>
            {unavailable ?? "Sign in again to keep posting."}
          </p>
          {!unavailable && canManage && (
            <Button size="small" aria-label={`Reconnect ${name}`} disabled={isLeaving} onClick={connect}>
              Reconnect
            </Button>
          )}
        </div>
      )}
      {isConnected && canManage && channel.destination && (
        <DestinationPicker channel={channel} current={channel.destination} />
      )}
      {isConnected && channel.expiresAt && (
        <p className="text-muted mt-2 text-sm">Sign in again by {formatDateTime(channel.expiresAt)}.</p>
      )}
      {live && isConnected && metricsNote && <p className="text-muted mt-2 text-sm">{metricsNote}</p>}
    </li>
  );
}
