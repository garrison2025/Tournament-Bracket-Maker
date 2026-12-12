import {resolve} from "./engine.mjs";
const LIMIT=200,DETAILS=24,IDS=100;
const kinds=new Set(["generate","result","forfeit","withdraw","restore","policy","reopen","pair","advance","cancel","uncancel","clear-result","undo","redo","import","schedule","move","lock","unlock","unlock-all","settings","change","finalize","reopen-event","check-in","timer","game-progress"]);
const idValid=id=>typeof id==="string"&&/^[MT][1-9]\d{0,3}$/.test(id);
const tupleValid=x=>x===null||Array.isArray(x)&&x.length<=7&&x.every(v=>v===null||typeof v==="boolean"||typeof v==="number"&&Number.isFinite(v)||typeof v==="string"&&v.length<=32);
export function readHistory(raw){
 if(raw===undefined||raw===null)return [];
 if(!Array.isArray(raw)||raw.length>LIMIT)throw Error("Invalid local event history.");
 let last=0;return raw.map(e=>{
  if(!e||!Number.isSafeInteger(e.seq)||e.seq<=last||!kinds.has(e.kind)||typeof e.at!=="string"||e.at.length!==24||!Number.isFinite(Date.parse(e.at))||!Number.isSafeInteger(e.count)||e.count<0||e.count>8192||!Array.isArray(e.ids)||e.ids.length>IDS||e.ids.some(id=>!idValid(id))||!Array.isArray(e.details)||e.details.length>DETAILS||e.details.some(d=>!d||!idValid(d.id)||!tupleValid(d.before)||!tupleValid(d.after)))throw Error("Invalid local event history entry.");
  last=e.seq;return {seq:e.seq,at:e.at,kind:e.kind,count:e.count,ids:e.ids.slice(),details:e.details.map(d=>({id:d.id,before:d.before,after:d.after}))};
 });
}
export function appendEvent(history,kind,before,after,explicit=[],at=new Date().toISOString()){
 if(!kinds.has(kind))throw Error("Invalid event type.");
 const changes=[],old=new Map(),next=new Map();
 for(const [t,map] of [[before,old],[after,next]])if(t){const s=resolve(t);for(const m of t.matches){const p=s.get(m.id);map.set(m.id,[p.state,p.a??null,p.b??null,p.winner??null,m.result?.sa??null,m.result?.sb??null,m.result?.kind??null]);}for(const q of t.teams)map.set(q.id,[q.withdrawn===true,q.stageWithdrawn===true]);}
 for(const id of new Set([...old.keys(),...next.keys()])){const a=old.get(id)??null,b=next.get(id)??null;if(JSON.stringify(a)!==JSON.stringify(b))changes.push({id,before:a,after:b});}
 const ids=[...new Set([...explicit,...changes.map(d=>d.id)])].filter(idValid),seq=(history.at(-1)?.seq??0)+1;
 return [...history,{seq,at,kind,count:ids.length,ids:ids.slice(0,IDS),details:changes.slice(0,DETAILS)}].slice(-LIMIT);
}
