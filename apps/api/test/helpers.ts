import type { PlatformId, Role } from "@postroom/shared";
import { eq, sql } from "drizzle-orm";
import request from "supertest";
import { createApp } from "../src/app";
import { db } from "../src/db/client";
import { users } from "../src/db/schema";

const ORIGIN = "http://localhost:3100";
export const app = createApp();

export const resetDatabase = () => db.execute(sql`truncate users cascade`);

export function client() {
  return request.agent(app).set("Origin", ORIGIN);
}

export async function signUp(handle: string, role: Role = "creator", { verified = true } = {}) {
  const agent = client();
  await agent
    .post("/api/auth/register")
    .send({ name: handle, handle, role, email: `${handle}@example.com`, password: "long-enough-password" })
    .expect(201);
  if (verified) await db.update(users).set({ emailVerifiedAt: new Date() }).where(eq(users.handle, handle));
  return agent;
}

export type Agent = Awaited<ReturnType<typeof signUp>>;

export const connect = (agent: Agent, platform: PlatformId) =>
  agent.put("/api/channels").send({ platform, handle: "me" }).expect(200);

export const inOneHour = () => new Date(Date.now() + 3_600_000).toISOString();
export const now = () => new Date().toISOString();
