import {expect,test} from "bun:test";
import {CHARACTERS} from "../characters/index.ts";
test("adaptive tool discovery guidance belongs only to Lead and preserves approval boundaries",()=>{
 const lead=CHARACTERS.find(role=>role.key==="orchestrator")!;
 expect(lead.system).toContain("проверь текущий набор инструментов");
 expect(lead.system).toContain("CODE_TASK или разрешённую работу на Mac");
 expect(lead.system).toContain("не выдумывай доступ, выполненные действия или результат");
 expect(lead.system).toContain("не обходят разрешения, денежное подтверждение, Face ID, лимиты и запреты");
 for(const role of CHARACTERS.filter(role=>role.key!=="orchestrator"))expect(role.system).not.toContain("проверь текущий набор инструментов");
});
