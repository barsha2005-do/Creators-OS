import { createApp } from "./app";
import { pool } from "./db/client";
import { env } from "./env";
import { logger } from "./lib/logger";
import { startWorker } from "./publishing/worker";

const server = createApp().listen(env.PORT, (error) => {
  if (error) throw error;
  logger.info(`API listening on port ${env.PORT}, publishing mode: ${env.PUBLISHING_MODE}`);
});
const stopWorker = startWorker();

let stopping = false;
async function shutDown() {
  if (stopping) return;
  stopping = true;
  // Let a post that is going out finish, so it is not left half done.
  server.close();
  await stopWorker();
  await pool.end();
  process.exit(0);
}
process.on("SIGINT", shutDown);
process.on("SIGTERM", shutDown);
