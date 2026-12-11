import {chromium} from "playwright";
import {routes} from "../src/routes.mjs";
import {spawn} from "node:child_process";
import {mkdir,writeFile} from "node:fs/promises";
import assert from "node:assert/strict";
const dest="release-evidence/arena-real-pages",base="http://127.0.0.1:4218",results=[],scenarios=[];
await mkdir(dest,{recursive:true});
const server=spawn("python3",["-m","http.server","4218","--directory","dist-arena-experiment"],{stdio:"ignore"});let browser;
try{
 for(let i=0;i<40;i++){try{if((await fetch(base)).ok)break}catch{}await new Promise(r=>setTimeout(r,250))}
 browser=await chromium.launch();
 for(const width of [390,1440])for(const theme of ["dark","light"]){
 const context=await browser.newContext({viewport:{width,height:900},reducedMotion:"reduce",serviceWorkers:"block"});
 await context.addInitScript(v=>localStorage.setItem("bracketlab-ui-theme",v),theme);const page=await context.newPage();let errors=[];page.on("pageerror",e=>errors.push(e.message));
 for(const route of routes){errors=[];const name=theme+"-"+width+"-"+(route.path==="/"?"home":route.path.replace(/^\/|\/$/g,"").replaceAll("/","-"));
 try{const response=await page.goto(base+route.path);assert.equal(response.status(),200);await page.locator("#plan-metrics strong").first().waitFor();
 const evidence=await page.evaluate(()=>{const root=document.documentElement,s=getComputedStyle(root),rail=[".landing-inner",".guide",".related"].map(sel=>{const r=document.querySelector(sel).getBoundingClientRect();return {left:r.left,right:r.right}});return {marker:root.dataset.arenaExperiment,theme:root.dataset.uiTheme,page:s.getPropertyValue("--c-page").trim(),accent:s.getPropertyValue("--c-accent").trim(),body:getComputedStyle(document.body).backgroundImage,overflow:root.scrollWidth>innerWidth+2,aligned:rail.every(r=>Math.abs(r.left-rail[0].left)<=1&&Math.abs(r.right-rail[0].right)<=1),h1:document.querySelector("h1").textContent,robots:document.querySelector('meta[name="robots"]').content};});
 await page.screenshot({path:dest+"/"+name+".png"});assert.equal(evidence.marker,"true");assert.equal(evidence.theme,theme);assert.equal(evidence.page,theme==="dark"?"#141817":"#f0f2ec");assert.equal(evidence.body,"none");assert.ok(!evidence.overflow&&evidence.aligned,JSON.stringify(evidence));assert.match(evidence.robots,/noindex/);assert.equal(evidence.h1,route.h1);if(route.mode.includes("elimination")){const fill=await page.locator("#plan-diagram svg > rect").first().getAttribute("fill");assert.equal(fill,theme==="dark"?"#111614":"#e8ece3");}assert.deepEqual(errors,[]);results.push({path:route.path,width,theme,pass:true,...evidence});}catch(e){results.push({path:route.path,width,theme,pass:false,error:e.message});console.log(name,e.message)}
 }
 for(const path of ["/single-elimination/8-team/","/round-robin/"]){errors=[];const name=theme+"-"+width+"-"+path.replace(/^\/|\/$/g,"").replaceAll("/","-");
 try{await page.goto(base+path);await page.locator("#open-example").click();await page.locator("#score-next").click();const scoreMode=await page.locator("#score-dialog").evaluate(d=>({inline:d.classList.contains("arena-inline"),modal:d.matches(":modal"),inInspector:!!d.closest(".aurora-inspector")}));assert.equal(scoreMode.inline,width===1440);assert.equal(scoreMode.modal,width===390);assert.equal(scoreMode.inInspector,width===1440);const metricsColor=await page.locator(".metrics").evaluate(e=>getComputedStyle(e).backgroundColor);assert.equal(metricsColor,theme==="dark"?"rgb(36, 45, 39)":"rgb(244, 246, 240)");await page.screenshot({path:dest+"/"+name+"-score.png"});await page.locator("#score-content input").nth(0).fill("3");await page.locator("#score-content input").nth(1).fill("1");await page.getByRole("button",{name:"Save result",exact:true}).click();assert.equal(await page.locator("#metric-played").innerText(),"1");if(path.includes("single-elimination")){const svg=await page.locator("#canvas svg").innerHTML();assert.match(svg,/Quarterfinals/);assert.doesNotMatch(svg,/#7141c8|#7541d1/);assert.ok(await page.locator("#canvas [data-edge-from]").count()>0);}await page.screenshot({path:dest+"/"+name+"-editor.png"});if(path.includes("round-robin")){await page.locator('[data-view="standings"]').click();await page.locator("#standings .standings-table").first().waitFor();await page.screenshot({path:dest+"/"+name+"-standings.png"});}assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));assert.deepEqual(errors,[]);scenarios.push({path,width,theme,pass:true,scoreMode});}catch(e){scenarios.push({path,width,theme,pass:false,error:e.message});console.log(name,e.message)}
 }
 await context.close();
 }
 // Exercise continuous entry and stale-editor protection in the actual desktop workbench.
 const p=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:"reduce",serviceWorkers:"block"});const errors=[];p.on("pageerror",e=>errors.push(e.message));
 try{await p.goto(base+"/single-elimination/8-team/");await p.locator("#open-example").click();await p.locator("#score-next").click();
 await p.locator("#score-content input").nth(0).fill("4");await p.locator("#score-content input").nth(1).fill("1");await p.getByRole("button",{name:"Save & next",exact:true}).click();assert.equal(await p.locator("#score-dialog").evaluate(d=>d.open&&d.classList.contains("arena-inline")),true);assert.equal(await p.locator("#metric-played").innerText(),"1");
 await p.locator("#undo").click();await p.locator("#score-dialog").waitFor({state:"hidden"});assert.equal(await p.locator("#metric-played").innerText(),"0");
 await p.locator("#score-next").click();await p.locator("#close-score").click();await p.locator("#score-dialog").waitFor({state:"hidden"});
 await p.locator("#score-next").click();await p.setViewportSize({width:390,height:900});await p.locator("#score-dialog").waitFor({state:"hidden"});await p.locator("#score-next").click();assert.equal(await p.locator("#score-dialog").evaluate(d=>d.matches(":modal")),true);await p.keyboard.press("Escape");await p.locator("#score-dialog").waitFor({state:"hidden"});assert.deepEqual(errors,[]);scenarios.push({scope:"inline-continuous-undo-resize",pass:true});
 }catch(e){scenarios.push({scope:"inline-continuous-undo-resize",pass:false,error:e.message});console.log("Inline lifecycle",e.message);await p.screenshot({path:dest+"/inline-lifecycle-error.png"}).catch(()=>{})}finally{await p.close()}
 // Full production wizard, six approved public formats, both screen widths.
 for(const mode of ["single-elimination","double-elimination","round-robin","league-schedule","swiss-system","3-game-guarantee"])for(const width of [390,1440]){
 const p=await browser.newPage({viewport:{width,height:900},reducedMotion:"reduce",serviceWorkers:"block"}),errors=[];p.on("pageerror",e=>errors.push(e.message));const name="wizard-"+mode+"-"+width;
 try{
 await p.goto(base+"/"+mode+"/?teams=10");await p.locator("#wizard-names").waitFor();await p.locator("#arena-wizard-clear").click();await p.locator("#wizard-next").click();assert.match(await p.locator("#wizard-error").innerText(),/participant names/);
 const n=mode==="3-game-guarantee"?6:10;
 const roster=Array.from({length:n},(_,i)=>"Entrant "+(i+1));
 await p.locator("#wizard-names").fill(roster.join("\n"));assert.match(await p.locator("#wizard-count").innerText(),new RegExp(n+" participants"));
 if(mode.includes("elimination")){assert.match(await p.locator("#plan-diagram svg").innerHTML(),/Entrant 10/);assert.match(await p.locator("#plan-note").innerText(),/Full seeded tree/);}
 await p.screenshot({path:dest+"/"+name+"-roster.png",fullPage:true});await p.locator("#wizard-next").click();await p.locator('[data-wizard-step="1"]').waitFor();
 if(mode==="round-robin"||mode==="league-schedule"){await p.locator("#wizard-cycles").selectOption("2");assert.equal(await p.locator("#plan-metrics strong").first().innerText(),"90");}
 if(mode==="swiss-system"){await p.locator("#wizard-rounds").fill("2");await p.locator("#wizard-rounds").blur();assert.equal(await p.locator("#plan-metrics strong").first().innerText(),"10");}
 await p.locator("#wizard-next").click();await p.locator('[data-wizard-step="2"]').waitFor();await p.locator("#wizard-courts").fill("3");
 await p.locator("#wizard-next").click();await p.locator('[data-wizard-step="3"]').waitFor();await p.locator("#wizard-name").fill("Arena Winter Open");await p.locator("#wizard-next").click();
 await p.locator(".workspace").waitFor();assert.equal(await p.locator("#result-title").textContent(),"Arena Winter Open");assert.equal(await p.locator("#metric-teams").innerText(),String(n));assert.equal(await p.locator("#courts").inputValue(),"3");
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));assert.deepEqual(errors,[]);await p.screenshot({path:dest+"/"+name+"-created.png"});scenarios.push({scope:"production-wizard",mode,width,pass:true});
 }catch(e){scenarios.push({scope:"production-wizard",mode,width,pass:false,error:e.message});console.log(name,e.message);await p.screenshot({path:dest+"/"+name+"-error.png"}).catch(()=>{})}finally{await p.close()}
 }
 assert.equal(results.length,228);assert.equal(scenarios.length,21);assert.equal(results.filter(r=>!r.pass).length+scenarios.filter(r=>!r.pass).length,0);
}finally{await browser?.close();server.kill();await writeFile(dest+"/report.json",JSON.stringify({scope:"real pages isolated preview, not design lock or production acceptance",results,scenarios},null,2))}
