import "server-only";
import type { SessionDto } from "@postroom/shared";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";

const apiUrl = process.env.API_URL ?? "http://localhost:4100";

export const getSession = cache(async (): Promise<SessionDto | null> => {
  const cookie = (await cookies()).toString();
  if (!cookie) return null;
  const response = await fetch(`${apiUrl}/api/auth/me`, { headers: { cookie }, cache: "no-store" });
  if (response.status === 401) return null;
  if (!response.ok) throw new Error(`Session check failed with status ${response.status}`);
  return (await response.json()) as SessionDto;
});

export async function requireSession(): Promise<SessionDto> {
  return (await getSession()) ?? redirect("/login");
}
