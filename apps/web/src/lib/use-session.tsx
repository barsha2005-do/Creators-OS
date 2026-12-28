"use client";

import type { SessionDto } from "@postroom/shared";
import { createContext, useContext, type ReactNode } from "react";

const SessionContext = createContext<SessionDto | null>(null);

export function SessionProvider({ session, children }: { session: SessionDto; children: ReactNode }) {
  return <SessionContext value={session}>{children}</SessionContext>;
}

/** The session plus what this person may do in the open workspace. The API enforces the same rules. */
export function useSession() {
  const session = useContext(SessionContext);
  if (!session) throw new Error("useSession used outside the app shell");
  const role = session.workspace?.role;
  const canManage = role === "owner" || role === "admin";
  return { ...session, canManage, canEdit: canManage || role === "editor" };
}
