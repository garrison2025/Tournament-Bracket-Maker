import {chromium} from "playwright";import assert from "node:assert/strict";import {spawn} from "node:child_process";
const server=spawn("python3",["-m","http.server","4217","--directory","dist"],{stdio:"ignore"}),base="http://127.0.0.1:4217";
let browser;
try{
 for(let i=0;i<40;i++){try{if((await fetch(base)).ok)break}catch{}await new Promise(r=>setTimeout(r,250))}
 browser=await chromium.launch();
 for(const width of [390,1440]){
  const ctx=await browser.newContext({viewport:{width,height:900},acceptDownloads:true});try{
   const p=await ctx.newPage(),errors=[];p.on("pageerror",e=>errors.push(e.message));
   p.on("dialog",async d=>{if(d.type()==="prompt"){if(d.message().includes("roster label"))await d.accept("Club roster");else if(d.message().includes("new project name"))await d.accept("Rematch");else if(d.message().includes("Draw seed"))await d.accept("42");else await d.accept()}else await d.accept()});
   await p.goto(base+"/3-game-guarantee/?teams=8");
   const names=Array.from({length:8},(_,i)=>"Club "+(i+1));await p.locator("#wizard-names").fill(names.join("\n"));
   await p.locator("#wizard-rosters summary").click();
   await p.locator("#wizard-rosters-save").click();await p.locator("#wizard-rosters-select").locator('option[value="Club roster"]').waitFor({state:"attached"});
   await p.locator("#wizard-names").fill("Other 1\nOther 2");await p.locator("#wizard-rosters-select").selectOption("Club roster");await p.locator("#wizard-rosters-load").click();assert.equal(await p.locator("#wizard-names").inputValue(),names.join("\n"));
   await p.locator("#wizard-rosters summary").click();await p.locator("#wizard-next").click();await p.locator("#wizard-next").click();
   await p.locator("#wizard-window").fill("60");assert.match(await p.locator("#wizard-capacity").innerText(),/Window too short/);
   await p.locator("#wizard-window").fill("240");assert.match(await p.locator("#wizard-capacity").innerText(),/13 planned matches.*210 min minimum elapsed.*Capacity not ruled out/);
   await p.locator("#wizard-next").click();await p.locator("#wizard-next").click();
   await p.locator("#score-next").click();await p.locator("#score-content input").nth(0).fill("2");await p.locator("#score-content input").nth(1).fill("1");await p.getByRole("button",{name:"Save result",exact:true}).click();
   await p.locator("#quick-save").click();await p.locator('#project-state[data-state="saved"]').waitFor();
   await p.locator("#rematch-project").click();await p.locator("#project-state").filter({hasText:"Rematch · Saved locally"}).waitFor();assert.match(await p.locator("#summary").innerText(),/0 completed/);
   const pair=await p.evaluate(async()=>{const s=await import("/assets/storage.mjs");return [await s.load(location.pathname),await s.load("project:Rematch"),await s.load("roster-library:v1")]});
   assert.equal(pair[0].data.project.matches.filter(m=>m.result).length,1);assert.equal(pair[1].data.project.matches.filter(m=>m.result).length,0);assert.equal(pair[1].data.project.draw.seed,42);assert.deepEqual(pair[2].data.rows[0].names,names);
   await p.locator('[data-view="schedule"]').click();assert.match(await p.locator("#schedule-capacity").innerText(),/13 planned matches/);await p.locator("#make-schedule").click();await p.locator("#schedule-results table").waitFor();assert.match(await p.locator("#schedule-results").innerText(),/Latest placed match ends at minute/);
   // Fresh browser route: one-click creation and reuse, without touching the existing named project.
   await p.goto(base+"/single-elimination/4-team/");await p.locator("#wizard-names").fill("One\nTwo\nThree\nFour");await p.locator("#wizard-quick").click();await p.locator("#score-next").waitFor();assert.equal(await p.locator("#metric-teams").innerText(),"4");
   await p.locator('[data-view="standings"]').click();await p.locator("#participant-management summary").click();await p.getByRole("button",{name:"Check in One (T1)",exact:true}).click();await p.getByRole("button",{name:"Undo check-in One (T1)",exact:true}).waitFor();await p.locator('[data-view="bracket"]').click();
   await p.locator("#score-next").click();await p.locator('[data-clock-action="start"]').click();await p.locator('[data-clock-state]').filter({hasText:"Running"}).waitFor();await p.locator('[data-clock-action="pause"]').click();await p.locator('[data-clock-action="start"]').waitFor();assert.equal(await p.locator('[data-clock-action="start"]').isEnabled(),true);
   await p.locator("#close-score").click();await p.locator("#quick-save").click();await p.locator('#project-state[data-state="saved"]').waitFor();const matchday=await p.evaluate(async()=>{const s=await import("/assets/storage.mjs");return (await s.load(location.pathname)).data.project.matchday});assert.equal(matchday.checkins[0].id,"T1");assert.equal(matchday.timers[0].startedAt,null);
   await p.goto(base+"/single-elimination/6-team/");await p.locator("#wizard-next").click();await p.locator("#wizard-best").selectOption("7");await p.locator("#wizard-next").click();await p.locator("#wizard-next").click();await p.locator("#wizard-next").click();
   await p.locator("#score-next").click();await p.getByText("Record individual game scores (optional)",{exact:true}).click();await p.getByLabel("Individual game scores").fill("11, 5\n8, 11");await p.locator("#save-game-progress").click();assert.match(await p.locator("#summary").innerText(),/0 completed/);
   await p.locator("#close-score").click();await p.locator("#quick-save").click();await p.locator('#project-state[data-state="saved"]').waitFor();await p.reload();await p.locator("#resume-local").click();await p.locator("#status").filter({hasText:"restored"}).waitFor();await p.locator("#score-next").click();assert.equal(await p.getByLabel("Individual game scores").inputValue(),"11, 5\n8, 11");await p.getByLabel("Individual game scores").fill("11, 5\n8, 11\n11, 7\n11, 6\n11, 9");await p.getByRole("button",{name:"Save result",exact:true}).click();assert.match(await p.locator("#summary").innerText(),/1 completed/);
   assert.deepEqual(errors,[]);console.log("Roster save/reuse, rematch source preservation, capacity, schedule and quick creation",width,"passed");
  }finally{await ctx.close()}
 }
}finally{await browser?.close();server.kill()}
