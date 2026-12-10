import test from "node:test";import assert from "node:assert/strict";import {createTournament,record,resolve,schedule,standings} from "../src/engine.mjs";import {csv,diagram} from "../src/export.mjs";import {routes} from "../src/routes.mjs";import {palette} from "../src/theme.mjs";
const names=n=>Array.from({length:n},(_,i)=>"Team "+(i+1));
test("single elimination all team counts",()=>{for(let n=2;n<=64;n++){const t=createTournament(names(n));let played=0;for(const m of t.matches){if(resolve(t).get(m.id).state==="ready"){record(t,m.id,1,0);played++}}assert.equal(played,n-1);assert.ok(resolve(t).get(t.final).winner)}});
test("strict double elimination, both final outcomes",()=>{for(let n=2;n<=64;n++)for(let k=0;k<3;k++){const t=createTournament(names(n),"double-elimination");let losses=new Map(t.teams.map(x=>[x.id,0])),played=0;for(const m of t.matches){const p=resolve(t).get(m.id);if(p.state==="ready"){let w=k===0?p.a:k===1?p.b:(played%3?p.a:p.b);record(t,m.id,0,0,w);const l=w===p.a?p.b:p.a;losses.set(l,losses.get(l)+1);played++}}const c=resolve(t).get(t.reset).winner;assert.ok(c);assert.ok([2*n-2,2*n-1].includes(played));for(const [id,l] of losses)assert.ok(id===c?l<=1:l===2)}});
test("double round robin directed pairs",()=>{for(let n=2;n<=64;n++){const t=createTournament(names(n),"round-robin",{cycles:2});assert.equal(t.matches.length,n*(n-1));assert.equal(new Set(t.matches.map(m=>m.a+"|"+m.b)).size,t.matches.length)}});
test("9-team schedule no team or court overlaps and rest",()=>{const t=createTournament(names(9),"round-robin");const {slots}=schedule(t,2,30,15);assert.equal(slots.length,36);for(let i=0;i<slots.length;i++)for(let j=i+1;j<slots.length;j++){const a=slots[i],b=slots[j],ma=t.matches.find(m=>m.id===a.id),mb=t.matches.find(m=>m.id===b.id);if(a.court===b.court)assert.ok(a.end<=b.start||b.end<=a.start);if([ma.a,ma.b].some(x=>[mb.a,mb.b].includes(x)))assert.ok(a.end+15<=b.start||b.end+15<=a.start)}});
test("score corrections clear only invalid dependent results",()=>{const t=createTournament(names(4));record(t,"M1",1,0);record(t,"M2",1,0);record(t,"M3",1,0);assert.deepEqual(record(t,"M1",0,1),["M3"]);assert.ok(t.matches[1].result);assert.equal(t.matches[2].result,null)});
test("exports and route scope",()=>{const t=createTournament(["=danger","<script>"]);assert.ok(csv(t).includes("'=danger"));assert.ok(diagram(t).includes("&lt;script&gt;"));assert.equal(routes.length,57);assert.equal(new Set(routes.map(r=>r.title)).size,57)});

test("6 team guarantee: two groups and three placement matches",async()=>{const {advanceGroups}=await import("../src/engine.mjs");const t=createTournament(names(6),"3-game-guarantee");assert.equal(t.matches.length,6);for(const m of t.matches){const a=Number(m.a.slice(1)),b=Number(m.b.slice(1));record(t,m.id,a<b?3:0,a<b?0:3)}advanceGroups(t);assert.equal(t.matches.length,9);for(const team of t.teams)assert.equal(t.matches.filter(m=>m.a===team.id||m.b===team.id).length,3)});
test("8 and 12 team group playoffs",async()=>{const {advanceGroups}=await import("../src/engine.mjs");for(const n of [8,12]){const t=createTournament(names(n),"group-stage",{groups:n/4});for(const m of t.matches){const a=Number(m.a.slice(1)),b=Number(m.b.slice(1));record(t,m.id,a<b?3:0,a<b?0:3)}advanceGroups(t,2);let played=0;for(const m of t.matches){if(resolve(t).get(m.id).state==="ready")record(t,m.id,1,0);if(resolve(t).get(m.id).state==="completed")played++}assert.equal(played,n===8?15:23);assert.ok(resolve(t).get(t.final).winner);record(t,t.matches[0].id,7,0);assert.equal(t.groupLocked,undefined);assert.ok(t.matches.every(m=>m.stage.startsWith("Group ")))}}); 

