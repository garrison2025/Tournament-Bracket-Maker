import {formatPlan} from "./format-plan.mjs";
import {guaranteePlan} from "./guarantee-plan.mjs";
// Optimistic mathematical bounds, not a schedule or promise of feasibility.
// A "game" here means one match/series, with the configured duration including all games in a series.
function integer(v,min,max,label){if(!Number.isSafeInteger(v)||v<min||v>max)throw Error("Invalid "+label+".");return v}
export function capacityPlan(n,format,options={},settings={}){
 integer(n,2,64,"participant count");
 const courts=integer(settings.courts??2,1,16,"court count"),duration=integer(settings.duration??30,1,1440,"match minutes"),rest=integer(settings.rest??15,0,1440,"rest minutes"),referees=integer(settings.referees??0,0,32,"referee count"),limit=integer(settings.limit??720,1,525600,"event window");
 const windows=settings.windows??[{start:0,end:limit}];
 if(!Array.isArray(windows)||!windows.length||windows.length>366||windows.some((w,i)=>!w||!Number.isSafeInteger(w.start)||!Number.isSafeInteger(w.end)||w.start<0||w.end<=w.start||w.end>limit||i&&w.start<windows[i-1].end))throw Error("Invalid availability windows.");
 const laneCap=Math.min(Math.floor(n/2),referees||16,16),parallel=Math.min(courts,laneCap),slotsPerLane=windows.reduce((sum,w)=>sum+Math.floor((w.end-w.start)/duration),0);
 let low,high,minPerParticipant=1,scope="original field · normal play",groupNote="";
 if(format==="group-stage"){
  const g=options.groupSizes;if(!Array.isArray(g)||g.length<2||g.length>8||g.some(s=>!Number.isInteger(s)||s<2)||g.reduce((a,b)=>a+b,0)!==n)throw Error("Invalid group sizes.");
  const cycles=options.cycles===2?2:1;low=high=g.reduce((a,b)=>a+b*(b-1)/2,0)*cycles;
  minPerParticipant=(Math.max(...g)-1)*cycles;scope="group stage only";groupNote=" Playoff size and duration depend on the qualification rules.";
 }else{
  const p=formatPlan(n,format,options),counts=p.games.split("–").map(Number);low=counts[0];high=counts.at(-1);
  if(!Number.isSafeInteger(low)||!Number.isSafeInteger(high))throw Error("Unavailable format estimate.");
  minPerParticipant=Number(p.minimum)||1;
  if(format==="3-game-guarantee"){const q=guaranteePlan(n,options.guaranteeTemplate);minPerParticipant=Math.max(q.minimum,Math.max(...q.sizes)-1);}
  if(format==="swiss-system"){scope="target rounds · successful pairing assumed";}
 }
 const participantBound=Math.max(1,minPerParticipant)*duration+Math.max(0,minPerParticipant-1)*rest;
 const minElapsed=games=>Math.max(Math.ceil(games/parallel)*duration,participantBound);
 const required=games=>slotsPerLane?Math.ceil(games/slotsPerLane):Infinity;
 function scenario(games){const minimumMinutes=minElapsed(games),minimumCourts=required(games),possible=games<=parallel*slotsPerLane&&minimumMinutes<=limit;
 return {games,minimumMinutes,minimumCourts:Number.isFinite(minimumCourts)?minimumCourts:null,possible};}
 return {low:scenario(low),high:scenario(high),scope,parallel,slotsPerLane,maxMatches:parallel*slotsPerLane,limit,laneCap,participantBound,note:"Optimistic lower bounds only. Does not model court blackouts, travel, participant availability, fixture dependencies or future results. "+groupNote};
}
export function capacityText(p){
 const range=(a,b)=>a===b?String(a):a+"–"+b;
 const minutes=range(p.low.minimumMinutes,p.high.minimumMinutes),games=range(p.low.games,p.high.games);
 const courtCount=p.low.minimumCourts===null||p.high.minimumCourts===null?"no full match fits":range(p.low.minimumCourts,p.high.minimumCourts);
 const verdict=!p.low.possible?"Window too short even before detailed constraints.":!p.high.possible?"Only the lower match-count scenario is not ruled out.":"Capacity not ruled out; a valid schedule still needs to be generated.";
 return games+" planned matches ("+p.scope+") · "+minutes+" min minimum elapsed · "+courtCount+" theoretical minimum courts for this window · "+p.parallel+" simultaneous matches max. "+verdict+" "+p.note;
}
