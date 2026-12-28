import "./env";
import { migrate } from "drizzle-orm/node-postgres/migrator";

export default async function setup() {
  const { db, pool } = await import("../src/db/client");
  await migrate(db, { migrationsFolder: "./drizzle" });
  await pool.end();
}
