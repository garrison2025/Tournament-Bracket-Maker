import {chromium} from "playwright";import assert from "node:assert/strict";import {spawn} from "node:child_process";
const server=spawn("python3",["-m","http.server","4186","--directory","dist"],{stdio:"ignore"}),base="http://127.0.0.1:4186";let browser;
const view=async(page,name)=>{await page.locator('[data-view="'+name+'"]').click();if(name==="standings"){const panel=page.locator("#participant-management");if(!(await panel.evaluate(x=>x.open)))await panel.locator(":scope > summary").click();}};
async function create(page,route,n){await page.goto(base+route);await page.locator("#wizard-names").fill(Array.from({length:n},(_,i)=>"Team "+(i+1)).join("\n"));for(let i=0;i<4;i++)await page.locator("#wizard-next").click();await page.locator("#score-next").waitFor();}
async function score(page){await page.locator("#score-next").click();await page.locator("#score-content input").nth(0).fill("3");await page.locator("#score-content input").nth(1).fill("0");await page.getByRole("button",{name:"Save result",exact:true}).click();}
async function saveReload(page){await page.locator("#autosave").check();await page.waitForFunction(()=>document.querySelector("#project-state").dataset.state==="saved");await page.reload();await page.waitForFunction(()=>document.querySelector("#status").textContent.includes("restored"));}
try{
 for(let i=0;i<40;i++){try{if((await fetch(base)).ok)break}catch{}await new Promise(r=>setTimeout(r,250))}
 browser=await chromium.launch();
 for(const width of [390,1440]){
  for(const format of ["round-robin","swiss-system"]){
   const context=await browser.newContext({viewport:{width,height:900}});
   try{
    const page=await context.newPage(),errors=[];page.on("pageerror",e=>errors.push(e.message));page.on("dialog",d=>d.accept());
    await create(page,"/"+format+"/",format==="round-robin"?4:8);
    if(format==="round-robin"){
     await score(page);await view(page,"standings");await page.locator("#withdrawal-policy").selectOption("void");
     await page.getByRole("button",{name:"Withdraw Team 1 (T1)",exact:true}).click();
     assert.match(await page.locator("#summary").innerText(),/0 completed.*1 withdrawn/);
     assert.ok(await page.locator("#withdrawal-policy").isDisabled());
     await view(page,"matches");await page.locator("#match-filter").selectOption("void");assert.match(await page.locator("#match-rows").innerText(),/Void result/);
     await saveReload(page);await view(page,"standings");assert.equal(await page.locator("#withdrawal-policy").inputValue(),"void");const history=page.locator("#standings details").filter({has:page.getByText(/Event history ·/)}).first();await history.locator(":scope > summary").click();assert.match(await history.innerText(),/withdraw/);assert.match(await history.innerText(),/result/);await page.getByRole("button",{name:"Restore Team 1 (T1)",exact:true}).click();assert.match(await page.locator("#summary").innerText(),/1 completed/);await page.locator("#undo").click();await page.locator("#redo").click();const latest=page.locator("#standings details").filter({has:page.getByText(/Event history ·/)}).first();await latest.locator(":scope > summary").click();assert.match(await latest.innerText(),/redo/);assert.match(await latest.innerText(),/undo/);
    }else{
     await view(page,"standings");await page.getByRole("button",{name:"Withdraw Team 1 (T1)",exact:true}).click();await page.getByRole("button",{name:"Re-pair unplayed round",exact:true}).click();
     assert.match(await page.locator("#summary").innerText(),/3 ready.*1 withdrawn/);
     await saveReload(page);assert.match(await page.locator("#summary").innerText(),/3 ready.*1 withdrawn/);
     for(let i=0;i<3;i++)await score(page);
     await view(page,"standings");await page.getByRole("button",{name:"Restore Team 1 (T1)",exact:true}).click();
     await page.locator("#stage-next").click();assert.match(await page.locator("#summary").innerText(),/3 completed.*4 ready/);
    }
    assert.deepEqual(errors,[]);console.log("Withdrawal policy / pairing and reload",format,width,"passed");
   }finally{await context.close()}
  }
 }
}finally{await browser?.close();server.kill()}
