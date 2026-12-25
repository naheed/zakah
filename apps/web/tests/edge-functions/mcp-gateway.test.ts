// @vitest-environment node
/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import { beforeEach, describe, expect, it } from "vitest";
import { loadFunction, ROOT_FUNCTIONS, type EdgeFunction } from "./harness";

const headers = { "x-mcp-secret": "right" };
let fn: EdgeFunction;
beforeEach(async () => {
  fn = await loadFunction("mcp-gateway", ROOT_FUNCTIONS);
  fn.env.MCP_GATEWAY_SECRET = "right";
  fn.db.tables.chatgpt_users = [{ id: "u1", chatgpt_user_id: "a" }, { id: "u2", chatgpt_user_id: "b" }];
  fn.db.tables.chatgpt_sessions = [{ id: "s1", user_id: "u1", created_at: "1" }, { id: "s2", user_id: "u2", created_at: "2" }];
});

describe("mcp-gateway", () => {
  it.each([["no secret", {}], ["a wrong secret", { "x-mcp-secret": "wrong" }]])("refuses %s", async (_name, sent) => {
    const response = await fn.send({ action: "get_sessions", user_id: "u1" }, { headers: sent as Record<string, string> });
    expect(response.status).toBe(401);
    expect(await response.text()).not.toContain("s1");
  });

  it("refuses everyone when the server has no secret", async () => {
    fn.env.MCP_GATEWAY_SECRET = undefined;
    expect((await fn.send({ action: "get_sessions", user_id: "u1" })).status).toBeGreaterThanOrEqual(400);
  });

  it("refuses other methods, unknown actions and text that is not JSON", async () => {
    expect((await fn.send(undefined, { method: "GET", headers })).status).toBe(405);
    expect((await fn.send({ action: "drop_everything" }, { headers })).status).toBe(400);
    expect((await fn.send("{", { headers })).status).toBe(400);
  });

  it("returns only the person's own sessions", async () => {
    const body = await (await fn.send({ action: "get_sessions", user_id: "u1" }, { headers })).json();
    expect(body.data.map((session: { id: string }) => session.id)).toEqual(["s1"]);
  });

  it("deletes one person and their sessions, and nobody else's", async () => {
    await fn.send({ action: "delete_user_data", chatgpt_user_id: "a" }, { headers });
    expect(fn.db.rows("chatgpt_users").map(row => row.id)).toEqual(["u2"]);
    expect(fn.db.rows("chatgpt_sessions").map(row => row.id)).toEqual(["s2"]);
  });
});
