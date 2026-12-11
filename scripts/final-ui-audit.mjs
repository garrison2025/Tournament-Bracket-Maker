import {chromium} from "playwright";import {routes} from "../src/routes.mjs";import {createRequire} from "node:module";import {mkdir,writeFile} from "node:fs/promises";import {spawn} from "node:child_process";import assert from "node:assert/strict";
const require=createRequire(import.meta.url),axePath=require.resolve("axe-core/axe.min.js"),dest="release-evidence/ui/final-audit";await mkdir(dest,{recursive:true});
const server=spawn("python3",["-m","http.server","4181","--directory","dist"],{stdio:"ignore"}),base="http://127.0.0.1:4181",results=[],a11y=[];let browser;
async function scan(page,label){await page.addScriptTag({path:axePath});const report=await page.evaluate(async()=>{const result=await window.axe.run({runOnly:{type:"tag",values:["wcag2a","wcag2aa","wcag21a","wcag21aa"]}});return {passes:result.passes.length,violations:result.violations.map(v=>({id:v.id,impact:v.impact,description:v.description,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary}))}))}});a11y.push({label,...report});console.log(label,report.violations.map(v=>v.id+":"+v.nodes.length).join(",")||"no automated violations");}
try{
 for(let i=0;i<40;i++){try{if((await fetch(base)).ok)break}catch{}await new Promise(r=>setTimeout(r,250))}
 browser=await chromium.launch();
 for(const width of [390,1440]){
  const page=await browser.newPage({viewport:{width,height:900},reducedMotion:"reduce"});try{
   for(const route of routes){const errors=[];const handler=e=>errors.push(e.message);page.on("pageerror",handler);
   try{const response=await page.goto(base+route.path);assert.equal(response.status(),200);await page.locator("#plan-metrics strong").first().waitFor();const evidence=await page.evaluate(()=>({h1:document.querySelector("h1").textContent,overflow:document.documentElement.scrollWidth>innerWidth+2,duplicates:[...document.querySelectorAll("[id]")].map(e=>e.id).filter((id,i,all)=>all.indexOf(id)!==i),primary:!!document.querySelector("#explorer-start,#wizard-next"),skip:!!document.querySelector("#main-content")}));
    assert.ok(!evidence.overflow&&!evidence.duplicates.length&&evidence.primary&&evidence.skip);assert.deepEqual(errors,[]);results.push({path:route.path,width,pass:true,...evidence});
   }catch(e){results.push({path:route.path,width,pass:false,error:e.message});}finally{page.off("pageerror",handler)}
   }
   for(const path of ["/","/single-elimination/8-team/","/round-robin/"]){
    await page.goto(base+path);await page.locator("#plan-metrics strong").first().waitFor();await scan(page,path+" landing "+width);
    await page.keyboard.press("Tab");assert.equal(await page.evaluate(()=>document.activeElement.className),"skip-link");await page.keyboard.press("Enter");assert.equal(await page.evaluate(()=>document.activeElement.id),"main-content");
    await page.locator("#open-example").click();await scan(page,path+" editor "+width);await page.locator("#score-next").click();await scan(page,path+" score "+width);await page.locator("#close-score").click();assert.equal(await page.evaluate(()=>document.activeElement.id),"score-next");
    if(path==="/round-robin/"){await page.locator('[data-view="standings"]').click();await scan(page,path+" standings "+width);assert.ok(!(await page.locator("#participant-management").evaluate(x=>x.open)));const table=page.locator("#standings .standings-table").first();assert.equal(await table.locator("thead th").nth(2).innerText(),"Pts");const bounds=await table.boundingBox(),manager=await page.locator("#participant-management").boundingBox();assert.ok(bounds&&manager&&bounds.y<manager.y);assert.ok(bounds.y<900,"Rank table must begin in the first viewport");await page.screenshot({path:dest+"/standings-"+width+".png"});await page.locator('[data-view="schedule"]').click();await page.locator("#make-schedule").click();await page.locator("#schedule-results table").waitFor();await scan(page,path+" schedule "+width);await page.screenshot({path:dest+"/schedule-"+width+".png"});await page.locator("#print").click();await scan(page,path+" print "+width);await page.screenshot({path:dest+"/print-"+width+".png"});await page.locator("#print-preview").click();await page.getByRole("button",{name:"Close preview"}).click()}
   }
  }finally{await page.close()}
 }
 assert.equal(results.length,114);assert.equal(results.filter(x=>!x.pass).length,0);assert.equal(a11y.length,24);assert.equal(a11y.reduce((n,x)=>n+x.violations.length,0),0,"Automated accessibility findings must be resolved before release");
}finally{await browser?.close();server.kill();await writeFile(dest+"/report.json",JSON.stringify({routes:results,a11y,automatedAccessibilityGate:"zero automated WCAG-tagged violations in 24 representative states; not a full accessibility certification"},null,2))}