test("best of 3 and no-score winner",()=>{const t=createTournament(names(4),"single-elimination",{bestOf:3});assert.throws(()=>record(t,"M1",1,0));assert.throws(()=>record(t,"M1",2,2));record(t,"M1",2,1);const p=resolve(t).get("M2");record(t,"M2",0,0,p.b);assert.equal(resolve(t).get("M2").winner,p.b);assert.equal(t.matches[1].result.sa,null)});
test("explicit group tie order and cross-group first round",async()=>{const {advanceGroups}=await import("../src/engine.mjs");const t=createTournament(names(8),"group-stage",{groups:2});for(const m of t.matches)record(t,m.id,0,0);assert.throws(()=>advanceGroups(t,2));const order=Object.fromEntries(t.groups.map(g=>[[...g].sort().join("|"),g]));advanceGroups(t,2,"single-elimination",order);for(const m of t.matches.filter(m=>m.stage==="Winners"&&m.round===1)){assert.ok(t.groups.findIndex(g=>g.includes(m.a))!==t.groups.findIndex(g=>g.includes(m.b)))}});
test("custom league points and Swiss bye",()=>{const t=createTournament(names(3),"swiss-system",{win:2,draw:1,loss:0});assert.equal(standings(t).find(x=>x.id===t.swissByes[0]).points,2);record(t,t.matches[0].id,1,1);assert.equal(standings(t).reduce((a,b)=>a+b.points,0),4)});

test("schedule respects locks, court blackout and referee exclusivity",()=>{const t=createTournament(names(6),"round-robin");const settings={referees:1,limit:720,blackouts:[{court:1,start:0,end:60}]};const first=schedule(t,2,30,10,settings);assert.equal(first.slots.length,15);const lock=first.slots[3];const next=schedule(t,2,30,10,{...settings,locks:[lock]});const pinned=next.slots.find(s=>s.id===lock.id);assert.equal(pinned.start,lock.start);assert.equal(pinned.court,lock.court);assert.equal(pinned.referee,lock.referee);for(const s of next.slots){if(s.court===1)assert.ok(s.start>=60);for(const x of next.slots.filter(x=>x.id!==s.id))assert.ok(s.end<=x.start||x.end<=s.start)}assert.throws(()=>schedule(t,2,30,10,{...settings,locks:[{...lock,a:"T999"}]}));assert.throws(()=>schedule(t,2,30,10,{...settings,locks:[lock,lock]}));});
test("time window reports omitted matches without conflicts",()=>{const t=createTournament(names(6),"round-robin");const result=schedule(t,1,30,0,{limit:60});assert.equal(result.slots.length,2);assert.equal(result.omitted.length,13);assert.equal(result.unscheduled,13)});

test("league cancellation does not count toward standings or scheduling and can be restored",async()=>{const {setCanceled,clearLeagueResult}=await import("../src/engine.mjs");const t=createTournament(names(4),"round-robin");record(t,"M1",2,0);assert.throws(()=>setCanceled(t,"M1"));clearLeagueResult(t,"M1");setCanceled(t,"M1");assert.equal(resolve(t).get("M1").state,"canceled");assert.equal(standings(t).reduce((n,x)=>n+x.played,0),0);assert.equal(schedule(t).slots.length,5);assert.throws(()=>record(t,"M1",2,0));setCanceled(t,"M1",false);assert.equal(resolve(t).get("M1").state,"ready");assert.throws(()=>setCanceled(createTournament(names(4)),"M1"))});
test("paper tile coverage and blank names",async()=>{const {printTiles}=await import("../src/export.mjs");const t=createTournament(names(32),"double-elimination");for(const paper of ["A4","Letter","A3"]){for(const orientation of ["portrait","landscape"]){const p=printTiles(t,{paper,orientation,blank:true});assert.ok(p.pages.length>1);assert.equal(p.pages.length,p.cols*p.rows);assert.ok(p.pages.every(x=>!x.svg.includes("Team 1")));assert.ok(p.pages.every(x=>x.box[2]>0&&x.box[3]>0));assert.equal(printTiles(t,{paper,orientation,layout:"fit"}).pages.length,1)}}});

