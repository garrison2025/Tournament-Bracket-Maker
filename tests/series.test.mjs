import test from "node:test";
import assert from "node:assert/strict";
import {createTournament,record,resolve,seriesTotals,nextSwiss,restoreSwiss} from "../src/engine.mjs";
const games=[[11,5],[8,11],[11,6],[9,11],[11,7],[7,11],[11,9]];
test("BO7 accepts every legal final score, rejects incomplete, tied and excess wins",()=>{
 for(const loser of [0,1,2,3])for(const reverse of [false,true]){
  const t=createTournament(["A","B"],"single-elimination",{bestOf:7});
  const [a,b]=reverse?[loser,4]:[4,loser];record(t,"M1",a,b);assert.equal(resolve(t).get("M1").winner,reverse?"T2":"T1");
 }
 const t=createTournament(["A","B"],"single-elimination",{bestOf:7});
 for(const [a,b] of [[3,0],[4,4],[5,1],[4,1.5]])assert.throws(()=>record(t,"M1",a,b));
 assert.equal(t.matches[0].result,null);
});
test("game detail computes series, rejects invalid and post-clinch games atomically",()=>{
 assert.deepEqual(seriesTotals(7,games),{sa:4,sb:3});
 for(const g of [games.slice(0,6),[[1,0],[1,0],[1,0],[1,0],[0,1]],[[1,1]],[[1,-1]],[[1.5,0]],null])assert.throws(()=>seriesTotals(7,g));
 const t=createTournament(["A","B"],"single-elimination",{bestOf:7});
 assert.throws(()=>record(t,"M1",4,2,undefined,{games}));
 assert.throws(()=>record(t,"M1",0,0,"T1",{games}));
 assert.equal(t.matches[0].result,null);
 const copy=structuredClone(games);record(t,"M1",4,3,undefined,{games:copy});copy[0][0]=99;assert.deepEqual(t.matches[0].result.games,games);
});
test("detail-only Swiss correction retains next round and restores exact games",()=>{
 const names=["A","B","C","D"],t=createTournament(names,"swiss-system",{rounds:2,bestOf:7});
 for(const m of t.matches)record(t,m.id,4,3,undefined,{games});nextSwiss(t);
 const later=t.matches.filter(m=>m.round===2).map(m=>m.id);
 const changed=structuredClone(games);changed[0][0]=12;
 assert.deepEqual(record(t,"M1",4,3,undefined,{games:changed}),[]);
 assert.deepEqual(t.matches.filter(m=>m.round===2).map(m=>m.id),later);
 const restored=createTournament(names,"swiss-system",{rounds:2,bestOf:7});restoreSwiss(restored,structuredClone(t));assert.deepEqual(restored,t);
});
test("changed series winner clears dependent result and its game scores",()=>{
 const t=createTournament(["A","B","C","D"],"single-elimination",{bestOf:7});
 for(const id of ["M1","M2","M3"])record(t,id,4,3,undefined,{games});
 assert.deepEqual(record(t,"M1",3,4,undefined,{games:games.map(([a,b])=>[b,a])}),["M3"]);
 assert.equal(t.matches[2].result,null);
});
