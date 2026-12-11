import {chromium} from "playwright";import assert from "node:assert/strict";import {spawn} from "node:child_process";
const server=spawn("python3",["-m","http.server","4184","--directory","dist"],{stdio:"ignore"}),base="http://127.0.0.1:4184";let browser;try{for(let i=0;i<40;i++){try{if((await fetch(base)).ok)break}catch{}await new Promise(r=>setTimeout(r,250))}browser=await chromium.launch();for(const width of [390,1440]){const context=await browser.newContext({viewport:{width,height:900}});try{const page=await context.newPage(),errors=[];page.on("pageerror",e=>errors.push(e.message));await page.goto(base+"/single-elimination/4-team/");await page.locator("#wizard-next").click();await page.locator("#wizard-third-place").check();assert.equal(await page.locator("#plan-metrics strong").first().innerText(),"4");await page.locator("#wizard-next").click();await page.locator("#wizard-next").click();await page.locator("#wizard-next").click();await page.locator("#score-next").waitFor();for(let i=0;i<4;i++){await page.locator("#score-next").click();if(i===3)assert.match(await page.locator("#score-context").innerText(),/Third place/);await page.locator("#score-content input").nth(0).fill("2");await page.locator("#score-content input").nth(1).fill("0");await page.getByRole("button",{name:"Save result",exact:true}).click()}assert.match(await page.locator("#summary").innerText(),/4 completed.*Champion:.*Third place:/);await page.locator("#autosave").check();await page.waitForFunction(()=>document.querySelector("#project-state").dataset.state==="saved");await page.reload();await page.waitForFunction(()=>document.querySelector("#status").textContent.includes("restored"));assert.match(await page.locator("#summary").innerText(),/4 completed.*Champion:.*Third place:/);assert.deepEqual(errors,[]);console.log("Third-place + autosave",width,"passed")}finally{await context.close()}}}finally{await browser?.close();server.kill()}

 // Withdrawal and recovery are exercised in the same mandatory browser job.
{
 const server=spawn("python3",["-m","http.server","4185","--directory","dist"],{stdio:"ignore"}),base="http://127.0.0.1:4185";let browser;
 try{
  for(let i=0;i<40;i++){try{if((await fetch(base)).ok)break}catch{}await new Promise(r=>setTimeout(r,250))}
  browser=await chromium.launch();
  for(const width of [390,1440]){
   const context=await browser.newContext({viewport:{width,height:900}});
   try{
    const page=await context.newPage(),errors=[];page.on("pageerror",e=>errors.push(e.message));page.on("dialog",d=>d.accept());
    await page.goto(base+"/single-elimination/4-team/");
    for(let i=0;i<4;i++)await page.locator("#wizard-next").click();
    await page.locator("#score-next").click();
    await page.locator("#score-content input").nth(0).fill("2");await page.locator("#score-content input").nth(1).fill("1");
    await page.getByRole("button",{name:"Save result",exact:true}).click();
    await page.locator('[data-view="standings"]').click();
    const panel1=page.locator("#participant-management");if(!(await panel1.evaluate(x=>x.open)))await panel1.locator(":scope > summary").click();
    await page.getByRole("button",{name:"Withdraw Team 2 (T2)",exact:true}).click();
    assert.match(await page.locator("#summary").innerText(),/1 completed.*1 withdrawn/);
    await page.locator('[data-view="matches"]').click();
    await page.locator("#match-filter").selectOption("walkover");
    assert.match(await page.locator("#match-rows").innerText(),/Withdrawal walkover/);
    await page.locator("#autosave").check();
    await page.waitForFunction(()=>document.querySelector("#project-state").dataset.state==="saved");
    await page.reload();await page.waitForFunction(()=>document.querySelector("#status").textContent.includes("restored"));
    assert.match(await page.locator("#summary").innerText(),/1 completed.*1 withdrawn/);
    await page.locator("#score-next").click();
    await page.locator("#score-content input").nth(0).fill("3");await page.locator("#score-content input").nth(1).fill("0");
    await page.getByRole("button",{name:"Save result",exact:true}).click();
    assert.match(await page.locator("#summary").innerText(),/Champion:/);
    await page.locator('[data-view="standings"]').click();
    const panel2=page.locator("#participant-management");if(!(await panel2.evaluate(x=>x.open)))await panel2.locator(":scope > summary").click();
    await page.getByRole("button",{name:"Restore Team 2 (T2)",exact:true}).click();
    const summary=await page.locator("#summary").innerText();assert.match(summary,/1 completed/);assert.doesNotMatch(summary,/Champion:|withdrawn/);
    assert.deepEqual(errors,[]);console.log("Withdrawal, reload and dependent result restoration",width,"passed");
   }finally{await context.close()}
  }
 }finally{await browser?.close();server.kill()}
}
