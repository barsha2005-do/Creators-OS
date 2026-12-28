import type { DestinationDto } from "@postroom/shared";
import type { Credentials } from "../env";
import type { Publisher } from "../publishing/publisher";

export const MINUTE_MS = 60_000;
export const DAY_MS = 24 * 60 * MINUTE_MS;
/** Longer than one publish may take, so a token cannot run out halfway. */
export const SHORT_TOKEN_MARGIN_MS = 15 * MINUTE_MS;

export interface Tokens {
  accessToken: string;
  refreshToken: string | null;
  expiresAt: Date | null;
}

export interface CodeGrant {
  code: string;
  redirectUri: string;
  verifier: string;
}

/** Everything Postroom needs from one platform. */
export interface Integration extends Publisher {
  authorize: {
    url: string;
    params: Record<string, string>;
    /** Whether the platform requires a PKCE challenge. */
    pkce: boolean;
  };
  /** Set when the platform must download files from Postroom over the internet. */
  needsPublicAddress: boolean;
  exchangeCode(grant: CodeGrant, credentials: Credentials): Promise<Tokens>;
  /** Null when the creator has to sign in again once the token runs out. */
  renewal: {
    /** How long before expiry to renew. */
    aheadMs: number;
    renew(tokens: Tokens, credentials: Credentials): Promise<Tokens>;
  } | null;
  fetchProfile(accessToken: string): Promise<{ id: string; handle: string }>;
  /** For platforms where an account holds several places to post. */
  listDestinations: ((accessToken: string) => Promise<DestinationDto[]>) | null;
}
