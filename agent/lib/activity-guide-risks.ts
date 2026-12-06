/** Text classification only: never changes the actor, action, funds or factual approval. */
export type GuideRisk='wallet'|'transaction'|'capital';
const order:GuideRisk[]=['wallet','transaction','capital'];
const wallet=/кошел\p{L}*|\b(?:wallet|metamask|subwallet|rabby|phantom|keplr|okx\s+wallet|trust\s+wallet)\b/giu;
const actions=/(?:подключ|созда|восстан|открыва|использ|подтвержд|подтверд|отправ|сбрас|подпис|подпиш|копиру|ввод)\p{L}*/iu;
const inspect=/^(?:в\s+\S+\s+)?(?:провер|свер|смотр|чита|изуч|встав|копир)\p{L}*/iu;
function affirmative(text:string,re:RegExp):boolean{
 for(const m of text.matchAll(new RegExp(re.source,re.flags.includes('g')?re.flags:re.flags+'g'))){
  const before=text.slice(Math.max(0,m.index!-36),m.index!),after=text.slice(m.index!+m[0].length,m.index!+m[0].length+25);
  if(/(?<![\p{L}\p{N}])(?:не|без)\s+(?:\p{L}+\s+){0,2}$/iu.test(before)||/^\s+не\s+(?:нуж|треб|выполн|отправ|подпис)/iu.test(after))continue;
  return true;
 }
 return false;
}
export function analyzeGuideStep(text:string):{required:GuideRisk[];disclosed:GuideRisk[]}{
 if(typeof text!=='string'||text.length>4096)throw Error('Guide step analysis requires bounded text');
 const required=new Set<GuideRisk>(),disclosed=new Set<GuideRisk>();
 const clauses=text.normalize('NFKC').toLowerCase().replace(/ё/g,'е').split(/[!?;\n]+|(?<!\d)\.|\.(?!\d)|,\s*(?=затем|но\b|а\s|пополн|внос|оплач)|\s+(?:затем|но)\s+/u);
 for(const raw of clauses){
  const c=raw.trim();if(!c)continue;
  const hasWallet=affirmative(c,wallet);
  if(hasWallet){disclosed.add('wallet');if(actions.test(c))required.add('wallet');}
  const inspection=inspect.test(c)&&!/(?:подключ|подтверд|подтвержда|отправля|соверш|вносим|пополняем|оплачиваем)\p{L}*/iu.test(c);
  // Within a bounded clause the signed object can precede the verb; passive
  // browser wording is still a signature, while subscriptions are not.
  const signing=affirmative(c,/(?:подпис(?!к|чик)(?!\p{L}*ся)\p{L}*|подпиш(?!\p{L}*сь)\p{L}*|подпись|подписыва(?:ется|ются))/iu);
  const signedObject=affirmative(c,/(?:сообщен\p{L}*|запрос\p{L}*|платеж\p{L}*|оплат\p{L}*|setup\s+message|message|payment)/iu);
  const signature=signing&&signedObject;
  const transaction=affirmative(c,/(?:подтверд|подтвержда|отправ|соверш|созда|выполн|провед|провод|одобр)\p{L}*[^.!?;]{0,45}транзакц\p{L}*|транзакц\p{L}*[^.!?;]{0,45}(?:отправ|выполн|подтверд|подтвержда)\p{L}*|(?:минт|апрув)\p{L}*/iu);
  if(!inspection&&(signature||transaction)){required.add('transaction');disclosed.add('transaction');}
  const funding=affirmative(c,/(?:депозит|пополни|пополня|вносим|внести|оплач|платим|тратим|расходуем)\p{L}*/iu);
  const real=affirmative(c,/(?:реальн\p{L}*\s+(?:средств|монет|токен)\p{L}*|основн\p{L}*\s+сет\p{L}*|\bmainnet\b)/iu);
  const test=/(?:тестов\p{L}*|\btestnet\b|\btest\s+[a-z0-9])/iu.test(c);
  // Eligibility can require existing real funds without asking the reader to deposit.
  const balanceRequirement=real&&affirmative(c,/(?:нужн|требу|необходим|должн|минимальн)\p{L}*[^!?;]{0,70}\d+(?:[.,]\d+)?\s*[a-z]{2,8}\b|есть\s+от\s+\d+(?:[.,]\d+)?\s*[a-z]{2,8}\b/iu);
  if(balanceRequirement||!inspection&&funding&&(!test||real)){required.add('capital');disclosed.add('capital');}
 }
 return{required:order.filter(r=>required.has(r)),disclosed:order.filter(r=>disclosed.has(r))};
}
