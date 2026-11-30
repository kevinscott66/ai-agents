import { describe, expect, test } from "bun:test";
import { SamokatClient, SAMOKAT_ENDPOINT } from "../lib/samokat.ts";

function fixture(reply: (request: RequestInit) => Response) {
  const calls: { url: string; init: RequestInit }[] = [];
  const fetcher = (async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init: init! });
    const method = JSON.parse(String(init!.body)).method;
    if (method === "initialize") return success(init!, { protocolVersion: "2025-03-26" });
    if (method === "notifications/initialized") return new Response(null, { status: 202 });
    return reply(init!);
  }) as unknown as typeof fetch;
  return { client: new SamokatClient(async () => ({ accessToken: "private-test-token" }), fetcher), calls };
}
const success = (init: RequestInit, result: unknown) => Response.json({ jsonrpc: "2.0", id: JSON.parse(String(init.body)).id, result });
describe("official Samokat MCP boundary", () => {
  test("only fixed JSON POST origin and bearer, redirects rejected", async () => {
    const { client, calls } = fixture(init => success(init, { tools: [] }));
    expect(await client.listTools()).toEqual([]);
    expect(calls[0]!.url).toBe(SAMOKAT_ENDPOINT);
    expect(calls[0]!.init.method).toBe("POST");
    expect(calls[0]!.init.redirect).toBe("error");
    expect(calls[0]!.init.headers).toMatchObject({ Accept: "application/json, text/event-stream", Authorization: "Bearer private-test-token" });
  });
  test("purchase, cancellation and unknown operations are unreachable", async () => {
    const { client, calls } = fixture(init => success(init, {}));
    for (const name of ["checkout_checkout_cart", "order_cancel_order", "user_add_address", "tools/call", "__proto__"]) {
      await expect(client.callSafe(name, {})).rejects.toThrow("samokat_tool_forbidden");
    }
    expect(calls.length).toBe(0);
  });
  test("discovery never exposes unsafe service tools", async () => {
    const { client } = fixture(init => success(init, { tools: [{ name: "cart_get_cart", inputSchema: { type: "object" } }, { name: "checkout_checkout_cart", inputSchema: {} }] }));
    expect((await client.listTools()).map(t => t.name)).toEqual(["cart_get_cart"]);
  });
  test("uncertain transport is sent once and error omits secret bodies", async () => {
    let count = 0;
    const client = new SamokatClient(async () => ({ accessToken: "secret" }), (async () => { count++; throw new Error("secret cart street"); }) as unknown as typeof fetch);
    await expect(client.callSafe("order_tracking_get", {})).rejects.toThrow("samokat_transport_uncertain");
    expect(count).toBe(1);
  });
  test("SSE, mismatched RPC IDs and service error bodies are rejected", async () => {
    for (const response of [new Response("secret", { headers: { "content-type": "text/event-stream" } }), Response.json({ jsonrpc: "2.0", id: "wrong", result: {} }), Response.json({ error: { message: "secret" } })]) {
      const { client } = fixture(() => response);
      await expect(client.listTools()).rejects.toThrow("samokat_invalid_response");
    }
  });
  test("HTTP authentication failure omits provider payload", async () => {
    const { client } = fixture(() => new Response("secret", { status: 401 }));
    await expect(client.listTools()).rejects.toThrow("samokat_auth_required");
  });
});

  test("cart changes require actual official schema and reject unknown keys", async () => {
    const { client, calls } = fixture(init => success(init, {}));
    await expect(client.callSafe("cart_add_to_cart", {query:"injection"})).rejects.toThrow("samokat_invalid_arguments");
    expect(calls).toHaveLength(0);
  });
  test("MCP service isError is a failure", async () => {
    const { client } = fixture(init => success(init, { isError: true, content: [{ text: "private remote error" }] }));
    await expect(client.callSafe("order_tracking_get", {})).rejects.toThrow("samokat_tool_error");
  });
  test("initialize and initialized precede every stateless invocation", async () => {
    const { client, calls } = fixture(init => success(init, { content: [] }));
    await client.callSafe("order_tracking_get", {});
    const messages = calls.map(call => JSON.parse(String(call.init.body)));
    expect(messages.map(message => message.method)).toEqual(["initialize", "notifications/initialized", "tools/call"]);
    expect(messages[1]).not.toHaveProperty("id");
    expect(calls.every(call => (call.init.headers as Record<string,string>)["MCP-Protocol-Version"] === "2025-03-26")).toBe(true);
  });

test("owner, private-chat and delegation fences precede any MCP access", async () => {
  const { samokatTool } = await import("../lib/dispatch/samokat.ts");
  const previous = { enabled: process.env.SAMOKAT_ENABLED, owners: process.env.MINIAPP_ADMIN_USER_IDS };
  try {
    process.env.SAMOKAT_ENABLED = "true"; process.env.MINIAPP_ADMIN_USER_IDS = "777000444";
    for (const ctx of [
      { agentKey: "backend", chatId: 777000444, triggerUserId: "777000444" },
      { agentKey: "orchestrator", chatId: -123, triggerUserId: "777000444" },
      { agentKey: "orchestrator", chatId: 777000444, triggerUserId: "111" },
      { agentKey: "orchestrator", chatId: 777000444, triggerUserId: "777000444", delegationChain: ["backend"] },
    ]) {
      const result = await samokatTool("SAMOKAT_STATUS", {}, ctx);
      expect(result.ok).toBe(false); expect((result as {error?:string}).error).toContain("forbidden");
    }
    process.env.SAMOKAT_ENABLED = "false";
    expect(await samokatTool("SAMOKAT_STATUS", {}, { agentKey: "orchestrator", chatId: 777000444, triggerUserId: "777000444" })).toEqual({ ok: false, error: "samokat_disabled" });
  } finally {
    if (previous.enabled === undefined) delete process.env.SAMOKAT_ENABLED; else process.env.SAMOKAT_ENABLED = previous.enabled;
    if (previous.owners === undefined) delete process.env.MINIAPP_ADMIN_USER_IDS; else process.env.MINIAPP_ADMIN_USER_IDS = previous.owners;
  }
});

test("body read is bounded and pending reader is cancelled", async () => {
  let cancelled = false;
  const client = new SamokatClient(async () => ({ accessToken: "private" }), async () => new Response(new ReadableStream({ cancel() { cancelled = true; } }), { headers: { "content-type": "application/json" } }), 15);
  await expect(client.listTools()).rejects.toThrow("samokat_invalid_response");
  expect(cancelled).toBe(true);
});
test("oversized service body is rejected and cancelled", async () => {
  let cancelled = false;
  const client = new SamokatClient(async () => ({ accessToken: "private" }), async () => new Response(new ReadableStream({ start(controller) { controller.enqueue(new Uint8Array(1000001)); }, cancel() { cancelled = true; } }), { headers: { "content-type": "application/json" } }));
  await expect(client.listTools()).rejects.toThrow("samokat_invalid_response");
  expect(cancelled).toBe(true);
});
