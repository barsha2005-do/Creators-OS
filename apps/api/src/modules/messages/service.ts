import type { ContactDto, ConversationDto, MessageDto } from "@postroom/shared";
import { and, desc, eq, ilike, isNull, ne, or, sql } from "drizzle-orm";
import { db } from "../../db/client";
import { conversations, messages, users, type User } from "../../db/schema";
import { invalid, notFound } from "../../lib/errors";
import { likePattern } from "../../lib/like-pattern";
import { markRead, notifyOnce } from "../notifications/service";

const MESSAGE_LIMIT = 200;
const PREVIEW_LENGTH = 140;

const contactColumns = { name: users.name, handle: users.handle, role: users.role };
const conversationHref = (conversationId: string) => `/inbox/${conversationId}`;

export function searchPeople(userId: string, term: string): Promise<ContactDto[]> {
  const pattern = likePattern(term.replace(/^@/, ""));
  return db
    .select(contactColumns)
    .from(users)
    .where(and(ne(users.id, userId), or(ilike(users.handle, pattern), ilike(users.name, pattern))))
    .orderBy(users.name)
    .limit(8);
}

export async function listConversations(userId: string): Promise<ConversationDto[]> {
  const latest = db
    .select({ body: messages.body })
    .from(messages)
    .where(eq(messages.conversationId, conversations.id))
    .orderBy(desc(messages.createdAt))
    .limit(1)
    .as("latest");

  const rows = await db
    .select({
      id: conversations.id,
      contact: contactColumns,
      lastMessage: latest.body,
      lastMessageAt: conversations.lastMessageAt,
      unread: sql<number>`(
        select count(*)::int from ${messages} m
        where m.conversation_id = ${conversations.id} and m.sender_id <> ${userId} and m.read_at is null
      )`,
    })
    .from(conversations)
    .innerJoin(
      users,
      and(or(eq(users.id, conversations.userAId), eq(users.id, conversations.userBId)), ne(users.id, userId)),
    )
    .innerJoinLateral(latest, sql`true`)
    .where(or(eq(conversations.userAId, userId), eq(conversations.userBId, userId)))
    .orderBy(desc(conversations.lastMessageAt))
    .limit(100);

  return rows.map((row) => ({
    ...row,
    lastMessage: row.lastMessage.slice(0, PREVIEW_LENGTH),
    lastMessageAt: row.lastMessageAt.toISOString(),
  }));
}

/** Loads a conversation only if the user is part of it. */
async function findConversation(userId: string, conversationId: string) {
  const [conversation] = await db
    .select()
    .from(conversations)
    .where(
      and(
        eq(conversations.id, conversationId),
        or(eq(conversations.userAId, userId), eq(conversations.userBId, userId)),
      ),
    );
  if (!conversation) throw notFound("That conversation");
  const recipientId = conversation.userAId === userId ? conversation.userBId : conversation.userAId;
  return { id: conversation.id, recipientId };
}

export async function listMessages(userId: string, conversationId: string): Promise<MessageDto[]> {
  await findConversation(userId, conversationId);
  const rows = await db
    .select()
    .from(messages)
    .where(eq(messages.conversationId, conversationId))
    .orderBy(desc(messages.createdAt))
    .limit(MESSAGE_LIMIT);
  return rows.reverse().map(({ id, body, senderId, createdAt }) => ({
    id,
    body,
    mine: senderId === userId,
    createdAt: createdAt.toISOString(),
  }));
}

export async function sendMessage(sender: User, conversationId: string, body: string): Promise<void> {
  const { recipientId } = await findConversation(sender.id, conversationId);
  await db.transaction(async (tx) => {
    await tx.insert(messages).values({ conversationId, senderId: sender.id, body });
    await tx.update(conversations).set({ lastMessageAt: new Date() }).where(eq(conversations.id, conversationId));
    await notifyOnce(tx, {
      userId: recipientId,
      type: "message",
      title: `${sender.name} sent you a message`,
      body: body.slice(0, PREVIEW_LENGTH),
      href: conversationHref(conversationId),
    });
  });
}

/** Continues the pair's conversation if they already have one. */
export async function startConversation(sender: User, handle: string, body: string): Promise<{ id: string }> {
  const [recipient] = await db.select().from(users).where(eq(users.handle, handle));
  if (!recipient) throw invalid("Nobody has that handle", { handle: `No account named @${handle}` });
  if (recipient.id === sender.id) throw invalid("That is your own handle", { handle: "Choose someone else" });

  const [userAId, userBId] = [sender.id, recipient.id].sort() as [string, string];
  const [conversation] = await db
    .insert(conversations)
    .values({ userAId, userBId })
    .onConflictDoUpdate({ target: [conversations.userAId, conversations.userBId], set: { lastMessageAt: new Date() } })
    .returning({ id: conversations.id });
  await sendMessage(sender, conversation!.id, body);
  return conversation!;
}

export async function markConversationRead(userId: string, conversationId: string): Promise<void> {
  await findConversation(userId, conversationId);
  await db
    .update(messages)
    .set({ readAt: new Date() })
    .where(and(eq(messages.conversationId, conversationId), ne(messages.senderId, userId), isNull(messages.readAt)));
  await markRead(userId, conversationHref(conversationId));
}
