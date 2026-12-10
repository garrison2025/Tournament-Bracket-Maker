import {chromium} from "playwright";import {mkdir,readFile,writeFile} from "node:fs/promises";import {spawn,execFileSync} from "node:child_process";import {createHash} from "node:crypto";import assert from "node:assert/strict";
const dest="release-evidence/ui/print-deployment";await mkdir(dest,{recursive:true});
const remote="https://tournament-bracket-maker-64w.pages.dev",deployment=[],prints=[];let browser,server;
const hash=b=>createHash("sha256").update(b).digest("hex");
for(const path of ["/","/single-elimination/8-team/","/assets/style.css","/assets/app.mjs","/assets/theme.mjs"]){
 try{const local=await readFile("dist"+path+(path.endsWith("/")?"index.html":"")),res=await fetch(remote+path,{cache:"no-store",signal:AbortSignal.timeout(15000)}),body=Buffer.from(await res.arrayBuffer());deployment.push({path,status:res.status,finalURL:res.url,expected:hash(local),actual:hash(body),match:res.ok&&hash(local)===hash(body)})}catch(e){deployment.push({path,match:false,error:e.message})}
}
console.log("Deployment byte comparison",JSON.stringify(deployment.map(({path,status,match,error})=>({path,status,match,error}))));
try{
 server=spawn("python3",["-m","http.server","4182","--directory","dist"],{stdio:"ignore"});const base="http://127.0.0.1:4182";
 for(let i=0;i<40;i++){try{if((await fetch(base)).ok)break}catch{}await new Promise(r=>setTimeout(r,250))}
 browser=await chromium.launch({channel:"chrome"});
 for(const scenario of [
 {name:"a4-landscape-fit",route:"/single-elimination/8-team/",paper:"A4",orientation:"landscape",layout:"fit",blank:false,size:[841.89,595.28]},
 {name:"letter-portrait-blank",route:"/double-elimination/6-team/",paper:"Letter",orientation:"portrait",layout:"tiles",blank:true,size:[612,792]},
 {name:"a3-landscape-matches",route:"/round-robin/",paper:"A3",orientation:"landscape",layout:"matches",blank:false,size:[1190.55,841.89]},
 {name:"letter-long-names-64",route:"/double-elimination/",paper:"Letter",orientation:"landscape",layout:"tiles",blank:false,size:[792,612],long:true},
 {name:"a4-filtered-schedule",route:"/round-robin/4-team/",paper:"A4",orientation:"landscape",layout:"schedule",blank:false,size:[841.89,595.28]},
 {name:"letter-standings",route:"/round-robin/4-team/",paper:"Letter",orientation:"portrait",layout:"standings",blank:false,size:[612,792]}
 ]){
 const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:"reduce"});try{
  await page.goto(base+scenario.route);await page.locator("#plan-metrics strong").first().waitFor();if(scenario.long){const names=Array.from({length:64},(_,i)=>"Team "+(i+1)+" LONG-ROSTER-KEY "+ "W".repeat(58));await page.locator("#wizard-names").fill(names.join("\n"));for(let i=0;i<4;i++)await page.locator("#wizard-next").click();}else await page.locator("#open-example").click();
  if(scenario.layout==="schedule"){await page.locator('[data-view="schedule"]').click();await page.locator("#make-schedule").click();await page.locator("#schedule-filter-team").selectOption("T1");}
  await page.locator("#print").click();await page.locator("#paper").selectOption(scenario.paper);await page.locator("#orientation").selectOption(scenario.orientation);await page.locator("#print-layout").selectOption(scenario.layout);if(scenario.blank)await page.locator("#print-blank").check();await page.locator("#print-preview").click();
  const planned=await page.locator("#print-output .print-sheet").count();assert.ok(planned>0);
  await page.evaluate(()=>{window.print=()=>{window.__printInvoked=document.body.classList.contains("printing")};document.querySelector("#print-now").click()});
  assert.ok(await page.evaluate(()=>window.__printInvoked));
  await page.evaluate(()=>document.body.classList.add("printing"));await page.emulateMedia({media:"print"});
  const dimensions=await page.locator("#print-output .print-sheet").evaluateAll(nodes=>nodes.map(n=>({height:n.getBoundingClientRect().height,drawing:n.querySelector(".print-drawing")?.getBoundingClientRect().height??null})));console.log("Print layout heights",scenario.name,JSON.stringify(dimensions));const file=dest+"/"+scenario.name+".pdf";await page.pdf({path:file,preferCSSPageSize:true,printBackground:true});
  const info=execFileSync("pdfinfo",[file],{encoding:"utf8"}),actual=Number(info.match(/^Pages:\s+(\d+)/m)?.[1]),size=info.match(/^Page size:\s+([\d.]+) x ([\d.]+) pts/m);
  const content=execFileSync("pdftotext",[file,"-"],{encoding:"utf8"});const sizeOK=!!size&&Math.abs(Number(size[1])-scenario.size[0])<2&&Math.abs(Number(size[2])-scenario.size[1])<2;
  const textOK=(!["schedule","standings"].includes(scenario.layout)||content.includes("Tournament "+scenario.layout))&&content.includes("Tournament")&&(scenario.blank?!/Team \d+/.test(content):/Team \d+/.test(content))&&(!scenario.long||content.includes("LONG-ROSTER-KEY")&&content.includes("participant name key"))&&!content.includes("Close preview")&&!content.includes("BracketLab home");
  const result={...scenario,planned,actual,sizeOK,textOK,passed:planned===actual&&sizeOK&&textOK};prints.push(result);console.log("Print audit",JSON.stringify(result));
  execFileSync("pdftoppm",["-f","1","-l","1","-scale-to","1200","-png",file,dest+"/"+scenario.name],{stdio:"ignore"});
 }catch(e){prints.push({name:scenario.name,passed:false,error:e.message})}finally{await page.close()}
 }
}finally{await browser?.close();server?.kill();await writeFile(dest+"/report.json",JSON.stringify({deployment,prints,physicalPrinter:"not tested",deploymentMatch:deployment.every(x=>x.match)},null,2))}
assert.equal(prints.length,6);assert.equal(prints.filter(x=>!x.passed).length,0,"PDF pagination, paper sizes or contents failed");
