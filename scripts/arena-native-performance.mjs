// Controlled local synthetic performance; not field Core Web Vitals or production latency.
import {chromium} from "playwright";
import {spawn} from "node:child_process";
import {mkdir,writeFile} from "node:fs/promises";
import assert from "node:assert/strict";
const dest="release-evidence/ui/native-performance",base="http://127.0.0.1:4227",results=[];
await mkdir(dest,{recursive:true});
const server=spawn("python3",["-m","http.server","4227","--directory","dist"],{stdio:"ignore"});let browser;
const profiles=[{width:390,cpu:4,latency:100,down:1600000/8,up:750000/8},{width:1440,cpu:1,latency:20,down:10000000/8,up:5000000/8}];
const median=values=>values.slice().sort((a,b)=>a-b)[Math.floor(values.length/2)];
try{
 for(let i=0;i<40;i++){try{if((await fetch(base)).ok)break}catch{}await new Promise(r=>setTimeout(r,250))}
 browser=await chromium.launch();
 for(const profile of profiles)for(const path of ["/","/single-elimination/8-team/","/round-robin/"])for(let repeat=0;repeat<3;repeat++){
  const p=await browser.newPage({viewport:{width:profile.width,height:900},reducedMotion:"reduce",serviceWorkers:"block"});
  const row={profile,path,repeat,pass:false},external=[],errors=[];p.on("request",r=>{if(!r.url().startsWith(base)&&!r.url().startsWith("data:")&&!r.url().startsWith("blob:"))external.push(r.url())});p.on("pageerror",e=>errors.push(e.message));
  try{
   const cdp=await p.context().newCDPSession(p);await cdp.send("Network.enable");await cdp.send("Network.setCacheDisabled",{cacheDisabled:true});await cdp.send("Network.emulateNetworkConditions",{offline:false,latency:profile.latency,downloadThroughput:profile.down,uploadThroughput:profile.up});await cdp.send("Emulation.setCPUThrottlingRate",{rate:profile.cpu});
   await p.addInitScript(()=>{window.__perf={lcp:null,cls:0};new PerformanceObserver(list=>{for(const e of list.getEntries())window.__perf.lcp=e.startTime}).observe({type:"largest-contentful-paint",buffered:true});new PerformanceObserver(list=>{for(const e of list.getEntries())if(!e.hadRecentInput)window.__perf.cls+=e.value}).observe({type:"layout-shift",buffered:true});});
   await p.goto(base+path,{waitUntil:"networkidle"});await p.locator("#plan-metrics strong").first().waitFor();await p.evaluate(()=>document.fonts.ready);
   const nav=await p.evaluate(()=>({lcp:window.__perf.lcp,cls:window.__perf.cls,dom:performance.getEntriesByType("navigation")[0].domContentLoadedEventEnd,transfer:performance.getEntriesByType("resource").reduce((s,e)=>s+e.transferSize,0)}));
   Object.assign(row,nav);assert.ok(Number.isFinite(nav.lcp)&&nav.lcp>0);
   await p.locator("#open-example").click();await p.locator("#score-next").click();
   await p.locator("#score-content input").nth(0).fill("3");await p.locator("#score-content input").nth(1).fill("1");
   // Timing from the actual click event to the post-update next paint opportunity, not an INP measurement.
   await p.evaluate(()=>{window.__scoreLatency=null;const b=[...document.querySelectorAll("#score-content button")].find(e=>e.textContent==="Save result");b.addEventListener("click",()=>{const t=performance.now();requestAnimationFrame(()=>requestAnimationFrame(()=>{window.__scoreLatency=performance.now()-t}))},{once:true,capture:true})});
   await p.getByRole("button",{name:"Save result",exact:true}).click();await p.locator("#score-dialog").waitFor({state:"hidden"});assert.equal(await p.locator("#metric-played").innerText(),"1");
   await p.waitForFunction(()=>window.__scoreLatency!==null);row.scorePaintProxyMs=await p.evaluate(()=>window.__scoreLatency);
   row.externalRequests=external;row.errors=errors;assert.deepEqual(external,[]);assert.deepEqual(errors,[]);row.pass=true;
  }catch(e){row.error=e.message;console.log(profile.width,path,repeat,e.message)}finally{results.push(row);await p.close()}
 }
}finally{await browser?.close();server.kill();const aggregates=[];for(const profile of profiles)for(const path of ["/","/single-elimination/8-team/","/round-robin/"]){const rows=results.filter(r=>r.profile.width===profile.width&&r.path===path&&r.pass);if(rows.length===3)aggregates.push({width:profile.width,path,medianLcpMs:median(rows.map(r=>r.lcp)),maxCumulativeShift:Math.max(...rows.map(r=>r.cls)),medianScorePaintProxyMs:median(rows.map(r=>r.scorePaintProxyMs))})}await writeFile(dest+"/report.json",JSON.stringify({scope:"local Chromium emulation, cold resource cache, no SW; not field CWV; score proxy not INP; thresholds are project rehearsal budgets",results,aggregates,budgets:{medianLcpMs:2500,maxCumulativeShift:0.1,medianScorePaintProxyMs:200}},null,2));assert.equal(results.length,18);assert.equal(results.filter(r=>!r.pass).length,0);assert.equal(aggregates.length,6);for(const a of aggregates){assert.ok(a.medianLcpMs<=2500,JSON.stringify(a));assert.ok(a.maxCumulativeShift<=.1,JSON.stringify(a));assert.ok(a.medianScorePaintProxyMs<=200,JSON.stringify(a));}}
