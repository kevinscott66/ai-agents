/** One reader-copy gate for both fresh daily news and persisted candidates. */
import{checkEntry,isEditorialMeta}from'./site-editorial-state.ts';
import{dailyStoryErrors,type DailyStory}from'./channel-daily-spec.ts';
import{readerCopyIssues}from'./daily-editorial-quality.ts';
export function dailyAdmissionErrors(a:DailyStory):string[]{
 return [...checkEntry(a,{id:'daily',title:''}),...dailyStoryErrors(a),...readerCopyIssues(a).filter(i=>i.message.includes('verification')).map(i=>i.message),
  ...(isEditorialMeta(`${a.title}\n${a.summary}\n${a.body}`)?['Reader copy contains editorial metadata']:[])];
}
