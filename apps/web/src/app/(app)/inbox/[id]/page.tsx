import type { Metadata } from "next";
import { Thread } from "@/features/inbox/thread";

export const metadata: Metadata = { title: "Inbox" };

export default async function Page({ params }: PageProps<"/inbox/[id]">) {
  const { id } = await params;
  return <Thread key={id} source="conversations" id={id} />;
}
