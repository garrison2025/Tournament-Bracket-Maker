import {chromium} from "playwright";import assert from "node:assert/strict";import {spawn} from "node:child_process";
const base="http://127.0.0.1:4204",server=spawn("python3",["-m","http.server","4204","--directory","dist"],{stdio:"ignore"});let browser;
try{for(let i=0;i<40;i++){try{if((await fetch(base)).ok)break}catch{}await new Promise(r=>setTimeout(r,250))}
 browser=await chromium.launch();for(const width of [390,1440]){const ctx=await browser.newContext({viewport:{width,height:900}});try{const p=await ctx.newPage(),errors=[];p.on("pageerror",e=>errors.push(e.message));
 for(const [path,counts] of Object.entries({"/single-elimination/":[26],"/double-elimination/":[17,18,22,32],"/round-robin/":[11,14,16],"/3-game-guarantee/":[5]})){
  for(const n of counts){await p.goto(base+path);await p.locator("[data-extra-presets]").getByRole("link",{name:n+" participants",exact:true}).click();await p.waitForURL(url=>url.pathname===path&&url.searchParams.get("teams")===String(n));assert.equal(await p.locator("#wizard-count").innerText(),n+" participants");for(let i=0;i<4;i++)await p.locator("#wizard-next").click();assert.equal(await p.locator("#metric-teams").innerText(),String(n));}
 }
 // Conditional combination modes are exercised without creating another SEO path.
 for(const n of [4,5]){
  await p.goto(base+"/");await p.locator("#open-example").click();await p.locator("#toggle-settings").click();await p.locator("#mode").selectOption("group-stage");await p.locator("#count").fill(String(n));await p.locator("#fill").click();await p.locator("#generate").click();await p.locator("#setup-dialog").waitFor({state:"hidden"});
  assert.equal(await p.locator("#metric-teams").innerText(),String(n));await p.locator('[data-view="schedule"]').click();await p.locator("#make-schedule").click();await p.locator("#schedule-results table").waitFor();assert.equal(await p.locator("#schedule-results tr").count(),n===4?3:5);
  if(n===4){
   await p.locator('[data-view="matches"]').click();
   for(let i=0;i<2;i++){await p.locator("#score-next").click();await p.locator("#score-content input").nth(0).fill("2");await p.locator("#score-content input").nth(1).fill("0");await p.getByRole("button",{name:"Save result",exact:true}).click();}
   const prompts=[];const handler=async d=>{prompts.push(d.message());if(d.type()==="prompt")await d.accept(d.message().includes("Playoff format")?"2":"1");else await d.accept();};p.on("dialog",handler);
   await p.locator("#stage-advance").click();p.off("dialog",handler);assert.ok(prompts.some(x=>x.includes("Confirm double-elimination")));await p.locator("#quick-save").click();await p.locator('#project-state[data-state="saved"]').waitFor();const saved=await p.evaluate(async()=>{const s=await import("/assets/storage.mjs");return s.load(location.pathname)});assert.equal(saved.data.project.groupLocked,true);assert.equal(saved.data.project.playoffFormat,"double-elimination");assert.ok(saved.data.project.reset);
  }
 }
 assert.deepEqual(errors,[]);console.log("9 count presets and two group-stage intent flows",width,"passed");
 }finally{await ctx.close()}}}finally{await browser?.close();server.kill()}
