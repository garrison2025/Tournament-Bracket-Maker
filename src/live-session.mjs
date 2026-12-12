// Local actual match timing, orthogonal to competition results and planned slots.
import {resolve} from "./engine.mjs";
const validTime=s=>typeof s==="string"&&s.length===24&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString()===s;
const stateOf=(t,id)=>{const m=t.matches.find(m=>m.id===id),p=resolve(t).get(id);return {m,p};};
export function sessionFor(t,id){return (t.liveSessions||[]).find(s=>s.id===id);}
export function startMatch(t,id,at=new Date().toISOString()){
 const {m,p}=stateOf(t,id);
 if(t.finalizedAt||!m||p?.state!=="ready"||sessionFor(t,id)||!validTime(at))throw Error("Only a ready, unstarted match can be started.");
 (t.liveSessions??=[]).push({id,a:p.a,b:p.b,startedAt:at,finishedAt:null});
}
export function resetMatchStart(t,id){
 if(t.finalizedAt||!sessionFor(t,id)||sessionFor(t,id).finishedAt!==null)throw Error("Only an active match start can be cleared.");
 t.liveSessions=t.liveSessions.filter(s=>s.id!==id);
}
export function finishMatch(t,id,at=new Date().toISOString()){
 const s=sessionFor(t,id);if(!s||s.finishedAt!==null)return;
 const {m,p}=stateOf(t,id);
 if(p?.state!=="completed"||m.result?.kind==="walkover")return;
 if(!validTime(at)||at<s.startedAt)throw Error("Finish time precedes the recorded start. Check this device's clock or undo the start.");
 s.finishedAt=at;
}
function compatible(s,p,m){return p&&m&&s.a===p.a&&s.b===p.b&&m.result?.kind!=="walkover"&&(s.finishedAt===null?p.state==="ready":p.state==="completed");}
export function reconcileSessions(t){
 if(!t.liveSessions)return;
 const states=resolve(t),matches=new Map(t.matches.map(m=>[m.id,m]));
 t.liveSessions=t.liveSessions.filter(s=>compatible(s,states.get(s.id),matches.get(s.id)));
}
export function restoreSessions(t,raw){
 if(raw===undefined)return;
 if(!Array.isArray(raw)||raw.length>t.matches.length)throw Error("Invalid actual match timing records.");
 const states=resolve(t),matches=new Map(t.matches.map(m=>[m.id,m])),seen=new Set();
 t.liveSessions=raw.map(s=>{
  if(!s||typeof s!=="object"||Array.isArray(s)||Object.keys(s).length!==5||!["id","a","b","startedAt","finishedAt"].every(k=>Object.hasOwn(s,k))||seen.has(s.id)||!validTime(s.startedAt)||s.finishedAt!==null&&(!validTime(s.finishedAt)||s.finishedAt<s.startedAt)||!compatible(s,states.get(s.id),matches.get(s.id)))throw Error("Invalid or stale actual match timing record.");
  seen.add(s.id);return {id:s.id,a:s.a,b:s.b,startedAt:s.startedAt,finishedAt:s.finishedAt};
 });
}
