// Pre-lock native-build rehearsal: all changes happen in a disposable copy.
// Never copy its output to Cloudflare. Normal source/build and main stay untouched.
import {mkdtemp,cp,readFile,writeFile,readdir,mkdir,rm} from "node:fs/promises";
import {resolve,join} from "node:path";
import {execFileSync} from "node:child_process";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
const root=process.cwd(),dest=resolve("release-evidence/arena-native-rehearsal");
await mkdir(dest,{recursive:true});
const scratch=await mkdtemp(join(root,".arena-rehearsal-"));
const report={scope:"pre-lock isolated native-build rehearsal; not release or deployment",status:"FAIL",checks:[]};
const sha=x=>createHash("sha256").update(x).digest("hex");
const run=(path,env={})=>execFileSync(process.execPath,[path],{cwd:scratch,env:{...process.env,...env},stdio:"inherit"});
async function files(dir,prefix=""){let out=[];for(const item of await readdir(join(dir,prefix),{withFileTypes:true})){const p=join(prefix,item.name);if(item.isDirectory())out.push(...await files(dir,p));else out.push(p);}return out.sort()}
async function verifyOffline(target){
 const dir=join(scratch,target),sw=await readFile(join(dir,"sw.js"),"utf8");
 const m=sw.match(/^const CACHE_NAME=(.+?),STATIC_FILES=(\[.*\]);\n/);
 assert.ok(m,"Missing generated offline manifest "+target);
 const entries=JSON.parse(m[2]);assert.ok(entries.length>=240);const seen=new Set();
 for(const [url,hash] of entries){
  assert.ok(url.startsWith("/")&&!url.includes("?")&&!url.includes("..")&&!seen.has(url),url);seen.add(url);
  const path=join(dir,url.slice(1),url.endsWith("/")?"index.html":"");
  assert.equal(sha(await readFile(path)),hash,"Wrong cache hash: "+target+" "+url);
 }
 for(const item of ["assets/app.mjs","assets/export.mjs","assets/style.css"])assert.ok(seen.has("/"+item));
 report.checks.push({target,offlineManifestEntries:entries.length,cacheName:JSON.parse(m[1]),pass:true});
}
try{
 for(const p of ["src","scripts","design","package.json"])await cp(join(root,p),join(scratch,p),{recursive:true});
 run("scripts/build-arena-experiment.mjs");
 // Native src/ is now the actual integrated candidate, not a generated disposable patch.
 const candidate=join(scratch,"dist-arena-experiment");
 run("scripts/build.mjs",{BRACKET_TARGET:"preview"});
 // Compare every artifact (except regenerated SW) to exact visual experiment.
 const native=join(scratch,"dist"),a=await files(candidate),b=await files(native);
 assert.deepEqual(a,b,"Native output file list differs");
 for(const p of a.filter(p=>p!=="sw.js")){
  const actual=await readFile(join(native,p)),baseline=await readFile(join(candidate,p));
  if(p==="assets/style.css"){
   // Narrow post-approval defect repair: compare every byte against baseline + exact documented rule.
   const approvedCorrection="\n/* Arena release defect: fit overview inside desktop preview; expanded mode retains full-size scrolling. */\n@media screen and (min-width:1051px){\n :root[data-arena-experiment] .plan-diagram:not(.fixture-preview):not(.preview-expanded) svg{\n  width:calc(100% - 18px);height:calc(100% - 18px);max-width:none;max-height:none;\n }\n}\n";
   assert.equal(sha(actual),sha(baseline.toString("utf8")+approvedCorrection),"Unexpected visual source change");
  }else assert.equal(sha(actual),sha(baseline),"Native byte mismatch: "+p);
 }
 report.checks.push({target:"preview",filesCompared:a.length-1,exactCssAppend:"desktop fit overview only",pass:true});
 await verifyOffline("dist");
 run("scripts/build-isolation.mjs");
 await verifyOffline("dist-app");
 const publicFiles=await files(join(scratch,"dist-public"));
 assert.ok(!publicFiles.some(p=>p==="sw.js"||p.endsWith(".mjs")),"Public output includes application code");
 assert.equal(await readFile(join(scratch,"dist-app/assets/engine.mjs"),"utf8"),await readFile(join(root,"src/engine.mjs"),"utf8"));
 report.checks.push({target:"public/app",publicFiles:publicFiles.length,engineIdentical:true,pass:true});
 // Reuse native privacy test and add actual saved scores to the synthetic roster.
 const isolationPath=join(scratch,"scripts/isolation-smoke.mjs");let isolation=await readFile(isolationPath,"utf8");
 const before='await p.locator("#quick-save").click();';
 assert.ok(isolation.includes(before)&&isolation.includes('assert.deepEqual(data?.data?.project?.teams?.map(x=>x.name),roster,"Saved roster must match input exactly");'));
 isolation=isolation.replace(before,'await p.locator("#score-next").click();await p.locator("#score-content input").nth(0).fill("37");await p.locator("#score-content input").nth(1).fill("19");await p.getByRole("button",{name:"Save result",exact:true}).click();await p.locator("#score-dialog").waitFor({state:"hidden"});'+before);
 isolation=isolation.replace('assert.deepEqual(data?.data?.project?.teams?.map(x=>x.name),roster,"Saved roster must match input exactly");','assert.deepEqual(data?.data?.project?.teams?.map(x=>x.name),roster,"Saved roster must match input exactly");assert.ok(data?.data?.project?.matches?.some(m=>m.result?.sa===37&&m.result?.sb===19),"Saved result absent");');
 await writeFile(isolationPath,isolation);
 run("scripts/isolation-smoke.mjs");
 report.checks.push({scope:"synthetic roster and score isolation, 3 browser engines, local origins only",pass:true});
 run("scripts/offline-smoke.mjs");
 report.checks.push({scope:"Chromium offline installation, reload, score, schedule, backup and route navigation",pass:true});
 // Test actual native Arena output using the existing production task suites.
 // Keep every original assertion. Old appearance-only baselines are handled separately.
 if(process.env.ARENA_REHEARSAL_SCOPE==="print-performance"){
  // The original PDF assertions are unchanged; do not compare a not-deployed candidate to live pages.dev.
  const print=join(scratch,"scripts/print-deployment-audit.mjs");
  let content=await readFile(print,"utf8");
  const a=content.indexOf("for(const path of "),b=content.indexOf('console.log("Deployment byte comparison"');
  assert.ok(a>=0&&b>a);
  content=content.slice(0,a)+content.slice(b);
  content=content.replace('chromium.launch({channel:"chrome"})','chromium.launch()');
  content=content.replace('deploymentMatch:deployment.every(x=>x.match)','deploymentMatch:null');
  await writeFile(print,content);
  const failures=[];
  for(const suite of ["print-deployment-audit.mjs","arena-native-performance.mjs"]){
    try{run("scripts/"+suite);report.checks.push({suite,pass:true})}
    catch(e){failures.push(suite);report.checks.push({suite,pass:false,error:String(e?.message||e)})}
  }
  for(const part of ["print-deployment","native-performance"]){
    try{await cp(join(scratch,"release-evidence/ui",part),join(dest,part),{recursive:true})}catch(e){if(e.code!=="ENOENT")throw e}
  }
  assert.deepEqual(failures,[],"PDF or controlled performance rehearsal failed");
 }else{
 const suites=["audit.mjs","seo-task-audit.mjs","browser-smoke.mjs","schedule-retention-smoke.mjs","calendar-smoke.mjs","third-place-smoke.mjs","withdrawal-smoke.mjs","motion-smoke.mjs","large-board-smoke.mjs","release-width-smoke.mjs","final-ui-audit.mjs","storage-failure-smoke.mjs","project-sync-smoke.mjs","snapshot-smoke.mjs","roster-smoke.mjs","event-lock-smoke.mjs","draw-smoke.mjs","keyword-intent-smoke.mjs","seo-route-smoke.mjs"];
 const failed=[];
 for(const suite of suites){
  try{run("scripts/"+suite);report.checks.push({suite,pass:true})}
  catch(e){failed.push(suite);report.checks.push({suite,pass:false,error:String(e?.message||e)})}
 }
 const evidenceRoot=join(scratch,"release-evidence/ui");
 try{await cp(evidenceRoot,join(dest,"native-ui"),{recursive:true})}catch(e){if(e.code!=="ENOENT")throw e}
 report.nativeRegression={total:suites.length,passed:suites.length-failed.length,failed};
 assert.deepEqual(failed,[],"Native regression failures; investigate original assertions rather than removing them");
 }
 report.status="PASS";
}catch(e){report.error=String(e?.stack||e);throw e}finally{
 await writeFile(join(dest,"report.json"),JSON.stringify(report,null,2)+"\n");
 await rm(scratch,{recursive:true,force:true});
}
