import {guaranteeGroupSizes} from "./format-plan.mjs";
function seedSlots(size){let s=[1,2];while(s.length<size){const z=s.length*2+1;s=s.flatMap(x=>[x,z-x])}return s}

function createTournament(names,mode="single-elimination",options={}){
 if(!Array.isArray(names)||names.length<2||names.length>64||names.some(n=>typeof n!=="string"||!n.trim()||n.length>100))throw Error("Use 2–64 nonempty participant names, up to 100 characters each.");
 if(options.thirdPlace===true&&(mode!=="single-elimination"||names.length<4))throw Error("A third-place match requires single elimination with at least four participants.");
 if(options.withdrawalPolicy!==undefined&&!["keep","void"].includes(options.withdrawalPolicy))throw Error("Invalid withdrawal policy.");
 if(options.tieBreaks!==undefined)tieBreakRules(mode,options.tieBreaks);
 const bestOf=Number(options.bestOf??1);if(![1,3,5].includes(bestOf))throw Error("Choose best of 1, 3 or 5.");
 for(const key of ["win","draw","loss"]){if(options[key]!==undefined&&(!Number.isSafeInteger(options[key])||Math.abs(options[key])>100))throw Error("Invalid points rule.");}
 const teams=names.map((name,i)=>({id:"T"+(i+1),name:name.trim()}));const matches=[];const t={version:1,mode,teams,matches,options:{win:3,draw:1,loss:0,cycles:1,...options,bestOf}};
 const add=(a,b,stage,round,conditional=false)=>{const id="M"+(matches.length+1);matches.push({id,a,b,stage,round,conditional,result:null});return id};
 const W=id=>({id,out:"winner"}),L=id=>({id,out:"loser"});
 function knockout(ids,double=false){let size=2;while(size<ids.length)size*=2;let slots=seedSlots(size).map(i=>ids[i-1]??null), rounds=[];
 for(let r=1;slots.length>1;r++){let ids2=[];for(let i=0;i<slots.length;i+=2)ids2.push(add(slots[i],slots[i+1],"Winners",r));rounds.push(ids2);slots=ids2.map(W)}
 const upper=slots[0];if(!double){if(mode==="single-elimination"&&options.thirdPlace===true){const semis=rounds.at(-2);t.thirdPlace=add(L(semis[0]),L(semis[1]),"Third place",rounds.length);}return upper;}
 let lower=rounds[0].map(L);
 for(let r=1;r<rounds.length;r++){
   let reduced=[];for(let i=0;i<lower.length;i+=2)reduced.push(W(add(lower[i],lower[i+1],"Losers",r*2-1)));
   const incoming=rounds[r].map(L).reverse();lower=reduced.map((x,i)=>W(add(x,incoming[i],"Losers",r*2)));
 }
 const gf=add(upper,lower[0],"Grand final",1);
 const reset=add(W(gf),L(gf),"Reset final",1,true);t.final=gf;t.reset=reset;return W(reset);
 }
 function circle(ids,cycles,stage){let ring=ids.slice();if(ring.length%2)ring.push(null);const count=ring.length-1;
 for(let c=0;c<cycles;c++)for(let r=0;r<count;r++){for(let i=0;i<ring.length/2;i++){let a=ring[i],b=ring[ring.length-1-i];if(a!==null&&b!==null)add(c%2?b:a,c%2?a:b,stage,r+1+c*count)}ring.splice(1,0,ring.pop())}}
 const ids=teams.map(x=>x.id);
 if(mode==="single-elimination"||mode==="double-elimination"){const f=knockout(ids,mode==="double-elimination");if(mode==="single-elimination")t.final=f.id}
 else if(mode==="round-robin"||mode==="league-schedule"){circle(ids,t.options.cycles===2?2:1,"League")}
 else if(mode==="3-game-guarantee"){
 if(ids.length<4)throw Error("At least four teams are required.");
 const version=options.guaranteeVersion??"pool-playoff-v1";if(!["legacy-rr-v1","pool-playoff-v1"].includes(version))throw Error("Unknown guarantee format version.");t.options.guaranteeVersion=version;
 if(ids.length===6){t.groups=[[],[]];ids.forEach((id,i)=>t.groups[Math.floor(i/2)%2?1-i%2:i%2].push(id));t.groups.forEach((g,i)=>circle(g,1,"Group "+(i+1)))}
 else if(ids.length>=8&&version==="pool-playoff-v1"){
  const sizes=guaranteeGroupSizes(ids.length);t.groups=sizes.map(()=>[]);let index=0;
  // Seed in alternating group order, skipping groups that have reached their planned capacity.
  for(let r=0;index<ids.length;r++){const pass=Array.from({length:sizes.length},(_,i)=>r%2?sizes.length-1-i:i);for(const g of pass)if(t.groups[g].length<sizes[g]){t.groups[g].push(ids[index++]);}}
  t.groups.forEach((g,i)=>circle(g,1,"Group "+(i+1)));
 }else circle(ids,1,"Guaranteed round robin")
}
 else if(mode==="swiss-system"){t.options.rounds=Math.min(ids.length-1,Math.max(1,Math.floor(Number(options.rounds)||3)));nextSwiss(t)}
 else if(mode==="group-stage"){const groups=Number(options.groups)||2;if(!Number.isInteger(groups)||groups<2||groups>8||ids.length<groups*2)throw Error("Choose 2–8 groups with at least two teams each.");t.groups=Array.from({length:groups},()=>[]);const assignment=options.groupAssignment;if(assignment!==undefined){if(!Array.isArray(assignment)||assignment.length!==ids.length||assignment.some(x=>!Number.isInteger(x)||x<1||x>groups))throw Error("Assign each participant to a group number from 1 to "+groups+".");ids.forEach((id,i)=>t.groups[assignment[i]-1].push(id));if(t.groups.some(g=>g.length<2))throw Error("Every group requires at least two participants.");}else ids.forEach((id,i)=>{const r=Math.floor(i/groups),j=i%groups;t.groups[r%2?groups-1-j:j].push(id)});t.groups.forEach((g,i)=>circle(g,t.options.cycles===2?2:1,"Group "+(i+1)))}
 else throw Error("Unsupported format");return t
}

