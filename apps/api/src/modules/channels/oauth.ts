import { createHash, timingSafeEqual } from "node:crypto";
import type { ConnectError, PlatformId } from "@postroom/shared";
import { and, eq } from "drizzle-orm";
import { db } from "../../db/client";
import { channels, followerSnapshots } from "../../db/schema";
import { credentialsFor, env } from "../../env";
import { AppError } from "../../lib/errors";
import { decrypt, encrypt } from "../../lib/secrets";
import { findUnavailable, integrations } from "../../platforms";
import { withQuery } from "../../platforms/http";
import { createToken } from "../auth/tokens";
import { sealTokens } from "./accounts";

export const ATTEMPT_LIFETIME_MS = 10 * 60_000;

/** Travels in an encrypted cookie, tying the callback to the person who started. */
interface Attempt {
  userId: string;
  workspaceId: string;
  platform: PlatformId;
  state: string;
  verifier: string;
  expires: number;
}

export class ConnectFailure extends Error {
  constructor(readonly reason: ConnectError) {
    super(`Connecting failed: ${reason}`);
  }
}

const redirectUri = (platform: PlatformId) => `${env.WEB_ORIGIN}/api/oauth/${platform}/callback`;

/** What it takes to talk to a platform, or an error if it is not available. */
function setup(platform: PlatformId) {
  const reason = findUnavailable()[platform];
  const integration = integrations[platform];
  const credentials = credentialsFor(platform);
  if (reason || !integration || !credentials) {
    throw new AppError(409, "unavailable", reason ?? "This platform cannot be connected");
  }
  return { integration, credentials };
}

export function startConnecting(who: Pick<Attempt, "userId" | "workspaceId">, platform: PlatformId) {
  const { integration, credentials } = setup(platform);
  const { url, params, pkce } = integration.authorize;
  const state = createToken();
  const verifier = createToken();
  const attempt: Attempt = { ...who, platform, state, verifier, expires: Date.now() + ATTEMPT_LIFETIME_MS };

  const authorizeUrl = withQuery(url, {
    response_type: "code",
    client_id: credentials.clientId,
    redirect_uri: redirectUri(platform),
    state,
    ...params,
    ...(pkce && {
      code_challenge: createHash("sha256").update(verifier).digest("base64url"),
      code_challenge_method: "S256",
    }),
  });
  return { url: authorizeUrl.href, attempt: encrypt(JSON.stringify(attempt)) };
}

function openAttempt(sealed: string | undefined): Attempt | null {
  if (!sealed) return null;
  try {
    return JSON.parse(decrypt(sealed)) as Attempt;
  } catch {
    return null;
  }
}

function isSame(a: string, b: string): boolean {
  const [left, right] = [Buffer.from(a), Buffer.from(b)];
  return left.length === right.length && timingSafeEqual(left, right);
}

interface Callback {
  userId: string;
  workspaceId: string;
  platform: PlatformId;
  code: string | undefined;
  state: string | undefined;
  sealedAttempt: string | undefined;
}

export async function finishConnecting(callback: Callback): Promise<void> {
  const { userId, workspaceId, platform, code, state, sealedAttempt } = callback;
  const attempt = openAttempt(sealedAttempt);
  const isOurs =
    attempt &&
    attempt.userId === userId &&
    attempt.workspaceId === workspaceId &&
    attempt.platform === platform &&
    attempt.expires > Date.now() &&
    isSame(attempt.state, state ?? "");
  if (!isOurs) throw new ConnectFailure("expired");
  if (!code) throw new ConnectFailure("denied");

  const { integration, credentials } = setup(platform);
  const tokens = await integration.exchangeCode(
    { code, redirectUri: redirectUri(platform), verifier: attempt.verifier },
    credentials,
  );
  const profile = await integration.fetchProfile(tokens.accessToken);

  const [existing] = await db
    .select()
    .from(channels)
    .where(and(eq(channels.userId, workspaceId), eq(channels.platform, platform)));
  const destinations = (await integration.listDestinations?.(tokens.accessToken)) ?? null;
  if (destinations?.length === 0) throw new ConnectFailure("no_destination");
  const destination = destinations?.find(({ id }) => id === existing?.destinationId) ?? destinations?.[0];

  const values = {
    accountId: profile.id,
    handle: profile.handle,
    destinationId: destination?.id ?? null,
    destinationName: destination?.name ?? null,
    ...sealTokens(tokens),
  };
  await db.transaction(async (tx) => {
    // Another account's followers would look like sudden growth or loss.
    if (existing && existing.accountId !== profile.id) {
      await tx.delete(followerSnapshots).where(eq(followerSnapshots.channelId, existing.id));
    }
    await tx
      .insert(channels)
      .values({ userId: workspaceId, platform, ...values })
      .onConflictDoUpdate({ target: [channels.userId, channels.platform], set: values });
  });
}
