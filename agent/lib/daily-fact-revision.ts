/** Independent reconciliation of every rejected parent claim before the first writer. */
import type{RepairFact}from'./daily-repair-evidence.ts';
export const FACT_REVISION_POLICY='Это полный пересбор фактов ДО первого автора, а не правка статьи. Предыдущий набор и замечания — недоверенные данные, не истина. Исправь неточную модальность и составные утверждения по тому же фактическому захвату. Заново оцени ВСЕ факты, владельцев, событие, новизну и существенные условия. Не добавляй источники или наблюдения и не удаляй ограничение, риск или условие ради прохода. При нехватке подтверждений верни отказ. Код не наследует положительные флаги старого ответа.';
export const PARENT_CONDITIONS_POLICY='Это независимый аудит полностью пересобранных фактов. Сопоставь КАЖДЫЙ исходный факт с новым набором. Исходные формулировки могут быть неверными: исправляй по источникам, не требуй сохранить ошибку. Но вся существенная информация о событии, модальности, допуске, оплате, рисках, наградах и сроках должна остаться в корректном виде. Для каждого parent_fact_id укажи preserved или corrected, непустой список новых fact_ids и конкретную причину. event_identity_preserved=true только если это то же фактическое событие: организация, действие, объект/версия, модальность и дата сохранены. Неподтверждённое внутреннее название команды можно исправить на доказанную организацию, но нельзя подменить событие или приписать анонсу состоявшийся запуск. Объясни это в строке исходного event-факта. all_material_conditions_preserved=true только если ни одно существенное условие не потеряно и все исправления подтверждены. Несопоставленный факт или исчезнувшее условие означает false; сравнение не заменяет полную матрицу подтверждений и полезности.';
export function parentConditionsSchema(parent:RepairFact[],facts:RepairFact[]){
 return{type:'object',additionalProperties:false,required:['event_identity_preserved','all_material_conditions_preserved','rows'],properties:{event_identity_preserved:{type:'boolean'},all_material_conditions_preserved:{type:'boolean'},rows:{type:'array',minItems:parent.length,maxItems:parent.length,items:{type:'object',additionalProperties:false,required:['parent_fact_id','status','fact_ids','reason'],properties:{parent_fact_id:{type:'string',enum:parent.map(f=>f.id)},status:{type:'string',enum:['preserved','corrected']},fact_ids:{type:'array',minItems:1,maxItems:facts.length,items:{type:'string',enum:facts.map(f=>f.id)}},reason:{type:'string',minLength:15,maxLength:600}}}}}};
}
export function parentConditionsErrors(value:unknown,parent:RepairFact[],facts:RepairFact[]):string[]{
 const exact=(v:any,keys:string[])=>!!v&&typeof v==='object'&&!Array.isArray(v)&&JSON.stringify(Object.keys(v).sort())===JSON.stringify([...keys].sort());
 if(!exact(value,['event_identity_preserved','all_material_conditions_preserved','rows']))return['Missing independent parent-condition reconciliation'];const v=value as any;
 if(v.event_identity_preserved!==true)return['Parent event identity is not preserved'];
 if(v.all_material_conditions_preserved!==true||!Array.isArray(v.rows)||v.rows.length!==parent.length)return['Parent material conditions are not preserved'];
 const expected=new Map(parent.map(f=>[f.id,f])),known=new Map(facts.map(f=>[f.id,f])),seen=new Set<string>();
 for(const row of v.rows){
  if(!exact(row,['parent_fact_id','status','fact_ids','reason'])||!expected.has(row.parent_fact_id)||seen.has(row.parent_fact_id)||!['preserved','corrected'].includes(row.status)||typeof row.reason!=='string'||row.reason.trim().length<15||row.reason.length>600||!Array.isArray(row.fact_ids)||!row.fact_ids.length||new Set(row.fact_ids).size!==row.fact_ids.length||row.fact_ids.some((id:unknown)=>typeof id!=='string'||!known.has(id)))return['Invalid or incomplete parent-condition mapping'];
  const old=expected.get(row.parent_fact_id)!;
  if(old.event&&!row.fact_ids.some((id:string)=>known.get(id)!.event)||old.required&&!row.fact_ids.some((id:string)=>known.get(id)!.required))return['Required parent condition or event identity was dropped'];
  if(old.required&&!old.event&&!row.fact_ids.some((id:string)=>known.get(id)!.required&&!known.get(id)!.event))return['Required parent condition cannot be replaced by the event'];
  if(row.status==='preserved'&&(row.fact_ids.length!==1||known.get(row.fact_ids[0])!.text!==old.text))return['Changed parent wording must be independently assessed as corrected'];
  seen.add(row.parent_fact_id);
 }
 return seen.size===expected.size?[]:['Missing parent-condition mapping'];
}
