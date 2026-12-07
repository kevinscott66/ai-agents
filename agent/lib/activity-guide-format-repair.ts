/** A format repair may edit only implicated fields, never silently replace a guide. */
import {isDeepStrictEqual} from 'node:util';
import {extractModelObject} from './model-json.ts';
import type {GuideValidationIssue} from './activity-guide-post.ts';

export interface GuideFormatRepair {original:Record<string,unknown>;editablePaths:string[];}
const object=(value:unknown):value is Record<string,unknown>=>!!value&&typeof value==='object'&&!Array.isArray(value);
export function guideFormatRepair(raw:string,issues:readonly GuideValidationIssue[]):GuideFormatRepair|null {
 if(raw.length>12000)return null;
 let original:unknown;try{original=extractModelObject(raw).guide;}catch{return null;}
 if(!object(original))return null;
 const editable=new Set<string>();
 for(const issue of issues){
  if(issue.path==='guide')return null;
  if(issue.path==='caption'||issue.path==='copy'){
   for(const name of ['title','intro','description'])editable.add(name);
   if(Array.isArray(original.steps))original.steps.forEach((_,i)=>editable.add(`steps.${i}.text`));
  }else if(/^(?:title|project|intro|description|cost|reward|rewardConfidence|deadline|rewardDate|time|funding|investors|items|hashtags|steps(?:\.\d+(?:\.(?:text|risks|url|linkText))?)?)$/.test(issue.path))editable.add(issue.path);
 }
 for(const path of [...editable])if(/^steps\.\d+\.text$/.test(path)){const step=path.slice(0,-5);editable.add(step+'.risks');editable.add(step+'.linkText');}
 return{original,editablePaths:[...editable].sort()};
}
/** Projection has no writes to the original object or prototype keys. */
function frozen(value:unknown,allowed:Set<string>,path=''):unknown {
 if(allowed.has(path))return {editableGuideField:true};
 if(Array.isArray(value))return value.map((v,i)=>frozen(v,allowed,path?path+'.'+i:String(i)));
 if(object(value))return Object.fromEntries(Object.keys(value).sort().map(key=>[key,frozen(value[key],allowed,path?path+'.'+key:key)]));
 return value;
}
export function guideFormatRepairIssues(rule:GuideFormatRepair|null,raw:string):string[] {
 if(!rule)return[];
 let candidate:unknown;try{candidate=extractModelObject(raw).guide;}catch{return['Format repair must return the original guide object'];}
 if(!object(candidate))return['Format repair must return the original guide object'];
 const allowed=new Set(rule.editablePaths);
 // Include absent optional editable fields on both sides before projecting.
 const project=(guide:Record<string,unknown>)=>{
  const copy=structuredClone(guide);
  for(const path of allowed){const parts=path.split('.');let node:any=copy;for(const part of parts.slice(0,-1)){if(!object(node)&&!Array.isArray(node))break;node=node[part];}if(object(node)||Array.isArray(node))node[parts.at(-1)!]=null;}
  return frozen(copy,allowed);
 };
 return isDeepStrictEqual(project(rule.original),project(candidate))?[]:['Format repair changed protected facts, project, sources or an unaffected field; editable paths: '+rule.editablePaths.join(', ')];
}
export function guideFormatRepairPolicy(rule:GuideFormatRepair|null):string {
 return rule?'\nЭто только правка формата. Разрешено менять лишь поля '+(rule.editablePaths.join(', ')||'(нет)')+'. Все остальные поля должны точно совпасть с предыдущим JSON: проект, источники, условия награды/затрат/срока, rewardDate и действия не переписывай ради формата. Сокращая деталь, сохрани существенные условия во вступлении/шагах; не меняй неразрешённые поля. Для замечания о рисках исправь метаданные; для неясного действия уточни только отмеченный шаг, без выдуманной подписи, транзакции или комиссии. После правки будет полная проверка источников.':'';
}
