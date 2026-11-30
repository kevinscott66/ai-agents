import schemas from "./samokat-schemas.json";
/** Official MCP transport. Credentials and service bodies never enter errors/logs. */
import { open, rename, unlink } from "node:fs/promises";
import { constants } from "node:fs";
import { randomUUID } from "node:crypto";
export const SAMOKAT_ENDPOINT = "https://ai.samokat.ru/mcp";
export const SAMOKAT_READ_TOOLS = ["showcase_search_products", "showcase_get_product", "showcase_get_products", "showcase_get_category", "showcase_resolve_showcase", "user_addresses", "user_search_addresses", "user_address_cities", "user_payment_types", "cart_get_cart", "settings_get_settings", "checkout_find_checkout", "order_find_order", "order_tracking_get"] as const;
export const SAMOKAT_CART_TOOLS = ["cart_add_to_cart", "cart_remove_from_cart", "cart_clear_cart", "user_select_address"] as const;
const SAFE = new Set<string>([...SAMOKAT_READ_TOOLS, ...SAMOKAT_CART_TOOLS]);
export type SamokatToken = { accessToken: string };
let refreshQueue: Promise<unknown> = Promise.resolve();
export function readSamokatToken(): Promise<SamokatToken> {
  const run = refreshQueue.then(loadOfficialToken);
  refreshQueue = run.catch(() => {});
  return run;
}
async function loadOfficialToken(): Promise<SamokatToken> {
  try {
    const path = process.env.SAMOKAT_TOKEN_FILE;
    if (!path) throw new Error();
    const file = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW);
    let wrapper: Record<string, any>;
    try {
      const info = await file.stat();
      if (!info.isFile() || info.uid !== process.getuid?.() || (info.mode & 0o077) !== 0 || info.size > 1000000) throw new Error();
      wrapper = JSON.parse(await file.readFile("utf8"));
    } finally { await file.close(); }
    const entries = Object.values(wrapper).filter(entry => entry?.server_name === "samokat" && entry.server_url === SAMOKAT_ENDPOINT && entry.issuer === "https://auth.samokat.ru" && entry.client_id === "https://chatgpt.com/oauth/codex/client.json");
    if (entries.length !== 1) throw new Error();
    const entry = entries[0];
    const expires = entry.expires_at > 1e12 ? entry.expires_at : entry.expires_at * 1000;
    if (!Number.isFinite(expires)) throw new Error();
    if (expires <= Date.now() + 60000) {
      if (typeof entry.refresh_token !== "string" || !entry.refresh_token) throw new Error();
      const response = await fetch("https://auth.samokat.ru/oauth2/token", { method: "POST", redirect: "error", signal: AbortSignal.timeout(15000), headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" }, body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: entry.refresh_token, client_id: "https://chatgpt.com/oauth/codex/client.json", resource: SAMOKAT_ENDPOINT }) });
      if (!response.ok) { await response.body?.cancel(); throw new Error(); }
      const refreshed = await response.json() as Record<string, any>;
      if (typeof refreshed.access_token !== "string" || !Number.isFinite(refreshed.expires_in) || refreshed.expires_in <= 0 || refreshed.token_type?.toLowerCase() !== "bearer") throw new Error();
      entry.access_token = refreshed.access_token;
      if (typeof refreshed.refresh_token === "string") entry.refresh_token = refreshed.refresh_token;
      entry.expires_at = Math.floor((Date.now() + refreshed.expires_in * 1000) / (entry.expires_at > 1e12 ? 1 : 1000));
      const temporary = path + ".refresh-" + randomUUID();
      try {
        const output = await open(temporary, "wx", 0o600);
        try { await output.writeFile(JSON.stringify(wrapper)); await output.sync(); } finally { await output.close(); }
        await rename(temporary, path);
      } catch { await unlink(temporary).catch(() => {}); throw new Error(); }
    }
    if (typeof entry.access_token !== "string" || !/^[\x21-\x7e]{1,16000}$/.test(entry.access_token)) throw new Error();
    return { accessToken: entry.access_token };
  } catch { throw new Error("samokat_auth_required"); }
}
type SamokatFetch = (url: string, init: RequestInit) => Promise<Response>;
export class SamokatClient {
  constructor(private token: () => Promise<SamokatToken> = readSamokatToken, private request: SamokatFetch = fetch, private timeoutMs = 20000) {}
  private async rpc(method: "initialize" | "notifications/initialized" | "tools/list" | "tools/call", params: Record<string, unknown>): Promise<Record<string, unknown>> {
    const { accessToken } = await this.token(); const id = randomUUID();
    let response: Response;
    try {
      response = await this.request(SAMOKAT_ENDPOINT, { method: "POST", redirect: "error", signal: AbortSignal.timeout(this.timeoutMs), headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json", Accept: "application/json, text/event-stream", "MCP-Protocol-Version": "2025-03-26" }, body: JSON.stringify({ jsonrpc: "2.0", ...(method === "notifications/initialized" ? {} : { id }), method, params }) });
    } catch { throw new Error("samokat_transport_uncertain"); }
    if (response.status === 401 || response.status === 403) { await response.body?.cancel(); throw new Error("samokat_auth_required"); }
    if (!response.ok) { await response.body?.cancel(); throw new Error("samokat_remote_error"); }
    if (method === "notifications/initialized") { await response.body?.cancel(); return {}; }
    if (!(response.headers.get("content-type") ?? "").toLowerCase().includes("application/json")) { await response.body?.cancel(); throw new Error("samokat_invalid_response"); }
    const reader = response.body?.getReader(); if (!reader) throw new Error("samokat_invalid_response");
    const chunks: Uint8Array[] = []; let size = 0;
    try {
      const deadline = Date.now() + this.timeoutMs;
      for (;;) { let timer: ReturnType<typeof setTimeout> | undefined;
        const next = await Promise.race([reader.read(), new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error()), Math.max(1, deadline - Date.now())); })]).finally(() => clearTimeout(timer)); if (next.done) break; size += next.value.length; if (size > 1000000) throw new Error(); chunks.push(next.value); }
      const raw = JSON.parse(Buffer.concat(chunks).toString("utf8"));
      if (raw.jsonrpc !== "2.0" || raw.id !== id || raw.error || !raw.result || typeof raw.result !== "object" || Array.isArray(raw.result)) throw new Error();
      return raw.result;
    } catch { throw new Error("samokat_invalid_response"); }
    finally { await reader.cancel().catch(() => {}); }
  }
  private async initialize() {
    const result = await this.rpc("initialize", { protocolVersion: "2025-03-26", capabilities: {}, clientInfo: { name: "agent-samokat", version: "0.1.0" } });
    if (result.protocolVersion !== "2025-03-26") throw new Error("samokat_protocol_unsupported");
    await this.rpc("notifications/initialized", {});
  }
  async listTools() {
    await this.initialize();
    const result = await this.rpc("tools/list", {});
    if (!Array.isArray(result.tools)) throw new Error("samokat_invalid_response");
    return result.tools.filter(tool => tool && typeof tool === "object" && typeof tool.name === "string" && SAFE.has(tool.name) && tool.inputSchema && typeof tool.inputSchema === "object");
  }
  async checkoutSigned(args: Record<string, unknown>) {
    validateSamokatArgs("checkout_checkout_cart", args);
    await this.initialize();
    const result = await this.rpc("tools/call", { name: "checkout_checkout_cart", arguments: args });
    if (result.isError === true) throw new Error("samokat_tool_error");
    return result;
  }
  async callSafe(name: string, args: Record<string, unknown>) {
    if (!SAFE.has(name)) throw new Error("samokat_tool_forbidden");
    if (!args || typeof args !== "object" || Array.isArray(args) || JSON.stringify(args).length > 32000) throw new Error("samokat_invalid_arguments");
    validateSamokatArgs(name, args);
    await this.initialize();
    const result = await this.rpc("tools/call", { name, arguments: args });
    if (result.isError === true) throw new Error("samokat_tool_error");
    return result;
  }
}

