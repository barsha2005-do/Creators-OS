import { searchQuerySchema, type SearchDto } from "@postroom/shared";
import { and, desc, eq, ilike, or } from "drizzle-orm";
import { Router } from "express";
import { db } from "../../db/client";
import { posts } from "../../db/schema";
import { likePattern } from "../../lib/like-pattern";
import { currentUser } from "../../middleware/auth";
import { listThreads } from "../audience/service";
import { listConversations } from "../messages/service";

const SHOWN = 5;

function searchPosts(workspaceId: string, term: string) {
  const pattern = likePattern(term);
  return db
    .select({ id: posts.id, title: posts.title, body: posts.body, status: posts.status })
    .from(posts)
    .where(and(eq(posts.userId, workspaceId), or(ilike(posts.title, pattern), ilike(posts.body, pattern))))
    .orderBy(desc(posts.updatedAt))
    .limit(SHOWN);
}

export const searchRoutes = Router().get("/", async (req, res) => {
  const { q } = searchQuerySchema.parse(req.query);
  const { workspace } = req;
  const [found, direct, audience] = await Promise.all([
    workspace ? searchPosts(workspace.id, q) : [],
    listConversations(currentUser(req).id),
    workspace ? listThreads(workspace.id) : [],
  ]);

  const term = q.toLowerCase();
  const conversations = [
    ...direct.map((item) => ({ ...item, href: `/inbox/${item.id}` })),
    ...audience.map((item) => ({ ...item, href: `/inbox/audience/${item.id}` })),
  ].filter(({ contact, lastMessage }) =>
    [contact.name, contact.handle, lastMessage].some((text) => text.toLowerCase().includes(term)),
  );
  res.json({
    posts: found.map(({ id, title, body, status }) => ({
      id,
      label: title || body.slice(0, 120) || "Untitled post",
      status,
    })),
    conversations: conversations
      .slice(0, SHOWN)
      .map(({ href, contact, lastMessage }) => ({ href, name: contact.name, preview: lastMessage })),
  } satisfies SearchDto);
});
