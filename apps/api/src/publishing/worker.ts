import { logger } from "../lib/logger";
import { isLive } from "../env";
import { removeExpiredLinks } from "../modules/auth/email-links";
import { renewAccounts } from "../modules/channels/accounts";
import { removeOrphanedMedia } from "../modules/media/service";
import { sendNotificationEmails } from "../modules/notifications/emails";
import { startDuePosts } from "./publish-due-posts";
import { syncMetrics } from "./sync-metrics";

/** Runs a job now and then again after each run ends, so runs never overlap. */
function repeat(name: string, everyMs: number, job: () => Promise<void>) {
  let timer: NodeJS.Timeout | undefined;
  let stopped = false;
  let running = Promise.resolve();

  const run = () => {
    running = job()
      .catch((error: unknown) => logger.error({ err: error }, `${name} failed`))
      .then(() => {
        if (!stopped) timer = setTimeout(run, everyMs);
      });
  };
  run();

  return async () => {
    stopped = true;
    clearTimeout(timer);
    await running;
  };
}

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const MAX_POSTS_AT_ONCE = 10;

/** Posts run side by side, so a slow video does not hold up the next post. */
function createPostRunner() {
  const running = new Set<Promise<void>>();
  return {
    async startDue() {
      if (running.size >= MAX_POSTS_AT_ONCE) return;
      for (const run of await startDuePosts(MAX_POSTS_AT_ONCE - running.size)) {
        const tracked = run
          .catch((error: unknown) => logger.error({ err: error }, "Publishing a post failed"))
          .finally(() => running.delete(tracked));
        running.add(tracked);
      }
    },
    settle: () => Promise.all(running),
  };
}

/** Starts the background jobs. The returned function waits for work in progress. */
export function startWorker() {
  const posts = createPostRunner();
  const stops = [
    repeat("Publishing", 5_000, posts.startDue),
    // Real platforms limit, and X charges for, how often numbers are read.
    repeat("Metrics sync", isLive() ? 6 * HOUR_MS : 5 * MINUTE_MS, syncMetrics),
    repeat("Notification emails", MINUTE_MS, sendNotificationEmails),
    repeat("Account renewal", 6 * HOUR_MS, renewAccounts),
    repeat("Cleanup", HOUR_MS, async () => {
      await removeOrphanedMedia();
      await removeExpiredLinks();
    }),
  ];
  return async () => {
    await Promise.all(stops.map((stop) => stop()));
    await posts.settle();
  };
}
