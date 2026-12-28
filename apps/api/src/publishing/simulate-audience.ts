import { createHash } from "node:crypto";
import type { Post, PostTarget } from "../db/schema";
import { receive } from "../modules/audience/service";

const FANS = [
  { name: "Alex Rivera", handle: "alexrivera" },
  { name: "Sarah Chen", handle: "sarahchen" },
  { name: "Mike Johnson", handle: "mikej" },
  { name: "Emma Wilson", handle: "emmawilson" },
  { name: "Priya Nair", handle: "priya.nair" },
  { name: "Tomás Silva", handle: "tomas.s" },
];
const COMMENTS = [
  "Love this! How long did it take you?",
  "Can you make a tutorial on this?",
  "Saving this one for later.",
  "This is exactly what I needed today.",
  "Which tools do you use?",
  "More of these, please!",
];

/** In practice mode, someone answers every post so the inbox can be tried out. */
export async function simulateComment(post: Post, target: PostTarget): Promise<void> {
  const [fan = 0, comment = 0] = createHash("sha256").update(target.id).digest();
  await receive({
    workspaceId: post.userId,
    platform: target.platform,
    contact: FANS[fan % FANS.length]!,
    body: COMMENTS[comment % COMMENTS.length]!,
  });
}
