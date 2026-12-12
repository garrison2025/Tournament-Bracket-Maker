import test from "node:test";import assert from "node:assert/strict";
import {createTournament,resolve,record,advanceGroups,participantGames,canFinalize,setWithdrawn,recordForfeit} from "../src/engine.mjs";
import {formatPlan} from "../src/format-plan.mjs";
const names=n=>Array.from({length:n},(_,i)=>"Team "+(i+1));
const permutations=a=>a.length===0?[[]]:a.flatMap((x,i)=>permutations(a.filter((_,j)=>i!==j)).map(p=>[x,...p]));
const pairKey=m=>[m.a,m.b].sort().join("|");
const play=(t,m,w)=>record(t,m.id,m.a===w?2:0,m.b===w?2:0);
test("3GG structural proof for all 61 supported sizes, with rejected smaller fields",()=>{
 for(const n of [2,3]){assert.throws(()=>createTournament(names(n),"3-game-guarantee"));assert.throws(()=>formatPlan(n,"3-game-guarantee"))}
 let count=0;
 for(let n=4;n<=64;n++){
  const t=createTournament(names(n),"3-game-guarantee"),plan=formatPlan(n,t.mode),ids=t.teams.map(q=>q.id),degree=new Map(ids.map(id=>[id,0]));
  assert.equal(new Set(t.matches.map(pairKey)).size,t.matches.length,"unique pair, n="+n);
  const rounds=new Map();
  for(const m of t.matches){assert.ok(degree.has(m.a)&&degree.has(m.b)&&m.a!==m.b);for(const id of [m.a,m.b])degree.set(id,degree.get(id)+1);const key=m.stage+"/"+m.round,set=rounds.get(key)||new Set();assert.ok(!set.has(m.a)&&!set.has(m.b));set.add(m.a);set.add(m.b);rounds.set(key,set);}
  if(n===6){assert.equal(t.groups.length,2);assert.deepEqual(t.groups.map(g=>g.length),[3,3]);assert.equal(new Set(t.groups.flat()).size,6);assert.equal(t.matches.length,6);assert.ok([...degree.values()].every(v=>v===2));assert.equal(plan.games,"9");assert.equal(plan.minimum,"3");}
  else if(n>=8){
   assert.equal(t.groups.length,Math.floor(n/4));assert.equal(new Set(t.groups.flat()).size,n);
   assert.ok(Math.max(...t.groups.map(g=>g.length))-Math.min(...t.groups.map(g=>g.length))<=1);
   for(const g of t.groups){assert.ok(g.length>=4);for(const id of g)assert.equal(degree.get(id),g.length-1);}
   assert.equal(t.matches.length,t.groups.reduce((sum,g)=>sum+g.length*(g.length-1)/2,0));
   assert.equal(plan.games,String(t.matches.length+t.groups.length-1));assert.equal(plan.minimum,String(Math.min(...t.groups.map(g=>g.length))-1));
   const legacy=createTournament(names(n),t.mode,{guaranteeVersion:"legacy-rr-v1"});assert.equal(legacy.matches.length,n*(n-1)/2);assert.ok(!legacy.groups);
  }else{assert.equal(t.matches.length,n*(n-1)/2);assert.ok([...degree.values()].every(v=>v===n-1&&v>=3));assert.equal(plan.games,String(t.matches.length));assert.equal(plan.minimum,String(n-1));assert.equal(rounds.size,n%2?n:n-1);}
  assert.ok(!canFinalize(t));count++;
 }
 assert.equal(count,61);
});
test("six-team guarantee: every possible group rank permutation and placement outcome",()=>{
 let cases=0;
 const initial=createTournament(names(6),"3-game-guarantee"),orders=initial.groups.map(permutations);
 for(const a of orders[0])for(const b of orders[1])for(let mask=0;mask<8;mask++){
  const t=createTournament(names(6),"3-game-guarantee");
  for(const m of t.matches){const order=m.stage==="Group 1"?a:b;play(t,m,order.indexOf(m.a)<order.indexOf(m.b)?m.a:m.b);}
  assert.ok(!canFinalize(t));advanceGroups(t);assert.equal(t.matches.length,9);const placement=t.matches.slice(6);
  for(let i=0;i<3;i++){assert.deepEqual([placement[i].a,placement[i].b],[a[i],b[i]]);play(t,placement[i],mask&(1<<i)?b[i]:a[i]);}
  assert.ok(canFinalize(t));assert.equal(resolve(t).get(t.final).winner,mask&1?b[0]:a[0]);for(const q of participantGames(t).values())assert.equal(q.played,3);cases++;
 }
 assert.equal(cases,288);
});
test("six-team guarantee: complete tied groups require explicit rank order",()=>{
 const t=createTournament(names(6),"3-game-guarantee");
 for(const m of t.matches)record(t,m.id,1,1);
 assert.throws(()=>advanceGroups(t),/Resolve tied teams explicitly/);
 const order=Object.fromEntries(t.groups.map(g=>[g.slice().sort().join("|"),g.slice().reverse()]));
 advanceGroups(t,2,"single-elimination",order);for(let i=0;i<3;i++)assert.deepEqual([t.matches[6+i].a,t.matches[6+i].b],t.groups.map(g=>g[2-i]));
 for(const m of t.matches.slice(6))play(t,m,m.a);assert.ok(canFinalize(t));for(const q of participantGames(t).values())assert.equal(q.played,3);
});
test("3GG normal play and forfeits: plan is not an actual game guarantee after withdrawal",()=>{
 for(const n of [4,5,7,8]){const t=createTournament(names(n),"3-game-guarantee");for(const m of t.matches)play(t,m,Number(m.a.slice(1))<Number(m.b.slice(1))?m.a:m.b);if(t.groups){advanceGroups(t);for(const m of t.matches.filter(m=>!m.stage.startsWith("Group "))){const p=resolve(t).get(m.id);if(p.state==="ready")record(t,m.id,2,0);}}assert.ok(canFinalize(t));for(const q of participantGames(t).values())if(n<8)assert.equal(q.played,n-1);else assert.ok(q.played>=3);}
 const t=createTournament(names(6),"3-game-guarantee");const first=t.matches[0];recordForfeit(t,first.id,first.a);assert.equal(participantGames(t).get(first.a).played,0);assert.equal(participantGames(t).get(first.a).forfeits,1);
 const other=createTournament(names(4),"3-game-guarantee");setWithdrawn(other,"T1");for(const m of other.matches)if(resolve(other).get(m.id).state==="ready")play(other,m,m.a);assert.ok(canFinalize(other));assert.equal(participantGames(other).get("T1").played,0);assert.ok([...participantGames(other).values()].every(q=>q.played<3));
});
