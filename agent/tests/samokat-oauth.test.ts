import { expect,test } from "bun:test";
import { mkdtemp,writeFile,readFile,stat,rename } from "node:fs/promises";
import { tmpdir,homedir } from "node:os";
import { join } from "node:path";
import { readSamokatToken,SAMOKAT_ENDPOINT } from "../lib/samokat.ts";

test("official OAuth refresh rotates once under mutex and atomically saves private wrapper",async()=>{
 const directory=await mkdtemp(join(tmpdir(),"samokat-oauth-test-"));
 const path=join(directory,"credentials.json");
 const originalPath=process.env.SAMOKAT_TOKEN_FILE, originalFetch=globalThis.fetch;
 try{
  await writeFile(path,JSON.stringify({samokat:{server_name:"samokat",server_url:SAMOKAT_ENDPOINT,issuer:"https://auth.samokat.ru",client_id:"https://chatgpt.com/oauth/codex/client.json",access_token:"old-test-only",expires_at:Date.now()-1,refresh_token:"old-refresh-test-only",scopes:["test"]}}),{mode:0o600});
  process.env.SAMOKAT_TOKEN_FILE=path;
  let count=0;
  globalThis.fetch=(async(url:any,init:any)=>{
   count++;expect(url).toBe("https://auth.samokat.ru/oauth2/token");expect(init.redirect).toBe("error");
   const body=new URLSearchParams(init.body);expect(body.get("grant_type")).toBe("refresh_token");expect(body.get("resource")).toBe(SAMOKAT_ENDPOINT);expect(body.get("client_id")).toBe("https://chatgpt.com/oauth/codex/client.json");
   return Response.json({access_token:"new-test-only",refresh_token:"new-refresh-test-only",expires_in:900,token_type:"Bearer"});
  }) as typeof fetch;
  const tokens=await Promise.all([readSamokatToken(),readSamokatToken()]);
  expect(tokens.map(token=>token.accessToken)).toEqual(["new-test-only","new-test-only"]);expect(count).toBe(1);
  const saved=JSON.parse(await readFile(path,"utf8"));expect(saved.samokat.refresh_token).toBe("new-refresh-test-only");expect(saved.samokat.expires_at).toBeGreaterThan(Date.now()+800000);expect(saved.samokat.scopes).toEqual(["test"]);expect((await stat(path)).mode&0o777).toBe(0o600);
 }finally{
  globalThis.fetch=originalFetch;if(originalPath===undefined)delete process.env.SAMOKAT_TOKEN_FILE;else process.env.SAMOKAT_TOKEN_FILE=originalPath;
  await rename(directory,join(homedir(),".Trash",directory.split("/").pop()!));
 }
});
