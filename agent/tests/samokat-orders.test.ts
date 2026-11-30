import { describe,expect,test } from "bun:test";
import { Database } from "bun:sqlite";
import { SamokatOrders } from "../lib/samokat-orders.ts";
import { SamokatClient } from "../lib/samokat.ts";
import { SignedActions } from "../lib/signed-actions.ts";
import { approvalCategories } from "../lib/approval-policy.ts";
const SHOW="11111111-1111-4111-8111-111111111111", CART="22222222-2222-4222-8222-222222222222", PRODUCT="33333333-3333-4333-8333-333333333333", CHECK="44444444-4444-4444-8444-444444444444";
async function fixture() {
  const db = new Database(":memory:");
  const gate = new SignedActions(db,{maxRub:1000,dailyMax:5,deviationPct:15});
  const pair=await crypto.subtle.generateKey({name:"ECDSA",namedCurve:"P-256"},false,["sign","verify"]);
  const spki=Buffer.from(await crypto.subtle.exportKey("spki",pair.publicKey)).toString("base64");
  const key=await gate.registerKey("test",spki); gate.activateKey(key.keyId,key.code);
  let version=1, checkoutCalls=0, uncertain=false, altered=false, mixed=false;
  const read=async(name:string,args:any)=>{
    const result = name === "user_addresses" ? {addresses:[{id:42,city:"Тест",street:"Улица",house:"1",flat:"2",comment:altered?"changed":"test",addressVersion:altered?"v2":"v1"}]} : name === "showcase_resolve_showcase" ? {showcaseId:SHOW} : name === "user_payment_types" ? {types:[{type:"BOUND_CARD",bindingId:7,maskedPan:"**** 0000",isDefault:true}]} : name === "settings_get_settings" ? {acceptingOrders:true,workingHours:{storeOpen:true},orderSettings:{minimalAmount:100,silentDeliveryEnabled:true},clientSla:15} : name === "cart_get_cart" ? {status:"ACTUAL",cart:{cartId:CART,version:version++,totalPrice:300,products:[{productId:PRODUCT,name:"Товар",quantity:2,price:150,totalPrice:300}],services:[]}} : {};
    return {structuredContent:result};
  };
  const client={callSafe:read,checkoutSigned:async(args:any)=>{checkoutCalls++; expect(args.request.cart.version).toBe(version-1); if(uncertain)throw new Error("disconnected"); return {structuredContent:{id:CHECK,processes:mixed ? [{id:CHECK,status:"SUCCEEDED"},{id:CHECK,status:"FAILED"}] : [{id:CHECK,status:"SUCCEEDED"}]}};}} as unknown as SamokatClient;
  const orders=new SamokatOrders(db,client,()=>gate);
  const prepare=()=>orders.prepare("owner",{showcaseId:SHOW,addressId:42,bindingId:7,silent:false});
  async function sign(nonce:string) { const row=db.query("SELECT payload FROM signed_actions WHERE nonce=?").get(nonce) as any; const signature=Buffer.from(await crypto.subtle.sign({name:"ECDSA",hash:"SHA-256"},pair.privateKey,new TextEncoder().encode(row.payload))).toString("base64"); await gate.approve(nonce,signature); }
  function nonce() { return (db.query("SELECT nonce FROM samokat_orders ORDER BY created DESC LIMIT 1").get() as any).nonce; }
  return {db,orders,prepare,sign,nonce,count:()=>checkoutCalls,uncertain:()=>uncertain=true,alter:()=>altered=true,mixed:()=>mixed=true};
}
describe("Samokat signed immutable orders",()=>{
 test("money approval category is mandatory",()=>expect(approvalCategories("SAMOKAT_REQUEST_ORDER",{})).toEqual(["money"]));
 test("no signature means no checkout; approved nonce executes exactly once despite version-changing reads",async()=>{
  const f=await fixture(); try{ const quote=await f.prepare(); f.orders.request("owner",quote.quote_id,quote.quote_digest); const nonce=f.nonce(); await f.orders.execute(nonce); expect(f.count()).toBe(0); await f.sign(nonce); await Promise.all([f.orders.execute(nonce),f.orders.execute(nonce)]); expect(f.count()).toBe(1); expect((f.db.query("SELECT state FROM samokat_orders").get() as any).state).toBe("completed"); } finally{f.db.close();}
 });
 test("address/comment change after signing aborts before checkout",async()=>{
  const f=await fixture();try{const q=await f.prepare();f.orders.request("owner",q.quote_id,q.quote_digest);const n=f.nonce();await f.sign(n);f.alter();await f.orders.execute(n);expect(f.count()).toBe(0);expect((f.db.query("SELECT state FROM samokat_orders").get() as any).state).toBe("failed");}finally{f.db.close();}
 });
 test("uncertain purchase is durably blocked across executor reconstruction and new quote",async()=>{
  const f=await fixture();try{const q=await f.prepare();f.orders.request("owner",q.quote_id,q.quote_digest);const n=f.nonce();await f.sign(n);f.uncertain();await f.orders.execute(n);await new SamokatOrders(f.db,f.orders.client,f.orders.gate).execute(n);expect(f.count()).toBe(1);expect((f.db.query("SELECT state FROM samokat_orders").get() as any).state).toBe("unknown");await expect(f.prepare()).rejects.toThrow("samokat_previous_checkout_unresolved");}finally{f.db.close();}
 });
 test("quote belongs to owner and is consumed once",async()=>{
  const f=await fixture();try{const q=await f.prepare();expect(()=>f.orders.request("other",q.quote_id,q.quote_digest)).toThrow();f.orders.request("owner",q.quote_id,q.quote_digest);expect(()=>f.orders.request("owner",q.quote_id,q.quote_digest)).toThrow();}finally{f.db.close();}
 });
});

test("any failed process is terminal per provider contract, never auto replays",async()=>{
 const f=await fixture();try{const q=await f.prepare();f.orders.request("owner",q.quote_id,q.quote_digest);const n=f.nonce();await f.sign(n);f.mixed();await f.orders.execute(n);expect(f.count()).toBe(1);expect((f.db.query("SELECT state FROM samokat_orders").get() as any).state).toBe("failed");await f.orders.execute(n);expect(f.count()).toBe(1);expect((await f.prepare()).ok).toBe(true);}finally{f.db.close();}
});