test("diagrams preserve all matches and use the shared theme palette",()=>{for(const mode of ["single-elimination","double-elimination"]){for(const n of [2,3,6,8,16,32,64]){const t=createTournament(names(n),mode);const light=diagram(t),dark=diagram(t,{interactive:true,theme:"dark"});assert.ok(light.includes(palette.canvas));assert.ok(dark.includes(palette.darkBg));assert.equal((dark.match(/<g/g)||[]).length,t.matches.length);assert.ok(dark.includes("data-match"));assert.ok(!light.includes("data-match"));assert.ok(!diagram(t,{blank:true}).includes("Team 1"));if(mode==="double-elimination")assert.ok(dark.includes("Grand final"))}}});

test("broadcast mirrored single-elimination keeps every engine match and center final",()=>{for(const n of [3,4,6,8,16,32,64]){const t=createTournament(names(n),"single-elimination");const svg=diagram(t,{interactive:true,theme:"dark",layout:"broadcast"});assert.equal((svg.match(/<g/g)||[]).length,t.matches.length);assert.ok(svg.includes("CHAMPION"));assert.ok(svg.includes("Championship"));assert.ok(!diagram(t).includes("THE FINAL"));}const d=createTournament(names(6),"double-elimination");assert.ok(diagram(d,{interactive:true,theme:"dark",layout:"broadcast"}).includes("Grand final"))});

test("format explorer counts and minimum games",async()=>{const {formatPlan}=await import("../src/format-plan.mjs");assert.equal(formatPlan(8,"single-elimination").games,"7");assert.equal(formatPlan(8,"double-elimination").games,"14–15");assert.equal(formatPlan(8,"round-robin").games,"28");assert.equal(formatPlan(8,"league-schedule",{cycles:2}).games,"56");assert.equal(formatPlan(6,"3-game-guarantee").games,"9");assert.equal(formatPlan(7,"swiss-system",{rounds:3}).games,"9");assert.throws(()=>formatPlan(3,"3-game-guarantee"));});

test("semantic palette contrast and interactive diagram colors",async()=>{const {palette:p}=await import("../src/theme.mjs");const L=h=>{const v=h.slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);return v[0]*.2126+v[1]*.7152+v[2]*.0722};const contrast=(a,b)=>(Math.max(L(a),L(b))+.05)/(Math.min(L(a),L(b))+.05);for(const [a,b] of [[p.ink,p.surface],[p.muted,p.surface],[p.muted,p.page],[p.accent,p.surface],[p.accent,p.accentSoft],[p.success,p.successSoft],[p.error,p.errorSoft]])assert.ok(contrast(a,b)>=4.5,a+" on "+b+" contrast "+contrast(a,b));const t=createTournament(names(8),"single-elimination");const initial=diagram(t,{interactive:true});assert.ok(initial.includes(p.accent));assert.ok(!initial.includes("#5359b8"));record(t,"M1",3,1);const next=diagram(t,{interactive:true});assert.ok(next.includes('data-edge-confirmed="true"'));assert.ok(next.includes('stroke="'+p.success+'"'));});

test("compact preview preserves the complete bracket while reducing SVG dimensions",()=>{for(const format of ["single-elimination","double-elimination"]){const t=createTournament(names(8),format);const a=diagram(t,{interactive:true,layout:"standard"}),b=diagram(t,{interactive:true,layout:"preview"});assert.equal((b.match(/data-node-id=/g)||[]).length,t.matches.length);assert.ok(Number(b.match(/width="(\d+)"/)[1])<Number(a.match(/width="(\d+)"/)[1]));assert.ok(Number(b.match(/height="(\d+)"/)[1])<Number(a.match(/height="(\d+)"/)[1]));}});

