import {chromium,firefox,webkit} from "playwright";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
const server=spawn("python3",["-m","http.server","4173","--directory","dist"],{stdio:"ignore"});const base="http://127.0.0.1:4173";
try{
 for(let i=0;i<40;i++){try{if((await fetch(base)).ok)break}catch{}await new Promise(r=>setTimeout(r,250))}
 for(const type of [chromium,firefox,webkit]){const browser=await type.launch();try{
 for(const width of [390,1440]){const context=await browser.newContext({viewport:{width,height:900},acceptDownloads:true});try{const page=await context.newPage(),errors=[];page.on("pageerror",e=>errors.push(e.message));await page.goto(base+"/double-elimination/6-team/");await page.locator("#canvas svg").waitFor();assert.equal(await page.locator("#swiss-field").isVisible(),false);assert.equal(await page.locator("#cycles-field").isVisible(),false);assert.equal(await page.locator(".example-figure img").count(),1);assert.match(await page.locator("#summary").innerText(),/6 teams/);
 await page.locator('[data-view="matches"]').click();const match=page.locator(".match").first();await match.locator("input").nth(0).fill("3");await match.locator("input").nth(1).fill("1");await match.locator("button").click();assert.match(await page.locator("#summary").innerText(),/1 completed/);
 await page.locator("#undo").click();assert.match(await page.locator("#summary").innerText(),/0 completed/);
 await page.locator("#redo").click();assert.match(await page.locator("#summary").innerText(),/1 completed/);
 await page.locator("#save").click();await page.waitForFunction(()=>document.querySelector("#status").textContent.includes("Saved locally"));
 const dl=page.waitForEvent("download");await page.locator("#json").click();assert.equal((await dl).suggestedFilename(),"tournament.json");
 await page.reload();await page.locator("#load").click();await page.waitForFunction(()=>document.querySelector("#status").textContent.includes("restored"));assert.match(await page.locator("#summary").innerText(),/1 completed/);
 await page.locator('[data-view="schedule"]').click();await page.locator("#make-schedule").click();await page.locator("#schedule-results table").waitFor();assert.ok(await page.locator("#schedule-results table").count());const locked=page.locator("#schedule-results input[type=checkbox]").first();await locked.check();await page.locator("#make-schedule").click();await page.waitForFunction(()=>document.querySelector("#status").textContent==="Schedule planned.");assert.ok(await page.locator("#schedule-results input[type=checkbox]:checked").count());await page.locator("#autosave").check();await page.waitForFunction(()=>document.querySelector("#status").textContent.includes("Saved locally"));await page.reload();await page.waitForFunction(()=>document.querySelector("#status").textContent.includes("restored"));assert.match(await page.locator("#summary").innerText(),/1 completed/);
 await page.locator("#print").click();await page.locator("#paper").selectOption("Letter");await page.locator("#print-blank").check();await page.locator("#print-preview").click();assert.ok(await page.locator("#print-output .print-sheet").count());assert.ok(!(await page.locator("#print-output").innerText()).includes("Team 1"));assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2),true);assert.deepEqual(errors,[]);console.log(type.name(),width,"passed");
 }finally{await context.close()}}
 }finally{await browser.close()}}
}finally{server.kill()}
