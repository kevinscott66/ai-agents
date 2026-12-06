import{expect,test}from'bun:test';
import{parentConditionsErrors,parentConditionsSchema}from'../lib/daily-fact-revision.ts';
import{createSourceCapture,captureRemainingMs,captureRecords}from'../lib/daily-source-capture.ts';
import type{RepairFact}from'../lib/daily-repair-evidence.ts';
const fact=(id:string,event=false,required=false)=>({id,text:'A complete source-backed condition for the reader.',event,required,sourceUrls:[],supports:[]})as RepairFact;
const parent=[fact('old-event',true,true),fact('old-risk',false,true),fact('old-detail')],next=[fact('new-event',true,true),fact('new-risk',false,true),fact('new-detail')];
const mapping=()=>({event_identity_preserved:true,all_material_conditions_preserved:true,rows:parent.map((p,i)=>({parent_fact_id:p.id,status:'corrected',fact_ids:[next[i].id],reason:'The revised claim preserves the actual source-backed condition and corrects its wording.'}))});
test('every rejected parent fact is explicitly reconciled against known independently audited new facts',()=>{
 expect(parentConditionsErrors(mapping(),parent,next)).toEqual([]);const schema=parentConditionsSchema(parent,next);expect(schema.properties.rows.items.properties.parent_fact_id.enum).toEqual(parent.map(f=>f.id));
 for(const change of [(v:any)=>v.rows.pop(),(v:any)=>v.rows[1].parent_fact_id=v.rows[0].parent_fact_id,(v:any)=>v.rows[0].fact_ids=['foreign'],(v:any)=>v.rows[0].fact_ids=['new-event','new-event'],(v:any)=>v.rows[1].fact_ids=[],(v:any)=>v.all_material_conditions_preserved=false,(v:any)=>v.event_identity_preserved=false,(v:any)=>delete v.event_identity_preserved,(v:any)=>v.rows[1].status='removed',(v:any)=>v.rows[1].fact_ids=['new-detail'],(v:any)=>v.rows[0].fact_ids=['new-risk']]){const v=mapping();change(v);expect(parentConditionsErrors(v,parent,next).length).toBeGreaterThan(0);}
 expect(parentConditionsErrors(undefined,parent,next).length).toBeGreaterThan(0);
 const eventInsteadOfRisk=mapping();eventInsteadOfRisk.rows[1].fact_ids=['new-event'];expect(parentConditionsErrors(eventInsteadOfRisk,parent,next).length).toBeGreaterThan(0);
});
test('same-capture recompilation budget counts down without renewing trust or accepting serialized observations',()=>{
 const now=Date.now(),items=[{url:'https://example.com/official'},{url:'https://example.net/report'}],read=items.map(x=>({...x,text:'An actual bounded observation containing enough source text for a passage.'}));
 const c=createSourceCapture(items,read,now-12*60_000);expect(captureRemainingMs(c,items,now)).toBe(8*60_000);expect(captureRemainingMs(c,items,now+60_000)).toBe(7*60_000);expect(captureRecords(c,items,now)).toHaveLength(2);
 expect(()=>captureRemainingMs(JSON.parse(JSON.stringify(c)),items,now)).toThrow('forged_capture');expect(()=>captureRemainingMs(c,items,now+9*60_000)).toThrow('expired_capture');expect(c.observedAt).toBe(new Date(now-12*60_000).toISOString());
});