test("optional third-place match uses exactly the semifinal losers at every supported count",()=>{for(let n=4;n<=64;n++){const t=createTournament(names(n),"single-elimination",{thirdPlace:true});assert.ok(t.thirdPlace);let played=0;for(const m of t.matches){if(resolve(t).get(m.id).state==="ready"){record(t,m.id,1,0);played++}}const state=resolve(t),bronze=state.get(t.thirdPlace),final=state.get(t.final);assert.equal(played,n);assert.equal(bronze.state,"completed");assert.equal(new Set([bronze.a,bronze.b,final.a,final.b]).size,4);assert.ok(diagram(t).includes("Third place"));}assert.throws(()=>createTournament(names(3),"single-elimination",{thirdPlace:true}));assert.throws(()=>createTournament(names(4),"double-elimination",{thirdPlace:true}));});
test("semifinal corrections invalidate both the final and bronze without changing unrelated results",()=>{const t=createTournament(names(4),"single-elimination",{thirdPlace:true});for(const m of t.matches)record(t,m.id,1,0);assert.deepEqual(record(t,"M1",0,1),[t.final,t.thirdPlace]);assert.equal(t.matches[1].result.winner,"T2");assert.equal(resolve(t).get(t.thirdPlace).state,"ready");});

test("calendar scheduling spans dated availability without overnight matches",async()=>{const {parseCalendar,calendarTime}=await import("../src/calendar.mjs");const c=parseCalendar("2027-01-10,09:00,10:00\n2027-01-11,09:00,10:00","America/New_York");assert.deepEqual(c.windows,[{start:0,end:60},{start:1440,end:1500}]);const t=createTournament(names(4),"round-robin"),r=schedule(t,2,30,0,{limit:c.limit,windows:c.windows});assert.equal(r.slots.length,6);assert.ok(r.slots.some(s=>s.start>=1440));for(const s of r.slots)assert.ok(c.windows.some(w=>s.start>=w.start&&s.end<=w.end));assert.match(calendarTime(c,1440),/11\/01\/2027.*09:00/);assert.match(csv(t,r.slots,c),/America\/New_York/);assert.throws(()=>schedule(t,2,30,0,{limit:c.limit,windows:c.windows,locks:[{...r.slots[0],start:60,end:90}]}));});
test("calendar rejects invalid and ambiguous civil time instead of silently shifting",async()=>{const {parseCalendar}=await import("../src/calendar.mjs");assert.throws(()=>parseCalendar("2027-03-14,02:30,04:00","America/New_York"),/Ambiguous or nonexistent/);assert.throws(()=>parseCalendar("2027-11-07,01:30,03:00","America/New_York"),/Ambiguous or nonexistent/);assert.throws(()=>parseCalendar("2027-02-30,09:00,12:00","UTC"));assert.throws(()=>parseCalendar("2027-01-01,09:00,12:00\n2027-01-01,11:00,13:00","UTC"));assert.equal(parseCalendar("","UTC"),null)});

test("knockout withdrawal keeps played results and advances without fictitious scores",async()=>{
 const {setWithdrawn}=await import("../src/engine.mjs");
 const t=createTournament(names(4));record(t,"M1",2,1);const id=resolve(t).get("M2").a;
 setWithdrawn(t,id);assert.equal(resolve(t).get("M1").state,"completed");
 assert.equal(resolve(t).get("M2").state,"walkover");assert.equal(t.matches[1].result,null);
 assert.equal(resolve(t).get("M3").state,"ready");assert.ok(!schedule(t).slots.some(s=>s.id==="M2"));
 record(t,"M3",3,0);assert.deepEqual(setWithdrawn(t,id,false),["M3"]);assert.equal(resolve(t).get("M2").state,"ready");assert.equal(t.matches[0].result.sa,2);
});
test("double elimination withdrawal never sends withdrawn player to a later ready match",async()=>{
 const {setWithdrawn}=await import("../src/engine.mjs");
 for(let n=2;n<=16;n++){const t=createTournament(names(n),"double-elimination");setWithdrawn(t,"T1");
 for(const m of t.matches){const p=resolve(t).get(m.id);if(p.state==="ready"){assert.ok(![p.a,p.b].includes("T1"));record(t,m.id,1,0)}}
 const state=resolve(t);assert.notEqual(state.get(t.reset).winner,"T1");assert.ok(state.get(t.reset).winner);}
});
test("manual match forfeit remains distinct from tournament withdrawal",async()=>{
 const {recordForfeit}=await import("../src/engine.mjs");const t=createTournament(names(4),"double-elimination");const p=resolve(t).get("M1");recordForfeit(t,"M1",p.b);assert.equal(t.matches[0].result.kind,"walkover");assert.equal(t.matches[0].result.sa,null);assert.equal(resolve(t).get("M1").loser,p.a);assert.ok(!t.teams.some(x=>x.withdrawn));assert.ok(csv(t).includes("forfeit"));
});
test("withdrawal from a grand final does not force a reset",async()=>{
 const {setWithdrawn}=await import("../src/engine.mjs");const t=createTournament(names(2),"double-elimination");record(t,"M1",1,0);const p=resolve(t).get(t.final);setWithdrawn(t,p.a);const s=resolve(t);assert.equal(s.get(t.final).state,"walkover");assert.equal(s.get(t.reset).state,"not needed");assert.equal(s.get(t.reset).winner,p.b);
});

