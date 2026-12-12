import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {routes} from "../src/routes.mjs";
import {pageContract} from "../src/page-contract.mjs";
import {createTournament,resolve} from "../src/engine.mjs";
import {esc} from "../src/export.mjs";
let checked=0;
for(const r of routes){
 const html=await readFile("dist"+r.path+"index.html","utf8"),guide=html.match(/<section class="guide"[^>]*>[\s\S]*?<\/section>/)?.[0];assert.ok(guide,r.path);
 const headings=[...guide.matchAll(/<h2>(.*?)<\/h2>/g)].map(m=>m[1]);assert.deepEqual(headings.slice(0,4),pageContract[r.path].h2.map(esc),r.path);
 const faq=guide.slice(guide.lastIndexOf("<h2>Frequently asked questions</h2>"));assert.ok(faq.includes("<h3>")&&!faq.includes("Download example SVG"),r.path+" FAQ placement");
 const t=createTournament(Array.from({length:r.count},(_,i)=>"Team "+(i+1)),r.mode,{cycles:r.cycles||1}),state=resolve(t);
 if(r.path.includes("-team/")&&r.mode.includes("elimination")){
  const size=2**Math.ceil(Math.log2(r.count)),byes=size-r.count,first=t.matches.filter(m=>m.stage==="Winners"&&m.round===1),ready=first.filter(m=>state.get(m.id).state==="ready");
  assert.equal(ready.length,(r.count-byes)/2,r.path);assert.ok(guide.includes('data-route-facts="knockout"'));assert.ok(guide.includes(ready.length+" played "+(ready.length===1?"match":"matches")+"; "+byes+" initial"),r.path);
 }else if(["round-robin","league-schedule"].includes(r.mode)){
  const count=(r.count%2?r.count:r.count-1)*(r.cycles||1);assert.ok(guide.includes('data-route-facts="round-robin"'));assert.ok(guide.includes(count+" rounds, "+Math.floor(r.count/2)+" matches per round"),r.path);
 }
 const capabilities=html.match(/<section class="tool-capabilities"[\s\S]*?<\/section>/)?.[0];assert.ok(capabilities,r.path+" capabilities");for(const term of ["BO3, BO5 or BO7","QR code locally","Excel","Attendance does not automatically forfeit","elapsed match timer"])assert.ok(capabilities.includes(term),r.path+" "+term);assert.ok(guide.includes("Download a PDF directly (image pages)"),r.path+" direct PDF distinction");
 checked++;
}
assert.equal(checked,57);console.log("57 route-specific editorial and FAQ placement checks passed");
