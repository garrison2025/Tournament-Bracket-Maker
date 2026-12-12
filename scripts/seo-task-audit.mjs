import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {routes,mergedPresets,primary} from "../src/routes.mjs";
import {pageContract} from "../src/page-contract.mjs";
import {taskFaq,taskTypes} from "../src/intent-content.mjs";
import {createTournament,resolve} from "../src/engine.mjs";
import {esc} from "../src/export.mjs";
// Prevent public route config and the approved editorial contract from drifting.
for(const r of routes){const c=pageContract[r.path];assert.equal(r.title,c.title,r.path+" title mismatch");assert.equal(r.h1,c.h1,r.path+" H1 mismatch");assert.equal(r.description,c.description,r.path+" description mismatch");}
for(const field of ["title","h1","description"])assert.equal(new Set(routes.map(r=>r[field])).size,57,"Duplicate "+field);
assert.equal(new Set(routes.map(primary)).size,57,"Duplicate primary intent labels");
const expectedMerged={"/single-elimination/":[21,26,29],"/double-elimination/":[17,18,19,21,22,25,26,30,32],"/round-robin/":[7,11,13,14,15,16,17,18,20,29,30],"/3-game-guarantee/":[5]};assert.deepEqual(mergedPresets,expectedMerged);let checked=0,supplemental=0,presetCount=0;
for(const r of routes){
 const html=await readFile("dist"+r.path+"index.html","utf8"),guide=html.match(/<section class="guide"[^>]*>[\s\S]*?<\/section>/)?.[0];assert.ok(guide,r.path);
 for(const n of expectedMerged[r.path]||[]){assert.ok(guide.includes('href="'+r.path+"?teams="+n+'"'),r.path+" missing preset "+n);assert.ok(!routes.some(q=>q.path===r.path+n+"-team/"),"Merged preset must not become an independent page");presetCount++;}
 const related=html.match(/<section class="related">[\s\S]*?<\/section>/)?.[0];assert.ok(related,r.path+" related tools missing");const destinations=[...related.matchAll(/<a\b[^>]*href="([^"]+)"/g)].map(m=>m[1]);assert.equal(new Set(destinations).size,destinations.length,r.path+" duplicate related destinations");assert.deepEqual(destinations.slice().sort(),pageContract[r.path].links.slice().sort(),r.path+" related contract links");
 const headings=[...guide.matchAll(/<h2>(.*?)<\/h2>/g)].map(m=>m[1]);assert.deepEqual(headings.slice(0,4),pageContract[r.path].h2.map(esc),r.path);
 const faq=guide.slice(guide.lastIndexOf("<h2>Frequently asked questions</h2>"));assert.ok(faq.includes("<h3>")&&!faq.includes("Download example SVG"),r.path+" FAQ placement");
 for(const [q,a] of taskFaq(r)){assert.ok(faq.includes("<h3>"+esc(q)+"</h3>")&&faq.includes(esc(a)),r.path+" missing task answer");supplemental++;}assert.equal(taskFaq(r).length,taskTypes(r.path).length+(r.path==="/"?1:0),r.path+" task count");
 const t=createTournament(Array.from({length:r.count},(_,i)=>"Team "+(i+1)),r.mode,{cycles:r.cycles||1}),state=resolve(t);
 if(r.path.includes("-team/")&&r.mode.includes("elimination")){
  const size=2**Math.ceil(Math.log2(r.count)),byes=size-r.count,first=t.matches.filter(m=>m.stage==="Winners"&&m.round===1),ready=first.filter(m=>state.get(m.id).state==="ready");
  assert.equal(ready.length,(r.count-byes)/2,r.path);assert.ok(guide.includes('data-route-facts="knockout"'));assert.ok(guide.includes(ready.length+" played "+(ready.length===1?"match":"matches")+"; "+byes+" initial"),r.path);
 }else if(["round-robin","league-schedule"].includes(r.mode)){
  const count=(r.count%2?r.count:r.count-1)*(r.cycles||1);assert.ok(guide.includes('data-route-facts="round-robin"'));assert.ok(guide.includes(count+" rounds, "+Math.floor(r.count/2)+" matches per round"),r.path);
 }
 checked++;
}
assert.equal(checked,57);assert.equal(presetCount,24);
const allPaths=Object.keys(pageContract),depth=new Map([["/",0]]),queue=["/"];while(queue.length){const p=queue.shift();for(const link of pageContract[p].links){assert.ok(pageContract[link]&&link!==p,p+" bad related link");if(!depth.has(link)){depth.set(link,depth.get(p)+1);queue.push(link);}}}assert.equal(depth.size,57);assert.ok([...depth.values()].every(n=>n<=2));const countPaths=allPaths.filter(p=>p.includes("-team/"));for(const p of countPaths){assert.ok(allPaths.filter(k=>pageContract[k].links.includes(p)).length>=2,p+" weak related navigation");const family=p.split("/")[1],siblings=countPaths.filter(k=>k.split("/")[1]===family).sort((a,b)=>parseInt(a.split("/")[2])-parseInt(b.split("/")[2])),i=siblings.indexOf(p);for(const neighbor of [siblings[i-1],siblings[i+1]].filter(Boolean))assert.ok(pageContract[p].links.includes(neighbor),p+" missing adjacent count");}assert.equal(allPaths.reduce((n,p)=>n+pageContract[p].links.length,0),359);console.log("359 related links, 57 reachable routes, maximum two clicks, unique destinations per related section");console.log("57 route-specific editorial and FAQ placement checks passed; "+supplemental+" supplemental task answers verified");
