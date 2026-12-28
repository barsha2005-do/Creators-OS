import { vi } from "vitest";

export interface SentRequest {
  method: string;
  url: string;
  headers: Headers;
  body: unknown;
}

type Reply = { status?: number; json?: unknown; headers?: Record<string, string> };
type Route = [method: string, urlStart: string, reply: Reply | ((request: SentRequest) => Reply)];

/** Replaces fetch with scripted answers. A request nobody expected fails the test. */
export function fakeFetch(routes: Route[]) {
  const sent: SentRequest[] = [];
  vi.stubGlobal("fetch", async (input: string | URL, init: RequestInit = {}) => {
    const { body } = init;
    const request: SentRequest = {
      method: init.method ?? "GET",
      url: String(input),
      headers: new Headers(init.headers),
      body:
        body instanceof URLSearchParams || body instanceof FormData
          ? Object.fromEntries(body as Iterable<[string, unknown]>)
          : typeof body === "string"
            ? JSON.parse(body)
            : body,
    };
    sent.push(request);
    const route = routes.find(([method, urlStart]) => method === request.method && request.url.startsWith(urlStart));
    if (!route) throw new Error(`Unexpected request: ${request.method} ${request.url}`);
    const { status = 200, json, headers } = typeof route[2] === "function" ? route[2](request) : route[2];
    return new Response(json === undefined ? null : JSON.stringify(json), { status, headers });
  });
  return sent;
}
