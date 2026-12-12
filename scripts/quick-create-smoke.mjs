import {chromium} from "playwright";import assert from "node:assert/strict";import {spawn} from "node:child_process";
const base="http://127.0.0.1:4213",server=spawn("python3",["-m","http.server","4213","--directory","dist"],{stdio:"ignore"});let browser;
try{for(let i=0;i<40;i++){try{if((await fetch(base)).ok)break}catch{}await new Promise(r=>setTimeout(r,250))}
browser=await chromium.launch();for(const width of [390,1440]){const context=await browser.newContext({viewport:{width,height:900}}),p=await context.newPage();try{
for(const [path,teams] of [["/single-elimination/4-team/",4],["/round-robin/double/?teams=8",8],["/3-game-guarantee/?teams=16",16]]){
await p.goto(base+path);await p.locator("#wizard-names").fill("");await p.locator("#wizard-quick-create").click();assert.match(await p.locator("#wizard-error").innerText(),/participant names/);await p.locator("#wizard-fill").click();await p.locator("#wizard-quick-create").click();await p.locator(".workspace").waitFor({state:"visible"});assert.equal(await p.locator("#metric-teams").innerText(),String(teams));await p.locator('#project-state[data-state="saved"]').waitFor();assert.ok(await p.locator("#autosave").isChecked());assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),true);}
const rows=await p.evaluate(async()=>{const storage=await import("/assets/storage.mjs");return storage.list()});assert.equal(rows.length,3);assert.ok(rows.every(x=>x.key.startsWith("event:")));}finally{await context.close()}}
console.log("Quick create: invalid roster protection, three format presets, independent autosave, desktop and mobile passed");
}finally{await browser?.close();server.kill()}
