import {resolve,createTournament} from "./engine.mjs";
import {drawRoster,validateDraw} from "./draw.mjs";
const MODES=new Set(["single-elimination","double-elimination","round-robin","swiss-system","league-schedule","3-game-guarantee","group-stage"]);
const STATES=new Set(["pending","ready","completed","walkover","canceled","void","bye","conditional","not needed"]);
export const MAX_FRAGMENT=12000,MAX_ROWS=180;
const fail=()=>{throw Error("Invalid or oversized shared snapshot.");};
const str=(v,n)=>typeof v==="string"&&v.length<=n;
const keys=(o,expected)=>o&&typeof o==="object"&&!Array.isArray(o)&&Object.keys(o).length===expected.length&&expected.every(k=>Object.hasOwn(o,k));
export function validateSnapshot(raw){
 if(!keys(raw,["v","mode","title","at","teams","matches"])||raw.v!==1||!MODES.has(raw.mode)||!str(raw.title,100)||!str(raw.at,24)||!Number.isFinite(Date.parse(raw.at))||new Date(raw.at).toISOString()!==raw.at||!Array.isArray(raw.teams)||raw.teams.length<2||raw.teams.length>64||!Array.isArray(raw.matches)||!raw.matches.length||raw.matches.length>MAX_ROWS)fail();
 const ids=new Set(),teams=raw.teams.map((q,i)=>{if(!Array.isArray(q)||q.length!==3||q[0]!=="T"+(i+1)||!str(q[1],100)||!q[1].trim()||typeof q[2]!=="boolean")fail();ids.add(q[0]);return [q[0],q[1],q[2]];});
 const ref=x=>x===null||x==="?"||ids.has(x),score=x=>x===null||typeof x==="number"&&Number.isFinite(x)&&x>=0;
 const matches=raw.matches.map((m,i)=>{if(!Array.isArray(m)||m.length!==9||m[0]!=="M"+(i+1)||!str(m[1],40)||!m[1].trim()||!Number.isInteger(m[2])||m[2]<1||m[2]>128||!ref(m[3])||!ref(m[4])||!STATES.has(m[5])||!score(m[6])||!score(m[7])||!ref(m[8])||(m[6]===null)!==(m[7]===null)||m[6]!==null&&!["completed","void"].includes(m[5])||ids.has(m[3])&&m[3]===m[4])fail();return m.slice();});
 return {v:1,mode:raw.mode,title:raw.title,at:raw.at,teams,matches};
}
export function makeSnapshot(t,at=new Date().toISOString()){
 if(t.matches.length>MAX_ROWS)throw Error("This event is too large for a short snapshot link. Use JSON, SVG, PNG or Print / Save PDF instead.");
 const states=resolve(t),ref=x=>x===undefined?"?":x;
 return validateSnapshot({v:1,mode:t.mode,title:t.name||"",at,teams:t.teams.map(q=>[q.id,q.name,!!(q.withdrawn||q.stageWithdrawn)]),matches:t.matches.map(m=>{const p=states.get(m.id);return [m.id,m.stage,m.round,ref(p.a),ref(p.b),p.state,m.result?.sa??null,m.result?.sb??null,ref(p.winner)];})});
}
export function encodeSnapshot(raw){
 const bytes=new TextEncoder().encode(JSON.stringify(validateSnapshot(raw)));if(bytes.length>MAX_FRAGMENT)fail();
 let binary="";for(const byte of bytes)binary+=String.fromCharCode(byte);
 const value=btoa(binary).replaceAll("+","-").replaceAll("/","_").replace(/=+$/,"");if(value.length>MAX_FRAGMENT)throw Error("Snapshot link is too large. Use file export instead.");return "#v1="+value;
}
export function decodeSnapshot(fragment){
 if(typeof fragment!=="string"||fragment.length>MAX_FRAGMENT+4||!/^#v1=[A-Za-z0-9_-]+$/.test(fragment))fail();
 try{const value=fragment.slice(4).replaceAll("-","+").replaceAll("_","/"),binary=atob(value),bytes=Uint8Array.from(binary,x=>x.charCodeAt(0));if(bytes.length>MAX_FRAGMENT)fail();return validateSnapshot(JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes)));}catch{fail();}
}
export function blankSetup(t){
 const names=Array.from({length:t.teams.length},(_,i)=>"Team "+(i+1)),o=t.options;
 const options={};for(const key of ["win","draw","loss","cycles","rounds","groups","bestOf","thirdPlace","withdrawalPolicy","tieBreaks","groupAssignment","guaranteeTemplate"])if(o[key]!==undefined)options[key]=structuredClone(o[key]);
 return {version:1,project:createTournament(names,t.mode,options),history:[],locks:[],schedule:null,settings:{}};
}

export function freshEvent(t,name,seed=undefined){
 if(typeof name!=="string"||!name.trim()||name.trim().length>80)throw Error("Use a new project name of 1–80 characters.");
 const next=blankSetup(t).project;
 const roster=t.teams.map(q=>q.name);if(seed!==undefined&&t.mode==="group-stage"&&next.options.groupAssignment!==undefined)throw Error("Clear manual group assignments before reshuffling.");const drawn=seed===undefined?null:drawRoster(roster,seed);
 const project=createTournament(drawn?drawn.names:roster,t.mode,next.options);if(drawn)project.draw=drawn.draw;else if(t.draw)project.draw=validateDraw(t.draw,roster);
 project.name=name.trim();
 return project;
}
