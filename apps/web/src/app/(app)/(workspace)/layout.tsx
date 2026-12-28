import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { requireSession } from "@/lib/session";

/** Pages about a creator's posts. People on no team have nothing to see here. */
export default async function WorkspaceLayout({ children }: { children: ReactNode }) {
  const { workspace } = await requireSession();
  if (!workspace) redirect("/inbox");
  return children;
}