const poolStage=m=>m.stage==="League"||m.stage==="Guaranteed round robin"||m.stage.startsWith("Group ");
const poolMode=t=>["round-robin","league-schedule","group-stage","3-game-guarantee"].includes(t.mode);
const isWithdrawn=(t,id)=>t.teams.some(q=>q.id===id&&q.withdrawn===true);
const stageWithdrawn=(t,m,id)=>isWithdrawn(t,id)||(!poolStage(m)&&t.groupLocked&&t.teams.some(q=>q.id===id&&q.stageWithdrawn===true));
const validRecorded=p=>p?.state==="completed"||p?.state==="void";
const terminal=p=>["completed","canceled","void","walkover","bye","not needed"].includes(p?.state);
function resolve(t){
 const out=new Map();for(const m of t.matches){const get=x=>x===null?null:typeof x==="string"?x:out.get(x.id)?.[x.out];let a=get(m.a),b=get(m.b);
 if(m.conditional){const f=out.get(t.final);if(!f||f.winner===undefined){out.set(m.id,{a:undefined,b:undefined,state:"conditional"});continue}if(f.winner===f.a||["walkover","canceled","bye"].includes(f.state)){out.set(m.id,{a:null,b:null,winner:f.winner,loser:null,state:"not needed"});continue}}
 let x={a,b,state:"pending",winner:undefined,loser:undefined};if(a!==undefined&&b!==undefined){
 const withdrawn=isWithdrawn(t,a)||isWithdrawn(t,b);
 if(m.withdrawalClosed||(poolStage(m)&&withdrawn&&t.options.withdrawalPolicy==="void")){x={...x,state:m.result?"void":"canceled",winner:null,loser:null};}
 else if(m.result&&m.result.a===a&&m.result.b===b&&a!==null&&b!==null){const r=m.result;x={...x,state:"completed",winner:r.winner,loser:r.winner===null?null:r.winner===a?b:a,kind:r.kind}}else if(m.canceled){x={...x,state:"canceled",winner:null,loser:null}}else {const wa=a!==null&&stageWithdrawn(t,m,a),wb=b!==null&&stageWithdrawn(t,m,b);if(wa||wb){const winner=poolStage(m)||m.stage==="Swiss"?null:wa?(wb?null:b):a;x={...x,state:winner===null?"canceled":"walkover",winner,loser:null}}else if(a===null||b===null)x={...x,state:"bye",winner:a??b,loser:null};else x.state="ready"}}out.set(m.id,x)}return out
}

function record(t,id,sa,sb,winnerOverride,{historical=false,kind}={}){
 const before=resolve(t),m=t.matches.find(x=>x.id===id),p=before.get(id);if(!m||!p||(!["ready","completed"].includes(p.state)&&!(historical&&!m.canceled&&["walkover","canceled","void"].includes(p.state)&&p.a!=null&&p.b!=null)))throw Error("Match is not ready.");if(kind!==undefined&&(kind!=="walkover"||winnerOverride===undefined))throw Error("Invalid result kind.");
 const league=["League","Guaranteed round robin","Swiss"].includes(m.stage)||m.stage.startsWith("Group ");
 let winner;if(winnerOverride!==undefined){if(![p.a,p.b].includes(winnerOverride))throw Error("Invalid winner");winner=winnerOverride;sa=null;sb=null}else{if(!Number.isFinite(sa)||!Number.isFinite(sb)||sa<0||sb<0)throw Error("Enter valid nonnegative scores.");if(sa===sb&&!league)throw Error("Elimination matches require a winner.");if(t.options.bestOf>1){const need=(t.options.bestOf+1)/2;if(!Number.isInteger(sa)||!Number.isInteger(sb)||Math.max(sa,sb)!==need||Math.min(sa,sb)>=need)throw Error("A best-of-"+t.options.bestOf+" series must end when one side reaches "+need+" game wins.");}winner=sa===sb?null:sa>sb?p.a:p.b}
 const old=m.result; m.result={a:p.a,b:p.b,sa,sb,winner,...(kind?{kind}:{})};let cleared=[];
 if(old&&JSON.stringify(old)!==JSON.stringify(m.result)){
   if(m.stage.startsWith("Group ")&&t.groupLocked)cleared.push(...reconcilePlayoff(t));
   if(t.mode==="swiss-system"){const removed=t.matches.filter(q=>q.round>m.round);cleared.push(...removed.map(q=>q.id));t.matches=t.matches.filter(q=>q.round<=m.round);t.swissByeRounds=(t.swissByeRounds||[]).filter(x=>x.round<=m.round);t.swissByes=t.swissByeRounds.map(x=>x.id);t.swissRounds=(t.swissRounds||[]).filter(x=>x.round<=m.round);if(t.swissRounds.length)delete t.swissRounds.at(-1).closedWithdrawnIds;for(const q of t.matches)if(q.round===m.round)delete q.withdrawalClosed;}
 }
 const after=resolve(t);for(const q of t.matches){if(q.id===id||!q.result)continue;const v=after.get(q.id);if(!validRecorded(v)){q.result=null;cleared.push(q.id)}}return cleared
}

function setWithdrawalPolicy(t,policy){
 if(!poolMode(t)||!["keep","void"].includes(policy))throw Error("Choose a valid pool withdrawal policy.");
 if(t.withdrawalPolicyLocked||t.groupLocked||t.teams.some(x=>x.withdrawn))throw Error("Withdrawal policy is locked after the first withdrawal or group advancement.");
 t.options.withdrawalPolicy=policy;
}
function reopenGroups(t){
 if(!["group-stage","3-game-guarantee"].includes(t.mode)||!t.groupLocked)throw Error("No locked group stage.");
 const removed=t.matches.filter(m=>!m.stage.startsWith("Group ")).map(m=>m.id);
 t.matches=t.matches.filter(m=>m.stage.startsWith("Group "));
 for(const k of ["groupLocked","final","reset","tieOrders","qualifiers","playoffFormat","playoffSeedOrder","avoidSameGroup"])delete t[k];
 for(const team of t.teams)delete team.stageWithdrawn;
 return removed;
}
// Whole-event withdrawal and single-match forfeits have distinct semantics.
function setWithdrawn(t,id,withdrawn=true){
 if(!poolMode(t)&&!["single-elimination","double-elimination","swiss-system"].includes(t.mode))throw Error("Withdrawal is not supported for this format.");
 if(typeof withdrawn!=="boolean")throw Error("Invalid participant status.");
 const team=t.teams.find(x=>x.id===id);if(!team)throw Error("Unknown participant.");
 if((team.withdrawn===true)===withdrawn)return [];
 if(poolMode(t)||t.mode==="swiss-system"){
  if(t.groupLocked)throw Error("Reopen the group stage before changing eligibility. Existing playoff results would be affected.");
  if(poolMode(t))t.withdrawalPolicyLocked=true;
  if(withdrawn)team.withdrawn=true;else delete team.withdrawn;
  return [];
 }
 const before=resolve(t),possible=new Map();
 for(const m of t.matches){
   const p=before.get(m.id),source=x=>x===null?[]:typeof x==="string"?[x]:(possible.get(x.id)?.[x.out]||[]);
   if(["pending","conditional","ready"].includes(p.state)){
     const ids=[...new Set([...source(m.a),...source(m.b)])];possible.set(m.id,{winner:ids,loser:ids});
   }else possible.set(m.id,{winner:p.winner==null?[]:[p.winner],loser:p.loser==null?[]:[p.loser]});
 }
 if(withdrawn&&!t.matches.some(m=>["ready","pending","conditional"].includes(before.get(m.id).state)&&possible.get(m.id).winner.includes(id)))throw Error("This participant has no remaining match.");
 if(withdrawn)team.withdrawn=true;else delete team.withdrawn;
 const after=resolve(t),cleared=[];
 for(const m of t.matches)if(m.result&&after.get(m.id).state!=="completed"){m.result=null;cleared.push(m.id);}
 return cleared;
}
function setStageWithdrawn(t,id,withdrawn=true){
 if(!t.groupLocked||!["group-stage","3-game-guarantee"].includes(t.mode)||typeof withdrawn!=="boolean")throw Error("No valid locked final stage.");
 const team=t.teams.find(q=>q.id===id);
 if(!team||team.withdrawn||!t.matches.some(m=>!poolStage(m)&&(m.a===id||m.b===id)))throw Error("Participant has no final-stage place.");
 if(Boolean(team.stageWithdrawn)===withdrawn)return [];
 const before=resolve(t),possible=new Map();
 for(const m of t.matches.filter(m=>!poolStage(m))){
  const p=before.get(m.id),source=x=>typeof x==="string"?[x]:x?(possible.get(x.id)?.[x.out]||[]):[];
  if(["pending","ready","conditional"].includes(p.state)){const ids=[...new Set([...source(m.a),...source(m.b)])];possible.set(m.id,{winner:ids,loser:ids});}
  else possible.set(m.id,{winner:p.winner==null?[]:[p.winner],loser:p.loser==null?[]:[p.loser]});
 }
 if(withdrawn&&!t.matches.some(m=>!poolStage(m)&&["pending","ready","conditional"].includes(before.get(m.id).state)&&possible.get(m.id)?.winner.includes(id)))throw Error("Participant has no remaining final-stage match.");
 if(withdrawn)team.stageWithdrawn=true;else delete team.stageWithdrawn;
 const after=resolve(t),cleared=[];
 for(const m of t.matches)if(!poolStage(m)&&m.result&&!validRecorded(after.get(m.id))){m.result=null;cleared.push(m.id);}
 return cleared;
}
function participantGames(t){
 const rows=new Map(t.teams.map(q=>[q.id,{played:0,forfeits:0,walkovers:0,voidPlayed:0,remaining:0}]));
 const state=resolve(t);for(const m of t.matches){const p=state.get(m.id);for(const id of [p.a,p.b]){const r=rows.get(id);if(!r)continue;
  if(p.state==="completed"){if(m.result?.kind==="walkover")r.forfeits++;else r.played++;}
  else if(p.state==="void"&&m.result?.kind!=="walkover"){r.played++;r.voidPlayed++;}
  else if(p.state==="walkover")r.walkovers++;
  else if(p.state==="ready")r.remaining++;
 }}
 return rows;
}
function recordForfeit(t,id,winner){return record(t,id,0,0,winner,{kind:"walkover"});}

