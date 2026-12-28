import type { Metadata } from "next";
import { NewConversation } from "@/features/inbox/new-conversation";

export const metadata: Metadata = { title: "Inbox" };

export default function Page() {
  return <NewConversation />;
}
