import {chromium} from "playwright";
import {spawn} from "node:child_process";
import {mkdir,readFile,writeFile} from "node:fs/promises";
import assert from "node:assert/strict";
const dest="release-evidence/arena-engine-pilot",base="http://127.0.0.1:4199/design/arena-v3/pilot/",results=[];
await mkdir(dest,{recursive:true});const server=spawn("python3",["-m","http.server","4199"],{stdio:"ignore"});let browser;
try{
 for(let i=0;i<40;i++){try{if((await fetch(base)).ok)break}catch{}await new Promise(r=>setTimeout(r,250))}
 browser=await chromium.launch();
 for(const width of [320,360,390,768,1024,1440,1920])for(const theme of ["dark","light"]){
 const page=await browser.newPage({viewport:{width,height:900},reducedMotion:"reduce",acceptDownloads:true});const errors=[];page.on("pageerror",e=>errors.push(e.message));const name=theme+"-"+width;
 try{
 await page.goto(base);await page.locator("#count").filter({hasText:"2 / 7 complete"}).waitFor();
 if(theme==="light")await page.locator("#theme").click();
 await page.screenshot({path:dest+"/"+name+".png"});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),"page overflow");
 if(width===1440){const g=await page.evaluate(()=>{const svg=document.querySelector("#canvas svg"),canvas=document.querySelector("#canvas"),last=svg.querySelector('[data-node-id="M4"] .base').getBoundingClientRect(),r=canvas.getBoundingClientRect();return {lastBottom:last.bottom,canvasBottom:r.bottom,legacy:[...svg.querySelectorAll("[fill],[stroke]")].filter(n=>["#6d38c2","#713bc4","#703bc5"].includes(n.getAttribute("fill")||n.getAttribute("stroke"))).length,background:getComputedStyle(canvas).backgroundImage,title:svg.querySelector(".round-title").textContent}});assert.ok(g.lastBottom<=g.canvasBottom+1&&g.lastBottom<=900,"Fourth match clipped: "+JSON.stringify(g));assert.equal(g.legacy,0);assert.match(g.background,/radial-gradient/);assert.equal(g.title,"QUARTERFINALS");}
 // Tie invalid; valid score immediately advances actual engine.
 await page.locator("#sa").fill("1");await page.locator("#sb").fill("1");await page.locator("#save").click();assert.match(await page.locator("#error").innerText(),/winner/);
 await page.locator("#sa").fill("3");await page.locator("#sb").fill("0");await page.locator("#save").click();assert.match(await page.locator("#count").innerText(),/3 \/ 7/);
 await page.locator("#undo").click();assert.match(await page.locator("#count").innerText(),/2 \/ 7/);
 // Finish real semifinal and change a preceding winner; verify downstream result invalidation.
 if(width<=900)await page.locator("#toggle").click();
 await page.locator('#canvas [data-match="M5"]').press("Enter");await page.locator("#sa").fill("4");await page.locator("#sb").fill("1");await page.locator("#save").click();
 await page.locator('#canvas [data-match="M1"]').press("Enter");await page.locator("#sa").fill("0");await page.locator("#sb").fill("3");await page.locator("#save").click();assert.match(await page.locator("#feedback").innerText(),/1 later result/);assert.match(await page.locator("#count").innerText(),/2 \/ 7/);
 const pending=page.waitForEvent("download");await page.locator("#export").click();const download=await pending;const bytes=await readFile(await download.path(),"utf8");assert.match(bytes,/"M1","Winners","1"/);assert.match(bytes,/"0","3","completed"/);
 await page.locator("#edit").click();await page.locator("#names").fill(["Équipe São Paulo "+ "W".repeat(35),...Array.from({length:63},(_,i)=>"Team "+(i+2))].join("\n"));await page.locator("#generate").click();assert.match(await page.locator("#summary").innerText(),/64 participants/);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),"large roster overflow");assert.deepEqual(errors,[]);await page.screenshot({path:dest+"/"+name+"-64.png"});results.push({width,theme,pass:true});
 }catch(e){results.push({width,theme,pass:false,error:e.message});console.log(name,e.message);await page.screenshot({path:dest+"/"+name+"-error.png"}).catch(()=>{})}finally{await page.close()}
 }assert.equal(results.length,14);assert.equal(results.filter(r=>!r.pass).length,0);
}finally{await browser?.close();server.kill();await writeFile(dest+"/report.json",JSON.stringify({scope:"isolated real-engine pilot; not production",results},null,2))}