// Cancellation is deliberately restricted to standalone league formats: no unresolved downstream dependency.
function setCanceled(t,id,canceled=true){
 if(!["round-robin","league-schedule"].includes(t.mode))throw Error("Cancellation is supported for standalone league matches only. Use a scoreless winner for a knockout walkover.");
 const m=t.matches.find(x=>x.id===id);if(!m||m.stage!=="League")throw Error("Unknown league match.");
 if(canceled){if(m.result)throw Error("Clear the recorded result before canceling this match.");m.canceled=true;}else delete m.canceled;
}
function clearLeagueResult(t,id){if(!["round-robin","league-schedule"].includes(t.mode))throw Error("Clear is supported for standalone league matches.");const m=t.matches.find(x=>x.id===id);if(!m||m.stage!=="League")throw Error("Unknown league match.");m.result=null;}
// Points are always primary; the subsequent ordered criteria may be empty.
function tieBreakRules(mode,rules){
 const list=rules===undefined?["diff","wins"]:rules;
 const allowed=["diff","wins","for","against","head-to-head",...(mode==="swiss-system"?["buchholz"]:[])];
 if(!Array.isArray(list)||list.length>allowed.length||new Set(list).size!==list.length||list.some(x=>!allowed.includes(x)))throw Error("Invalid or duplicate tie-break rule for this format.");
 return list.slice();
}
function standings(t,stage){
 const group=stage&&t.groups&&/^Group \d+$/.test(stage)?t.groups[Number(stage.slice(6))-1]:null;
 const rows=t.teams.filter(x=>!group||group.includes(x.id)).map(x=>({id:x.id,name:x.name,withdrawn:x.withdrawn===true,played:0,wins:0,draws:0,losses:0,for:0,against:0,points:0,criteria:[]}));
 const by=new Map(rows.map(x=>[x.id,x])),state=resolve(t),games=[];
 for(const m of t.matches){if(stage&&m.stage!==stage)continue;if(!(m.stage==="League"||m.stage==="Swiss"||m.stage==="Guaranteed round robin"||m.stage.startsWith("Group ")))continue;if(state.get(m.id).state!=="completed")continue;const r=m.result,a=by.get(r.a),b=by.get(r.b);if(!a||!b)continue;games.push(r);a.played++;b.played++;if(r.sa!==null){a.for+=r.sa;a.against+=r.sb;b.for+=r.sb;b.against+=r.sa}if(r.winner===null){a.draws++;b.draws++}else{const w=by.get(r.winner),l=w===a?b:a;w.wins++;l.losses++;}}
 for(const r of rows){r.byes=(t.swissByeRounds||[]).filter(x=>x.id===r.id).length;r.points=r.wins*t.options.win+r.draws*t.options.draw+r.losses*t.options.loss+r.byes*t.options.win;r.diff=r.for-r.against;r.buchholz=0;}
 // Current opponent points from completed played (non-forfeit) matches only. Bye has no opponent.
 if(t.mode==="swiss-system")for(const g of games)if(g.kind!=="walkover"){by.get(g.a).buchholz+=by.get(g.b).points;by.get(g.b).buchholz+=by.get(g.a).points;}
 const rules=["points",...tieBreakRules(t.mode,t.options.tieBreaks)];
 const score=(g,id)=>g.winner===null?t.options.draw:g.winner===id?t.options.win:t.options.loss;
 function split(part,depth){
  if(depth===rules.length||part.length<2)return [part];
  const rule=rules[depth];let values;
  if(rule==="head-to-head"){
   const ids=new Set(part.map(r=>r.id)),meetings=new Map(),sums=new Map(part.map(r=>[r.id,0]));
   for(const g of games)if(ids.has(g.a)&&ids.has(g.b)){const key=[g.a,g.b].sort().join("|");meetings.set(key,(meetings.get(key)||0)+1);sums.set(g.a,sums.get(g.a)+score(g,g.a));sums.set(g.b,sums.get(g.b)+score(g,g.b));}
   const counts=[...meetings.values()],balanced=meetings.size===part.length*(part.length-1)/2&&counts.length>0&&counts.every(n=>n===counts[0]);
   values=new Map(part.map(r=>[r.id,balanced?sums.get(r.id):null]));
  }else values=new Map(part.map(r=>[r.id,rule==="against"?-r.against:r[rule]]));
  for(const r of part)r.criteria.push({rule,value:values.get(r.id)});
  const sorted=part.slice().sort((a,b)=>(values.get(b.id)??0)-(values.get(a.id)??0)||a.id.localeCompare(b.id));
  const buckets=[];for(const r of sorted){const prev=buckets.at(-1);if(!prev||values.get(prev[0].id)!==values.get(r.id))buckets.push([r]);else prev.push(r);}
  return buckets.flatMap(g=>split(g,depth+1));
 }
 const ranked=split(rows.filter(r=>!r.withdrawn),0);let rank=1;const result=[];
 for(const group of ranked){for(const r of group){r.rank=rank;r.tieSize=group.length;result.push(r);}rank+=group.length;}
 for(const r of rows.filter(r=>r.withdrawn).sort((a,b)=>b.points-a.points||b.diff-a.diff||b.wins-a.wins||a.id.localeCompare(b.id))){r.rank=null;r.tieSize=0;result.push(r);}
 return result;
}

