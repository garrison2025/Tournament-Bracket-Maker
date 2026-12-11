import {chromium} from "playwright";import assert from "node:assert/strict";import {spawn} from "node:child_process";import {readFile} from "node:fs/promises";
const base="http://127.0.0.1:4203",server=spawn("python3",["-m","http.server","4203","--directory","dist"],{stdio:"ignore"});let browser;try{
 for(let i=0;i<40;i++){try{if((await fetch(base)).ok)break}catch{}await new Promise(r=>setTimeout(r,250))}
 browser=await chromium.launch();const ctx=await browser.newContext({acceptDownloads:true});try{const page=await ctx.newPage(),route=base+"/single-elimination/4-team/";await page.goto(route);await page.locator("#open-example").click();await page.locator("#quick-save").click();await page.locator('#project-state[data-state="saved"]').waitFor();
 const saved=()=>page.evaluate(async()=>{const s=await import("/assets/storage.mjs");return s.load(location.pathname)}),old=await saved();
 await page.locator("#score-next").click();await page.locator("#score-content input").nth(0).fill("3");await page.locator("#score-content input").nth(1).fill("0");await page.getByRole("button",{name:"Save result",exact:true}).click();
 // Simulate quota-like synchronous put rejection after real read transaction.
 await page.evaluate(()=>{window.__put=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(){throw new DOMException("Injected quota rejection","QuotaExceededError")};});
 await page.locator("#autosave").check();await page.waitForFunction(()=>document.querySelector("#error").textContent.includes("Auto-save paused"));
 assert.equal(await page.locator("#autosave").isChecked(),false);assert.equal(await page.locator("#project-state").getAttribute("data-state"),"dirty");assert.deepEqual(await saved(),old);
 const event=page.waitForEvent("download");await page.locator("#json").click();const exported=JSON.parse(await readFile(await(await event).path(),"utf8"));assert.ok(exported.project.matches.some(m=>m.result?.sa===3));
 await page.evaluate(()=>{IDBObjectStore.prototype.put=window.__put;});
 // Invalid import must not replace live roster or saved project.
 await page.locator("#import").setInputFiles({name:"invalid.json",mimeType:"application/json",buffer:Buffer.from('{"version":1,"project":{"teams":[],"matches":[]}}')});await page.waitForFunction(()=>document.querySelector("#error").textContent.length>0&&document.querySelector("#import").value==="");
 assert.equal(await page.locator("#metric-played").innerText(),"1");assert.deepEqual(await saved(),old);
 await page.locator("#quick-save").click();await page.locator('#project-state[data-state="saved"]').waitFor();const good=await saved();assert.equal(good.revision,old.revision+1);
 // Uncloneable write must reject; transaction must not partially overwrite.
 const rejected=await page.evaluate(async revision=>{const s=await import("/assets/storage.mjs");try{await s.save(location.pathname,{bad:()=>0},revision);return false}catch{return true}},good.revision);assert.ok(rejected);assert.deepEqual(await saved(),good);
 await page.reload();await page.locator("#resume-local").click();await page.locator("#score-next").waitFor();assert.equal(await page.locator("#metric-played").innerText(),"1");
 console.log("Injected write failure, JSON recovery, invalid import and saved revision preservation passed");
 }finally{await ctx.close()}
 const denied=await browser.newContext();try{await denied.addInitScript(()=>{Object.defineProperty(window,"indexedDB",{get(){throw new DOMException("Injected storage denial","SecurityError")}})});const p=await denied.newPage();await p.goto(base+"/single-elimination/4-team/");await p.locator("#open-example").click();await p.locator("#quick-save").click();await p.waitForFunction(()=>document.querySelector("#error").textContent.includes("Auto-save paused"));await p.locator("#score-next").click();assert.ok(await p.locator("#score-dialog").isVisible());console.log("Injected storage denial keeps editor operational");}finally{await denied.close()}
}finally{await browser?.close();server.kill()}
