import { beforeEach, describe, expect, it } from "vitest";
import { resetDatabase, signUp } from "./helpers";

beforeEach(resetDatabase);

describe("messages", () => {
  it("lets a brand write to a creator, who sees it and replies", async () => {
    const creator = await signUp("maya");
    const brand = await signUp("acme", "brand");
    const { body: thread } = await brand
      .post("/api/conversations")
      .send({ handle: "@maya", body: "Shall we work together?" })
      .expect(201);
    await brand.post(`/api/conversations/${thread.id}/messages`).send({ body: "We have a budget." }).expect(204);

    const unread = await creator.get("/api/notifications/unread").expect(200);
    expect(unread.body).toEqual({ notifications: 1, messages: 2 });

    const { body: inbox } = await creator.get("/api/conversations").expect(200);
    expect(inbox).toEqual([
      expect.objectContaining({
        id: thread.id,
        unread: 2,
        lastMessage: "We have a budget.",
        contact: { name: "acme", handle: "acme", role: "brand" },
      }),
    ]);

    await creator.post(`/api/conversations/${thread.id}/read`).expect(204);
    expect((await creator.get("/api/notifications/unread")).body).toEqual({ notifications: 0, messages: 0 });

    // Replying by handle continues the same thread.
    const reply = await creator.post("/api/conversations").send({ handle: "acme", body: "Yes" }).expect(201);
    expect(reply.body.id).toBe(thread.id);
    const { body: messages } = await brand.get(`/api/conversations/${thread.id}/messages`).expect(200);
    expect(messages.map((message: { mine: boolean }) => message.mine)).toEqual([true, true, false]);
  });

  it("keeps conversations private to the two people in them", async () => {
    await signUp("maya");
    const brand = await signUp("acme", "brand");
    const { body: thread } = await brand.post("/api/conversations").send({ handle: "maya", body: "Hi" }).expect(201);

    const outsider = await signUp("noah");
    await outsider.get(`/api/conversations/${thread.id}/messages`).expect(404);
    await outsider.post(`/api/conversations/${thread.id}/messages`).send({ body: "Hi" }).expect(404);
    await outsider.post(`/api/conversations/${thread.id}/read`).expect(404);
  });

  it("finds people by name or handle, treating wildcards as text", async () => {
    await signUp("maya");
    const brand = await signUp("acme", "brand");
    expect((await brand.get("/api/people?q=may")).body).toHaveLength(1);
    expect((await brand.get("/api/people?q=%25%25")).body).toEqual([]);
    await brand.post("/api/conversations").send({ handle: "nobody", body: "Hi" }).expect(422);
  });
});