function nextSwiss(t,roster){
 if(t.mode!=="swiss-system")throw Error("Not a Swiss tournament");const state=resolve(t);if(t.matches.some(m=>!terminal(state.get(m.id))))throw Error("Complete this round first.");const round=1+Math.max(0,...t.matches.map(m=>m.round),...(t.swissByeRounds||[]).map(x=>x.round));if(round>t.options.rounds)throw Error("All configured rounds are complete.");const active=roster??t.teams.filter(x=>!x.withdrawn).map(x=>x.id);if(!Array.isArray(active)||active.length<2||new Set(active).size!==active.length||active.some(id=>!t.teams.some(q=>q.id===id)))throw Error("At least two valid active participants are required.");const ids=standings(t).filter(x=>active.includes(x.id)).sort((a,b)=>b.points-a.points||b.diff-a.diff||b.wins-a.wins||a.id.localeCompare(b.id)).map(x=>x.id);const pairs=new Set(t.matches.map(m=>[m.a,m.b].sort().join("|")));let bye=null;if(ids.length%2){const already=new Set(t.swissByes||[]);bye=[...ids].reverse().find(x=>!already.has(x));if(!bye)throw Error("No unused bye available.");ids.splice(ids.indexOf(bye),1)}
 let budget=20000;function solve(list){if(!list.length)return [];if(--budget<0)return null;const [a,...rest]=list;for(const b of rest){if(pairs.has([a,b].sort().join("|")))continue;const tail=solve(rest.filter(x=>x!==b));if(tail)return [[a,b],...tail]}return null}
 const found=solve(ids);if(!found)throw Error("No non-repeat pairing found within search budget.");
 const prior=t.swissRounds?.at(-1);if(prior){prior.closedWithdrawnIds=t.teams.filter(x=>x.withdrawn).map(x=>x.id);for(const m of t.matches)if(m.round===prior.round&&state.get(m.id).state==="canceled")m.withdrawalClosed=true;}
 t.swissRounds=[...(t.swissRounds||[]),{round,activeIds:[...active]}];if(bye){t.swissByes=[...(t.swissByes||[]),bye];t.swissByeRounds=[...(t.swissByeRounds||[]),{id:bye,round}];}for(const [a,b] of found)t.matches.push({id:"M"+(t.matches.length+1),a,b,stage:"Swiss",round,result:null,conditional:false});return bye
}

