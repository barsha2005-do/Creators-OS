import { PLATFORM_IDS, PLATFORMS, type PlatformId, type UnavailablePlatforms } from "@postroom/shared";
import { credentialsFor, env, isLive } from "../env";
import { facebook } from "./facebook";
import { instagram } from "./instagram";
import type { Integration } from "./integration";
import { linkedin } from "./linkedin";
import { pinterest } from "./pinterest";
import { reddit } from "./reddit";
import { threads } from "./threads";
import { x } from "./x";
import { youtube } from "./youtube";

export const integrations: Partial<Record<PlatformId, Integration>> = {
  instagram,
  youtube,
  x,
  linkedin,
  reddit,
  facebook,
  threads,
  pinterest,
};

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

function hasPublicAddress() {
  const { protocol, hostname } = new URL(env.WEB_ORIGIN);
  return protocol === "https:" && !LOCAL_HOSTS.has(hostname);
}

export function findUnavailable(): UnavailablePlatforms {
  const unavailable: UnavailablePlatforms = {};
  if (!isLive()) return unavailable;
  for (const platform of PLATFORM_IDS) {
    const { name } = PLATFORMS[platform];
    const integration = integrations[platform];
    if (!integration) unavailable[platform] = `Posting to ${name} is not supported yet`;
    else if (!credentialsFor(platform)) unavailable[platform] = `${name} is not set up on this server`;
    else if (integration.needsPublicAddress && !hasPublicAddress()) {
      unavailable[platform] = `${name} only works once Postroom runs on a public https address`;
    }
  }
  return unavailable;
}
