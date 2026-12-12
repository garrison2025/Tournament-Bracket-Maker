import test from "node:test";import assert from "node:assert/strict";import {createTournament,schedule,validateSchedule,scheduleQuality} from "../src/engine.mjs";
test("equal start times balance court and referee usage without delaying fixtures",()=>{const t=createTournament(["A","B"],"round-robin",{cycles:2}),options={referees:2,limit:120};const r=schedule(t,2,30,15,options);assert.equal(r.slots.length,2);assert.deepEqual(r.slots.map(x=>x.start),[0,45]);assert.notEqual(r.slots[0].court,r.slots[1].court);assert.notEqual(r.slots[0].referee,r.slots[1].referee);assert.ok(validateSchedule(t,r.slots,2,30,15,options));assert.deepEqual(scheduleQuality(t,r.slots,2,2),{span:75,minGap:15,maxGap:15,meanGap:15,courtCounts:[1,1],refereeCounts:[1,1],participants:t.teams.map(q=>({id:q.id,name:q.name,matches:2,minGap:15,maxGap:15,meanGap:15}))});});
test("quality report handles empty, partial and overnight schedules",()=>{const t=createTournament(["A","B","C"],"round-robin");const empty=scheduleQuality(t,[],2);assert.equal(empty.minGap,null);assert.deepEqual(empty.courtCounts,[0,0]);const slots=[{a:"T1",b:"T2",court:1,start:0,end:30},{a:"T1",b:"T3",court:2,start:1440,end:1470}];const q=scheduleQuality(t,slots,2);assert.equal(q.span,1470);assert.equal(q.maxGap,1410);assert.equal(q.participants[1].minGap,null);});

test("bounded waiting comparison never worsens a complete baseline or moves locked or preferred slots",()=>{
 const names=n=>Array.from({length:n},(_,i)=>"Team "+(i+1)),spread=xs=>xs.length?Math.max(...xs)-Math.min(...xs):0;
 for(const n of [4,5,6,7,8,9])for(const courts of [1,2,3])for(const rest of [0,15]){
  const t=createTournament(names(n),"round-robin"),settings={limit:1440,referees:2};
  const a=schedule(t,courts,30,rest,{...settings,optimizeWaiting:false}),b=schedule(t,courts,30,rest,settings);
  assert.equal(a.omitted.length,0);assert.equal(b.omitted.length,0);assert.equal(b.slots.length,a.slots.length);
  assert.ok(validateSchedule(t,b.slots,courts,30,rest,settings));
  const x=scheduleQuality(t,a.slots,courts,2),y=scheduleQuality(t,b.slots,courts,2);
  assert.ok(Math.max(...b.slots.map(s=>s.end))<=Math.max(...a.slots.map(s=>s.end)));
  assert.ok(y.span<=x.span&&y.maxGap<=x.maxGap&&y.meanGap<=x.meanGap);
  assert.ok(spread(y.courtCounts)<=spread(x.courtCounts)&&spread(y.refereeCounts)<=spread(x.refereeCounts));
  const locked={...settings,locks:[a.slots[0]],preferred:a.slots.slice(1,3)};
  assert.deepEqual(schedule(t,courts,30,rest,locked),schedule(t,courts,30,rest,{...locked,optimizeWaiting:false}));
 }
});
