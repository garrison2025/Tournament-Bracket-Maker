import {chromium} from "playwright";import assert from "node:assert/strict";import {mkdir,writeFile} from "node:fs/promises";import {spawn} from "node:child_process";
const dest="release-evidence/ui/large-board";await mkdir(dest,{recursive:true});const server=spawn("python3",["-m","http.server","4180","--directory","dist"],{stdio:"ignore"}),base="http://127.0.0.1:4180";const results=[];let browser;
try{for(let i=0;i<40;i++){try{if((await fetch(base)).ok)break}catch{}await new Promise(r=>setTimeout(r,250))}browser=await chromium.launch();
 for(const [format,n] of [["single-elimination",32],["double-elimination",64]])for(const width of [390,1440]){
 const page=await browser.newPage({viewport:{width,height:900},reducedMotion:"reduce"}),errors=[];page.on("pageerror",e=>errors.push(e.message));try{
 await page.goto(base+"/"+format+"/?teams="+n);await page.waitForFunction(n=>document.querySelector("#wizard-count").textContent===n+" participants",n);
 for(let i=0;i<4;i++)await page.locator("#wizard-next").click();
 await page.locator(".workspace").waitFor({state:"visible"});assert.equal(await page.locator("#metric-teams").innerText(),String(n));
 if(width===390)await page.locator("#mobile-diagram-mode").click();
 await page.locator("#board-actual").click();assert.equal(await page.locator("#board-zoom-value").innerText(),"100%");
 const nodes=await page.locator("#canvas [data-node-id]").count();assert.ok(nodes>=n-1);
 await page.locator("#locate-next").click();
 const focused=await page.evaluate(()=>document.activeElement?.getAttribute("data-node-id"));assert.ok(focused);
 assert.ok(await page.evaluate(()=>{const canvas=document.querySelector("#canvas").getBoundingClientRect(),node=document.activeElement.getBoundingClientRect();return node.left>=canvas.left-2&&node.right<=canvas.right+2&&node.top>=canvas.top-2&&node.bottom<=canvas.bottom+2}));
 await page.locator("#board-zoom-in").click();assert.equal(await page.locator("#board-zoom-value").innerText(),"115%");
 assert.equal(await page.locator("#canvas [data-node-id]").count(),nodes);
 await page.locator("#jump-round").selectOption("2");assert.equal(await page.locator("#jump-round").inputValue(),"2");
 await page.locator("#board-find").click();await page.locator("#board-find-input").fill("M"+(n/2));const result=page.locator("#board-find-results button").filter({hasText:new RegExp("^M"+(n/2)+" ·")}).first();await result.click();
 assert.equal(await page.locator("#canvas [data-board-highlight='match']").getAttribute("data-node-id"),"M"+(n/2));assert.ok(await page.locator("#canvas [data-board-highlight='edge']").count()>0);
 
 await page.locator("#locate-next").click();await page.locator("#score-next").click();await page.locator("#score-content input").nth(0).fill("3");await page.locator("#score-content input").nth(1).fill("1");await page.getByRole("button",{name:"Save result"}).click();assert.match(await page.locator("#summary").innerText(),/1 completed/);
 await page.locator("#locate-next").click();await page.screenshot({path:dest+"/"+format+"-"+n+"-"+width+".png"});assert.deepEqual(errors,[]);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));results.push({format,n,width,nodes,passed:true});
 }finally{await page.close()}
 }
}finally{await browser?.close();server.kill();await writeFile(dest+"/report.json",JSON.stringify(results,null,2))}
