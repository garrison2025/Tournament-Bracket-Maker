import {chromium} from "playwright";
import assert from "node:assert/strict";
import {spawn,execFileSync} from "node:child_process";
import {mkdir,readFile,writeFile} from "node:fs/promises";
const dest="release-evidence/ui/print-deployment/direct-export";
await mkdir(dest,{recursive:true});
const server=spawn("python3",["-m","http.server","4216","--directory","dist"],{stdio:"ignore"}),base="http://127.0.0.1:4216",report=[];
let browser;
async function saveDownload(p,id,file){const pending=p.waitForEvent("download",{timeout:120000});await p.locator(id).click();const dl=await pending;await dl.saveAs(file);assert.equal(await dl.failure(),null);return readFile(file)}
try{
 for(let i=0;i<40;i++){try{if((await fetch(base)).ok)break}catch{}await new Promise(r=>setTimeout(r,250))}
 browser=await chromium.launch({channel:"chrome"});
 for(const scenario of [
  {name:"filled-a4",n:2,paper:"A4",orientation:"landscape",layout:"fit",blank:false,pages:2,view:1440},
  {name:"blank-letter",n:6,paper:"Letter",orientation:"portrait",layout:"tiles",blank:true,view:390},
  {name:"referee-a3",n:16,paper:"A3",orientation:"portrait",layout:"scorecards",blank:false,pages:15,view:1440},
  {name:"long-roster",n:64,paper:"Letter",orientation:"landscape",layout:"matches",blank:false,view:1440}
 ]){
  const p=await browser.newPage({viewport:{width:scenario.view,height:900},acceptDownloads:true,reducedMotion:"reduce"});const errors=[],network=[];p.on("pageerror",e=>errors.push(e.message));p.on("request",r=>{if(/^https?:/.test(r.url())&&new URL(r.url()).origin!==base)network.push(r.url())});
  try{
   await p.goto(base+"/single-elimination/?teams="+scenario.n);
   const roster=Array.from({length:scenario.n},(_,i)=>i===0?"=SECRET_FORMULA(1)":i===1?"中文 Team & <2>":"Team "+(i+1)+(scenario.n===64?" LONG-ROSTER-KEY "+"W".repeat(58):""));
   await p.locator("#wizard-names").fill(roster.join("\n"));for(let i=0;i<4;i++)await p.locator("#wizard-next").click();
   await p.locator("#metric-teams").filter({hasText:String(scenario.n)}).waitFor();
   if(scenario.n===2){await p.locator("#score-next").click();await p.locator("#score-content input").nth(0).fill("2");await p.locator("#score-content input").nth(1).fill("1");await p.getByRole("button",{name:"Save result",exact:true}).click()}
   await p.locator("#print").click();await p.locator("#paper").selectOption(scenario.paper);await p.locator("#orientation").selectOption(scenario.orientation);await p.locator("#print-layout").selectOption(scenario.layout);await p.locator("#print-blank").setChecked(scenario.blank);await p.locator("#export-theme").selectOption(scenario.blank?"ink":"arena");
   const pdf=dest+"/"+scenario.name+".pdf",xlsx=dest+"/"+scenario.name+".xlsx";
   const planned=Number((await p.locator("#print-info").innerText()).match(/^(\d+) planned pages/)?.[1]);assert.ok(planned>0);if(scenario.pages)assert.equal(planned,scenario.pages);const data=await saveDownload(p,"#download-pdf",pdf);assert.equal(data.subarray(0,8).toString(),"%PDF-1.4");
   const info=execFileSync("pdfinfo",[pdf],{encoding:"utf8"}),pages=Number(info.match(/^Pages:\s+(\d+)/m)?.[1]),size=info.match(/^Page size:\s+([\d.]+) x ([\d.]+) pts/m);assert.ok(pages>=1&&pages<=160);
   const mm={A4:[210,297],A3:[297,420],Letter:[215.9,279.4]}[scenario.paper],expected=(scenario.orientation==="landscape"?mm.slice().reverse():mm).map(x=>x*72/25.4);
   assert.ok(size&&Math.abs(+size[1]-expected[0])<1&&Math.abs(+size[2]-expected[1])<1);if(scenario.pages)assert.equal(pages,scenario.pages);assert.ok(pages>=planned,"Direct PDF must retain all planned sections");
   const images=execFileSync("pdfimages",["-list",pdf],{encoding:"utf8"}).split("\n").filter(x=>/^\s*\d+\s+\d+\s+image\s/.test(x));assert.equal(images.length,pages);
   execFileSync("pdftoppm",["-f","1","-l","1","-scale-to","1400","-png",pdf,dest+"/"+scenario.name],{stdio:"ignore"});
   const x=await saveDownload(p,"#download-xlsx",xlsx);assert.equal(x.readUInt32LE(0),0x04034b50);
   assert.deepEqual(errors,[]);assert.deepEqual(network,[]);
   report.push({...scenario,pages,size:expected,pdfBytes:data.length,xlsxBytes:x.length,passed:true});console.log("Direct PDF + XLSX",scenario.name,pages,"pages",data.length,"bytes");
  }finally{await p.close()}
 }
}finally{await browser?.close();server.kill();await writeFile(dest+"/report.json",JSON.stringify(report,null,2))}
assert.equal(report.length,4);
