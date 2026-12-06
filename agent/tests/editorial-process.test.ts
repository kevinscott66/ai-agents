import{test,expect}from'bun:test';
import{mkdtemp,writeFile,readFile,rm}from'node:fs/promises';
import{join}from'node:path';import{tmpdir}from'node:os';
import{execFileSync}from'node:child_process';
import{collectEditorialReply}from'../lib/editorial-process.ts';
import{EDITORIAL_REQUEST_TIMEOUT_MS}from'../lib/codex-editorial.ts';

const alive=(pid:number)=>{
 try{process.kill(pid,0);const state=execFileSync('ps',['-o','stat=','-p',String(pid)],{encoding:'utf8'}).trim();return !!state&&!state.startsWith('Z');}catch{return false;}
};
test('production request limit remains four minutes',()=>expect(EDITORIAL_REQUEST_TIMEOUT_MS).toBe(240000));

for(const mode of ['timeout','launcher-exits','invalid-tool','invalid-json','oversized-stdout','oversized-stderr']){
 test('isolated launcher and native descendant both terminate: '+mode,async()=>{
  const dir=await mkdtemp(join(tmpdir(),'editorial-process-'));let pids:number[]=[];
  try{
   const path=join(dir,'pids.json'),script=join(dir,'launcher.js');
   await writeFile(script,`const{spawn}=require('node:child_process'),fs=require('node:fs');
const mode=process.argv[2],path=process.argv[3];
const worker=spawn(process.execPath,['-e','setInterval(()=>{},1000)'],{stdio:['ignore',1,2]});
fs.writeFileSync(path,JSON.stringify([process.pid,worker.pid]));
setTimeout(()=>{
 if(mode==='launcher-exits')process.exit(0);
 if(mode==='invalid-tool')console.log(JSON.stringify({type:'item.completed',item:{type:'command_execution',command:'never run'}}));
 if(mode==='invalid-json')console.log('not json');
 if(mode==='oversized-stdout')process.stdout.write('x'.repeat(4*1024*1024+1));
 if(mode==='oversized-stderr')process.stderr.write('x'.repeat(4*1024*1024+1));
},80);setInterval(()=>{},1000);`);
   const began=Date.now();
   const response=collectEditorialReply('node',[script,mode,path],'',{cwd:dir,env:{PATH:process.env.PATH},timeoutMs:1500,webDisabled:false});
   await expect(response).rejects.toThrow(mode==='invalid-tool'?'Unexpected editorial tool':mode==='invalid-json'?'JSON':mode.startsWith('oversized')?'Editorial output too large':'Editorial Codex timeout');
   expect(Date.now()-began).toBeLessThan(4500);
   pids=JSON.parse(await readFile(path,'utf8'));
   for(let i=0;i<30&&pids.some(alive);i++)await new Promise(r=>setTimeout(r,20));
   expect(pids.some(alive)).toBe(false);
  }finally{
   // Only fixture-owned PIDs, in case an assertion catches a regression.
   if(!pids.length)try{pids=JSON.parse(await readFile(join(dir,'pids.json'),'utf8'));}catch{}
   for(const pid of pids)if(alive(pid))try{process.kill(pid,'SIGKILL');}catch{}
   await rm(dir,{recursive:true,force:true});
  }
 },15000);
}
test('missing executable fails promptly without waiting for close/timeout',async()=>{
 await expect(collectEditorialReply('/nonexistent-delabs-codex',[],'',{cwd:tmpdir(),env:{},timeoutMs:1500,webDisabled:false})).rejects.toThrow();
});
