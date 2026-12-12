import {chromium,firefox,webkit} from "playwright";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {mkdir} from "node:fs/promises";
// Explicit opt-in to the existing ad-free HTTPS site; default local test unchanged.
const live=process.env.BRACKET_LIVE_SMOKE==="1";
const base=live?"https://bracketmakertools.com":"http://127.0.0.1:4173";
const server=live?null:spawn("python3",["-m","http.server","4173","--directory","dist"],{stdio:"ignore"});
const dest="release-evidence/arena-live-browser";
if(live)await mkdir(dest,{recursive:true});
// Poll browser locator reads from Node; do not use page-side string eval or bypass CSP.
async function waitForState(read,predicate,description,timeout=30000){
 const until=Date.now()+timeout;let last;
 do{last=await read();if(predicate(last))return;await new Promise(r=>setTimeout(r,100));}while(Date.now()<until);
 throw Error("State timeout: "+description+"; actual="+JSON.stringify(last));
}

try{
 for(let i=0;i<40;i++){try{if((await fetch(base)).ok)break}catch{}await new Promise(r=>setTimeout(r,250))}
 for(const type of [chromium,firefox,webkit]){const browser=await type.launch();try{
 for(const width of [390,1440]){const context=await browser.newContext({viewport:{width,height:900},acceptDownloads:true});try{const page=await context.newPage(),errors=[],unexpected=[];
 if(live)context.on("request",r=>{const u=new URL(r.url());if((["http:","https:"].includes(u.protocol)&&u.origin!==base)||!["GET","HEAD"].includes(r.method()))unexpected.push(r.method()+" "+u.origin+u.pathname)});
 page.on("pageerror",e=>errors.push(e.message));const landing=await page.goto(base+"/");
 if(live){assert.equal(landing.status(),200);assert.doesNotMatch(landing.headers()["x-robots-tag"]||"",/noindex/i);assert.equal(await page.locator('meta[name="robots"]').getAttribute("content"),"index,follow");assert.equal(await page.locator('link[rel="canonical"]').getAttribute("href"),base+"/");assert.equal(await page.locator("html").getAttribute("data-arena-experiment"),"true");}await page.locator("#plan-metrics strong").first().waitFor();const previewExpanded=await page.locator("#preview-zoom").getAttribute("aria-pressed");await page.locator("#preview-zoom").click();assert.equal(await page.locator("#preview-zoom").getAttribute("aria-pressed"),previewExpanded==="true"?"false":"true");await page.locator("#preview-zoom").click();assert.equal(await page.locator("#preview-zoom").getAttribute("aria-pressed"),previewExpanded);await page.locator("#explorer-count").fill("8");await page.locator('[data-format="round-robin"]').click();assert.match(await page.locator("#plan-metrics").innerText(),/28/);assert.equal(await page.locator("#explorer-start").getAttribute("href"),"/round-robin/?teams=8");await page.locator("#explorer-start").click();await page.waitForURL("**/round-robin/?teams=8");await waitForState(()=>page.locator("#wizard-count").textContent(),v=>v==="8 participants","#wizard-count textContent===\"8 participants\"");assert.equal(await page.locator("#wizard-count").innerText(),"8 participants");await page.goto(base+"/double-elimination/6-team/");assert.ok(await page.locator("#wizard").isVisible());await page.locator("#wizard-next").click();await page.locator("#wizard-next").click();await page.locator("#wizard-next").click();await page.locator("#wizard-name").fill("Six team test");await page.locator("#wizard-next").click();await page.locator("#canvas svg").waitFor({state:"attached"});assert.equal(await page.locator("#result-title").innerText(),"Six team test");if(width===390){assert.ok(await page.locator("#round-sheet").isVisible());await page.locator("#round-sheet [data-sheet-match]:enabled").first().click();assert.ok(await page.locator("#score-dialog").isVisible());await page.locator("#close-score").click();}assert.equal(await page.locator("#swiss-field").isVisible(),false);assert.equal(await page.locator("#cycles-field").isVisible(),false);assert.equal(await page.locator(".example-figure img").count(),1);assert.match(await page.locator("#summary").innerText(),/6 teams/);assert.equal(await page.locator("#metric-teams").innerText(),"6");assert.equal(await page.locator("#setup-dialog").isVisible(),false);await page.locator("#editor-reconfigure summary").click();await page.locator('[data-size="8"]').click();await page.locator("#quick-generate").click();await waitForState(()=>page.locator("#summary").textContent(),v=>v?.includes("8 teams"),"#summary textContent.includes(\"8 teams\")");assert.match(await page.locator("#summary").innerText(),/8 teams/);await page.locator("#editor-reconfigure summary").click();await page.locator("#quick-count").fill("6");await page.locator("#quick-generate").click();await waitForState(()=>page.locator("#summary").textContent(),v=>v?.includes("6 teams"),"#summary textContent.includes(\"6 teams\")");assert.match(await page.locator("#summary").innerText(),/6 teams/);await page.locator("#toggle-settings").click();assert.equal(await page.locator("#setup-dialog").isVisible(),true);await page.locator("#close-setup").click();await page.locator("#view-options summary").click();await page.locator("#fit-canvas").click();assert.ok(await page.locator("#diagram-controls").isVisible());const zoomBefore=await page.locator("#board-zoom-value").innerText();await page.locator("#board-zoom-in").click();assert.notEqual(await page.locator("#board-zoom-value").innerText(),zoomBefore);await page.locator("#jump-round").selectOption("1");assert.equal(await page.locator("#jump-round").inputValue(),"1");await page.locator("#board-fit").click();await page.locator("#canvas svg [data-match]").first().press("Enter");assert.ok(await page.locator("#score-dialog").isVisible());await page.locator("#score-content input").nth(0).fill("3");await page.locator("#score-content input").nth(1).fill("1");if(live){assert.equal(await page.locator("#score-dialog").evaluate(d=>d.matches(":modal")),width===390);await page.screenshot({path:dest+"/"+type.name()+"-"+width+"-score.png"});}await page.getByRole("button",{name:"Save result"}).click();assert.match(await page.locator("#summary").innerText(),/1 completed/);assert.equal(await page.locator("#score-dialog").isVisible(),false);await page.locator("#undo").click();assert.match(await page.locator("#summary").innerText(),/0 completed/);await page.locator("#view-options summary").click();await page.locator("#theme-toggle").click();assert.equal(await page.locator("#canvas").getAttribute("data-theme"),"light");assert.equal(await page.locator("#view-options").getAttribute("open"),null);await page.locator("#view-options summary").click();await page.locator("#theme-toggle").click();await page.locator("#view-options summary").click();
 await page.locator('[data-view="matches"]').click();assert.equal(await page.locator("#view-options").getAttribute("open"),null);const match=page.locator(".match").first();await match.locator("input").nth(0).fill("3");await match.locator("input").nth(1).fill("1");await match.locator("button").click();assert.match(await page.locator("#summary").innerText(),/1 completed/);
 await page.locator("#undo").click();assert.match(await page.locator("#summary").innerText(),/0 completed/);
 await page.locator("#redo").click();assert.match(await page.locator("#summary").innerText(),/1 completed/);
 await page.locator("#save").click();await page.locator('#project-state[data-state="saved"]').waitFor();await waitForState(()=>page.locator("#status").textContent(),v=>v?.includes("Saved locally"),"#status textContent.includes(\"Saved locally\")");
 const dl=page.waitForEvent("download");await page.locator("#json").click();assert.equal((await dl).suggestedFilename(),"tournament.json");
 await page.reload();await waitForState(async()=>((await page.locator("main").getAttribute("class")||"").split(/\s+/).includes("editor-open"))||(await page.locator("#resume-local").isVisible()&&await page.locator("#resume-local").isEnabled()),Boolean,"editor open or enabled local resume");if(await page.locator("#resume-local").isVisible())await page.locator("#resume-local").click();await waitForState(()=>page.locator("#status").textContent(),v=>v?.includes("restored"),"#status textContent.includes(\"restored\")");assert.match(await page.locator("#summary").innerText(),/1 completed/);
 await page.locator('[data-view="standings"]').click();assert.match(await page.locator("#standings").innerText(),/Knockout tournament/);await page.locator('[data-view="schedule"]').click();await page.locator("#make-schedule").click();await page.locator("#schedule-results table").waitFor();assert.ok(await page.locator("#schedule-results table").count());assert.equal(await page.locator(".schedule-metrics>div").count(),3);await page.getByText("Schedule load and waiting times",{exact:true}).click();assert.equal(await page.locator(".schedule-quality:not(#schedule-review) .schedule-quality-list li").count(),6);assert.match(await page.locator(".schedule-quality:not(#schedule-review)").innerText(),/Court match counts:/);await page.getByText("Schedule load and waiting times",{exact:true}).click();const locked=page.locator("#schedule-results input[type=checkbox]").first();await locked.check();await page.locator("#make-schedule").click();await waitForState(()=>page.locator("#status").textContent(),v=>v==="Schedule planned.","#status textContent===\"Schedule planned.\"");assert.ok(await page.locator("#schedule-results input[type=checkbox]:checked").count());assert.equal(await page.locator("#autosave").isChecked(),true);await page.locator("#autosave").uncheck();await page.locator("#autosave").check();await waitForState(()=>page.locator("#status").textContent(),v=>v?.includes("Saved locally"),"#status textContent.includes(\"Saved locally\")");await waitForState(()=>page.locator("#project-state").getAttribute("data-state"),v=>v==="saved","#project-state dataset.state===\"saved\"");
 await page.reload();
 try{await waitForState(()=>page.locator("#status").textContent(),v=>v?.includes("restored"),"#status textContent.includes(\"restored\")",5000)}
 catch(error){
  console.log("Autosave restore state",await page.evaluate(()=>({
   route:location.pathname,
   auto:localStorage.getItem("bracket-autosave"),
   key:localStorage.getItem("bracket-project:"+location.pathname),
   status:document.querySelector("#status").textContent,
   error:document.querySelector("#error").textContent,
   editor:document.querySelector("main").classList.contains("editor-open")
  })));
  throw error;
 }
 assert.match(await page.locator("#summary").innerText(),/1 completed/);assert.equal(await page.locator("#autosave").isChecked(),true);assert.equal(await page.evaluate(()=>localStorage.getItem("bracket-autosave")),"true");const primaryEvent=await page.locator("#projects").inputValue();assert.match(primaryEvent,/^event:[0-9a-f]{32}$/);
 await page.locator("#print").click();await page.locator("#paper").selectOption("Letter");await page.locator("#print-blank").check();await page.locator("#print-preview").click();assert.ok(await page.locator("#print-output .print-sheet").count());assert.ok(!(await page.locator("#print-output").innerText()).includes("Team 1"));await page.getByRole("button",{name:"Close preview"}).click();assert.ok(!(await page.locator("#print-output").isVisible()));assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2),true);await page.locator("#autosave").uncheck();
 await page.locator("#score-next").click();
 const previousMatch=await page.locator("#score-context").innerText();
 await page.locator("#score-content input").nth(0).fill("2");
 await page.locator("#score-content input").nth(1).fill("0");
 await page.getByRole("button",{name:"Save & next",exact:true}).click();
 assert.ok(await page.locator("#score-dialog").isVisible());
 assert.notEqual(await page.locator("#score-context").innerText(),previousMatch);
 assert.equal(await page.locator("#score-content input").nth(0).inputValue(),"");
 assert.match(await page.locator("#summary").innerText(),/2 completed/);
 await page.locator("#close-score").click();
 assert.match(await page.locator("#project-state").innerText(),/Unsaved changes/);
 await page.locator("#quick-save").click();
 await waitForState(()=>page.locator("#project-state").getAttribute("data-state"),v=>v==="saved","#project-state dataset.state===\"saved\"");
 page.once("dialog",dialog=>dialog.accept("Second project"));
 await page.locator("#new-project").click();
 await waitForState(()=>page.locator("#project-state").textContent(),v=>v?.includes("Second project · Saved locally"),"#project-state textContent.includes(\"Second project · Saved locally\")");
 await page.locator('[data-view="schedule"]').click();
 await page.locator("#courts").fill("5");
 await page.locator("#courts").press("Tab");
 await page.locator("#quick-save").click();
 await waitForState(()=>page.locator("#project-state").getAttribute("data-state"),v=>v==="saved","#project-state dataset.state===\"saved\"");
 await page.locator("#projects").selectOption(primaryEvent);
 await waitForState(()=>page.locator("#project-state").textContent(),v=>v==="Saved locally","#project-state textContent===\"Saved locally\"");
 assert.equal(await page.locator("#courts").inputValue(),"2");
 assert.ok(await page.locator("#undo").isDisabled());
 await page.locator("#projects").selectOption("project:Second project");
 await waitForState(()=>page.locator("#project-state").textContent(),v=>v?.includes("Second project · Saved locally"),"#project-state textContent.includes(\"Second project · Saved locally\")");
 assert.equal(await page.locator("#courts").inputValue(),"5");
 // Duplicate name must not overwrite the first project or change the active identity.
 page.once("dialog",dialog=>dialog.accept("Second project"));await page.locator("#new-project").click();await waitForState(()=>page.locator("#error").textContent(),v=>v?.includes("already the current project"),"#error textContent.includes(\"already the current project\")");assert.equal(await page.locator("#projects").inputValue(),"project:Second project");
 await page.locator('[data-view="schedule"]').click();
 await page.locator("#courts").fill("6");await page.locator("#courts").press("Tab");page.once("dialog",dialog=>dialog.dismiss());await page.locator("#projects").selectOption(primaryEvent);await waitForState(()=>page.locator("#projects").inputValue(),v=>v==="project:Second project","#projects value===\"project:Second project\"");assert.equal(await page.locator("#courts").inputValue(),"6");assert.match(await page.locator("#project-state").innerText(),/Unsaved changes/);await page.locator("#courts").fill("5");await page.locator("#courts").press("Tab");await page.locator("#quick-save").click();await waitForState(()=>page.locator("#project-state").getAttribute("data-state"),v=>v==="saved","#project-state dataset.state===\"saved\"");
 await page.reload();
 await page.locator("#resume-local").click();
 await waitForState(()=>page.locator("#project-state").textContent(),v=>v?.includes("Second project · Saved locally"),"#project-state textContent.includes(\"Second project · Saved locally\")");
 assert.equal(await page.locator("#courts").inputValue(),"5");
 if(width===1440){
  await page.goto(base+"/");
  await page.locator("#explorer-count").fill("24");
  await page.locator('[data-format="round-robin"]').click();
  await page.locator("#open-example").click();
  await page.locator('[data-view="matches"]').click();
  assert.match(await page.locator("#match-range").innerText(),/1–24 of 276/);
  await page.locator("#match-next").click();
  assert.match(await page.locator("#match-range").innerText(),/25–48 of 276/);
  await page.locator("#search").fill("M276");
  assert.equal(await page.locator("#match-rows [data-match]").getAttribute("data-match"),"M276");
  await page.locator("#match-filter").selectOption("completed");
  assert.match(await page.locator("#match-rows").innerText(),/No matches match these filters/);
 }
 assert.deepEqual(errors,[]);if(live){assert.deepEqual(unexpected,[],"Unexpected cross-origin or non-read network traffic");await page.screenshot({path:dest+"/"+type.name()+"-"+width+"-final.png"});}console.log(live?"LIVE HTTPS":"LOCAL",type.name(),width,"passed");
 }finally{await context.close()}}
 }finally{await browser.close()}}
}finally{server?.kill()}
