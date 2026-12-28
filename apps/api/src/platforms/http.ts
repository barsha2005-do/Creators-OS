import { setTimeout as sleep } from "node:timers/promises";
import { PLATFORMS, type PlatformId } from "@postroom/shared";
import type { Credentials } from "../env";
import { PublishError } from "../publishing/publisher";
import type { Tokens } from "./integration";

const DEFAULT_TIMEOUT_MS = 30_000;
const MAX_DETAIL_LENGTH = 240;

/** The platform answered and said no. */
export class PlatformError extends PublishError {
  constructor(
    platform: PlatformId,
    readonly status: number,
    detail: string,
  ) {
    super(describe(PLATFORMS[platform].name, status, detail), status >= 500);
  }
}

function describe(name: string, status: number, detail: string): string {
  if (status === 401) return `${name} no longer accepts this sign-in. Reconnect it in Settings.`;
  if (status === 429) return `${name} is limiting posts from this account. Try again later.`;
  return detail ? `${name} said: ${detail}` : `${name} refused the request (${status})`;
}

/** Digs the readable message out of the error shapes the platforms use. */
function findDetail(body: unknown): string {
  if (typeof body === "string") return body;
  if (typeof body !== "object" || body === null) return "";
  const record = body as Record<string, unknown>;
  if (Array.isArray(record.errors)) return findDetail(record.errors[0]);
  for (const key of ["error_user_msg", "error", "detail", "error_description", "error_message", "message", "title"]) {
    const detail = findDetail(record[key]);
    if (detail) return detail;
  }
  return "";
}

async function readDetail(response: Response): Promise<string> {
  const text = await response.text().catch(() => "");
  try {
    return findDetail(JSON.parse(text)).slice(0, MAX_DETAIL_LENGTH);
  } catch {
    // An HTML error page helps nobody.
    return "";
  }
}

interface CallOptions extends Omit<RequestInit, "signal"> {
  signal?: AbortSignal | undefined;
  token?: string;
  json?: unknown;
  form?: Record<string, string>;
  /**
   * The step that makes the post public. If its outcome is unknown the error is
   * not a PublishError, so the post is never sent a second time by itself.
   */
  commits?: boolean;
}

export async function call(platform: PlatformId, url: string | URL, options: CallOptions = {}): Promise<Response> {
  const { token, json, form, commits = false, signal, ...init } = options;
  const headers = new Headers(init.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (json !== undefined) headers.set("Content-Type", "application/json");

  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      method: init.method ?? (json !== undefined || form || init.body ? "POST" : "GET"),
      headers,
      body: json !== undefined ? JSON.stringify(json) : form ? new URLSearchParams(form) : init.body,
      signal: signal ?? AbortSignal.timeout(DEFAULT_TIMEOUT_MS),
    });
  } catch (error) {
    if (commits) throw error;
    const name = PLATFORMS[platform].name;
    if (signal?.aborted) throw new PublishError(`${name} took too long, so the post was not sent`);
    throw new PublishError(`${name} could not be reached`, true);
  }
  if (response.ok) return response;
  if (commits && response.status >= 500) throw new Error(`${platform} answered ${response.status} to the final step`);
  throw new PlatformError(platform, response.status, await readDetail(response));
}

export async function callJson<T>(platform: PlatformId, url: string | URL, options?: CallOptions): Promise<T> {
  return (await (await call(platform, url, options)).json()) as T;
}

export function withQuery(url: string, params: Record<string, string>): URL {
  const result = new URL(url);
  for (const [key, value] of Object.entries(params)) result.searchParams.set(key, value);
  return result;
}

export const basicAuth = ({ clientId, clientSecret }: Credentials) =>
  `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString("base64")}`;

export interface TokenResponse {
  access_token: string;
  refresh_token?: string;
  expires_in?: number;
}

/** Keeps the old refresh token when the platform does not issue a new one. */
export const toTokens = (response: TokenResponse, previousRefreshToken: string | null = null): Tokens => ({
  accessToken: response.access_token,
  refreshToken: response.refresh_token ?? previousRefreshToken,
  expiresAt: response.expires_in ? new Date(Date.now() + response.expires_in * 1000) : null,
});

export const pace = { pollMs: 5_000 };

/** Repeats a check until it returns true. The signal sets the time limit. */
export async function waitUntil(signal: AbortSignal, check: () => Promise<boolean>): Promise<void> {
  while (!(await check())) {
    try {
      await sleep(pace.pollMs, undefined, { signal });
    } catch {
      throw new PublishError("The platform took too long to process the files, so the post was not sent");
    }
  }
}
