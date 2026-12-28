import type { ApiErrorBody } from "@postroom/shared";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly fields: Record<string, string> = {},
  ) {
    super(message);
  }
}

async function toApiError(response: Response): Promise<ApiError> {
  const body = (await response.json().catch(() => null)) as ApiErrorBody | null;
  return new ApiError(
    response.status,
    body?.error?.message ?? "Postroom could not be reached. Check your connection and try again.",
    body?.error?.fields,
  );
}

type Method = "GET" | "POST" | "PUT" | "DELETE";

/** Calls the API. Objects are sent as JSON and FormData as an upload. */
export async function api<T = void>(path: string, method: Method = "GET", body?: object): Promise<T> {
  const isUpload = body instanceof FormData;
  const response = await fetch(`/api${path}`, {
    method,
    headers: body && !isUpload ? { "Content-Type": "application/json" } : undefined,
    body: isUpload ? body : body && JSON.stringify(body),
  });
  if (!response.ok) {
    // A session that ended mid-visit; a failed sign-in is handled by its form.
    if (response.status === 401 && !path.startsWith("/auth/")) window.location.assign("/login");
    throw await toApiError(response);
  }
  return (response.status === 204 ? undefined : await response.json()) as T;
}

export const errorMessage = (error: unknown) =>
  error instanceof ApiError ? error.message : "Something went wrong. Check your connection and try again.";
