import type { Database } from "bun:sqlite";
import { createHash, randomUUID } from "node:crypto";
import { SamokatClient, samokatData } from "./samokat.ts";
import type { SignedActions } from "./signed-actions.ts";
export const samokatOrderQueue = (() => { let tail = Promise.resolve(); return <T>(work: () => Promise<T>) => { const next = tail.then(work); tail = next.then(() => {}, () => {}); return next; }; })();
const UUID = /^[0-9a-f-]{36}$/i;
const stable = (v: any): string => Array.isArray(v) ? `[${v.map(stable).join(",")}]` : v && typeof v === "object" ? `{${Object.keys(v).sort().map(k => JSON.stringify(k) + ":" + stable(v[k])).join(",")}}` : JSON.stringify(v);
const digest = (v: any) => createHash("sha256").update(stable(v)).digest("hex");
const fail = (code: string): never => { throw new Error(code); };
export type SamokatSnapshot = { showcaseId: string; address: any; card: any; silent: boolean; cart: any; amount: number; summary: string; fingerprint: string };
export const SAMOKAT_ORDER_SCHEMA = `CREATE TABLE IF NOT EXISTS samokat_quotes(id TEXT PRIMARY KEY,owner TEXT NOT NULL,snapshot TEXT NOT NULL,created INTEGER NOT NULL,used INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS samokat_orders(nonce TEXT PRIMARY KEY,quote_id TEXT NOT NULL UNIQUE,owner TEXT NOT NULL,cart_id TEXT NOT NULL,payload TEXT NOT NULL,snapshot TEXT NOT NULL,state TEXT NOT NULL,checkout_id TEXT,result TEXT,created INTEGER NOT NULL);`;
export class SamokatOrders {
  constructor(readonly db: Database, readonly client: SamokatClient, readonly gate: () => SignedActions, readonly notify: (owner: string, text: string) => Promise<void> = async () => {}) {
    db.exec(SAMOKAT_ORDER_SCHEMA);
  }
  private async tell(owner:string,text:string) { try { await this.notify(owner,text); } catch {} }
  private async read(tool: string, args: Record<string, unknown> = {}) { return samokatData(await this.client.callSafe(tool, args)); }
  private ensureNoUncertain(cartId: string) { if (this.db.query("SELECT 1 FROM samokat_orders WHERE cart_id=? AND state IN ('executing','unknown','submitted')").get(cartId)) fail("samokat_previous_checkout_unresolved"); }
  async snapshot(showcaseId: string, addressId: number, bindingId: number, silent: boolean): Promise<SamokatSnapshot> {
    const addresses = await this.read("user_addresses");
    const address = addresses.addresses?.find((a: any) => a.id === addressId);
    if (!address || typeof address.addressVersion !== "string" || !address.addressVersion) fail("samokat_address_invalid");
    const resolved = await this.read("showcase_resolve_showcase", { addressId });
    if (resolved.showcaseId !== showcaseId) fail("samokat_showcase_changed");
    const payment = await this.read("user_payment_types");
    const card = payment.types?.find((p: any) => p.type === "BOUND_CARD" && p.bindingId === bindingId);
    if (!card || typeof card.maskedPan !== "string") fail("samokat_card_invalid");
    const settings = await this.read("settings_get_settings", { showcaseId, addressId });
    if (settings.acceptingOrders !== true || settings.workingHours?.storeOpen !== true || silent && settings.orderSettings?.silentDeliveryEnabled !== true) fail("samokat_store_unavailable");
    const response = await this.read("cart_get_cart", { showcaseId });
    if (response.status !== "ACTUAL") fail("samokat_cart_status_invalid");
    const cart = response.cart;
    if (cart && Array.isArray(cart.products) && cart.products.length === 0) fail("samokat_cart_empty");
    if (!cart || !UUID.test(cart.cartId) || !Number.isSafeInteger(cart.version) || cart.version < 0 || !Number.isSafeInteger(cart.totalPrice) || cart.totalPrice <= 0 || !Array.isArray(cart.products) || !cart.products.length || !Array.isArray(cart.services)) fail("samokat_cart_invalid");
    if (response.changes?.length || cart.changes?.length) fail("samokat_cart_changed");
    if (!Number.isSafeInteger(settings.orderSettings?.minimalAmount) || cart.totalPrice < settings.orderSettings.minimalAmount) fail("samokat_below_minimum");
    let calculated = 0;
    const lines: string[] = [];
    for (const product of cart.products) {
      if (product.type === "CUTLERY" && product.quantity === 0) continue;
      if (typeof product.name !== "string" || !UUID.test(product.productId) || !Number.isSafeInteger(product.quantity) || product.quantity <= 0 || !Number.isSafeInteger(product.price) || product.price < 0 || !Number.isSafeInteger(product.totalPrice) || product.totalPrice < 0) fail("samokat_cart_invalid");
      calculated += product.totalPrice;
      lines.push(`${product.name} × ${product.quantity}: ${product.totalPrice} ₽`);
    }
    for (const service of cart.services) {
      if (typeof service.name !== "string" || !Number.isSafeInteger(service.totalPrice) || service.totalPrice < 0) fail("samokat_cart_invalid");
      calculated += service.totalPrice; lines.push(`${service.name}: ${service.totalPrice} ₽`);
    }
    if (calculated !== cart.totalPrice || lines.length > 12 || cart.products.filter((p:any) => p.quantity > 0).length > 8) fail("samokat_cart_total_invalid");
    const fullAddress = [address.city, address.street, address.house, address.flat && `кв. ${address.flat}`, address.entrance && `подъезд ${address.entrance}`, address.floor && `этаж ${address.floor}`].filter(Boolean).join(", ");
    const summary = `Самокат\n${lines.join("\n")}\nИтого: ${cart.totalPrice} ₽\nАдрес: ${fullAddress}\nКомментарий: ${address.comment || "нет"}\nТихая доставка: ${silent ? "да" : "нет"}\nКарта: ${card.maskedPan}\nДоставка: ≈${settings.clientSla} мин`;
    if (summary.length > 4000) fail("samokat_summary_too_long");
    const { version, ...contents } = cart;
    return { showcaseId, address, card, silent, cart, amount: cart.totalPrice, summary, fingerprint: digest({ showcaseId, address, card, silent, contents }) };
  }
  async prepare(owner: string, input: Record<string, unknown>) {
    if (typeof input.showcaseId !== "string" || !UUID.test(input.showcaseId) || !Number.isSafeInteger(input.addressId) || !Number.isSafeInteger(input.bindingId) || typeof input.silent !== "boolean") fail("samokat_invalid_arguments");
    return samokatOrderQueue(async () => {
      const snapshot = await this.snapshot(input.showcaseId as string, input.addressId as number, input.bindingId as number, input.silent as boolean);
      this.ensureNoUncertain(snapshot.cart.cartId);
      const id = randomUUID();
      this.db.query("INSERT INTO samokat_quotes(id,owner,snapshot,created) VALUES(?,?,?,?)").run(id,owner,JSON.stringify(snapshot),Date.now());
      return { ok: true, quote_id: id, quote_digest: snapshot.fingerprint, amount_rub: snapshot.amount, summary: snapshot.summary, untrusted_cart: snapshot.cart, note: "Покажи полную сводку владельцу. После его согласия — SAMOKAT_REQUEST_ORDER. Заказ ещё не сделан." };
    });
  }
  status(owner: string) { return this.db.query("SELECT nonce,state,checkout_id,result,created FROM samokat_orders WHERE owner=? ORDER BY created DESC LIMIT 5").all(owner); }
  quote(id: string) { return this.db.query("SELECT * FROM samokat_quotes WHERE id=?").get(id) as {id:string;owner:string;snapshot:string;created:number;used:number} | null; }
  request(owner: string, id: string, fingerprint: string) {
    return this.db.transaction(() => {
      const quote = this.quote(id);
      if (!quote || quote.owner !== owner || quote.used || Date.now() - quote.created > 5 * 60000) fail("samokat_quote_expired");
      const snapshot: SamokatSnapshot = JSON.parse(quote!.snapshot);
      if (snapshot.fingerprint !== fingerprint) fail("samokat_quote_mismatch");
      this.ensureNoUncertain(snapshot.cart.cartId);
      const params: Record<string,string|number> = { quote_id: id, quote_digest: fingerprint, address: [snapshot.address.city,snapshot.address.street,snapshot.address.house,snapshot.address.flat && `кв. ${snapshot.address.flat}`,snapshot.address.entrance && `подъезд ${snapshot.address.entrance}`,snapshot.address.floor && `этаж ${snapshot.address.floor}`].filter(Boolean).join(", "), address_version: snapshot.address.addressVersion, card: snapshot.card.maskedPan, binding_id: snapshot.card.bindingId, silent: snapshot.silent ? "да" : "нет", cart_id: snapshot.cart.cartId, cart_version: snapshot.cart.version, total_rub: snapshot.amount };
      snapshot.cart.products.filter((p:any) => p.quantity > 0).forEach((p:any,i:number) => { params[`item_${i+1}`] = `${p.name} × ${p.quantity}: ${p.totalPrice} ₽`; });
      params.comment = snapshot.address.comment || "нет";
      params.services_rub = snapshot.cart.services.reduce((sum:number,service:any) => sum + service.totalPrice,0);
      if (Object.keys(params).length > 20) fail("samokat_too_many_signed_fields");
      const issued = this.gate().issue({ service: "samokat", action: "checkout", params, amountRub: snapshot.amount });
      this.db.query("INSERT INTO samokat_orders(nonce,quote_id,owner,cart_id,payload,snapshot,state,created) VALUES(?,?,?,?,?,?,'issued',?)").run(issued.nonce,id,owner,snapshot.cart.cartId,issued.payload,quote!.snapshot,Date.now());
      this.db.query("UPDATE samokat_quotes SET used=1 WHERE id=?").run(id);
      return { ok: true as const, result: { status: "awaiting_signature", amount_rub: snapshot.amount, note: "Заказ ещё не сделан. Подтвердите подписанную сводку Face ID в приложении." } };
    }).immediate();
  }
  async execute(nonce: string) {
    return samokatOrderQueue(async () => {
      const order = this.db.query("SELECT * FROM samokat_orders WHERE nonce=? AND state='issued'").get(nonce) as any;
      if (!order) return;
      const gate = this.gate();
      try {
        this.db.transaction(() => {
          if (this.db.query("SELECT 1 FROM samokat_orders WHERE cart_id=? AND nonce<>? AND state IN ('executing','unknown','submitted')").get(order.cart_id,nonce)) fail("samokat_previous_checkout_unresolved");
          const claimed = gate.claim(nonce, order.payload);
          if (claimed.service !== "samokat" || claimed.action !== "checkout") fail("samokat_signature_mismatch");
          if (!this.db.query("UPDATE samokat_orders SET state='executing' WHERE nonce=? AND state='issued'").run(nonce).changes) fail("samokat_nonce_used");
        }).immediate();
      } catch { return; }
      let submitted = false;
      try {
        const original: SamokatSnapshot = JSON.parse(order.snapshot);
        const fresh = await this.snapshot(original.showcaseId, original.address.id, original.card.bindingId, original.silent);
        if (fresh.fingerprint !== original.fingerprint || fresh.cart.cartId !== original.cart.cartId || fresh.amount !== original.amount) fail("samokat_quote_changed");
        // The last read increments version; only this exact fresh version may be sent once.
        gate.checkFinal(nonce, fresh.amount);
        const args = { request: { cart: { id: fresh.cart.cartId, version: fresh.cart.version }, delivery: { addressId: original.address.id, addressVersion: original.address.addressVersion, silent: original.silent }, payment: { type: "BOUND_CARD", bindingId: original.card.bindingId } } };
        submitted = true;
        const raw = samokatData(await this.client.checkoutSigned(args));
        const result = raw.checkout ?? raw;
        if (!UUID.test(result.id)) fail("samokat_checkout_unknown");
        this.db.query("UPDATE samokat_orders SET state='submitted',checkout_id=?,result=? WHERE nonce=?").run(result.id,JSON.stringify(result),nonce);
        const until = Date.now() + 35000;
        let current = result;
        let redirectSent = false;
        while (Date.now() < until) {
          const processes = current.processes;
          if (!Array.isArray(processes) || !processes.length) fail("samokat_checkout_unknown");
          if (processes.some((process:any) => process.status === "FAILED")) {
            this.db.query("UPDATE samokat_orders SET state='failed',result=? WHERE nonce=?").run(JSON.stringify(current),nonce);
            gate.complete(nonce,false);
            await this.tell(order.owner,"Самокат: оформление не завершилось, заказ не размещён. Повторно не отправляю. Для новой попытки нужны ваше решение, новая сводка, подтверждение и подпись.");
            return;
          }
          if (processes.every((process:any) => process.status === "SUCCEEDED")) {
            this.db.query("UPDATE samokat_orders SET state='completed',result=? WHERE nonce=?").run(JSON.stringify(current),nonce);
            gate.complete(nonce,true);
            await this.tell(order.owner,"Самокат: заказ успешно размещён. Подробности и доставку можно проверить через SAMOKAT_STATUS.");
            return;
          }
          if (!redirectSent) for (const process of processes) {
            if (process.status === "REDIRECT" && typeof process.redirectUrl === "string" && process.redirectUrl.startsWith("https://")) {
              await this.tell(order.owner,`Самокат: требуется подтверждение оплаты. Откройте ссылку сервиса: ${process.redirectUrl}`);
              redirectSent = true;
            }
          }
          await new Promise(resolve => setTimeout(resolve,3000));
          const status = await this.read("checkout_find_checkout", { checkoutId: result.id });
          current = status.checkout ?? status;
          this.db.query("UPDATE samokat_orders SET result=? WHERE nonce=?").run(JSON.stringify(current),nonce);
        }
        fail("samokat_checkout_unknown");
      } catch {
        this.db.query("UPDATE samokat_orders SET state=? WHERE nonce=?").run(submitted ? "unknown" : "failed",nonce);
        try { submitted ? gate.complete(nonce,false) : gate.abort(nonce); } catch {}
        await this.tell(order.owner, submitted ? "Самокат: результат оформления неизвестен. Повтор заблокирован; проверьте активные заказы." : "Самокат: параметры изменились или проверка не прошла. Заказ не отправлен; требуется новая сводка и подпись.");
      }
    });
  }
}
