import type { Request } from "express";
import { z } from "zod";
import { notFound } from "./errors";

/** Reads a UUID path parameter. A malformed id cannot exist, so it is a 404. */
export function idParam(req: Request, what: string): string {
  const result = z.uuid().safeParse(req.params.id);
  if (!result.success) throw notFound(what);
  return result.data;
}
