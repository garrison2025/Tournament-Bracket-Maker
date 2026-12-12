import {chromium} from "playwright";import assert from "node:assert/strict";import {spawn} from "node:child_process";
const base="http://127.0.0.1:4194",server=spawn("python3",["-m","http.server","4194","--directory","dist"],{stdio:"ignore"});let browser;
try{for(let i=0;i<40;i++){try{if((await fetch(base)).ok)break}catch{}await new Promise(r=>setTimeout(r,250))}
browser=await chromium.launch();const ctx=await browser.newContext(),p=await ctx.newPage(),route=base+"/single-elimination/4-team/";
const read=()=>p.evaluate(async()=>{const s=await import("/assets/storage.mjs");const rows=await s.list();return Promise.all(rows.map(x=>s.load(x.key)))});
await p.goto(route);assert.equal((await read()).length,0);
async function create(name){await p.goto(route);for(let i=0;i<3;i++)await p.locator("#wizard-next").click();await p.locator("#wizard-name").fill(name);await p.locator("#wizard-next").click();assert.equal(await p.locator("#autosave").isChecked(),true);await p.locator('#project-state[data-state="saved"]').waitFor();return await p.evaluate(()=>localStorage.getItem("bracket-project:"+location.pathname))}
const first=await create("First event");await p.locator("#score-next").click();await p.locator("#score-content input").nth(0).fill("3");await p.locator("#score-content input").nth(1).fill("1");await p.getByRole("button",{name:"Save result",exact:true}).click();await p.locator('#project-state[data-state="saved"]').waitFor();
const second=await create("Second event");assert.notEqual(first,second);assert.match(first,/^event:[0-9a-f]{32}$/);assert.match(second,/^event:[0-9a-f]{32}$/);
let rows=await read();assert.equal(rows.length,2);assert.equal(rows.find(x=>x.key===first).data.project.matches.filter(m=>m.result).length,1);assert.equal(rows.find(x=>x.key===second).data.project.matches.filter(m=>m.result).length,0);
await p.reload();await p.locator(".workspace").waitFor({state:"visible"});assert.equal(await p.locator("#result-title").innerText(),"Second event");
await p.goto(base+"/");await p.locator("#resume-local").click();const dialog=p.getByRole("dialog",{name:"Open a saved tournament"});await dialog.getByLabel("Saved tournaments").selectOption(first);await dialog.getByRole("button",{name:"Open",exact:true}).click();await p.locator(".workspace").waitFor({state:"visible"});assert.equal(await p.locator("#result-title").innerText(),"First event");assert.equal(await p.locator("#metric-played").innerText(),"1");
await p.locator("#autosave").uncheck();await p.goto(route);for(let i=0;i<4;i++)await p.locator("#wizard-next").click();assert.equal(await p.locator("#autosave").isChecked(),false);assert.equal((await read()).length,2);
await ctx.close();console.log("Independent event IDs, default auto-save, separate results, reload recovery, global selection and explicit opt-out passed");
}finally{await browser?.close();server.kill()}