test("historical replay retains a result involving a withdrawn participant",async()=>{
 const {setWithdrawn}=await import("../src/engine.mjs");
 const t=createTournament(names(4));record(t,"M1",2,0);const id=resolve(t).get("M1").winner;setWithdrawn(t,id);
 const restored=createTournament(names(4));restored.teams.find(x=>x.id===id).withdrawn=true;
 record(restored,"M1",2,0,undefined,{historical:true});assert.deepEqual([...resolve(restored)],[...resolve(t)]);
});
test("manual forfeits are not scheduled as physical matches",async()=>{
 const {recordForfeit}=await import("../src/engine.mjs");
 const t=createTournament(names(4));recordForfeit(t,"M1",resolve(t).get("M1").a);assert.ok(!schedule(t).slots.some(s=>s.id==="M1"));
});

test("round robin withdrawal policies retain original results and restore standings exactly",async()=>{
 const {setWithdrawn,setWithdrawalPolicy}=await import("../src/engine.mjs");
 for(const policy of ["keep","void"]){const t=createTournament(names(4),"round-robin");setWithdrawalPolicy(t,policy);record(t,"M1",2,0);const original=structuredClone(t.matches[0].result),id=t.matches[0].a;const prior=standings(t);
 setWithdrawn(t,id);assert.equal(resolve(t).get("M1").state,policy==="keep"?"completed":"void");assert.deepEqual(t.matches[0].result,original);assert.ok(t.matches.filter(m=>m.id!=="M1"&&(m.a===id||m.b===id)).every(m=>resolve(t).get(m.id).state==="canceled"));assert.equal(standings(t).at(-1).id,id);assert.throws(()=>setWithdrawalPolicy(t,"keep"));
 setWithdrawn(t,id,false);assert.deepEqual(standings(t),prior);assert.deepEqual(t.matches[0].result,original);}
});
test("void historical results survive other score entry and backup replay",async()=>{
 const {setWithdrawn,setWithdrawalPolicy}=await import("../src/engine.mjs");const t=createTournament(names(4),"round-robin");setWithdrawalPolicy(t,"void");setWithdrawn(t,"T1");const m=t.matches.find(m=>m.a==="T1"||m.b==="T1");record(t,m.id,3,0,undefined,{historical:true});const other=t.matches.find(m=>resolve(t).get(m.id).state==="ready");record(t,other.id,1,0);assert.equal(resolve(t).get(m.id).state,"void");assert.equal(m.result.sa,3);
});
test("groups exclude withdrawn qualifiers and require explicit reopening of playoffs",async()=>{
 const {setWithdrawn,advanceGroups,reopenGroups}=await import("../src/engine.mjs");const t=createTournament(names(8),"group-stage",{groups:2});setWithdrawn(t,"T1");for(const m of t.matches)if(resolve(t).get(m.id).state==="ready")record(t,m.id,Number(m.a.slice(1))<Number(m.b.slice(1))?3:0,Number(m.a.slice(1))<Number(m.b.slice(1))?0:3);
 advanceGroups(t,2);assert.ok(t.matches.filter(m=>m.stage==="Winners").every(m=>m.a!=="T1"&&m.b!=="T1"));assert.throws(()=>setWithdrawn(t,"T1",false));const removed=reopenGroups(t);assert.equal(removed.length,3);setWithdrawn(t,"T1",false);assert.ok(t.matches.every(m=>m.stage.startsWith("Group ")));
});
test("Swiss withdraw and re-pair unplayed round, restore exact backup",async()=>{
 const {setWithdrawn,rePairSwiss,nextSwiss,restoreSwiss}=await import("../src/engine.mjs");const t=createTournament(names(8),"swiss-system",{rounds:3});setWithdrawn(t,"T1");rePairSwiss(t);assert.ok(t.matches.every(m=>m.a!=="T1"&&m.b!=="T1"));assert.equal(t.swissByeRounds.length,1);
 for(const m of t.matches)record(t,m.id,2,0);assert.throws(()=>rePairSwiss(t));setWithdrawn(t,"T1",false);nextSwiss(t);assert.ok(t.matches.filter(m=>m.round===2).some(m=>m.a==="T1"||m.b==="T1"));const restored=createTournament(names(8),"swiss-system",{rounds:3});restoreSwiss(restored,structuredClone(t));assert.deepEqual(restored,t);
});
test("Swiss canceled round remains sealed when participant returns",async()=>{
 const {setWithdrawn,nextSwiss,restoreSwiss}=await import("../src/engine.mjs");const t=createTournament(names(8),"swiss-system",{rounds:3});setWithdrawn(t,"T1");const skipped=t.matches.find(m=>m.a==="T1"||m.b==="T1");for(const m of t.matches)if(resolve(t).get(m.id).state==="ready")record(t,m.id,1,0);nextSwiss(t);setWithdrawn(t,"T1",false);assert.equal(resolve(t).get(skipped.id).state,"canceled");assert.equal(skipped.withdrawalClosed,true);const restored=createTournament(names(8),"swiss-system",{rounds:3});restoreSwiss(restored,structuredClone(t));assert.deepEqual(restored,t);
});