function rePairSwiss(t){
 if(t.mode!=="swiss-system")throw Error("Not a Swiss tournament.");
 const round=Math.max(0,...t.matches.map(m=>m.round));if(!round||t.matches.some(m=>m.round===round&&m.result))throw Error("Only an unplayed current round can be re-paired.");
 const copy=structuredClone(t);copy.matches=copy.matches.filter(m=>m.round<round);
 copy.swissByeRounds=(copy.swissByeRounds||[]).filter(x=>x.round<round);copy.swissByes=copy.swissByeRounds.map(x=>x.id);
 copy.swissRounds=(copy.swissRounds||[]).filter(x=>x.round<round);
 // Earlier rounds have already been sealed; do not overwrite their closure roster.
 const previous=copy.swissRounds.at(-1),closure=previous?.closedWithdrawnIds;
 nextSwiss(copy);if(previous&&closure)previous.closedWithdrawnIds=closure;
 Object.assign(t,copy);return round;
}
function restoreSwiss(t,p){
 if(t.mode!=="swiss-system")throw Error("Not a Swiss tournament.");
 const all=t.teams.map(x=>x.id),roundCount=Math.max(0,...p.matches.map(m=>m.round),...(p.swissByeRounds||[]).map(b=>b.round));
 if(!Number.isInteger(roundCount)||roundCount<1||roundCount>t.options.rounds)throw Error("Invalid Swiss round count.");
 const logs=p.swissRounds??Array.from({length:roundCount},(_,i)=>({round:i+1,activeIds:all}));
 if(!Array.isArray(logs)||logs.length!==roundCount)throw Error("Invalid Swiss round history.");
 const validateIds=ids=>Array.isArray(ids)&&new Set(ids).size===ids.length&&ids.every(id=>all.includes(id));
 t.matches=[];t.swissRounds=[];t.swissByeRounds=[];t.swissByes=[];
 for(const team of t.teams)delete team.withdrawn;
 for(let r=1;r<=roundCount;r++){
  const log=logs[r-1];if(!log||log.round!==r||!validateIds(log.activeIds)||log.activeIds.length<2)throw Error("Invalid Swiss round roster.");
  if(r>1){const closed=logs[r-2].closedWithdrawnIds??[];if(!validateIds(closed))throw Error("Invalid Swiss closure roster.");for(const team of t.teams){if(closed.includes(team.id))team.withdrawn=true;else delete team.withdrawn;}}
  nextSwiss(t,log.activeIds);
  for(const team of t.teams)delete team.withdrawn;
  const actual=t.matches.filter(m=>m.round===r),saved=p.matches.filter(m=>m.round===r);
  if(actual.length!==saved.length)throw Error("Invalid Swiss round matches.");
  for(let i=0;i<actual.length;i++){const m=actual[i],s=saved[i];if(m.id!==s.id||m.a!==s.a||m.b!==s.b||s.stage!=="Swiss"||s.canceled)throw Error("Invalid Swiss pairing.");
   if(s.result){const v=s.result;if(v.a!==m.a||v.b!==m.b)throw Error("Inconsistent Swiss result.");if(v.sa===null&&v.sb===null)record(t,m.id,0,0,v.winner,{historical:true,kind:v.kind});else record(t,m.id,v.sa,v.sb,undefined,{historical:true,kind:v.kind});}
  }
 }
 if(p.matches.length!==t.matches.length||p.matches.some((m,i)=>Boolean(m.withdrawalClosed)!==Boolean(t.matches[i].withdrawalClosed)))throw Error("Invalid Swiss closure history.");
 if(p.swissByeRounds&&JSON.stringify(p.swissByeRounds)!==JSON.stringify(t.swissByeRounds))throw Error("Invalid Swiss bye history.");
 for(let i=0;i<t.teams.length;i++)if(p.teams[i].withdrawn===true)t.teams[i].withdrawn=true;
 return t;
}
function constraints(t,courts,limit,options){
 const unavailable=options.unavailable??[],travel=options.travel??[],teamIds=new Set(t.teams.map(x=>x.id));
 const validCourt=c=>Number.isInteger(c)&&c>=1&&c<=courts;
 if(!Array.isArray(unavailable)||unavailable.length>4096||unavailable.some(b=>!b||!teamIds.has(b.team)||!Number.isSafeInteger(b.start)||!Number.isSafeInteger(b.end)||b.start<0||b.start>=b.end||b.end>limit))throw Error("Invalid participant unavailable window.");
 if(!Array.isArray(travel)||travel.length>240)throw Error("Invalid travel constraints.");
 const map=new Map();for(const r of travel){if(!r||!validCourt(r.from)||!validCourt(r.to)||r.from===r.to||!Number.isSafeInteger(r.minutes)||r.minutes<0||r.minutes>1440)throw Error("Invalid court travel constraint.");const key=r.from+"|"+r.to;if(map.has(key))throw Error("Duplicate court travel constraint.");map.set(key,r.minutes);}
 return {unavailable,travelMinutes:(a,b)=>map.get(a+"|"+b)??0};
}
// Validate independently of the greedy scheduler, including imported or manually edited slots.
function validateSchedule(t,slots,courts=2,duration=30,rest=15,options={}){
 const referees=options.referees??0,limit=options.limit??10080,windows=options.windows??[{start:0,end:limit}],blackouts=options.blackouts??[],locks=options.locks??[];
 if(!Number.isInteger(courts)||courts<1||courts>16||!Number.isSafeInteger(duration)||duration<1||duration>1440||!Number.isSafeInteger(rest)||rest<0||rest>1440||!Number.isInteger(referees)||referees<0||referees>32||!Number.isSafeInteger(limit)||limit<duration||limit>525600)throw Error("Invalid scheduling settings.");
 const validWindow=b=>b&&Number.isSafeInteger(b.start)&&Number.isSafeInteger(b.end)&&b.start>=0&&b.end>b.start&&b.end<=limit;
 if(!Array.isArray(windows)||!windows.length||windows.length>366||windows.some((w,i)=>!validWindow(w)||i>0&&w.start<windows[i-1].end)||!Array.isArray(blackouts)||blackouts.length>1000||blackouts.some(b=>!validWindow(b)||!Number.isInteger(b.court)||b.court<1||b.court>courts)||!Array.isArray(locks)||locks.length>4096)throw Error("Invalid scheduling constraints.");
 const {unavailable,travelMinutes}=constraints(t,courts,limit,options),state=resolve(t),matches=new Map(t.matches.map(m=>[m.id,m])),seen=new Map();
 if(!Array.isArray(slots)||slots.length>4096)throw Error("Invalid schedule slots.");
 const overlap=(a,b)=>a.start<b.end&&b.start<a.end;
 for(const s of slots){
  const p=s&&state.get(s.id),m=s&&matches.get(s.id);
  if(!p||!["ready","completed"].includes(p.state)||m.result?.kind==="walkover"||seen.has(s.id)||s.a!==p.a||s.b!==p.b)throw Error("Invalid or duplicate scheduled match.");
  if(!validWindow(s)||s.end-s.start!==duration||!Number.isInteger(s.court)||s.court<1||s.court>courts||!Number.isInteger(s.referee??0)||(s.referee??0)<(referees?1:0)||(s.referee??0)>referees||!windows.some(w=>s.start>=w.start&&s.end<=w.end))throw Error("Match "+s.id+" is outside scheduling settings.");
  if(blackouts.some(b=>b.court===s.court&&overlap(s,b))||unavailable.some(b=>[s.a,s.b].includes(b.team)&&overlap(s,b)))throw Error("Match "+s.id+" conflicts with unavailable time.");
  seen.set(s.id,s);
 }
 const lockIds=new Set();for(const l of locks){const s=l&&seen.get(l.id);if(!s||lockIds.has(l.id)||["a","b","court","start","end","referee"].some(k=>(s[k]??0)!==(l[k]??0)))throw Error("Locked match moved, duplicated or omitted.");lockIds.add(l.id);}
 for(let i=0;i<slots.length;i++)for(let j=i+1;j<slots.length;j++){const a=slots[i],b=slots[j];if(overlap(a,b)&&(a.court===b.court||a.referee&&a.referee===b.referee))throw Error("Court or referee conflict: "+a.id+" / "+b.id);if([a.a,a.b].some(id=>id===b.a||id===b.b)){const [first,second]=a.start<=b.start?[a,b]:[b,a];if(second.start<first.end+rest+travelMinutes(first.court,second.court))throw Error("Participant rest or travel conflict: "+first.id+" / "+second.id);}}
 for(const s of slots){const m=matches.get(s.id);for(const ref of [m.a,m.b]){if(ref&&typeof ref==="object"){const prior=seen.get(ref.id);if(prior&&prior.end>s.start)throw Error("Match "+s.id+" starts before its prerequisite.");}}}
 return true;
}
function scheduleSummary(t,slots){
 const state=resolve(t),placed=new Set(slots.map(s=>s.id)),omitted=t.matches.filter(m=>["ready","completed"].includes(state.get(m.id).state)&&m.result?.kind!=="walkover"&&!placed.has(m.id)).map(m=>m.id);
 return {slots:slots.slice().sort((a,b)=>a.start-b.start||a.court-b.court),omitted,unscheduled:omitted.length+t.matches.filter(m=>["pending","conditional"].includes(state.get(m.id).state)).length};
}
function retainSchedule(t,oldSlots,courts=2,duration=30,rest=15,options={}){
 const state=resolve(t),matches=new Map(t.matches.map(m=>[m.id,m])),locks=options.locks??[];
 if(!Array.isArray(oldSlots)||oldSlots.length>4096)throw Error("Invalid previous schedule.");
 const eligible=oldSlots.filter(s=>{const p=state.get(s.id),m=matches.get(s.id);return p&&m&&["ready","completed"].includes(p.state)&&m.result?.kind!=="walkover"&&p.a===s.a&&p.b===s.b});
 const locked=eligible.filter(s=>locks.some(l=>l.id===s.id));
 // All hard locks must still exist and agree. Never release them implicitly.
 validateSchedule(t,locked,courts,duration,rest,options);
 let kept=eligible;
 try{validateSchedule(t,eligible,courts,duration,rest,options)}catch{
  // If changed dependencies make the full subset inconsistent, retain the independently
  // validated hard locks only. No expensive main-thread search or unverified export.
  kept=locked;
 }
 const ids=new Set(kept.map(s=>s.id));return {...scheduleSummary(t,kept),dropped:oldSlots.filter(s=>!ids.has(s.id)).map(s=>s.id)};
}
function scheduleOnce(t,courts=2,duration=30,rest=15,options={},reverseRound=false){
 if(!Number.isInteger(courts)||courts<1||courts>16||!Number.isSafeInteger(duration)||duration<1||duration>1440||!Number.isSafeInteger(rest)||rest<0||rest>1440)throw Error("Invalid scheduling settings.");
 const referees=options.referees??0,limit=options.limit??10080;
 if(!Number.isInteger(referees)||referees<0||referees>32||!Number.isSafeInteger(limit)||limit<duration||limit>525600)throw Error("Invalid referee count or scheduling window.");
 const state=resolve(t),ready=t.matches.filter(m=>["ready","completed"].includes(state.get(m.id).state)&&m.result?.kind!=="walkover"),byId=new Map(ready.map(m=>[m.id,m])),out=[],locks=options.locks??[],blackouts=options.blackouts??[];
 if(!Array.isArray(locks)||!Array.isArray(blackouts)||blackouts.length>1000)throw Error("Invalid constraints.");
 const validWindow=s=>Number.isSafeInteger(s.start)&&Number.isSafeInteger(s.end)&&s.start>=0&&s.end>s.start&&s.end<=limit;
 const windows=options.windows??[{start:0,end:limit}];if(!Array.isArray(windows)||!windows.length||windows.length>366||windows.some((w,i)=>!validWindow(w)||i>0&&w.start<windows[i-1].end))throw Error("Invalid calendar availability windows.");
 const fitsWindow=s=>windows.some(w=>s.start>=w.start&&s.end<=w.end);
 const validCourt=c=>Number.isInteger(c)&&c>=1&&c<=courts;
 for(const b of blackouts)if(!validWindow(b)||!validCourt(b.court))throw Error("Invalid court blackout.");
 const {unavailable,travelMinutes}=constraints(t,courts,limit,options);
 const overlap=(a,b,gap=0)=>a.start<b.end+gap&&b.start<a.end+gap;
 const shared=(a,b)=>a.a===b.a||a.a===b.b||a.b===b.a||a.b===b.b;
 const refs=id=>[byId.get(id).a,byId.get(id).b].filter(x=>x&&typeof x==="object").map(x=>x.id);
 function blockers(s){const bad=[...blackouts.filter(b=>b.court===s.court&&overlap(s,b)),...unavailable.filter(b=>[s.a,s.b].includes(b.team)&&overlap(s,b))].map(b=>({end:b.end,gap:0}));for(const b of out){const same=shared(s,b),gap=rest+travelMinutes(b.court,s.court),reverseGap=rest+travelMinutes(s.court,b.court);
 if((same&&(s.start<=b.start?b.start<s.end+reverseGap:s.start<b.end+gap))||((s.court===b.court||s.referee&&s.referee===b.referee)&&overlap(s,b)))bad.push({end:b.end,gap:same?gap:0});
 if(refs(s.id).includes(b.id)&&s.start<b.end)bad.push({end:b.end,gap:0});
 if(refs(b.id).includes(s.id)&&s.end>b.start)bad.push({end:limit,gap:0});}return bad;}
 const seen=new Set();
 for(const l of locks){const p=state.get(l.id);if(!byId.has(l.id)||seen.has(l.id)||l.a!==p.a||l.b!==p.b)throw Error("Locked match "+l.id+" no longer has the same participants. Review or unlock it.");if(!validCourt(l.court)||!validWindow(l)||!fitsWindow(l)||l.end-l.start!==duration||!Number.isInteger(l.referee??0)||(l.referee??0)<(referees?1:0)||(l.referee??0)>referees)throw Error("Locked match "+l.id+" does not fit current settings.");const row={id:l.id,a:p.a,b:p.b,court:l.court,start:l.start,end:l.end,referee:l.referee??0,locked:true};if(blockers(row).length)throw Error("Locked match "+l.id+" conflicts with another lock or blackout.");seen.add(l.id);out.push(row)}
 // Existing validated slots are optional preferences, not additional user locks.
 const preferred=options.preferred??[];
 if(!Array.isArray(preferred)||preferred.length>4096)throw Error("Invalid preferred schedule slots.");
 for(const s of preferred){const p=state.get(s.id);if(!byId.has(s.id)||seen.has(s.id)||s.a!==p.a||s.b!==p.b||!validCourt(s.court)||!validWindow(s)||!fitsWindow(s)||s.end-s.start!==duration||!Number.isInteger(s.referee??0)||(s.referee??0)<(referees?1:0)||(s.referee??0)>referees)continue;
  const row={id:s.id,a:p.a,b:p.b,court:s.court,start:s.start,end:s.end,referee:s.referee??0,locked:false};
  if(!blockers(row).length){out.push(row);seen.add(s.id);}
 }
 const omitted=[],courtLoad=new Map(),refLoad=new Map();
 function countLoad(s){courtLoad.set(s.court,(courtLoad.get(s.court)||0)+1);if(s.referee)refLoad.set(s.referee,(refLoad.get(s.referee)||0)+1);}
 for(const s of out)countLoad(s);
 // Preserve earliest feasible starts; for equal starts prefer less-used resources.
 const better=(s,b)=>!b||s.start<b.start||s.start===b.start&&((courtLoad.get(s.court)||0)<(courtLoad.get(b.court)||0)||(courtLoad.get(s.court)||0)===(courtLoad.get(b.court)||0)&&(refLoad.get(s.referee)||0)<(refLoad.get(b.referee)||0));
 const placementOrder=reverseRound?[...ready].sort((a,b)=>a.round-b.round||Number(b.id.slice(1))-Number(a.id.slice(1))):ready;
 for(const m of placementOrder){if(seen.has(m.id))continue;const p=state.get(m.id);let best=null;
 for(let c=1;c<=courts;c++)for(let r=referees?1:0;r<=referees;r++){let start=windows[0].start;
 while(start+duration<=limit){if(best&&start>best.start)break;const window=windows.find(w=>Math.max(start,w.start)+duration<=w.end);if(!window)break;start=Math.max(start,window.start);if(best&&start>best.start)break;const s={id:m.id,a:p.a,b:p.b,court:c,referee:r,start,end:start+duration,locked:false};if(best&&start===best.start&&!better(s,best))break;const bad=blockers(s);if(!bad.length){if(better(s,best))best=s;break}start=Math.max(start+1,...bad.map(x=>x.end+x.gap))}
 }
 if(best){out.push(best);countLoad(best)}else omitted.push(m.id)
 }
 out.sort((a,b)=>a.start-b.start||a.court-b.court);
 validateSchedule(t,out,courts,duration,rest,options);
 return {slots:out,unscheduled:t.matches.filter(m=>["pending","conditional"].includes(state.get(m.id).state)).length+omitted.length,omitted}
}
// Compare two deterministic orders only for small independent fixture sets.
// Never replace an established or locked plan, nor sacrifice completion, finish time,
// worst/mean waiting gap or resource balance for the alternative.
function schedule(t,courts=2,duration=30,rest=15,options={}){
 const baseline=scheduleOnce(t,courts,duration,rest,options);
 if(options.optimizeWaiting===false||!["round-robin","league-schedule"].includes(t.mode)||t.matches.length<6||t.matches.length>48||courts*Math.max(1,options.referees??0)>16||(options.windows?.length??1)>16||(options.blackouts?.length??0)>16||(options.unavailable?.length??0)>16||options.locks?.length||options.preferred?.length||baseline.omitted.length)return baseline;
 const candidate=scheduleOnce(t,courts,duration,rest,options,true);
 if(candidate.omitted.length||candidate.slots.length!==baseline.slots.length)return baseline;
 const a=scheduleQuality(t,baseline.slots,courts,options.referees??0),b=scheduleQuality(t,candidate.slots,courts,options.referees??0);
 const end=r=>Math.max(0,...r.slots.map(s=>s.end)),spread=xs=>xs.length?Math.max(...xs)-Math.min(...xs):0;
 if(end(candidate)>end(baseline)||b.span>a.span||(b.maxGap??0)>(a.maxGap??0)||(b.meanGap??0)>(a.meanGap??0)||spread(b.courtCounts)>spread(a.courtCounts)||spread(b.refereeCounts)>spread(a.refereeCounts))return baseline;
 return (b.maxGap??0)<(a.maxGap??0)||(b.meanGap??0)<(a.meanGap??0)?candidate:baseline;
}
// Descriptive metrics for the scheduled subset, not an optimality or fairness guarantee.
function scheduleQuality(t,slots,courts,referees=0){
 const byTeam=new Map(t.teams.map(q=>[q.id,[]])),courtCounts=Array.from({length:courts},()=>0),refereeCounts=Array.from({length:referees},()=>0);
 for(const s of slots){byTeam.get(s.a)?.push(s);byTeam.get(s.b)?.push(s);if(s.court>=1&&s.court<=courts)courtCounts[s.court-1]++;if(s.referee>=1&&s.referee<=referees)refereeCounts[s.referee-1]++;}
 const gaps=[],participants=[];for(const q of t.teams){const games=byTeam.get(q.id).sort((a,b)=>a.start-b.start||a.end-b.end),waits=[];for(let i=1;i<games.length;i++)waits.push(games[i].start-games[i-1].end);gaps.push(...waits);participants.push({id:q.id,name:q.name,matches:games.length,minGap:waits.length?Math.min(...waits):null,maxGap:waits.length?Math.max(...waits):null,meanGap:waits.length?waits.reduce((a,b)=>a+b,0)/waits.length:null});}
 return {span:slots.length?Math.max(...slots.map(s=>s.end))-Math.min(...slots.map(s=>s.start)):0,minGap:gaps.length?Math.min(...gaps):null,maxGap:gaps.length?Math.max(...gaps):null,meanGap:gaps.length?gaps.reduce((a,b)=>a+b,0)/gaps.length:null,courtCounts,refereeCounts,participants};
}
// Reassign second-side first-round seeds only within their original qualification tier.
// Deterministic bipartite matching preserves all first-side seeds, tier counts and byes.
function avoidGroupRematches(ids,groups,qualifiers){
 const groupOf=new Map(groups.flatMap((g,i)=>g.map(id=>[id,i]))),tier=Math.floor(ids.length/qualifiers);
 let size=2;while(size<ids.length)size*=2;
 const slots=seedSlots(size),pairs=[];
 for(let i=0;i<slots.length;i+=2){const a=slots[i]-1,b=slots[i+1]-1;if(a<ids.length&&b<ids.length)pairs.push([a,b]);}
 const result=ids.slice(),tiers=new Map();
 for(const pair of pairs){const key=Math.floor(pair[1]/tier);if(!tiers.has(key))tiers.set(key,[]);tiers.get(key).push(pair);}
 for(const bucket of tiers.values()){
  const owner=new Map();
  function assign(index,seen){const [a,b]=bucket[index];const pool=[b,...bucket.map(p=>p[1]).filter(x=>x!==b)];for(const candidate of pool){if(seen.has(candidate)||groupOf.get(ids[a])===groupOf.get(ids[candidate]))continue;seen.add(candidate);if(!owner.has(candidate)||assign(owner.get(candidate),seen)){owner.set(candidate,index);return true;}}return false;}
  for(let i=0;i<bucket.length;i++)if(!assign(i,new Set()))throw Error("Cannot avoid all first-round same-group pairings within fixed qualification tiers. Change qualifiers or explicitly allow the standard seed order.");
  for(const [source,index] of owner)result[bucket[index][1]]=ids[source];
 }
 return result;
}
function advanceGroups(t,qualifiers=2,format="single-elimination",tieOrders={},config={}){
 if(!t.groups||t.groupLocked)throw Error("No unfinished group stage.");
 if(t.matches.some(m=>!terminal(resolve(t).get(m.id))))throw Error("Complete all group matches first.");
 const ranks=t.groups.map((g,i)=>standings(t,"Group "+(i+1)).filter(x=>g.includes(x.id)&&!x.withdrawn));
 const equal=(a,b)=>a&&b&&a.rank===b.rank;
 for(const g of ranks){for(let i=0;i<g.length;){let j=i+1;while(j<g.length&&equal(g[i],g[j]))j++;if(j-i>1){const ids=g.slice(i,j).map(x=>x.id),key=ids.slice().sort().join("|"),order=tieOrders[key];if(!Array.isArray(order)||order.length!==ids.length||new Set(order).size!==ids.length||order.some(id=>!ids.includes(id)))throw Error("Resolve tied teams explicitly: "+ids.join(", "));g.splice(i,j-i,...order.map(id=>g.find(x=>x.id===id)));}i=j;}}
 if(config.avoidSameGroup!==undefined&&typeof config.avoidSameGroup!=="boolean")throw Error("Invalid rematch policy.");
 if(t.mode==="3-game-guarantee"&&t.teams.length===6){if(ranks.length!==2)throw Error("Expected two placement groups.");const pairs=Math.min(ranks[0].length,ranks[1].length);if(!pairs)throw Error("No eligible cross-group placement pairing.");t.tieOrders=structuredClone(tieOrders);const first=t.matches.length;for(let i=0;i<pairs;i++)t.matches.push({id:"M"+(t.matches.length+1),a:ranks[0][i].id,b:ranks[1][i].id,stage:"Placement "+(2*i+1)+"–"+(2*i+2),round:1,conditional:false,result:null});t.final=t.matches[first].id;t.groupLocked=true;return}
 if(t.mode==="3-game-guarantee"){qualifiers=1;format="single-elimination";}
 if(!Number.isInteger(qualifiers)||qualifiers<1||ranks.some(g=>g.length<qualifiers))throw Error("Invalid number of qualifiers.");
 if(ranks.length*qualifiers<2)throw Error("At least two qualifiers are required.");
 let ids=[];for(let i=0;i<qualifiers;i++){for(const g of (i%2?[...ranks].reverse():ranks))ids.push(g[i].id)}
 // In the common two-group/top-two case, explicitly seed A1 vs B2 and B1 vs A2.
 if(ranks.length===2&&qualifiers===2)ids.splice(0,ids.length,ranks[0][0].id,ranks[1][0].id,ranks[0][1].id,ranks[1][1].id);
 if(!["single-elimination","double-elimination"].includes(format))throw Error("Invalid playoff format.");
 if(config.avoidSameGroup===true)ids=avoidGroupRematches(ids,t.groups,qualifiers);
 const playoff=createTournament(ids.map(id=>t.teams.find(x=>x.id===id).name),format), offset=t.matches.length;
 const mapping=new Map(playoff.teams.map((x,i)=>[x.id,ids[i]]));const matchId=id=>"M"+(Number(id.slice(1))+offset);
 const ref=x=>x===null?null:typeof x==="string"?mapping.get(x):{id:matchId(x.id),out:x.out};
 for(const m of playoff.matches)t.matches.push({...m,id:matchId(m.id),a:ref(m.a),b:ref(m.b)});
 t.tieOrders=structuredClone(tieOrders);t.playoffSeedOrder=ids.slice();t.avoidSameGroup=config.avoidSameGroup===true;
 t.final=matchId(playoff.final);if(playoff.reset)t.reset=matchId(playoff.reset);t.groupLocked=true;t.qualifiers=qualifiers;t.playoffFormat=format;
}
// Rebuild only from corrected pool scores and the previously confirmed advancement policy.
// Retain a recorded result only if its stable match slot and resolved ordered participants still agree.
function reconcilePlayoff(t){
 const old=t.matches.filter(m=>!m.stage.startsWith("Group ")),oldBy=new Map(old.map(m=>[m.id,m]));
 const prior={qualifiers:t.qualifiers??2,format:t.playoffFormat??"single-elimination",orders:structuredClone(t.tieOrders??{}),avoid:t.avoidSameGroup===true};
 const withdrawn=t.teams.filter(q=>q.stageWithdrawn).map(q=>q.id),next=structuredClone(t);
 reopenGroups(next);
 try{advanceGroups(next,prior.qualifiers,prior.format,prior.orders,{avoidSameGroup:prior.avoid});}
 catch(error){
  if(!/^(Resolve tied teams explicitly:|Cannot avoid all first-round|Invalid number of qualifiers|No eligible cross-group placement pairing)/.test(error.message))throw error;
  reopenGroups(t);return old.map(m=>m.id);
 }
 const stage=next.matches.filter(m=>!m.stage.startsWith("Group ")),affected=new Set();
 const by=new Map(stage.map(m=>[m.id,m]));
 for(const q of next.teams)if(withdrawn.includes(q.id)&&stage.some(m=>m.a===q.id||m.b===q.id))q.stageWithdrawn=true;
 for(const m of stage){const previous=oldBy.get(m.id);
  if(!previous||previous.stage!==m.stage||previous.round!==m.round||previous.conditional!==m.conditional||JSON.stringify([previous.a,previous.b])!==JSON.stringify([m.a,m.b]))affected.add(m.id);
  if(!previous?.result)continue;
  const p=resolve(next).get(m.id);
  if(previous.stage!==m.stage||previous.round!==m.round||previous.conditional!==m.conditional||p.a!==previous.result.a||p.b!==previous.result.b||!["ready","walkover","canceled"].includes(p.state)){affected.add(m.id);continue;}
  m.result=structuredClone(previous.result);
  if(resolve(next).get(m.id).state!=="completed"){m.result=null;affected.add(m.id);}
 }
 const formerState=resolve(t),newState=resolve(next);
 for(const m of old){const p=formerState.get(m.id),q=newState.get(m.id);if(!by.has(m.id)||!q||p.a!==q.a||p.b!==q.b||p.state!==q.state||p.winner!==q.winner||m.result&&!by.get(m.id)?.result)affected.add(m.id);}
 Object.assign(t,next);return [...affected];
}
function canFinalize(t){
 if(!t||!Array.isArray(t.matches)||!t.matches.length||t.groups&&!t.groupLocked)return false;
 if(t.mode==="swiss-system"&&Math.max(0,...t.matches.map(m=>m.round),...(t.swissByeRounds||[]).map(b=>b.round))!==t.options.rounds)return false;
 const states=resolve(t);return t.matches.every(m=>terminal(states.get(m.id)));
}
function finalizeEvent(t,at=new Date().toISOString()){
 if(t.finalizedAt)throw Error("Tournament is already locked.");
 if(!canFinalize(t))throw Error("Finish all required matches and stages before locking.");
 if(typeof at!=="string"||!Number.isFinite(Date.parse(at))||new Date(at).toISOString()!==at)throw Error("Invalid completion timestamp.");
 t.finalizedAt=at;return t;
}
export { scheduleQuality,retainSchedule,canFinalize,finalizeEvent,tieBreakRules, seedSlots, createTournament, resolve, record, standings, nextSwiss, schedule, advanceGroups, setCanceled, clearLeagueResult, setWithdrawn, recordForfeit, setWithdrawalPolicy, reopenGroups, rePairSwiss, restoreSwiss, validateSchedule, setStageWithdrawn, participantGames };

