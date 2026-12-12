import {resolve,seriesTotals} from "./engine.mjs";
const integer=v=>Number.isSafeInteger(v)&&v>=0;
const clock=v=>{if(!integer(v))throw Error("Invalid device clock.");return v;};
const validPair=(p,q)=>p&&["ready","completed"].includes(p.state)&&p.a===q.a&&p.b===q.b&&p.a!=null&&p.b!=null;
const empty=()=>({checkins:[],timers:[]});
const validDraft=(p,q)=>validPair(p,q)&&p.state==="ready";
function draftGames(t,games){const totals=seriesTotals(t.options.bestOf,games,{partial:true});if(Math.max(totals.sa,totals.sb)===(t.options.bestOf+1)/2)throw Error("Series complete. Use Save result to finish the match.");return games.map(g=>g.slice());}
export function elapsedMs(timer,now=Date.now()){clock(now);return Math.min(Number.MAX_SAFE_INTEGER,timer.elapsedMs+(timer.startedAt===null?0:Math.max(0,now-timer.startedAt)));}
export function readMatchday(t,raw){
 if(raw===undefined)return undefined;
 if(!raw||!Array.isArray(raw.checkins)||!Array.isArray(raw.timers)||raw.checkins.length>t.teams.length||raw.timers.length>t.matches.length)throw Error("Invalid match-day data.");
 const ids=new Set(t.teams.map(q=>q.id)),state=resolve(t),seen=new Set();
 const checkins=raw.checkins.map(q=>{if(!q||!ids.has(q.id)||seen.has(q.id)||!integer(q.at))throw Error("Invalid participant check-in.");seen.add(q.id);return {id:q.id,at:q.at};});
 seen.clear();
 const timers=raw.timers.map(q=>{const p=q&&state.get(q.id);if(!q||!validPair(p,q)||seen.has(q.id)||!integer(q.elapsedMs)||!(q.startedAt===null||integer(q.startedAt))||p.state==="completed"&&q.startedAt!==null)throw Error("Invalid match timer.");seen.add(q.id);return {id:q.id,a:q.a,b:q.b,elapsedMs:q.elapsedMs,startedAt:q.startedAt};});
 const drafts=raw.drafts??[];if(!Array.isArray(drafts)||drafts.length>t.matches.length)throw Error("Invalid game drafts.");seen.clear();
 const validated=drafts.map(q=>{if(!q||!validDraft(state.get(q.id),q)||seen.has(q.id))throw Error("Invalid game draft pairing.");seen.add(q.id);return {id:q.id,a:q.a,b:q.b,games:draftGames(t,q.games)};});
 return {checkins,timers,...(raw.drafts!==undefined?{drafts:validated}:{})};
}
export function checkIn(t,id,checked,now=Date.now()){
 if(t.finalizedAt||!t.teams.some(q=>q.id===id)||typeof checked!=="boolean")throw Error("Cannot change participant attendance.");
 clock(now);const state=t.matchday??empty(),checkins=state.checkins.filter(q=>q.id!==id);
 if(checked)checkins.push({id,at:now});t.matchday={...state,checkins};
}
export function changeTimer(t,id,action,now=Date.now()){
 clock(now);const p=resolve(t).get(id);
 if(t.finalizedAt||!p||p.state!=="ready"||!["start","pause","reset"].includes(action))throw Error("Only ready matches can change their timer.");
 const state=t.matchday??empty(),prior=state.timers.find(q=>q.id===id&&validPair(p,q)),timer=prior?{...prior}:{id,a:p.a,b:p.b,elapsedMs:0,startedAt:null};
 if(action==="start"&&timer.startedAt===null)timer.startedAt=now;
 if(action==="pause"&&timer.startedAt!==null){timer.elapsedMs=elapsedMs(timer,now);timer.startedAt=null;}
 if(action==="reset"){timer.elapsedMs=0;timer.startedAt=null;}
 t.matchday={...state,timers:[...state.timers.filter(q=>q.id!==id),timer]};
}
export function saveGameDraft(t,id,games){
 const p=resolve(t).get(id);if(t.finalizedAt||p?.state!=="ready"||![3,5,7].includes(t.options.bestOf)||!Array.isArray(games))throw Error("Only unfinished best-of matches can save game progress.");
 const state=t.matchday??empty(),drafts=(state.drafts??[]).filter(q=>q.id!==id);if(games.length)drafts.push({id,a:p.a,b:p.b,games:draftGames(t,games)});t.matchday={...state,drafts};
}
// Never inherit timers or game drafts from a replaced pairing. Finishing freezes the clock.
export function reconcileMatchday(t,now=Date.now()){
 if(!t.matchday)return;
 const state=resolve(t),ids=new Set(t.teams.map(q=>q.id));
 t.matchday={...t.matchday,...(t.matchday.drafts!==undefined?{drafts:t.matchday.drafts.filter(q=>validDraft(state.get(q.id),q))}:{}),checkins:t.matchday.checkins.filter(q=>ids.has(q.id)),timers:t.matchday.timers.flatMap(q=>{const p=state.get(q.id);if(!validPair(p,q))return [];return [p.state==="completed"&&q.startedAt!==null?{...q,elapsedMs:elapsedMs(q,now),startedAt:null}:q];})};
}
export function clockText(ms){const seconds=Math.floor(ms/1000),hours=Math.floor(seconds/3600),minutes=Math.floor(seconds/60)%60;return (hours?String(hours)+":":"")+String(minutes).padStart(2,"0")+":"+String(seconds%60).padStart(2,"0");}