test("participant blackout and directional travel constraints",async()=>{
 const {validateSchedule}=await import("../src/engine.mjs");
 const t=createTournament(names(6),"round-robin"),options={limit:720,unavailable:[{team:"T1",start:0,end:90}],travel:[{from:1,to:2,minutes:20},{from:2,to:1,minutes:35}]};
 const r=schedule(t,2,30,10,options);assert.equal(r.slots.length,15);assert.ok(validateSchedule(t,r.slots,2,30,10,options));
 for(const s of r.slots.filter(s=>[s.a,s.b].includes("T1")))assert.ok(s.start>=90);
 for(const a of r.slots)for(const b of r.slots){if(a.id===b.id||a.start>b.start||![a.a,a.b].some(x=>[b.a,b.b].includes(x)))continue;const travel=options.travel.find(x=>x.from===a.court&&x.to===b.court)?.minutes??0;assert.ok(b.start>=a.end+10+travel);}
 const bad=r.slots.map(s=>[s.a,s.b].includes("T1")?{...s,start:0,end:30}:s);assert.throws(()=>validateSchedule(t,bad,2,30,10,options));
 assert.throws(()=>schedule(t,2,30,10,{...options,unavailable:[{team:"unknown",start:0,end:10}]}));
});
test("independent validator rejects manual conflicts and moved locks",async()=>{
 const {validateSchedule}=await import("../src/engine.mjs");const t=createTournament(names(3),"round-robin"),[m,n]=t.matches;
 const rows=[{id:m.id,a:m.a,b:m.b,court:1,start:0,end:30,referee:0},{id:n.id,a:n.a,b:n.b,court:2,start:40,end:70,referee:0}];
 assert.throws(()=>validateSchedule(t,rows,2,30,10,{travel:[{from:1,to:2,minutes:20}]}),/rest or travel/);
 rows[1].start=60;rows[1].end=90;assert.ok(validateSchedule(t,rows,2,30,10,{travel:[{from:1,to:2,minutes:20}]}));
 assert.throws(()=>validateSchedule(t,rows,2,30,10,{locks:[{...rows[0],start:10,end:40}]}),/Locked match/);
});
test("resolved knockout prerequisite schedule order",async()=>{
 const {validateSchedule}=await import("../src/engine.mjs");const t=createTournament(names(4));record(t,"M1",2,0);record(t,"M2",2,0);const r=schedule(t,2,30,0);assert.ok(validateSchedule(t,r.slots,2,30,0));const f=r.slots.find(s=>s.id===t.final);assert.ok(f.start>=30);assert.throws(()=>validateSchedule(t,r.slots.map(s=>s.id===t.final?{...s,start:0,end:30}:s),2,30,0));
});