export function validateSamokatArgs(name: string, args: unknown): void {
  const schema = (schemas as Record<string, any>)[name];
  if (!schema || !matchesSchema(schema, args)) throw new Error("samokat_invalid_arguments");
  const input = args as Record<string, unknown>;
  if (typeof input.query === "string" && input.query.length > 200) throw new Error("samokat_invalid_arguments");
  if (name === "showcase_resolve_showcase" && Number(input.addressId !== undefined) + Number(input.gisAddressId !== undefined) !== 1) throw new Error("samokat_invalid_arguments");
  if (input.quantity !== undefined && (!Number.isSafeInteger(input.quantity) || Number(input.quantity) <= 0 || Number(input.quantity) > 100)) throw new Error("samokat_invalid_arguments");
}
function matchesSchema(schema: any, value: any): boolean {
  if (schema.const !== undefined && value !== schema.const) return false;
  if (schema.anyOf && !schema.anyOf.some((part: any) => matchesSchema(part, value))) return false;
  if (schema.allOf) {
    const merged = { type: "object", properties: Object.assign({}, ...schema.allOf.map((part: any) => part.properties ?? {})), required: schema.allOf.flatMap((part: any) => part.required ?? []) };
    if (!matchesSchema(merged, value)) return false;
  }
  if (schema.type === "object") {
    if (!value || typeof value !== "object" || Array.isArray(value)) return false;
    if ((schema.required ?? []).some((key: string) => !Object.hasOwn(value, key))) return false;
    if (Object.keys(value).some(key => !Object.hasOwn(schema.properties ?? {}, key))) return false;
    if (Object.entries(schema.properties ?? {}).some(([key, sub]) => Object.hasOwn(value, key) && !matchesSchema(sub, value[key]))) return false;
  }
  if (schema.type === "array" && (!Array.isArray(value) || value.length < 1 || value.length > 100 || value.some((item: unknown) => !matchesSchema(schema.items, item)))) return false;
  if (schema.type === "string" && (typeof value !== "string" || value.length < 1 || value.length > 1000)) return false;
  if (schema.format === "uuid" && (typeof value !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value))) return false;
  if (schema.type === "integer" && (!Number.isSafeInteger(value) || value < 0 || schema.format === "int32" && value > 2147483647)) return false;
  if (schema.type === "boolean" && typeof value !== "boolean") return false;
  return true;
}
export function samokatData(result: Record<string, unknown>): any {
  if (result.structuredContent) return result.structuredContent;
  const blocks = result.content;
  if (!Array.isArray(blocks)) throw new Error("samokat_invalid_response");
  const text = blocks.filter(block => block?.type === "text").map(block => block.text).join("");
  try { return JSON.parse(text); } catch { throw new Error("samokat_invalid_response"); }
}
