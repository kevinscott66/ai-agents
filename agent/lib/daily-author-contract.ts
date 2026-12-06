/** Initial author output is constrained data; local factual and copy gates still decide admission. */
import type{RepairEvidence}from'./daily-repair-evidence.ts';

const invalid=():never=>{throw Error('Invalid approved author evidence');};
const hash=(value:unknown)=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);

/** Caller must validate seals with repairWriterInput before use; schema construction grants no trust. */
export function firstAuthorSchema(evidences:readonly RepairEvidence[]){
 if(!Array.isArray(evidences)||evidences.length<1||evidences.length>4)invalid();
 const seen=new Set<string>();
 const branches=evidences.map(e=>{
  if(!e||typeof e!=='object'||!hash(e.repairKey)||seen.has(e.repairKey)||!Array.isArray(e.facts)||e.facts.length<3||e.facts.length>12)invalid();
  const{repairKey}=e;
  seen.add(repairKey);
  const ids=e.facts.map(f=>{
   if(!f||typeof f!=='object'||typeof f.id!=='string'||!/^fact-[a-f0-9]{24}$/.test(f.id)||typeof f.text!=='string'||f.text.trim().length<20||f.text.length>600||typeof f.required!=='boolean'||typeof f.event!=='boolean')invalid();
   return f.id;
  });
  if(new Set(ids).size!==ids.length)invalid();
  const text={type:'string',maxLength:5000,pattern:'^[^<>`]*$'};
  return{type:'object',additionalProperties:false,required:['repairKey','usedFactIds','title','summary','body'],properties:{
   repairKey:{type:'string',enum:[repairKey]},
   usedFactIds:{type:'array',minItems:1,maxItems:ids.length,items:{type:'string',enum:ids}},
   title:{...text},summary:{...text},body:{...text},
  }};
 });
 return{type:'object',additionalProperties:false,required:['articles'],properties:{articles:{type:'array',minItems:0,maxItems:evidences.length,items:{anyOf:branches}}}};
}
