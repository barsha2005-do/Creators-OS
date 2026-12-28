import { parseCookie } from "cookie";
import type { CookieOptions, Request, Response } from "express";
import { env } from "../../env";

const COOKIE_NAME = "postroom_session";
const options: CookieOptions = {
  httpOnly: true,
  sameSite: "lax",
  secure: env.NODE_ENV === "production",
  path: "/",
};

export const readSessionToken = (req: Request) => parseCookie(req.headers.cookie ?? "")[COOKIE_NAME];

export const setSessionCookie = (res: Response, token: string, expires: Date) =>
  res.cookie(COOKIE_NAME, token, { ...options, expires });

export const clearSessionCookie = (res: Response) => res.clearCookie(COOKIE_NAME, options);
