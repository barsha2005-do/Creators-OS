import { beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { app, client, resetDatabase, signUp } from "./helpers";

beforeEach(resetDatabase);

describe("accounts", () => {
  it("signs up, signs out and signs back in", async () => {
    const agent = await signUp("maya");
    const me = await agent.get("/api/auth/me").expect(200);
    expect(me.body.user).toMatchObject({ handle: "maya", role: "creator" });
    expect(JSON.stringify(me.body)).not.toContain("password");

    await agent.post("/api/auth/logout").expect(204);
    await agent.get("/api/auth/me").expect(401);
    await agent
      .post("/api/auth/login")
      .send({ email: "MAYA@example.com", password: "long-enough-password" })
      .expect(200);
  });

  it("rejects a wrong password and a taken handle", async () => {
    await signUp("maya");
    await client().post("/api/auth/login").send({ email: "maya@example.com", password: "nope" }).expect(401);
    const taken = await client()
      .post("/api/auth/register")
      .send({
        name: "Other",
        handle: "@Maya",
        email: "other@example.com",
        password: "long-enough-password",
        role: "brand",
      })
      .expect(409);
    expect(taken.body.error.fields).toHaveProperty("handle");
  });

  it("limits repeated wrong passwords", async () => {
    const attempt = () => client().post("/api/auth/login").send({ email: "guess@example.com", password: "nope" });
    const statuses = [];
    for (let i = 0; i < 11; i++) statuses.push((await attempt()).status);
    expect(statuses.at(-2)).toBe(401);
    expect(statuses.at(-1)).toBe(429);
  });

  it("refuses writes from another site", async () => {
    await request(app).post("/api/auth/logout").set("Origin", "https://evil.example").expect(403);
    await request(app).post("/api/auth/logout").expect(403);
  });

  it("keeps creator tools away from brands", async () => {
    const brand = await signUp("acme", "brand");
    await brand.get("/api/posts").expect(403);
    await brand.get("/api/analytics").expect(403);
    await brand.get("/api/conversations").expect(200);
  });
});
