import type { ApiErrorBody } from "@postroom/shared";
import type { ErrorRequestHandler, RequestHandler } from "express";
import { MulterError } from "multer";
import { ZodError } from "zod";
import { AppError } from "../lib/errors";

function toAppError(error: unknown): AppError {
  if (error instanceof AppError) return error;
  if (error instanceof ZodError) {
    const fields: Record<string, string> = {};
    for (const issue of error.issues) fields[issue.path.join(".")] ??= issue.message;
    return new AppError(422, "invalid", "Check the highlighted fields", fields);
  }
  if (error instanceof MulterError) {
    return error.code === "LIMIT_FILE_SIZE"
      ? new AppError(413, "too_large", "That file is over the 100 MB limit")
      : new AppError(400, "bad_upload", "Send one file at a time");
  }
  if (error instanceof SyntaxError && "body" in error) {
    return new AppError(400, "bad_json", "The request was not valid JSON");
  }
  return new AppError(500, "internal", "Something went wrong on our side. Try again in a moment.");
}

export const errorHandler: ErrorRequestHandler = (error, req, res, next) => {
  if (res.headersSent) return next(error);
  const { status, code, message, fields } = toAppError(error);
  if (status >= 500) req.log.error(error);
  res.status(status).json({ error: { code, message, fields } } satisfies ApiErrorBody);
};

export const routeNotFound: RequestHandler = () => {
  throw new AppError(404, "not_found", "No such endpoint");
};
