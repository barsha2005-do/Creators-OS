import type { MediaKind, PlatformId, Totals } from "@postroom/shared";

export interface Attachment {
  id: string;
  path: string;
  mimeType: string;
  kind: MediaKind;
}

/** A connected account, with a token that is good for at least one publish. */
export interface Account {
  id: string;
  handle: string;
  accessToken: string;
  destinationId: string | null;
}

export interface PublishRequest {
  targetId: string;
  account: Account;
  title: string;
  body: string;
  community: string;
  madeForKids: boolean;
  media: Attachment[];
  signal: AbortSignal;
}

export interface PublishReceipt {
  externalId: string;
  url: string | null;
}

export interface MetricsRequest {
  externalId: string;
  publishedAt: Date;
  account: Account;
}

export interface Publisher {
  publish(request: PublishRequest): Promise<PublishReceipt>;
  /** Running totals since the post went out, or null if the platform does not share them. */
  fetchMetrics(request: MetricsRequest): Promise<Totals | null>;
  /** How many people follow the account, or null if the platform does not say. */
  fetchFollowers(account: Account): Promise<number | null>;
}

export type PublisherLookup = (platform: PlatformId) => Publisher;

/**
 * A failure whose message is written for the creator, and which means the
 * platform certainly did not create the post. Throw anything else when unsure.
 */
export class PublishError extends Error {
  constructor(
    message: string,
    /** Whether trying again within seconds could help. */
    readonly temporary = false,
  ) {
    super(message);
  }
}
