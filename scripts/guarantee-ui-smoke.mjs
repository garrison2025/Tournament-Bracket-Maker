import {chromium} from "playwright";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {readFile} from "node:fs/promises";
import {createTournament,record,advanceGroups} from "../src/engine.mjs";
const server=spawn("python3",["-m","http.server","4205","--directory","dist"],{stdio:"ignore"}),base="http://127.0.0.1:4205";
const names=n=>Array.from({length:n},(_,i)=>"Team "+(i+1));
let browser;
async function backup(p){
 const dl=p.waitForEvent("download");await p.locator("#json").click();
 return JSON.parse(await readFile(await (await dl).path(),"utf8"));
}
async function restore(p,project){
 await p.locator("#import").setInputFiles({name:"fixture.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify({version:1,project,history:[],locks:[]}))});
 await p.locator("#status").filter({hasText:"Backup restored."}).waitFor();
}
const score=(p)=>p.locator("#score-content input");
try{
 for(let i=0;i<40;i++){try{if((await fetch(base)).ok)break}catch{}await new Promise(r=>setTimeout(r,250))}
 browser=await chromium.launch();
 for(const width of [390,1440]){
  const ctx=await browser.newContext({viewport:{width,height:900},acceptDownloads:true});
  try{
   const p=await ctx.newPage(),errors=[];p.on("pageerror",e=>errors.push(e.message));p.on("dialog",d=>d.accept());
   await p.goto(base+"/3-game-guarantee/?teams=8");
   assert.equal(await p.locator("#plan-metrics strong").first().innerText(),"13");
   await p.locator("#wizard-next").click();
   await p.locator("#wizard-guarantee-template").selectOption("legacy-round-robin-v1");
   assert.equal(await p.locator("#plan-metrics strong").first().innerText(),"28");
   await p.locator("#wizard-guarantee-template").selectOption("recommended");
   assert.equal(await p.locator("#plan-metrics strong").first().innerText(),"13");
   for(let i=0;i<3;i++)await p.locator("#wizard-next").click();
   const first=await backup(p);
   assert.equal(first.project.options.guaranteeTemplate,"compact-pools-v1");
   assert.equal(first.project.matches.length,12);
   assert.deepEqual(first.project.groups.map(g=>g.length),[4,4]);
   // Score one match, then exercise the actual JSON and local-project restore path.
   await p.locator("#score-next").click();await score(p).nth(0).fill("2");await score(p).nth(1).fill("0");
   await p.getByRole("button",{name:"Save result",exact:true}).click();
   const partial=await backup(p);
   assert.equal(partial.project.matches.filter(m=>m.result).length,1);
   await restore(p,partial.project);
   assert.deepEqual((await backup(p)).project.matches,partial.project.matches);
   // Test pre-V1.5 legacy graph, a finished group stage plus compact final and six-team placement.
   for(const n of [8,6]){
    const old=createTournament(names(n),"3-game-guarantee");record(old,old.matches[0].id,2,0);
    await restore(p,old);const actual=(await backup(p)).project;
    assert.equal(actual.options.guaranteeTemplate,undefined);
    assert.deepEqual(actual.matches,old.matches);
    assert.deepEqual(actual.groups,old.groups);
   }
   const next=createTournament(names(8),"3-game-guarantee",{guaranteeTemplate:"compact-pools-v1"});
   for(const m of next.matches){const a=Number(m.a.slice(1)),b=Number(m.b.slice(1));record(next,m.id,a<b?2:0,a<b?0:2);}
   advanceGroups(next);record(next,next.final,2,0);
   await restore(p,next);const finished=(await backup(p)).project;
   assert.deepEqual(finished.matches,next.matches);assert.equal(finished.final,next.final);assert.equal(finished.groupLocked,true);
   const invalid=structuredClone(next);delete invalid.options.guaranteeTemplate;
   await p.locator("#import").setInputFiles({name:"invalid.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify({version:1,project:invalid,history:[]}))});
   await p.locator("#error").filter({hasText:/Inconsistent|Invalid|Match is not ready/}).waitFor();
   assert.deepEqual((await backup(p)).project.matches,next.matches);
   assert.deepEqual(errors,[]);console.log("3GG preview, selection, scores, legacy and compact JSON restoration, malformed graph rejection",width,"passed");
  }finally{await ctx.close()}
 }
}finally{await browser?.close();server.kill()}
