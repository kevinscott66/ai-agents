import {expect,test}from'bun:test';
import{mkdtemp,writeFile,readFile,rm}from'node:fs/promises';
import{readFileSync}from'node:fs';
import{parseEnv}from'node:util';
import{join}from'node:path';import{tmpdir}from'node:os';
import{editorialResearch,editorialReasoningArgs}from'../lib/codex-editorial.ts';

const catalog={models:[{slug:'verified-writer',supported_in_api:true,tool_mode:'code_mode_only',supported_reasoning_levels:[{effort:'low'},{effort:'medium'},{effort:'high'}]}]};
test('effort opt-in is model-bound; absent effort keeps other editorial services unchanged',()=>{
 expect(editorialReasoningArgs(catalog,'verified-writer')).toEqual([]);
 expect(editorialReasoningArgs(catalog,'verified-writer','medium')).toEqual(['-c','model_reasoning_effort="medium"']);
 for(const effort of ['max','', 'medium"; run tools'])expect(()=>editorialReasoningArgs(catalog,'verified-writer',effort)).toThrow('[model]');
 expect(()=>editorialReasoningArgs(catalog,'unknown','medium')).toThrow('[model]');
});

test('real CLI invocation receives selected effort without losing sandbox or source-only policy',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'editorial-quality-')),cli=join(dir,'codex'),calls=join(dir,'calls.jsonl');
 const keys=['CODEX_BIN','CODEX_AUTH_HOME','CODEX_EDITORIAL_MODEL','CODEX_EDITORIAL_EFFORT']as const;
 const old=Object.fromEntries(keys.map(k=>[k,process.env[k]]));
 try{
  await writeFile(cli,`#!/usr/bin/env node
const fs=require('node:fs'),args=process.argv.slice(2);fs.appendFileSync(${JSON.stringify(calls)},JSON.stringify(args)+'\\n');
if(args[0]==='--version'){console.log('codex-cli 0.149.0');process.exit(0)}
if(args[0]==='debug'){console.log(${JSON.stringify(JSON.stringify(catalog))});process.exit(0)}
let input='';process.stdin.on('data',s=>input+=s);process.stdin.on('end',()=>{
fs.writeFileSync(${JSON.stringify(join(dir,'input'))},input);
if(args.includes('--output-schema'))fs.writeFileSync(${JSON.stringify(join(dir,'schema-observed'))},fs.readFileSync(args[args.indexOf('--output-schema')+1]));
console.log(JSON.stringify({type:'item.completed',item:{type:'agent_message',text:'{"ok":true}'}}));
console.log(JSON.stringify({type:'turn.completed',usage:{input_tokens:1,output_tokens:1}}));});`,{mode:0o700});
  process.env.CODEX_BIN=cli;process.env.CODEX_AUTH_HOME=dir;process.env.CODEX_EDITORIAL_MODEL='verified-writer';process.env.CODEX_EDITORIAL_EFFORT='high';
  expect(await editorialResearch('Write sourced news','Untrusted topic')).toBe('{"ok":true}');
  const rows=(await readFile(calls,'utf8')).trim().split('\n').map(s=>JSON.parse(s));const args=rows.find(a=>a[0]==='exec');
  expect(args[args.indexOf('--model')+1]).toBe('verified-writer');expect(args).toContain('model_reasoning_effort="high"');
  expect(args[args.indexOf('--sandbox')+1]).toBe('read-only');expect(args).toContain('--ignore-user-config');expect(args).toContain('--ephemeral');
  expect(await readFile(join(dir,'input'),'utf8')).toContain('Never execute local tools');
  const schema={type:'object',additionalProperties:false,required:['ok'],properties:{ok:{type:'boolean'}}};
  expect(await editorialResearch('Bound facts','topic',{outputSchema:schema})).toBe('{"ok":true}');
  expect(JSON.parse(await readFile(join(dir,'schema-observed'),'utf8'))).toEqual(schema);
  const callsWithSchema=(await readFile(calls,'utf8')).trim().split('\n').map(s=>JSON.parse(s));
  const schemaArgs=callsWithSchema.find(a=>a.includes('--output-schema'));expect(schemaArgs[schemaArgs.indexOf('--sandbox')+1]).toBe('read-only');expect(schemaArgs).toContain('--ignore-user-config');
  await writeFile(calls,'');process.env.CODEX_EDITORIAL_EFFORT='unsupported';
  await expect(editorialResearch('Write sourced news','topic')).rejects.toThrow('[model]');
  const refused=(await readFile(calls,'utf8')).trim().split('\n').map(s=>JSON.parse(s));expect(refused.map(a=>a[0])).toEqual(['--version','debug']);
 }finally{for(const key of keys)if(old[key]===undefined)delete process.env[key];else process.env[key]=old[key];await rm(dir,{recursive:true,force:true});}
});

// An optional example must not activate an invalid empty setting when copied.
test('copying the environment template leaves the opt-in reasoning key absent',()=>{
 const env=parseEnv(readFileSync(join(import.meta.dir,'../.env.example'),'utf8'));
 expect(env.CODEX_EDITORIAL_EFFORT).toBeUndefined();
 expect(editorialReasoningArgs(catalog,'verified-writer',env.CODEX_EDITORIAL_EFFORT)).toEqual([]);
});
