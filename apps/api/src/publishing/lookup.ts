import { PLATFORMS } from "@postroom/shared";
import { isLive } from "../env";
import { integrations } from "../platforms";
import { PublishError, type PublisherLookup } from "./publisher";
import { sandboxPublisher } from "./sandbox";

export const getPublisher: PublisherLookup = (platform) => {
  if (!isLive()) return sandboxPublisher;
  const integration = integrations[platform];
  if (!integration) throw new PublishError(`Postroom cannot post to ${PLATFORMS[platform].name} yet`);
  return integration;
};
