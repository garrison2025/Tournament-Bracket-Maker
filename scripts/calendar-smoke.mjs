import {chromium} from "playwright";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {readFile} from "node:fs/promises";
const server=spawn("python3",["-m","http.server","4186","--directory","dist"],{stdio:"ignore"}),base="http://127.0.0.1:4186";let browser;
const windows="2027-01-10,09:00,10:00\n2027-01-11,09:00,10:00";
try{
 for(let i=0;i<40;i++){try{if((await fetch(base)).ok)break}catch{}await new Promise(r=>setTimeout(r,250))}
 browser=await chromium.launch();
 for(const width of [390,1440]){
  const context=await browser.newContext({viewport:{width,height:900},acceptDownloads:true});
  try{const page=await context.newPage(),errors=[];page.on("pageerror",e=>errors.push(e.message));await page.goto(base+"/round-robin/4-team/");await page.locator("#open-example").click();await page.locator('[data-view="schedule"]').click();
   await page.getByText("Calendar dates & time zone",{exact:true}).click();await page.locator("#event-zone").fill("America/New_York");await page.getByText("Repeat a weekly time window",{exact:true}).click();await page.locator("#weekly-first").fill("2027-01-10");await page.locator("#weekly-start").fill("09:00");await page.locator("#weekly-end").fill("10:00");await page.locator("#weekly-count").fill("2");await page.locator("#weekly-apply").click();assert.equal(await page.locator("#event-windows").inputValue(),"2027-01-10,09:00,10:00\n2027-01-17,09:00,10:00");await page.locator("#event-windows").fill(windows);await page.locator("#rest").fill("0");await page.locator("#rest").press("Tab");
   await page.locator("#make-schedule").click();await page.locator("#schedule-results table").waitFor();assert.equal(await page.locator("#schedule-results tr").count(),7);assert.match(await page.locator("#schedule-results table").innerText(),/11\/01\/2027/);await page.getByText("Schedule validation & fixture balance",{exact:true}).click();await page.locator("#schedule-check").click();assert.match(await page.locator("#schedule-check-status").innerText(),/6 placed \/ 6 currently eligible/);assert.equal(await page.locator("#schedule-side-balance li").count(),4);const validationDownload=page.waitForEvent("download");await page.locator("#schedule-review-download").click();const validation=JSON.parse(await readFile(await(await validationDownload).path(),"utf8"));assert.equal(validation.validPlacedSlots,true);assert.equal(validation.completeKnownSchedule,true);assert.equal(validation.sideBalance.participants.length,4);
   await page.locator("#schedule-filter-team").selectOption("T1");assert.equal(await page.locator("#schedule-results tr").count(),4);assert.match(await page.locator("#schedule-filter-count").innerText(),/3 of 6/);const icsDownload=page.waitForEvent("download");await page.locator("#schedule-ics").click();const ics=await readFile(await(await icsDownload).path(),"utf8");assert.equal((ics.match(/BEGIN:VEVENT/g)||[]).length,3);assert.match(ics,/DTSTART:2027011[01]T/);
   await page.getByRole("button",{name:"Print filtered schedule"}).click();assert.equal(await page.locator("#print-layout").inputValue(),"schedule");await page.locator("#print-preview").click();assert.equal(await page.locator("#print-output .print-sheet tr").count(),4);assert.match(await page.locator("#print-output .print-sheet").innerText(),/Team 1/);await page.locator("#print-output").getByRole("button",{name:"Close preview"}).click();await page.getByRole("button",{name:"Reset filters"}).click();assert.equal(await page.locator("#schedule-results tr").count(),7);
   const downloading=page.waitForEvent("download");await page.locator("#csv").click();const csv=await readFile(await(await downloading).path(),"utf8");assert.match(csv,/America\/New_York/);assert.match(csv,/11\/01\/2027/);
   await page.locator("#schedule-results input[type=checkbox]").first().check();await page.locator("#autosave").check();await page.waitForFunction(()=>document.querySelector("#project-state").dataset.state==="saved");
   await page.reload();await page.waitForFunction(()=>document.querySelector("#status").textContent.includes("restored"));await page.locator('[data-view="schedule"]').click();assert.equal(await page.locator("#event-windows").inputValue(),windows);assert.equal(await page.locator("#event-zone").inputValue(),"America/New_York");
   await page.locator("#make-schedule").click();await page.locator("#schedule-results table").waitFor();assert.equal(await page.locator("#schedule-results input:checked").count(),1);
   if(!await page.locator("#event-zone").isVisible())await page.getByText("Calendar dates & time zone",{exact:true}).click();await page.locator("#event-zone").fill("UTC");await page.locator("#event-zone").press("Tab");await page.locator("#make-schedule").click();await page.waitForFunction(()=>document.querySelector("#error").textContent.includes("Unlock existing matches"));
   assert.deepEqual(errors,[]);console.log("Dated scheduling and local settings restore",width,"passed")
  }finally{await context.close()}
 }
}finally{await browser?.close();server.kill()}

{
 const server=spawn("python3",["-m","http.server","4187","--directory","dist"],{stdio:"ignore"}),base="http://127.0.0.1:4187";let browser;
 try{
  for(let i=0;i<40;i++){try{if((await fetch(base)).ok)break}catch{}await new Promise(r=>setTimeout(r,250))}
  browser=await chromium.launch();
  for(const width of [390,1440]){const context=await browser.newContext({viewport:{width,height:900}});try{
   const page=await context.newPage(),errors=[];page.on("pageerror",e=>errors.push(e.message));
   await page.goto(base+"/round-robin/4-team/");await page.locator("#open-example").click();await page.locator('[data-view="schedule"]').click();
   await page.getByText("Participant availability & court travel",{exact:true}).click();
   await page.locator("#participant-unavailable").fill("T1,0,90");await page.locator("#court-travel").fill("1,2,10\n2,1,15");await page.locator("#court-travel").press("Tab");
   await page.locator("#make-schedule").click();await page.waitForFunction(()=>document.querySelector("#status").textContent==="Schedule planned.");
   const row=page.locator("#schedule-results tr").filter({has:page.getByRole("cell",{name:"M1",exact:true})});const start=()=>row.locator("td").nth(3).innerText();
   assert.ok(Number(await start())>=90);
   const before=await start();page.once("dialog",d=>d.accept("1,0,0"));await page.getByRole("button",{name:"Edit schedule M1",exact:true}).click();assert.equal(await start(),before);assert.match(await page.locator("#schedule-feedback").innerText(),/unavailable time/);
   page.once("dialog",d=>d.accept("1,600,0"));await page.getByRole("button",{name:"Edit schedule M1",exact:true}).click();assert.equal(await start(),"600");
   await row.locator("input").check();assert.ok(await row.getByRole("button").isDisabled());
   await page.locator("#autosave").check();await page.waitForFunction(()=>document.querySelector("#project-state").dataset.state==="saved");
   await page.reload();await page.waitForFunction(()=>document.querySelector("#status").textContent.includes("restored"));await page.locator('[data-view="schedule"]').click();
   assert.equal(await start(),"600");assert.equal(await page.locator("#participant-unavailable").inputValue(),"T1,0,90");assert.equal(await page.locator("#court-travel").inputValue(),"1,2,10\n2,1,15");assert.ok(await row.locator("input").isChecked());assert.deepEqual(errors,[]);
   console.log("Availability, travel, manual editing and exact schedule restoration",width,"passed");
  }finally{await context.close()}}
 }finally{await browser?.close();server.kill()}
}
