import test from "node:test";
import assert from "node:assert/strict";
import {doubleBreakdown,roundRobinDetails,taskEvidence} from "../src/geo-examples.mjs";
import {routes} from "../src/routes.mjs";
test("played double elimination stage counts agree for all supported participant counts",()=>{for(let n=2;n<=64;n++){const x=doubleBreakdown(n);assert.deepEqual(x,{winners:n-1,losers:n-2,final:1,normal:2*n-2,reset:2*n-1});}});
test("round robin fixtures, idle rotation, and lower bound",()=>{for(let n=2;n<=64;n++)for(const cycles of [1,2]){const d=roundRobinDetails(n,cycles);assert.equal(d.total,n*(n-1)*cycles/2);assert.equal(d.rounds.length,(n%2?n:n-1)*cycles);assert.ok(d.rounds.every(x=>x.count===Math.floor(n/2)&&x.idle.length===n%2));if(n%2){const idle=d.rounds.flatMap(x=>x.idle);for(let i=1;i<=n;i++)assert.equal(idle.filter(x=>x==="Team "+i).length,cycles);}}assert.equal(roundRobinDetails(6).minimumMinutes,240);});
test("all canonical pages get task evidence without false format promises",()=>{for(const r of routes){const h=taskEvidence(r);assert.ok(h.includes('data-geo-task-evidence="true"'));assert.ok(!h.includes("undefined"));}assert.ok(taskEvidence(routes[0]).includes("Compare formats for eight entrants"));});
