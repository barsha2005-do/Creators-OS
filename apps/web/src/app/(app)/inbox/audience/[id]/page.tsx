import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Thread } from "@/features/inbox/thread";
import { requireSession } from "@/lib/session";

export const metadata: Metadata = { title: "Inbox" };

export default async function Page({ params }: PageProps<"/inbox/audience/[id]">) {
  const [{ id }, { workspace }] = await Promise.all([params, requireSession()]);
  if (!workspace) redirect("/inbox");
  return <Thread key={id} source="audience" id={id} />;
}
