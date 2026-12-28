import type { AudienceThreadDto, ConversationDto, PlatformId } from "@postroom/shared";
import { useAudience, useConversations, type InboxSource } from "@/lib/queries";
import { useSession } from "@/lib/use-session";

export interface InboxItem {
  id: string;
  source: InboxSource;
  href: string;
  contact: { name: string; handle: string };
  /** Null for people who write from their own Postroom account. */
  platform: PlatformId | null;
  /** What kind of Postroom account they have. */
  role: ConversationDto["contact"]["role"] | null;
  lastMessage: string;
  lastMessageAt: string;
  unread: number;
}

const fromConversation = ({ contact, ...item }: ConversationDto): InboxItem => ({
  ...item,
  contact,
  source: "conversations",
  href: `/inbox/${item.id}`,
  platform: null,
  role: contact.role,
});
const fromThread = (thread: AudienceThreadDto): InboxItem => ({
  ...thread,
  source: "audience",
  href: `/inbox/audience/${thread.id}`,
  role: null,
});

/** Direct messages and platform audiences in one list, newest first. */
export function useInbox() {
  const { workspace } = useSession();
  const conversations = useConversations();
  const audience = useAudience(workspace !== null);
  const items = [
    ...(conversations.data ?? []).map(fromConversation),
    ...(audience.data ?? []).map(fromThread),
  ].sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt));
  return {
    items,
    isLoading: conversations.isLoading || audience.isLoading,
    failed: [conversations, audience].find(({ isError, data }) => isError && !data),
  };
}
