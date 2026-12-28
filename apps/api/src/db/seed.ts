/** Fills a development database with a demo creator, two contacts and 60 days of history. */
import { findPlatformIssues, type PlatformId } from "@postroom/shared";
import { eq, inArray } from "drizzle-orm";
import { env } from "../env";
import { hashPassword } from "../lib/password";
import { listThreads, markThreadRead, receive, type Incoming } from "../modules/audience/service";
import { sendMessage, startConversation } from "../modules/messages/service";
import { logActivity } from "../modules/team/activity";
import { simulateFollowers, simulateTotals } from "../publishing/sandbox";
import { db, pool } from "./client";
import {
  audienceMessages,
  channels,
  followerSnapshots,
  metricSnapshots,
  notifications,
  posts,
  postTargets,
  teamMembers,
  users,
} from "./schema";

const DAY_MS = 86_400_000;
const DEMO_PASSWORD = "postroom-demo";
const DEMO_EMAILS = ["creator@postroom.test", "brand@postroom.test", "collab@postroom.test"];

const HISTORY: { title: string; platforms: PlatformId[] }[] = [
  { title: "Throwing a bowl in one take", platforms: ["instagram", "youtube", "tiktok"] },
  { title: "Why my glaze crawled (and the fix)", platforms: ["youtube", "reddit"] },
  { title: "Studio shelf tour", platforms: ["instagram", "threads"] },
  { title: "What I charge for a dinner set", platforms: ["linkedin", "x"] },
  { title: "Five trimming mistakes beginners make", platforms: ["instagram", "youtube"] },
  { title: "Opening the kiln: ash glaze test", platforms: ["tiktok", "instagram"] },
  { title: "How I photograph finished pots", platforms: ["instagram", "x", "linkedin"] },
  { title: "Pulling handles without the wobble", platforms: ["youtube", "tiktok"] },
  { title: "A slow morning in the studio", platforms: ["instagram"] },
  { title: "Reclaiming clay, start to finish", platforms: ["youtube", "reddit", "x"] },
];

/** Hours of the day, in this machine's time zone, that history posts went out. */
const HOURS = [9, 12, 17, 12, 19];
const CAPTIONS = [
  "From the studio this week. #pottery #handmade",
  "Save this for your next session at the wheel. #pottery #wheelthrowing",
  "Questions? Ask below and I will answer every one.",
  "A little behind the scenes. #studiolife #handmade",
];

const COMMENTS: Omit<Incoming, "workspaceId" | "receivedAt">[] = [
  {
    platform: "instagram",
    contact: { name: "Alex Rivera", handle: "alexrivera" },
    body: "That glaze! Is the recipe on your site?",
  },
  {
    platform: "linkedin",
    contact: { name: "Sarah Chen", handle: "sarahchen" },
    body: "Really useful pricing breakdown. Do you run workshops?",
  },
  { platform: "x", contact: { name: "Mike Johnson", handle: "mikej" }, body: "Great thread! Can you share more?" },
  {
    platform: "youtube",
    contact: { name: "Emma Wilson", handle: "emmawilson" },
    body: "When is the next kiln video coming?",
  },
];

const QUEUE: { body: string; platforms: PlatformId[]; inHours: number }[] = [
  { body: "Glaze day. Three buckets, one plan, no promises.", platforms: ["x", "threads"], inHours: 3 },
  {
    body: "I turned down two brand deals last month. Here is how I decide which ones fit the studio.",
    platforms: ["linkedin"],
    inHours: 26,
  },
  {
    body: "Shop restock opens Saturday morning. 24 mugs, 8 bowls.",
    platforms: ["x", "linkedin", "threads"],
    inHours: 50,
  },
];

async function seedHistory(userId: string, teammateId: string) {
  const now = Date.now();
  for (let index = 0; index < 20; index++) {
    const { title, platforms } = HISTORY[index % HISTORY.length]!;
    const publishedAt = new Date(now - (59 - index * 3) * DAY_MS);
    publishedAt.setHours(HOURS[index % HOURS.length]!, 0, 0, 0);
    const [post] = await db
      .insert(posts)
      .values({
        userId,
        title: index < HISTORY.length ? title : `${title}, part two`,
        createdById: index % 3 === 0 ? teammateId : userId,
        body: CAPTIONS[index % CAPTIONS.length]!,
        status: "published",
        scheduledAt: publishedAt,
      })
      .returning();
    const targets = await db
      .insert(postTargets)
      .values(platforms.map((platform) => ({ postId: post!.id, platform, status: "published" as const, publishedAt })))
      .returning();

    for (const target of targets) {
      const externalId = `sandbox-${target.id}`;
      await db
        .update(postTargets)
        .set({ externalId })
        .where(inArray(postTargets.id, [target.id]));
      const snapshots = [];
      for (let time = publishedAt.getTime(); time <= now; time += DAY_MS) {
        const endOfDay = Math.min(new Date(time).setUTCHours(23, 59, 59, 999), now);
        snapshots.push({
          targetId: target.id,
          day: new Date(time).toISOString().slice(0, 10),
          ...simulateTotals(externalId, endOfDay - publishedAt.getTime()),
        });
      }
      await db.insert(metricSnapshots).values(snapshots).onConflictDoNothing();
    }
  }
}

