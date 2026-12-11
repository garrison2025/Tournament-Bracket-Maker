import test from "node:test";
import assert from "node:assert/strict";
import {createTournament,advanceGroups,record,resolve,canFinalize,participantGames} from "../src/engine.mjs";
import {guaranteePlan,COMPACT,LEGACY,PLACEMENT} from "../src/guarantee-plan.mjs";
import {formatPlan} from "../src/format-plan.mjs";
const names=n=>Array.from({length:n},(_,i)=>"Team "+(i+1));
const mode="3-game-guarantee";
test("explicit compact template: all 61 supported sizes, topology and normal full event",()=>{
 for(let n=4;n<=64;n++){
  const template=n===6?PLACEMENT:COMPACT,p=guaranteePlan(n,template);
  const t=createTournament(names(n),mode,{guaranteeTemplate:template});
  const legacy=createTournament(names(n),mode);
  assert.equal(legacy.matches.length,n===6?6:n*(n-1)/2);
  assert.equal(t.matches.length,p.poolGames);
  assert.equal(formatPlan(n,mode,{guaranteeTemplate:template}).games,String(p.games));
  const ids=t.teams.map(q=>q.id),degree=new Map(ids.map(id=>[id,0])),pairs=new Set();
  for(const m of t.matches){const key=[m.a,m.b].sort().join("|");assert.ok(!pairs.has(key));pairs.add(key);degree.set(m.a,degree.get(m.a)+1);degree.set(m.b,degree.get(m.b)+1);}
  assert.ok([...degree.values()].every(x=>x>=(n===6?2:3)));
  if(t.groups){assert.equal(new Set(t.groups.flat()).size,n);assert.deepEqual(t.groups.map(g=>g.length),p.sizes);}
  for(const m of t.matches)record(t,m.id,2,0,undefined);
  // Use explicit deterministic ties in all groups, never invent automatic ranks.
  if(t.groups){
   // Re-score to give every pool a strict transitive order.
   for(const m of t.matches)record(t,m.id,Number(m.a.slice(1))<Number(m.b.slice(1))?2:0,Number(m.b.slice(1))<Number(m.a.slice(1))?2:0);
   advanceGroups(t);
   for(const m of t.matches.filter(m=>!m.stage.startsWith("Group "))){if(resolve(t).get(m.id).state==="ready")record(t,m.id,2,0);}
   assert.ok(resolve(t).get(t.final).winner);
  }
  assert.ok(canFinalize(t),"finalization "+n);
  const actual=t.matches.filter(m=>resolve(t).get(m.id).state==="completed").length;
  assert.equal(actual,p.games,"played games "+n);
  assert.ok([...participantGames(t).values()].every(q=>q.played>=3),"minimum "+n);
 }
});
test("legacy topology stays unchanged; explicit six-team full round robin and unknown template",()=>{
 const old=createTournament(names(6),mode);
 assert.deepEqual(old.groups,[["T1","T4","T5"],["T2","T3","T6"]]);
 assert.equal(createTournament(names(6),mode,{guaranteeTemplate:LEGACY}).matches.length,15);
 assert.throws(()=>createTournament(names(8),mode,{guaranteeTemplate:"bad"}),/Unknown guarantee template/);
 assert.throws(()=>createTournament(names(6),mode,{guaranteeTemplate:COMPACT}),/six-team placement/);
});
test("compact playoffs require explicit ties and reject missing group champion",()=>{
 const t=createTournament(names(8),mode,{guaranteeTemplate:COMPACT});
 for(const m of t.matches)record(t,m.id,1,1);
 assert.throws(()=>advanceGroups(t),/Resolve tied teams explicitly/);
 const orders=Object.fromEntries(t.groups.map(g=>[g.slice().sort().join("|"),g.slice()]));
 advanceGroups(t,2,"double-elimination",orders,{avoidSameGroup:true});
 assert.equal(t.qualifiers,1);assert.equal(t.playoffFormat,"single-elimination");assert.equal(t.matches.length,13);
});