test("playoff withdrawals preserve locked pool standings and support restoration",async()=>{
 const {setStageWithdrawn,advanceGroups,participantGames}=await import("../src/engine.mjs");const t=createTournament(names(8),"group-stage",{groups:2});for(const m of t.matches)record(t,m.id,Number(m.a.slice(1))<Number(m.b.slice(1))?3:0,Number(m.a.slice(1))<Number(m.b.slice(1))?0:3);advanceGroups(t,2);
 const pool=structuredClone(t.matches.filter(m=>m.stage.startsWith("Group "))),rank=standings(t),m=t.matches.find(m=>m.stage==="Winners"),id=m.a;
 setStageWithdrawn(t,id);assert.equal(resolve(t).get(m.id).state,"walkover");assert.deepEqual(standings(t),rank);assert.deepEqual(t.matches.slice(0,pool.length),pool);assert.equal(participantGames(t).get(id).walkovers,1);
 setStageWithdrawn(t,id,false);assert.equal(resolve(t).get(m.id).state,"ready");assert.deepEqual(standings(t),rank);
});
test("three-game guarantee withdrawal reduces actual field without fabricating games",async()=>{
 const {setWithdrawn,advanceGroups,participantGames}=await import("../src/engine.mjs");const t=createTournament(names(6),"3-game-guarantee");setWithdrawn(t,"T1");
 for(const m of t.matches)if(resolve(t).get(m.id).state==="ready")record(t,m.id,Number(m.a.slice(1))<Number(m.b.slice(1))?3:0,Number(m.a.slice(1))<Number(m.b.slice(1))?0:3);advanceGroups(t);assert.equal(t.matches.filter(m=>m.stage.startsWith("Placement ")).length,2);assert.ok(t.matches.filter(m=>m.stage.startsWith("Placement ")).every(m=>m.a!=="T1"&&m.b!=="T1"));assert.equal(participantGames(t).get("T1").played,0);
 const league=createTournament(names(5),"3-game-guarantee");setWithdrawn(league,"T1");assert.equal(league.matches.filter(m=>resolve(league).get(m.id).state==="canceled").length,4);
});
test("physical game counts distinguish forfeits and void results",async()=>{
 const {recordForfeit,participantGames,setWithdrawn,setWithdrawalPolicy}=await import("../src/engine.mjs");const t=createTournament(names(4),"round-robin");setWithdrawalPolicy(t,"void");record(t,"M1",2,0);const id=t.matches[0].a;const m=t.matches.find(m=>m.id!=="M1"&&m.a!==id&&m.b!==id);recordForfeit(t,m.id,m.a);setWithdrawn(t,id);const stats=participantGames(t);assert.equal(stats.get(id).played,1);assert.equal(stats.get(id).voidPlayed,1);assert.equal(stats.get(m.a).forfeits,1);
});

test("long names fit SVG cells and preserve full accessible text; tiles cover every complete card",async()=>{
 const {diagram,printTiles,needsNameKey}=await import("../src/export.mjs");
 const t=createTournament(Array.from({length:64},(_,i)=>"Participant "+(i+1)+" — WWWWWWWWWW 非常に長いチーム名 🏆 "+ "x".repeat(44)),"double-elimination");
 assert.ok(needsNameKey(t));const svg=diagram(t);assert.ok(svg.includes("…"));assert.ok(svg.includes("lengthAdjust=\"spacingAndGlyphs\""));assert.ok(svg.includes("x".repeat(44)));assert.ok(!diagram(t,{blank:true}).includes("Participant 1"));
 for(const paper of ["A4","Letter","A3"])for(const orientation of ["portrait","landscape"]){const r=printTiles(t,{paper,orientation});assert.ok(r.pages.length>1);assert.equal(r.pages.length,r.cols*r.rows);for(const c of r.cards)assert.ok(r.pages.some(p=>{const [x,y,w,h]=p.box;return x<=c.x&&y<=c.y&&x+w>=c.x+c.w&&y+h>=c.y+c.h}),"A match card is not fully covered");}
});

test("event history retains score changes, restoration and undo boundaries",async()=>{
 const {appendEvent,readHistory}=await import("../src/history.mjs"),t=createTournament(names(4));let h=[];const n=structuredClone(t);record(n,"M1",2,0);h=appendEvent(h,"result",t,n,["M1"]);assert.equal(h[0].kind,"result");assert.ok(h[0].details.some(d=>d.id==="M1"&&d.after[4]===2));h=appendEvent(h,"undo",n,t);assert.ok(h[1].details.some(d=>d.id==="M1"&&d.after[0]==="ready"));assert.deepEqual(readHistory(JSON.parse(JSON.stringify(h))),h);for(let i=0;i<250;i++)h=appendEvent(h,"settings",null,null);assert.equal(h.length,200);assert.equal(h.at(-1).seq,252);assert.throws(()=>readHistory([{...h[0],kind:"unknown"}]));
});