async function seedFollowers(userId: string) {
  const accounts = await db.select().from(channels).where(eq(channels.userId, userId));
  const today = Date.now();
  for (const { id: channelId } of accounts) {
    const days = Array.from({ length: 90 }, (_, ago) => today - ago * DAY_MS);
    await db.insert(followerSnapshots).values(
      days.map((time) => ({
        channelId,
        day: new Date(time).toISOString().slice(0, 10),
        followers: simulateFollowers(channelId, time),
      })),
    );
  }
}

async function seedAudience(workspaceId: string) {
  for (const [index, comment] of COMMENTS.entries()) {
    await receive({ ...comment, workspaceId, receivedAt: new Date(Date.now() - (index * 5 + 1) * 1_800_000) });
  }
  const thread = (await listThreads(workspaceId)).find(({ platform }) => platform === "youtube")!;
  await markThreadRead(workspaceId, thread.id);
  await db.insert(audienceMessages).values({
    threadId: thread.id,
    received: false,
    body: "This Sunday, if the firing goes well!",
  });
}

async function seedTeam(workspaceId: string, teammate: typeof users.$inferSelect) {
  await db.insert(teamMembers).values([
    { workspaceId, userId: teammate.id, email: teammate.email, role: "editor" },
    { workspaceId, email: "studio-assistant@postroom.test", role: "viewer" },
  ]);
  await logActivity(db, { workspaceId, actor: teammate.name, summary: "joined the team" });
  await logActivity(db, { workspaceId, actor: teammate.name, summary: "scheduled a post to LinkedIn" });
}

async function seedQueue(userId: string) {
  for (const { body, platforms, inHours } of QUEUE) {
    for (const platform of platforms) {
      const issues = findPlatformIssues(platform, { title: "", body, community: "", media: [] });
      if (issues.length > 0) throw new Error(`Seed post is not valid for ${platform}: ${issues.join(", ")}`);
    }
    const scheduledAt = new Date(Date.now() + inHours * 3_600_000);
    const [post] = await db.insert(posts).values({ userId, createdById: userId, body, status: "scheduled", scheduledAt }).returning();
    await db.insert(postTargets).values(platforms.map((platform) => ({ postId: post!.id, platform })));
  }

  await db
    .insert(posts)
    .values({ userId, createdById: userId, title: "Raku firing in the garden", body: "Notes for a longer video." });

  const [partial] = await db
    .insert(posts)
    .values({
      userId,
      createdById: userId,
      body: "New mug shape, same terrible puns.",
      status: "partially_published",
      scheduledAt: new Date(Date.now() - 5 * 3_600_000),
    })
    .returning();
  await db.insert(postTargets).values([
    {
      postId: partial!.id,
      platform: "x",
      status: "failed",
      error: "X did not accept the sign-in. Reconnect the account.",
    },
    {
      postId: partial!.id,
      platform: "threads",
      status: "published",
      publishedAt: new Date(Date.now() - 5 * 3_600_000),
    },
  ]);
  await db.insert(notifications).values({
    userId,
    type: "post_failed",
    platform: "x",
    title: "Did not post to X (Twitter)",
    body: partial!.body,
    href: `/posts/${partial!.id}`,
  });
}

if (env.NODE_ENV === "production") throw new Error("Demo data is for development only");

await db.delete(users).where(inArray(users.email, DEMO_EMAILS));
const passwordHash = await hashPassword(DEMO_PASSWORD);
const verified = { passwordHash, emailVerifiedAt: new Date() };
const [creator, brand, collaborator] = await db
  .insert(users)
  .values([
    { name: "Ananya Rao", handle: "ananya.makes", email: DEMO_EMAILS[0]!, role: "creator", ...verified },
    { name: "Kiln & Co", handle: "kilnandco", email: DEMO_EMAILS[1]!, role: "brand", ...verified },
    { name: "Dev Mehta", handle: "dev.films", email: DEMO_EMAILS[2]!, role: "collaborator", ...verified },
  ])
  .returning();

const connected: PlatformId[] = ["instagram", "youtube", "x", "linkedin", "reddit", "tiktok", "threads"];
await db
  .insert(channels)
  .values(connected.map((platform) => ({ userId: creator!.id, platform, handle: "ananya.makes" })));
await seedHistory(creator!.id, collaborator!.id);
await seedFollowers(creator!.id);
await seedAudience(creator!.id);
await seedTeam(creator!.id, collaborator!);
await seedQueue(creator!.id);

const brandThread = await startConversation(
  brand!,
  creator!.handle,
  "Hi Ananya, we loved the ash glaze test. Would you try our new kiln shelves on camera?",
);
await sendMessage(creator!, brandThread.id, "Thank you! Happy to talk. What does the timeline look like?");
await sendMessage(
  brand!,
  brandThread.id,
  "Two videos in January, one per fortnight. We can send the shelves this week.",
);
await startConversation(
  collaborator!,
  creator!.handle,
  "I am in town next month with a macro lens. Want to film a glaze-chemistry short together?",
);

await pool.end();
console.log(`Demo accounts (password "${DEMO_PASSWORD}"):\n  ${DEMO_EMAILS.join("\n  ")}`);
