import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "../src/db/client";
import { emailTokens, users } from "../src/db/schema";
import { sendMail } from "../src/lib/mailer";
import { client, resetDatabase, signUp } from "./helpers";

vi.mock("../src/lib/mailer", () => ({ sendMail: vi.fn(async () => {}) }));
const mails = vi.mocked(sendMail).mock;

beforeEach(async () => {
  await resetDatabase();
  mails.calls.length = 0;
});

/** Waits for the next email and returns the token in its link. */
async function nextToken(page: string, count = 1): Promise<string> {
  await vi.waitFor(() => expect(mails.calls.length).toBeGreaterThanOrEqual(count));
  const { text } = mails.calls[count - 1]![0];
  return new RegExp(`/${page}#(\\S+)`).exec(text)![1]!;
}

describe("email verification", () => {
  it("unlocks messaging once, with the emailed link", async () => {
    await signUp("maya");
    mails.calls.length = 0;
    const brand = await signUp("acme", "brand", { verified: false });
    const write = () => brand.post("/api/conversations").send({ handle: "maya", body: "Hi" });
    expect((await brand.get("/api/auth/me")).body.user.emailVerified).toBe(false);
    await write().expect(403);

    const token = await nextToken("verify-email");
    await client().post("/api/auth/verify-email").send({ token }).expect(204);
    await write().expect(201);
    await client().post("/api/auth/verify-email").send({ token }).expect(410);
  });

  it("retires the first link when another is sent", async () => {
    const agent = await signUp("maya", "creator", { verified: false });
    const first = await nextToken("verify-email");
    await agent.post("/api/auth/verify-email/resend").expect(204);
    const second = await nextToken("verify-email", 2);
    await client().post("/api/auth/verify-email").send({ token: first }).expect(410);
    await client().post("/api/auth/verify-email").send({ token: second }).expect(204);
  });
});

describe("password reset", () => {
  const forgot = (email: string) => client().post("/api/auth/forgot-password").send({ email }).expect(204);
  const reset = (token: string) =>
    client().post("/api/auth/reset-password").send({ token, password: "a-brand-new-password" });

  it("changes the password and signs out every device", async () => {
    const agent = await signUp("maya");
    mails.calls.length = 0;
    await forgot("maya@example.com");
    const token = await nextToken("reset-password");
    await reset(token).expect(204);

    await agent.get("/api/auth/me").expect(401);
    const login = (password: string) => client().post("/api/auth/login").send({ email: "maya@example.com", password });
    await login("long-enough-password").expect(401);
    await login("a-brand-new-password").expect(200);
    await reset(token).expect(410);
  });

  it("answers the same way for unknown addresses, without sending anything", async () => {
    await forgot("nobody@example.com");
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(mails.calls).toHaveLength(0);
  });

  it("rejects expired links and links meant for something else", async () => {
    await signUp("maya", "creator", { verified: false });
    await reset(await nextToken("verify-email")).expect(410);

    await forgot("maya@example.com");
    const token = await nextToken("reset-password", 2);
    const [user] = await db.select().from(users);
    await db
      .update(emailTokens)
      .set({ expiresAt: new Date(0) })
      .where(eq(emailTokens.userId, user!.id));
    await reset(token).expect(410);
  });
});