// A/B labels are fixture orientation, not an assignment of home venues.
// Preserve historical pairing identity and do not rearrange saved fixtures.
export function fixtureSideReview(t,slots=[]){
 if(!["round-robin","league-schedule"].includes(t.mode))return null;
 const rows=new Map(t.teams.map(q=>[q.id,{id:q.id,name:q.name,fixtureA:0,fixtureB:0,scheduledA:0,scheduledB:0}]));
 for(const m of t.matches)if(m.stage==="League"){const a=rows.get(m.a),b=rows.get(m.b);if(a&&b){a.fixtureA++;b.fixtureB++;}}
 for(const s of slots){const a=rows.get(s.a),b=rows.get(s.b);if(a&&b){a.scheduledA++;b.scheduledB++;}}
 const participants=[...rows.values()].map(q=>({...q,fixtureDifference:Math.abs(q.fixtureA-q.fixtureB),scheduledDifference:Math.abs(q.scheduledA-q.scheduledB)}));
 return {participants,maximumFixtureDifference:Math.max(0,...participants.map(q=>q.fixtureDifference)),maximumScheduledDifference:Math.max(0,...participants.map(q=>q.scheduledDifference))};
}
export function scheduleReview(t,slots,courts=2,duration=30,rest=15,options={}){
 let error=null;try{validateSchedule(t,slots,courts,duration,rest,options);}catch(e){error=e.message;}
 const state=resolve(t),placed=new Set(slots.map(s=>s.id)),eligible=t.matches.filter(m=>["ready","completed"].includes(state.get(m.id).state)&&m.result?.kind!=="walkover"),omitted=eligible.filter(m=>!placed.has(m.id)).map(m=>m.id),unresolved=t.matches.filter(m=>["pending","conditional"].includes(state.get(m.id).state)).map(m=>m.id);
 return {version:1,validPlacedSlots:error===null,error,scheduled:slots.length,eligible:eligible.length,omitted,unresolved,excluded:t.matches.length-eligible.length-unresolved.length,completeKnownSchedule:error===null&&omitted.length===0,checks:["Resolved participant identities and duplicate match IDs","Duration, scheduling window and court/referee ranges","Court blackouts and participant availability","Preservation of supplied match locks","Court and referee overlap","Participant overlap, minimum rest and directional travel","Precedence when prerequisite and successor are both scheduled"],limitations:["Checks the placed matches, not feasibility of omitted matches.","Unresolved and conditional matches are not placed until participants are known.","Does not prove global optimality, fixture-round ordering, home venue assignment or home/away streak limits."],sideBalance:fixtureSideReview(t,slots)};
}