test("ordered tie rules share rank, validate criteria and resolve balanced head-to-head",()=>{const t=createTournament(names(4),"round-robin",{tieBreaks:["head-to-head","diff"]});const play=(a,b,sa,sb)=>{const m=t.matches.find(x=>[x.a,x.b].includes(a)&&[x.a,x.b].includes(b));record(t,m.id,m.a===a?sa:sb,m.a===a?sb:sa)};play("T1","T2",1,0);play("T2","T3",8,0);play("T3","T1",2,0);play("T1","T4",1,0);play("T2","T4",1,0);play("T3","T4",0,1);const r=standings(t);assert.equal(r[0].id,"T1");assert.equal(r[1].id,"T2");assert.equal(r[0].criteria.find(x=>x.rule==="head-to-head").value,3);const tied=createTournament(names(4),"round-robin",{tieBreaks:[]});assert.ok(standings(tied).every(x=>x.rank===1&&x.tieSize===4));assert.throws(()=>createTournament(names(4),"round-robin",{tieBreaks:["buchholz"]}));assert.throws(()=>createTournament(names(4),"round-robin",{tieBreaks:["diff","diff"]}));});
test("Swiss Buchholz excludes bye and unplayed matches and uses current opponent points",async()=>{const {nextSwiss,recordForfeit}=await import("../src/engine.mjs");const t=createTournament(names(5),"swiss-system",{rounds:3,tieBreaks:["buchholz","wins"]});for(const m of t.matches)record(t,m.id,2,0);nextSwiss(t);const ready=t.matches.filter(m=>m.round===2);recordForfeit(t,ready[0].id,ready[0].a);const rows=standings(t),by=new Map(rows.map(r=>[r.id,r]));for(const r of rows){const played=t.matches.filter(m=>m.result&&m.result.kind!=="walkover"&&[m.a,m.b].includes(r.id));assert.equal(r.buchholz,played.reduce((s,m)=>s+by.get(m.a===r.id?m.b:m.a).points,0));}});

test("versioned draw seed round trips and preserves all participants",async()=>{const {drawRoster,validateDraw,parseDrawSeed}=await import("../src/draw.mjs");for(const n of [2,3,6,8,32,64])for(const seed of [0,1,42,4294967295]){const a=drawRoster(names(n),seed),b=drawRoster(names(n),seed);assert.deepEqual(a,b);assert.deepEqual(a.names.slice().sort(),names(n).sort());assert.deepEqual(validateDraw(a.draw,a.names),a.draw);assert.throws(()=>validateDraw({...a.draw,version:"unknown"},a.names));}assert.notDeepEqual(drawRoster(names(16),1).names,drawRoster(names(16),2).names);assert.throws(()=>parseDrawSeed("-1"));assert.throws(()=>parseDrawSeed("4294967296"));assert.throws(()=>validateDraw(drawRoster(names(8),42).draw,names(9)));});

test("event completion requires terminal matches, all Swiss rounds and group playoffs",async()=>{const {canFinalize,finalizeEvent,advanceGroups}=await import("../src/engine.mjs");const t=createTournament(names(4));assert.equal(canFinalize(t),false);assert.throws(()=>finalizeEvent(t));for(const m of t.matches)if(resolve(t).get(m.id).state==="ready")record(t,m.id,1,0);assert.ok(canFinalize(t));finalizeEvent(t,"2026-12-10T10:00:00.000Z");assert.equal(t.finalizedAt,"2026-12-10T10:00:00.000Z");assert.throws(()=>finalizeEvent(t));const swiss=createTournament(names(4),"swiss-system",{rounds:2});for(const m of swiss.matches)record(swiss,m.id,1,0);assert.equal(canFinalize(swiss),false);const group=createTournament(names(8),"group-stage");for(const m of group.matches)record(group,m.id,1,0);assert.equal(canFinalize(group),false);});
