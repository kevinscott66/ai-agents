/** One isolated request owns its launcher and descendants, including their pipes. */
import {spawn} from 'node:child_process';
import {EditorialCodexEvents} from './editorial-codex-events.ts';

export function collectEditorialReply(binary:string,args:string[],input:string,options:{
 cwd:string;env:NodeJS.ProcessEnv;timeoutMs:number;webDisabled:boolean;
}):Promise<string>{
 return new Promise((resolve,reject)=>{
  const grouped=process.platform!=='win32';
  const child=spawn(binary,args,{cwd:options.cwd,env:options.env,detached:grouped,stdio:['pipe','pipe','pipe']});
  let pending='',size=0,stderr='',settled=false;
  const events=new EditorialCodexEvents();
  const terminate=()=>{
   // The Node CLI launches the native binary; killing only its PID leaves that
   // binary holding stdout/stderr open and prevents the close event forever.
   try{if(grouped&&child.pid)process.kill(-child.pid,'SIGKILL');else child.kill('SIGKILL');}
   catch{try{child.kill('SIGKILL');}catch{/* Already gone; never signal a shared group. */}}
  };
  const fail=(error:Error)=>{
   if(settled)return;settled=true;clearTimeout(timer);terminate();
   child.stdin.destroy();child.stdout.destroy();child.stderr.destroy();reject(error);
  };
  const timer=setTimeout(()=>fail(new Error('Editorial Codex timeout')),options.timeoutMs);
  const parse=(line:string)=>{
   if(settled||!line.trim())return;
   try{
    const event=JSON.parse(line);
    if(options.webDisabled&&event?.item?.type==='web_search')throw new Error('Web search is disabled for this inference');
    events.accept(event);
   }catch(error){fail(error instanceof Error?error:new Error('Invalid Codex event'));}
  };
  child.stdout.setEncoding('utf8');child.stdout.on('data',(s:string)=>{
   if(settled)return;size+=Buffer.byteLength(s);
   if(size>4*1024*1024){fail(new Error('Editorial output too large'));return;}
   pending+=s;const lines=pending.split('\n');pending=lines.pop()!;lines.forEach(parse);
  });
  child.stderr.on('data',s=>{
   if(settled)return;size+=s.length;stderr=(stderr+s.toString()).slice(-16384);
   if(size>4*1024*1024)fail(new Error('Editorial output too large'));
  });
  child.stdin.on('error',()=>{});child.on('error',fail);
  child.on('close',code=>{
   if(settled)return;parse(pending);if(settled)return;
   clearTimeout(timer);
   try{const reply=events.finish(code,stderr);settled=true;resolve(reply);}
   catch(error){fail(error instanceof Error?error:new Error('Invalid Codex response'));}
  });
  child.stdin.end(input);
 });
}
