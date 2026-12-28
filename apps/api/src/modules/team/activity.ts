import type { ActivityDto, PlatformId } from "@postroom/shared";
import { PLATFORMS } from "@postroom/shared";
import { desc, eq } from "drizzle-orm";
import { db, type Executor } from "../../db/client";
import { activity } from "../../db/schema";

const SHOWN = 20;

export const platformNames = (platforms: PlatformId[]) => platforms.map((id) => PLATFORMS[id].name).join(", ");

/** The summary continues a sentence that starts with the person's name. */
export async function logActivity(
  executor: Executor,
  entry: { workspaceId: string; actor: string; summary: string },
): Promise<void> {
  await executor.insert(activity).values(entry);
}

export async function listActivity(workspaceId: string): Promise<ActivityDto[]> {
  const rows = await db
    .select()
    .from(activity)
    .where(eq(activity.workspaceId, workspaceId))
    .orderBy(desc(activity.createdAt))
    .limit(SHOWN);
  return rows.map(({ id, actor, summary, createdAt }) => ({
    id,
    actor,
    summary,
    createdAt: createdAt.toISOString(),
  }));
}
