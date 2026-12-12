// Verify the deployed ad-free single-project production against the exact locally built commit.
import {readFile,readdir,mkdir,writeFile} from "node:fs/promises";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
import {routes} from "../src/routes.mjs";
const toolPaths=new Set(routes.map(r=>r.path));
const base="https://bracketmakertools.com",root="dist",jobs=[],results=[];
const hash=b=>createHash("sha256").update(b).digest("hex");
async function walk(dir=""){for(const e of await readdir(root+dir,{withFileTypes:true})){const p=dir+"/"+e.name;if(e.isDirectory())await walk(p);else if(!p.startsWith("/_")&&p!=="/404.html"){const path=p.endsWith("/index.html")?p.slice(0,-10):p;jobs.push({path,local:root+p});}}}
await walk();jobs.sort((a,b)=>a.path.localeCompare(b.path));
async function verify({path,local}){
 try{const expected=hash(await readFile(local)),r=await fetch(base+path,{redirect:"manual",cache:"no-store",signal:AbortSignal.timeout(15000)}),bytes=Buffer.from(await r.arrayBuffer()),actual=hash(bytes);
 const mime=r.headers.get("content-type")||"",kind=path.endsWith("/")?"html":path.endsWith(".png")?"png":path.endsWith(".svg")?"svg":path.endsWith(".css")?"css":path.endsWith(".xml")?"xml":path.endsWith(".pdf")?"pdf":/\.(?:js|mjs)$/.test(path)?"js":"txt",types={html:/text\/html/,png:/image\/png/,svg:/image\/svg\+xml/,css:/text\/css/,js:/javascript/,txt:/text\/plain/,xml:/(?:application|text)\/xml/,pdf:/application\/pdf/};
 const checks={status:r.status===200,hash:expected===actual,mime:types[kind].test(mime),expectedRobots:kind==="pdf"?/noindex/i.test(r.headers.get("x-robots-tag")||""):!/noindex/i.test(r.headers.get("x-robots-tag")||""),referrer:r.headers.get("referrer-policy")==="no-referrer",nosniff:r.headers.get("x-content-type-options")==="nosniff",noCookies:!r.headers.has("set-cookie"),csp:/frame-ancestors 'none'/.test(r.headers.get("content-security-policy")||"")&&/connect-src 'self'/.test(r.headers.get("content-security-policy")||"")};
 if(kind==="html"){const html=bytes.toString("utf8"),tool=toolPaths.has(path);checks.noTransform=/(?:^|,)\s*no-transform(?:\s*,|$)/i.test(r.headers.get("cache-control")||"");checks.noBeacon=!/static\.cloudflareinsights\.com|\/cdn-cgi\/rum/i.test(html);checks.meta=html.includes('content="'+(tool?"index,follow":"noindex,follow")+'"');if(tool)checks.canonical=html.includes('rel="canonical" href="'+base+path+'"');}
 if(path==="/sw.js"){const cc=r.headers.get("cache-control")||"";checks.workerCache=/(?:^|,)\s*(?:no-cache|no-store)(?:\s*,|$)/i.test(cc)&&!/(?:^|,)\s*max-age\s*=\s*[1-9]\d*/i.test(cc); }
 return {path,pass:Object.values(checks).every(Boolean),expected,actual,status:r.status,checks,...((["/contact/","/sw.js"].includes(path)||!checks.expectedRobots||checks.noTransform===false||checks.noBeacon===false)?{diagnostics:{robots:r.headers.get("x-robots-tag"),etag:r.headers.get("etag"),cfRay:r.headers.get("cf-ray"),cacheControl:r.headers.get("cache-control"),cdnCacheControl:r.headers.get("cdn-cache-control"),cfCacheStatus:r.headers.get("cf-cache-status"),age:r.headers.get("age"),emailObfuscated:kind==="html"&&/cdn-cgi\/l\/email-protection|data-cfemail|email-decode\.min\.js/.test(bytes.toString("utf8")),contactEmail:kind==="html"&&bytes.toString("utf8").includes("mailto:contact@bracketmakertools.com")}}:{})};
 }catch(e){return {path,pass:false,error:e.message};}
}
// GitHub push and Cloudflare build are independent. Check key bytes before the full gate.
// Bounded retries do not relax any required status, header or file digest.
const probes=jobs.filter(j=>["/","/assets/app.mjs","/assets/style.css","/sw.js"].includes(j.path));
const syncAttempts=[];let synced=false;
for(let attempt=1;attempt<=12;attempt++){
 const checks=await Promise.all(probes.map(verify));synced=checks.length===4&&checks.every(r=>r.pass);
 syncAttempts.push({attempt,at:new Date().toISOString(),checks});console.log("Deployment sync attempt",attempt,checks.map(r=>({path:r.path,pass:r.pass,hash:r.checks?.hash,status:r.status})));
 if(synced||attempt===12)break;await new Promise(r=>setTimeout(r,10000));
}
for(let i=0;i<jobs.length;i+=8)results.push(...await Promise.all(jobs.slice(i,i+8).map(verify)));
// Different edge responses can briefly disagree even after probes match.
// Recheck only failing resources, retaining the original evidence and exact checks.
const retries=[];
for(let attempt=1;attempt<=6;attempt++){
 const failed=results.map((r,i)=>({r,i})).filter(x=>!x.r.pass);
 if(!failed.length)break;
 await new Promise(r=>setTimeout(r,10000));
 const previous=failed.map(x=>x.r),after=[];
 for(let i=0;i<failed.length;i+=8){const batch=failed.slice(i,i+8);const checked=await Promise.all(batch.map(x=>verify(jobs[x.i])));for(const [k,r] of checked.entries()){results[batch[k].i]=r;after.push(r);}}
 retries.push({attempt,previous,after});console.log("Resource retry",attempt,after.filter(r=>r.pass).length+"/"+after.length);
}
for(const path of ["/__missing_preview_probe__/"]){try{const r=await fetch(base+path,{redirect:"manual",signal:AbortSignal.timeout(15000)});results.push({path,status:r.status,pass:r.status===404});}catch(e){results.push({path,pass:false,error:e.message});}}
const report={origin:base,commit:process.env.GITHUB_SHA||null,deploymentSync:{synced,attempts:syncAttempts},resourceRetries:retries,checked:results.length,passed:results.filter(x=>x.pass).length,results};await mkdir("release-evidence",{recursive:true});await writeFile("release-evidence/preview-http.json",JSON.stringify(report,null,2));console.log("Production HTTP verification",report.passed+"/"+report.checked);for(const r of results.filter(x=>!x.pass).slice(0,20))console.log(JSON.stringify(r));assert.equal(report.passed,report.checked,"Production not identical to this build or HTTP verification failed");
