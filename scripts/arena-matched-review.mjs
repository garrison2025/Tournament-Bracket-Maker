// Real-page evidence using the exact eight-team roster and score state from selected A.
// No production files, generated fixture substitutions, or approval inference.
import {chromium,firefox,webkit} from "playwright";
import {createRequire} from "node:module";
import {spawn} from "node:child_process";
import {mkdir,writeFile} from "node:fs/promises";
import assert from "node:assert/strict";
const require=createRequire(import.meta.url),axePath=require.resolve("axe-core/axe.min.js");
const base="http://127.0.0.1:4223",dest="release-evidence/arena-matched",results=[];
const roster=["Northstar","Ironwood","Coastal FC","Red Hawks","Blue Harbor","Summit Club","River City","Westfield"];
await mkdir(dest,{recursive:true});
const server=spawn("python3",["-m","http.server","4223","--directory","dist-arena-experiment"],{stdio:"ignore"});
async function scan(page){
 await page.addScriptTag({path:axePath});
 return page.evaluate(async()=>{const r=await window.axe.run({runOnly:{type:"tag",values:["wcag2a","wcag2aa","wcag21a","wcag21aa"]}});return {passes:r.passes.length,violations:r.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary}))}))}});
}
async function save(page,a,b,expected){
 await page.locator("#score-next").click();
 const names=await page.locator("#score-content .score-field span").allTextContents();
 assert.deepEqual(names,expected);
 await page.locator("#score-content input").nth(0).fill(String(a));
 await page.locator("#score-content input").nth(1).fill(String(b));
 await page.getByRole("button",{name:"Save result",exact:true}).click();
 await page.locator("#score-dialog").waitFor({state:"hidden"});
}
try{
 for(let i=0;i<40;i++){try{if((await fetch(base)).ok)break}catch{}await new Promise(r=>setTimeout(r,250))}
 for(const [engine,driver] of Object.entries({chromium,firefox,webkit})){
 let browser;
 try{
 browser=await driver.launch();
 for(const width of [390,1440])for(const theme of ["dark","light"])for(const motion of ["reduce","no-preference"]){
 const name=[engine,width,theme,motion].join("-"),errors=[],p=await browser.newPage({viewport:{width,height:900},reducedMotion:motion,serviceWorkers:"block",deviceScaleFactor:1});
 p.on("pageerror",e=>errors.push(e.message));await p.addInitScript(v=>localStorage.setItem("bracketlab-ui-theme",v),theme);
 const result={engine,width,theme,motion,name,pass:false};
 try{
 const start=Date.now(),r=await p.goto(base+"/single-elimination/8-team/");assert.equal(r.status(),200);await p.locator("#wizard-names").waitFor();await p.locator("#plan-metrics strong").first().waitFor();
 result.localNavigationMs=await p.evaluate(()=>{const n=performance.getEntriesByType("navigation")[0];return n?Math.round(n.domContentLoadedEventEnd):null});
 await p.locator("#wizard-names").fill(roster.join("\n"));
 await p.screenshot({path:dest+"/"+name+"-creator.png",animations:"disabled"});
 await p.locator("#wizard-next").click();await p.locator("#wizard-next").click();await p.locator("#wizard-next").click();await p.locator("#wizard-name").fill("Saturday Cup");await p.locator("#wizard-next").click();await p.locator(".workspace").waitFor();
 assert.equal(await p.locator("#result-title").textContent(),"Saturday Cup");assert.equal(await p.locator("#metric-teams").innerText(),"8");
 if(theme==="light"){await p.locator("#view-options summary").click();await p.locator("#theme-toggle").click();assert.equal(await p.locator("#canvas").getAttribute("data-theme"),"light");}
 await save(p,3,1,["Northstar","Westfield"]);await save(p,2,0,["Red Hawks","Blue Harbor"]);
 assert.equal(await p.locator("#metric-played").innerText(),"2");
 await p.screenshot({path:dest+"/"+name+"-round-or-board.png",animations:"disabled"});
 await p.locator("#score-next").click();assert.deepEqual(await p.locator("#score-content .score-field span").allTextContents(),["Ironwood","River City"]);
 assert.match(await p.locator("#score-context").innerText(),/M3/);
 const selected=p.locator(width===390?'#round-sheet [data-node-id="M3"]':'#canvas [data-node-id="M3"]');
 assert.equal(await selected.getAttribute("data-arena-selected"),"true");
 if(width===390){const height=await selected.evaluate(e=>e.getBoundingClientRect().height);assert.ok(height<=140,"Round card too tall: "+height);}

 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
 await p.screenshot({path:dest+"/"+name+"-score.png",animations:"disabled"});
 result.scoreAccessibility=await scan(p);
 await p.keyboard.press("Escape");await p.locator("#score-dialog").waitFor({state:"hidden"});
 result.workspaceAccessibility=await scan(p);
 result.localTaskMs=Date.now()-start;
 assert.deepEqual(errors,[]);
 result.pass=true;
 }catch(e){result.error=e.message;console.log(name,e.message);await p.screenshot({path:dest+"/"+name+"-error.png"}).catch(()=>{});}finally{results.push(result);await p.close();}
 }
 }catch(e){results.push({engine,pass:false,error:e.message});}finally{await browser?.close();}
 }
}finally{server.kill();await writeFile(dest+"/matched-report.json",JSON.stringify({scope:"same-roster same-score actual isolated build; automated a11y; local timings not production performance",roster,results},null,2))}
const failed=results.filter(r=>!r.pass),a11y=results.flatMap(r=>[...(r.scoreAccessibility?.violations||[]),...(r.workspaceAccessibility?.violations||[])]);
console.log(JSON.stringify({total:results.length,failed:failed.length,automatedAccessibilityViolations:a11y.length}));
assert.equal(results.length,24);assert.equal(failed.length,0);assert.equal(a11y.length,0,"Automated accessibility violations require review; screenshots retained.");
