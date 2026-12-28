import pino, { type SerializedRequest } from "pino";
import { env } from "../env";

export const logger = pino({
  level: env.NODE_ENV === "test" ? "silent" : "info",
  redact: ["req.headers.cookie", "res.headers['set-cookie']"],
});

/** Query strings can hold sign-in codes and signed links, so only the path is logged. */
export const withoutQuery = (request: SerializedRequest) => ({
  ...request,
  url: request.url.split("?")[0],
  query: undefined,
});
