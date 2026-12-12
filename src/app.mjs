import {createTournament,resolve,record,standings,nextSwiss,schedule,advanceGroups,setCanceled,clearLeagueResult,setWithdrawn,recordForfeit,setWithdrawalPolicy,reopenGroups,rePairSwiss,restoreSwiss,validateSchedule,setStageWithdrawn,participantGames,canFinalize,finalizeEvent,tieBreakRules,retainSchedule,scheduleQuality,fixtureSideReview,scheduleReview} from "./engine.mjs";
import {diagram,csv,label,printTiles,needsNameKey} from "./export.mjs";
import * as storage from "./storage.mjs";
import {drawRoster,validateDraw,parseDrawSeed} from "./draw.mjs";
import {parseRosterCSV,rosterColumn,validateRoster,duplicateNames,moveSeed} from "./roster.mjs";
import {makeSnapshot,encodeSnapshot,blankSetup} from "./snapshot.mjs";
import {initOffline} from "./offline.mjs";
import {appendEvent,readHistory} from "./history.mjs";
import {sessionFor,startMatch,resetMatchStart,finishMatch,reconcileSessions,restoreSessions} from "./live-session.mjs";
import {formatPlan} from "./format-plan.mjs";
import {palette as P} from "./theme.mjs";
import {parseCalendar,calendarTime,calendarKey,weeklyWindows,scheduleICS} from "./calendar.mjs";
const $=id=>document.getElementById(id), root=document.querySelector("main"), mode=$("mode"), count=$("count"), names=$("names"), cycles=$("cycles");
let t,undo=[],redo=[],view="bracket",zoom=1,selectedMatch=null,canvasTheme="dark",mobileDiagram=false,roundKey="",slots=[],locks=[],revision=0,saveTimer=0,saveBusy=false,projectLoading=false,savePending=false,dirty=false;
const pageSize=24;
let matchPage=0, editVersion=0,eventHistory=[],pendingDraw=null;let scheduleFilter={team:"",court:"",round:""};
const scheduleFields=["courts","duration","rest","referees","schedule-limit","blackouts","event-zone","event-windows","participant-unavailable","court-travel"];
const pageKey=location.pathname;let key=pageKey,remoteRevision=0,remoteDeleted=false,syncCheck=0;let projectChannel=null;try{if(typeof BroadcastChannel==="function")projectChannel=new BroadcastChannel("bracketlab-project-revisions-v1")}catch{}
const reducedMotion=matchMedia("(prefers-reduced-motion: reduce)"),motionRuns=new WeakMap(),motionCurve="cubic-bezier(.2,.8,.2,1)";
let previousFrame=null,previousPlan=null;
function animateUI(node,frames,duration=220,kind="transition",delay=0){
 if(!node||reducedMotion.matches||typeof node.animate!=="function"||!node.getClientRects().length)return;
 motionRuns.get(node)?.cancel();
 try{const a=node.animate(frames,{duration,delay,easing:motionCurve,fill:"none"});motionRuns.set(node,a);node.dataset.motion=kind;const done=()=>{if(motionRuns.get(node)===a){motionRuns.delete(node);delete node.dataset.motion}};a.addEventListener("finish",done,{once:true});a.addEventListener("cancel",done,{once:true})}catch{}
}
function enterUI(node,kind="panel",direction=1,duration=220){animateUI(node,[{opacity:.74,transform:"translateY("+(direction*6)+"px)"},{opacity:1,transform:"translateY(0)"}],duration,kind)}
reducedMotion.addEventListener?.("change",()=>{if(reducedMotion.matches)document.getAnimations?.().forEach(a=>a.cancel())});
function snapshotFrame(st){return {identity:JSON.stringify([t.mode,t.teams.map(x=>[x.id,x.name]),t.options]),played:t.matches.filter(m=>st.get(m.id).state==="completed").length,items:new Map(t.matches.map(m=>{const p=st.get(m.id);return [m.id,JSON.stringify([p.state,p.a,p.b,p.winner,m.result?.sa,m.result?.sb,m.canceled])]}))}}
function updateMotion(st){
 const next=snapshotFrame(st),old=previousFrame;previousFrame=next;
 if(!old||old.identity!==next.identity||!root.classList.contains("editor-open")||reducedMotion.matches)return;
 const changed=new Set([...next.items].filter(([id,value])=>old.items.get(id)!==value).map(([id])=>id));
 if(!changed.size)return;
 const canvas=$("canvas");
 for(const g of canvas.querySelectorAll("[data-node-id]"))if(changed.has(g.dataset.nodeId)){
  const r=g.querySelector("rect");animateUI(r,[{stroke:P.successPulse,strokeWidth:"3.5px"},{stroke:P.successPulse,strokeWidth:"2.5px"},{strokeWidth:"1px"}],560,"match-update");
 }
 for(const path of canvas.querySelectorAll('[data-edge-confirmed="true"]')){
  const from=path.dataset.edgeFrom,to=path.dataset.edgeTo;if(!changed.has(to)||!changed.has(from)||!path.getClientRects().length)continue;
  // Only draw a traveling pulse when a real resolved participant newly enters a dependent match.
  const before=JSON.parse(old.items.get(to)||"[]"),after=JSON.parse(next.items.get(to)||"[]");
  if(before[1]===after[1]&&before[2]===after[2])continue;
  animateUI(path,[{stroke:P.successPulse,strokeWidth:"3.5px",opacity:1},{stroke:P.success,strokeWidth:"2.5px",opacity:1},{strokeWidth:"2px",opacity:1}],620,"advance");
  const pulse=path.cloneNode(false);for(const k of [...pulse.attributes].map(x=>x.name))if(k.startsWith("data-"))pulse.removeAttribute(k);pulse.setAttribute("pathLength","1");pulse.setAttribute("stroke",P.successPulse);pulse.setAttribute("stroke-width","4");pulse.setAttribute("stroke-linecap","round");pulse.setAttribute("stroke-dasharray",".20 1");pulse.setAttribute("pointer-events","none");pulse.setAttribute("aria-hidden","true");path.after(pulse);
  try{const anim=pulse.animate([{strokeDashoffset:".20",opacity:0},{strokeDashoffset:"-.08",opacity:1,offset:.22},{strokeDashoffset:"-1",opacity:0}],{duration:620,easing:"linear",fill:"none"});anim.onfinish=anim.oncancel=()=>pulse.remove()}catch{pulse.remove()}
 }
 for(const row of document.querySelectorAll(".sheet-match[data-node-id],.match[data-match]"))if(changed.has(row.dataset.nodeId||row.dataset.match))animateUI(row,[{backgroundColor:"rgba(57,155,112,.18)"},{backgroundColor:"rgba(57,155,112,0)"}],560,"match-update");
 if(next.played!==old.played){enterUI($("metric-played"),"score-count",next.played>old.played?1:-1,200);animateUI($("match-progress"),[{opacity:.65},{opacity:1}],250,"progress")}
}

const msg=s=>$("status").textContent=s,err=s=>{for(const id of ["error","setup-error","score-error"])$(id).textContent=s};
const el=(tag,text,cls)=>{const x=document.createElement(tag);if(text!==undefined)x.textContent=text;if(cls)x.className=cls;return x};
function fill(){const n=Number(count.value);if(!Number.isInteger(n)||n<2||n>64)throw Error("Choose 2–64 teams.");names.value=Array.from({length:n},(_,i)=>"Team "+(i+1)).join("\n")}
let scheduleWorker=null,scheduleTimeout=0,lastSchedule=null;
function stopSchedule(){if(scheduleWorker)scheduleWorker.terminate();scheduleWorker=null;clearTimeout(scheduleTimeout);$("make-schedule").disabled=false;$("cancel-schedule").disabled=true;$("schedule-feedback").textContent="";$("schedule-results").removeAttribute("aria-busy");}
function invalidateSchedule(){stopSchedule();const preview=document.getElementById("print-output");if(preview)preview.hidden=true;slots=[];lastSchedule=null;scheduleFilter={team:"",court:"",round:""};if(locks.length)msg("Schedule changed. Locked matches will be revalidated when replanning.");}
function logEvent(kind,before=null,after=null,ids=[]){eventHistory=appendEvent(eventHistory,kind,before,after,ids);}
function requireEditable(){if(t?.finalizedAt||archiveBusy)throw Error("Tournament is locked. Explicitly reopen it before editing.");}
let archiveBusy=false;
function applyTournament(next,kind="change",ids=[]){
 requireEditable();
 reconcileSessions(next);logEvent(kind,t,next,ids);
 if(t){undo.push(t);if(undo.length>50)undo.shift()}
 t=next;redo=[];const retentionNotice=retainCurrentSchedule();
 render();if(retentionNotice)$("schedule-feedback").textContent=retentionNotice;markDirty();
}
function retainCurrentSchedule(allow=true){
 const priorSlots=slots.slice(),hadSchedule=!!lastSchedule,priorFilter={...scheduleFilter};invalidateSchedule();
 let retentionNotice="";
 if(hadSchedule&&allow){try{const result=retainSchedule(t,priorSlots,Number($("courts").value),Number($("duration").value),Number($("rest").value),scheduleSettings());slots=result.slots;lastSchedule=result;scheduleFilter=priorFilter;retentionNotice="Retained "+slots.length+" existing time slots; "+result.dropped.length+" invalidated. "+result.unscheduled+" matches need scheduling.";}catch(e){retentionNotice="Schedule invalidated: "+e.message+" Review locked matches or unlock all before replanning.";}}
 return retentionNotice;
}
function sameScheduleRoster(a,b){return a?.mode===b?.mode&&JSON.stringify(a.teams.map(q=>[q.id,q.name]))===JSON.stringify(b.teams.map(q=>[q.id,q.name]));}
function restoreHistoryTournament(next,kind){const prior=t;t=next;logEvent(kind,prior,t);sync();const notice=retainCurrentSchedule(sameScheduleRoster(prior,t));render();if(notice)$("schedule-feedback").textContent=notice;markDirty();}
function change(fn,kind="change",ids=[]){const copy=structuredClone(t);fn(copy);applyTournament(copy,kind,ids)}
function saveResult(id,sa,sb,winner,forfeit=false){
 const next=structuredClone(t);
 const cleared=forfeit?recordForfeit(next,id,winner):record(next,id,sa,sb,winner);
 if(!forfeit)finishMatch(next,id);
 const oldMatch=t.matches.find(m=>m.id===id),groupCorrection=!!(oldMatch?.result&&oldMatch.stage.startsWith("Group ")&&t.groupLocked);
 if(groupCorrection){
 const after=resolve(next),before=resolve(t),retained=t.matches.filter(m=>!m.stage.startsWith("Group ")&&m.result&&next.matches.some(q=>q.id===m.id&&JSON.stringify(q.result)===JSON.stringify(m.result))).length;
 const changes=cleared.map(mid=>{const m=t.matches.find(q=>q.id===mid),p=before.get(mid),q=after.get(mid);const from=p?label(t,p.a)+" vs "+label(t,p.b):"New match";const to=q?label(next,q.a)+" vs "+label(next,q.b):"Removed / awaiting group advancement";return mid+": "+from+" → "+to+(m?.result?" (old result "+(m.result.sa===null?"winner "+label(t,m.result.winner):m.result.sa+"–"+m.result.sb)+")":"");});
 const report=(next.groupLocked?"Recalculate confirmed playoff seeds.":"New ties or seeding constraints require group advancement again.")+"\n"+retained+" recorded playoff results retained. "+cleared.length+" affected match slots. Valid unchanged schedule slots will be retained where possible; affected slots must be replanned.\n"+changes.slice(0,18).join("\n")+(changes.length>18?"\n… plus "+(changes.length-18)+" further slots":"")+"\nConfirm correction?";
 if(!confirm(report))return false;
 }else if(cleared.length&&!confirm("Changing this result clears "+cleared.length+" dependent matches or results. Continue?"))return false;
 applyTournament(next,forfeit?"forfeit":"result",[id]);
 msg("Result recorded.");
 err("");
 return true;
}
function parseTieRules(value){return String(value).split(",").map(x=>x.trim().toLowerCase()).filter(Boolean)}
function generate(initial=false,keepName=false,draw=null){err("");try{if(!initial)requireEditable();const list=validateRoster(names.value.split(/\r?\n/).map(s=>s.trim()).filter(Boolean));if(!initial&&duplicateNames(list).length&&!confirm("Some participant names are repeated. They will retain separate participant IDs. Continue?"))return false;if(!initial&&(t?.matches.some(m=>m.result)||t?.liveSessions?.length)&&!confirm("Generate a new tournament? Existing scores and actual match timings will be cleared; undo is available."))return false;const next=createTournament(list,mode.value,{cycles:Number(cycles.value),rounds:Number($("rounds").value),groups:Number($("groups").value),...(mode.value==="group-stage"&&$("group-assignment").value.trim()?{groupAssignment:$("group-assignment").value.split(",").map(x=>Number(x.trim()))}:{}),bestOf:Number($("best-of").value),thirdPlace:mode.value==="single-elimination"&&$("third-place").checked,win:Number($("points-win").value),draw:Number($("points-draw").value),loss:Number($("points-loss").value),...(["round-robin","league-schedule","swiss-system","group-stage","3-game-guarantee"].includes(mode.value)?{tieBreaks:parseTieRules($("tie-rules").value)}:{})});const candidate=draw??pendingDraw;if(candidate){try{next.draw=validateDraw(candidate,list)}catch(e){if(draw)throw e}}else if(keepName&&t?.draw&&JSON.stringify(list)===JSON.stringify(t.teams.map(x=>x.name)))next.draw=t.draw;pendingDraw=null;if(keepName&&t?.name)next.name=t.name;if(!initial)logEvent("generate",t,next);if(t){undo.push(t);if(undo.length>50)undo.shift()}t=next;count.value=list.length;resetMatchSelection();syncQuick();redo=[];locks=[];invalidateSchedule();render();if(!initial)markDirty();msg("Tournament generated.");return true}catch(e){err(e.message);return false}}
function download(content,name,type){const u=URL.createObjectURL(content instanceof Blob?content:new Blob([content],{type})),a=document.createElement("a");a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
function syncQuick(){if(!t)return;$("quick-mode").value=t.mode;$("quick-count").value=t.teams.length;document.querySelectorAll("[data-size]").forEach(b=>b.setAttribute("aria-pressed",String(Number(b.dataset.size)===t.teams.length)))}
function useRoundBoard(){return t&&t.matches.length>=256&&["round-robin","league-schedule","3-game-guarantee","group-stage","swiss-system"].includes(t.mode);}
function exportRound(){return t.matches.some(m=>m.stage+"/"+m.round===roundKey)?roundKey:t.matches.length?t.matches[0].stage+"/"+t.matches[0].round:null;}
function imageExport(blank=false){const scoped=useRoundBoard(),round=scoped?exportRound():null;return {svg:diagram(t,{blank,roundKey:round}),file:(blank?"blank-":"")+(scoped?"round-"+round.replace(/[^a-zA-Z0-9]+/g,"-").toLowerCase():"bracket")};}
function render(){if(!t)return;const roundOnly=useRoundBoard();$("blank-svg").textContent=roundOnly?"Blank round SVG":"Blank SVG";$("svg").textContent=roundOnly?"Round SVG":"SVG";$("png").textContent=roundOnly?"Round PNG":"PNG";$("top-download").title=roundOnly?"Download current round PNG":"Download bracket PNG";root.toggleAttribute("data-large-round-board",Boolean(useRoundBoard()&&view==="bracket"));if($("score-dialog").open&&$("score-dialog").classList.contains("arena-inline")&&!arenaScoreSaving&&arenaScoreModel!==t)arenaCloseInline();const st=resolve(t),played=t.matches.filter(m=>st.get(m.id).state==="completed").length,ready=t.matches.filter(m=>st.get(m.id).state==="ready").length;
 $("draw-info").hidden=!t.draw;$("draw-info").textContent=t.draw?"Draw seed "+t.draw.seed+" · "+t.draw.version+" · original order preserved in local JSON backup":"";
 $("result-title").textContent=t.name||[...mode.options].find(o=>o.value===t.mode)?.text||"Tournament";const champion=t.reset?st.get(t.reset)?.winner:t.final?st.get(t.final)?.winner:null;
 $("summary").textContent=t.teams.length+" teams · "+played+" completed · "+ready+" ready"+(t.liveSessions?.some(s=>s.finishedAt===null)?" · "+t.liveSessions.filter(s=>s.finishedAt===null).length+" in progress":"")+(t.teams.some(x=>x.withdrawn||x.stageWithdrawn)?" · "+t.teams.filter(x=>x.withdrawn||x.stageWithdrawn).length+" withdrawn":"")+(champion?" · Champion: "+label(t,champion):"")+(t.thirdPlace&&st.get(t.thirdPlace)?.winner?" · Third place: "+label(t,st.get(t.thirdPlace).winner):"");
 root.dataset.activeView=view;$("aurora-event-meta").textContent=([ ...mode.options].find(o=>o.value===t.mode)?.text||t.mode)+" · "+t.teams.length+" participants";$("aurora-overview").hidden=view!=="bracket";
 const total=t.matches.filter(m=>!["bye","not needed","canceled","conditional","walkover","void"].includes(st.get(m.id).state)).length;$("metric-teams").textContent=t.teams.length;$("metric-ready").textContent=ready;$("metric-played").textContent=played;$("match-progress").max=Math.max(1,total);$("match-progress").value=played;$("progress-label").textContent=played+" / "+total;$("zoom-label").textContent=Math.round(zoom*100)+"%";$("board-zoom-value").textContent=$("zoom-label").textContent;
 updateCommand(st,played,ready,champion);$("undo").disabled=!undo.length;$("redo").disabled=!redo.length;$("next-round").hidden=t.mode!=="swiss-system";$("advance-groups").hidden=!t.groups||!!t.groupLocked;$("stage-next").hidden=$("next-round").hidden;$("stage-advance").hidden=$("advance-groups").hidden;
 $("diagram-controls").hidden=view!=="bracket";$("canvas").hidden=view!=="bracket";$("round-sheet").hidden=view!=="bracket";$("mobile-board-controls").hidden=view!=="bracket";$("canvas-caption").hidden=view!=="bracket";$("round-nav").hidden=view!=="bracket";$("match-list").hidden=view!=="matches";$("standings").hidden=view!=="standings";$("schedule").hidden=view!=="schedule";
 if(view==="bracket"){if(useRoundBoard()){$("canvas").replaceChildren();$("round-nav").replaceChildren();$("jump-round").replaceChildren(new Option("Use round sheet",""));$("jump-round").disabled=true;}else try{$("canvas").innerHTML=diagram(t,{interactive:true,theme:canvasTheme,layout:"standard"});const svg=$("canvas").firstElementChild;svg.style.width=(Number(svg.getAttribute("width"))*zoom)+"px";svg.style.height="auto";renderRoundNav(svg)}catch(e){$("canvas").textContent=e.message;$("round-nav").replaceChildren();$("jump-round").replaceChildren(new Option("Diagram unavailable",""))}renderRoundSheet(st);if($("score-dialog").open)arenaMarkSelection(selectedMatch)}
 if(view==="matches")renderMatches(st);
 renderStandings(st);
 if(lastSchedule)showSchedule(lastSchedule);else $("schedule-results").replaceChildren(el("p","Generate a schedule for resolved matches. "+locks.length+" locked matches retained for revalidation. Unknown knockout participants are not scheduled."));
 updateMotion(st);
 renderEventLock();
}
function renderMatches(st=resolve(t)){
 const query=$("search").value.trim().toLowerCase(), filter=$("match-filter").value;
 const active=t.matches.filter(m=>{
  const p=st.get(m.id);
  return ["ready","completed","canceled","walkover","void"].includes(p.state)&&(!filter||p.state===filter)&&
   [m.id,label(t,p.a),label(t,p.b)].some(value=>value.toLowerCase().includes(query));
 });
 matchPage=Math.min(matchPage,Math.max(0,Math.ceil(active.length/pageSize)-1));
 const start=matchPage*pageSize, end=Math.min(start+pageSize,active.length);
 const rows=$("match-rows");
 rows.replaceChildren();
 $("match-range").textContent=active.length?(start+1)+"–"+end+" of "+active.length+" matches":"0 matches";
 $("match-prev").disabled=matchPage===0;
 $("match-next").disabled=end===active.length;
 if(!active.length){
  rows.append(el("p",query||filter?"No matches match these filters.":"Matches appear here when both participants are known.","view-empty"));
  return;
 }
 for(const m of active.slice(start,end)){
  const p=st.get(m.id);
  const row=el("div",undefined,"match"), meta=el("div",m.id+" · "+m.stage+" / "+m.round,"meta");
  const scores=[el("input"),el("input")], apply=el("button",m.result?"Update":"Score");
  row.dataset.match=m.id;
  const timing=sessionFor(t,m.id);if(timing)meta.textContent+=" · "+(timing.finishedAt?"Actual start: ":"In progress · Started: ")+new Date(timing.startedAt).toLocaleString()+(timing.finishedAt?" · Finished: "+new Date(timing.finishedAt).toLocaleString():"");
  row.classList.toggle("is-complete",p.state==="completed");
  row.classList.toggle("is-selected",selectedMatch===m.id);
  scores.forEach((input,i)=>{
   input.type="number";input.inputMode="decimal";input.min="0";input.step="any";
   input.setAttribute("aria-label","Score "+label(t,i?p.b:p.a)+" for "+m.id);
   input.value=(i?m.result?.sb:m.result?.sa)??"";
  });
  apply.onclick=()=>{
   try{
    if(scores.some(input=>input.value===""))throw Error("Enter both scores.");
    saveResult(m.id,Number(scores[0].value),Number(scores[1].value));
   }catch(e){err(e.message)}
  };
  const decision=el("select");
  decision.setAttribute("aria-label","Record winner without score for "+m.id);
  for(const [value,title] of [["","Winner without score…"],[p.a,label(t,p.a)+" wins"],[p.b,label(t,p.b)+" wins"]])decision.append(new Option(title,value));
  decision.onchange=()=>{
   const winner=decision.value;
   decision.value="";
   if(winner)try{saveResult(m.id,0,0,winner)}catch(e){err(e.message)}
  };
  row.append(meta,el("span",label(t,p.a),"name"),scores[0],el("span",label(t,p.b),"name"),scores[1],apply,decision);
   if(["walkover","canceled","void"].includes(p.state)){for(const input of [...scores,apply,decision])input.disabled=true;meta.textContent+=" · "+(p.state==="walkover"?"Withdrawal walkover":p.state==="void"?"Void result (retained for restoration)":"Canceled");}else if(m.result?.kind==="walkover"){meta.textContent+=" · Forfeit";}
  if(["round-robin","league-schedule"].includes(t.mode)&&!t.teams.some(q=>q.withdrawn&&(q.id===p.a||q.id===p.b))){
   const action=el("button",p.state==="canceled"?"Restore match":m.result?"Clear result":"Cancel match","match-exception");
   action.onclick=()=>{
    try{
     if(p.state==="canceled")change(c=>setCanceled(c,m.id,false),"uncancel",[m.id]);
     else if(m.result){if(confirm("Clear the result for "+m.id+"?"))change(c=>clearLeagueResult(c,m.id),"clear-result",[m.id])}
     else if(confirm("Cancel "+m.id+"? It will not count in standings or scheduling."))change(c=>setCanceled(c,m.id,true),"cancel",[m.id]);
    }catch(e){err(e.message)}
   };
   if(p.state==="canceled"){for(const input of [...scores,apply,decision])input.disabled=true;meta.textContent+=" · Canceled"}
   row.append(action);
  }
  rows.append(row);
 }
}
function renderStandings(st){
 const host=$("standings"),wasManaging=host.querySelector("#participant-management")?.open===true;host.replaceChildren();const header=el("div",undefined,"view-section-head");header.append(el("h3","Standings"),el("p","Points, then the configured tie-break rules. Unresolved ties share rank; stable participant order is for display only. Tied group qualifiers require confirmation."));host.append(header);
 const historyPanel=el("details",undefined,"standings-group"),historySummary=el("summary","Event history · "+eventHistory.length+" retained");historyPanel.append(historySummary,el("p","Local backup log; newest first. Up to 200 commands, with up to 24 detailed entity changes per command. Match details: status, participants, winner, scores, result type. Undo/redo is limited to the current session."));const list=el("div",undefined,"event-history-list");for(const entry of [...eventHistory].reverse().slice(0,50)){const details=el("details"),summary=el("summary","#"+entry.seq+" · "+entry.kind+" · "+new Date(entry.at).toLocaleString()+" · "+entry.count+" affected");details.append(summary,el("p",entry.ids.join(", ")+(entry.count>entry.ids.length?" …":"")));for(const d of entry.details)details.append(el("p",d.id+" · "+JSON.stringify(d.before)+" → "+JSON.stringify(d.after)));list.append(details);}historyPanel.append(list);const downloadLog=el("button","Export event history JSON");downloadLog.type="button";downloadLog.onclick=()=>download(JSON.stringify(eventHistory,null,2),"tournament-history.json","application/json");historyPanel.append(downloadLog);
 const stages=[...new Set(t.matches.map(m=>m.stage).filter(s=>s.startsWith("Group ")))];
 let management;
 {
  management=el("details",undefined,"standings-group participant-management");management.id="participant-management";management.open=wasManaging;management.append(el("summary","Manage participants · "+t.teams.length+" entrants"),el("p","Withdraw or restore participants. Review changes before confirming."));
   if(["round-robin","league-schedule","group-stage","3-game-guarantee"].includes(t.mode)){
    const field=el("label","Withdrawal standings policy "),select=el("select");select.id="withdrawal-policy";select.append(new Option("Keep completed results; cancel remaining matches","keep"),new Option("Void all matches of withdrawn participants; retain original scores","void"));select.value=t.options.withdrawalPolicy||"keep";select.disabled=!!t.withdrawalPolicyLocked||!!t.groupLocked;select.onchange=()=>{try{change(c=>setWithdrawalPolicy(c,select.value),"policy");msg("Withdrawal policy saved.")}catch(e){err(e.message)}};field.append(select);management.append(field);
    if(t.groupLocked){const reopen=el("button","Reopen group stage");reopen.type="button";reopen.onclick=()=>{const next=structuredClone(t),removed=reopenGroups(next);if(confirm("Reopen groups? This removes playoff matches "+removed.join(", ")+". Group results stay intact; undo is available.")){applyTournament(next,"reopen");msg("Group stage reopened.")}};management.append(reopen);}
   }
   if(t.mode==="swiss-system"){management.append(el("p","Withdrawn players are excluded from future pairings. Unplayed matches with them are canceled without points; sealed rounds stay closed."));const pair=el("button","Re-pair unplayed round");pair.type="button";pair.onclick=()=>{try{const next=structuredClone(t),r=rePairSwiss(next);if(confirm("Replace all unplayed pairings in round "+r+"? Existing schedule locks need review.")){applyTournament(next,"pair");msg("Swiss round re-paired.")}}catch(e){err(e.message)}};management.append(pair);}
   const counts=participantGames(t);if(t.mode==="3-game-guarantee")management.append(el("p","Three games are a planned minimum for the original field, not a guarantee after withdrawals or cancellations."));
   if(t.groupLocked)management.append(el("p","Final-stage withdrawal preserves group results and seedings. Reopen groups to change earlier eligibility."));
   for(const team of t.teams){const stage=!!t.groupLocked,withdrawn=stage?!!team.stageWithdrawn:!!team.withdrawn,eligible=!stage||(!team.withdrawn&&t.matches.some(m=>!m.stage.startsWith("Group ")&&(m.a===team.id||m.b===team.id)));const row=el("div",undefined,"standings-heading"),action=el("button",withdrawn?"Restore participant":"Withdraw participant");action.type="button";action.disabled=!eligible;action.setAttribute("aria-label",(withdrawn?"Restore ":"Withdraw ")+team.name+" ("+team.id+")");const games=counts.get(team.id);row.append(el("span",team.name+" ("+team.id+") · "+(team.withdrawn||withdrawn?"Withdrawn":eligible?"Not withdrawn":"Not in final stage")+" · "+games.played+" played ("+games.voidPlayed+" void), "+games.forfeits+" forfeits, "+games.walkovers+" walkovers"),action);
     action.onclick=()=>{try{const next=structuredClone(t),cleared=stage?setStageWithdrawn(next,team.id,!withdrawn):setWithdrawn(next,team.id,!withdrawn);const before=resolve(t),after=resolve(next),changed=next.matches.filter(m=>before.get(m.id)?.state!==after.get(m.id)?.state||before.get(m.id)?.winner!==after.get(m.id)?.winner).map(m=>m.id);if(!confirm((withdrawn?"Restore ":"Withdraw ")+team.name+"? "+(changed.length?"Changed matches: "+changed.slice(0,24).join(", ")+(changed.length>24?" and "+(changed.length-24)+" more":"")+". ":"")+(cleared.length?"Affected dependent matches to clear: "+cleared.join(", ")+". ":"")+"Schedule must be revalidated. Undo is available."))return;applyTournament(next,withdrawn?"restore":"withdraw",[team.id]);msg(withdrawn?"Participant restored.":"Participant withdrawn.");err("");}catch(e){err(e.message)}};management.append(row);}
 }
 if(!stages.length&&!["round-robin","league-schedule","swiss-system","3-game-guarantee"].includes(t.mode)){
   const empty=el("div",undefined,"view-empty");empty.append(el("strong","Knockout tournament"),el("p","Progress is determined by advancement, not league points."));const button=el("button","View bracket");button.onclick=()=>setView("bracket");empty.append(button);host.append(empty,management,historyPanel);return;
 }
 for(const stage of stages.length?stages:[null]){
  const group=el("section",undefined,"standings-group"),rows=standings(t,stage||undefined).filter(r=>!stage||t.matches.some(m=>m.stage===stage&&(m.a===r.id||m.b===r.id)));
  const completed=t.matches.filter(m=>(!stage||m.stage===stage)&&st.get(m.id)?.state==="completed"&&(m.stage==="League"||m.stage==="Swiss"||m.stage==="Guaranteed round robin"||m.stage.startsWith("Group "))).length;
  const heading=el("div",undefined,"standings-heading");heading.append(el("h4",stage||"League table"),el("span",completed+" results recorded"));group.append(heading,el("p","Rank: points, then "+(tieBreakRules(t.mode,t.options.tieBreaks).join(" → ")||"no further criteria")+". Unresolved ties share rank.","ranking-summary"));
  const scroll=el("div",undefined,"data-scroll"),table=el("table",undefined,"standings-table"),thead=el("thead"),head=el("tr");scroll.tabIndex=0;scroll.setAttribute("role","region");scroll.setAttribute("aria-label",(stage||"League")+" standings table");
  for(const [text,title] of [["#","Rank"],["Team","Participant"],["Pts","Points"],["P","Played"],["W","Wins"],["D","Draws"],["L","Losses"],["GD","Score difference"],["TB","Tie-break values"]]){const th=el("th",text);th.scope="col";th.title=title;head.append(th)}thead.append(head);table.append(thead);
  const body=el("tbody");let rank=0,previous=null;rows.forEach((r,i)=>{rank=r.rank;const tr=el("tr");if(completed&&rank===1&&!r.withdrawn)tr.dataset.leader="true";const name=el("th",r.name+(r.withdrawn?" (Withdrawn)":""));name.scope="row";tr.append(el("td",r.withdrawn?"—":String(rank),"rank-cell"),name);tr.append(el("td",String(r.points),"points-cell"));for(const v of [r.played,r.wins,r.draws,r.losses,r.diff])tr.append(el("td",String(v)));tr.append(el("td",r.criteria.filter(c=>c.rule!=="points").map(c=>c.rule+": "+(c.value===null?"not comparable":c.rule==="against"?-c.value:c.value)).join(" · ")||"—"));body.append(tr)});table.append(body);scroll.append(table);group.append(scroll);host.append(group);
 }
 const rules=el("details",undefined,"standings-group ranking-help");rules.append(el("summary","How ranks and tie-breaks work"),el("p","Points are compared first. Head-to-head uses completed results within the tied subgroup only when all pairs have played equally often; otherwise skipped. Buchholz (Swiss only) uses current points of completed non-forfeit opponents, excluding byes and unfinished matches. Unresolved ties share rank."));
 host.append(rules,management,historyPanel);
}
function auroraInitials(name){const number=/^(?:Team|Player) (\d+)$/i.exec(name);if(number)return number[1];return Array.from(String(name).trim()).filter(x=>!/\s/u.test(x)).slice(0,2).join("").toUpperCase()||"–";}
function renderAuroraOverview(st,played,ready,champion){
 const host=$("aurora-overview");host.replaceChildren();
 const pool=["round-robin","league-schedule","swiss-system","group-stage","3-game-guarantee"].includes(t.mode);
 const head=el("div",undefined,"aurora-panel-title");head.append(el("span",pool?"▥":"✦"),el("strong",pool?"Standings snapshot":"Tournament overview"));host.append(head);
 if(champion){const winner=el("div",undefined,"aurora-champion"),icon=el("span","★","aurora-champion-mark"),copy=el("div",undefined,"aurora-champion-copy");icon.setAttribute("aria-hidden","true");copy.append(el("span","TOURNAMENT CHAMPION"),el("strong",label(t,champion)));winner.append(icon,copy);host.append(winner);}
 const note=el("p",pool?"Current ranks · based on recorded results":"Actual match status · local event","aurora-overview-note");host.append(note);
 if(pool){
  const stage=t.matches.find(m=>m.stage.startsWith("Group "))?.stage;
  const rows=standings(t,stage).filter(r=>!r.withdrawn).slice(0,4);
  if(stage)note.textContent=stage+" · current ranks";
  const table=el("table",undefined,"aurora-mini-table"),th=el("thead"),tr=el("tr");for(const name of ["#","Participant","W","Pts"])tr.append(el("th",name));th.append(tr);table.append(th);const tb=el("tbody");for(const r of rows){const row=el("tr");row.append(el("td",String(r.rank??"–")),el("td",r.name),el("td",String(r.wins)),el("td",String(r.points)));tb.append(row);}table.append(tb);host.append(table);
  const btn=el("button","View standings →","aurora-secondary");btn.type="button";btn.onclick=()=>setView("standings");host.append(btn);
 }else{
  const stats=el("div",undefined,"aurora-mini-stats");for(const [n,l] of [[played,"Completed"],[ready,"Ready"]]){const cell=el("div");cell.append(el("strong",String(n)),el("span",l));stats.append(cell);}host.append(stats);
  if(!champion){const completed=t.matches.filter(m=>st.get(m.id)?.state==="completed"),byId=new Map(completed.map(m=>[m.id,m])),ordered=[];for(const event of [...eventHistory].reverse()){if(event.kind==="generate")break;if(!["result","forfeit"].includes(event.kind))continue;const id=event.ids[0],match=byId.get(id);if(match){ordered.push(match);byId.delete(id);}if(ordered.length===3)break;}const recent=ordered.length?ordered:completed.slice(-3).reverse();host.append(el("h4",ordered.length?"Recent recorded results":recent.length?"Completed matches":"Awaiting first result"));for(const m of recent){const p=st.get(m.id),row=el("div",undefined,"aurora-recent");row.append(el("span",label(t,p.a)+" vs "+label(t,p.b)),el("strong",m.result?.sa!=null&&m.result?.sb!=null?m.result.sa+" : "+m.result.sb:"Final"));host.append(row);}if(!recent.length)host.append(el("p","Record a match to see the results here.","aurora-overview-note"));}
  const btn=el("button","View all matches →","aurora-secondary");btn.type="button";btn.onclick=()=>setView("matches");host.append(btn);
 }
}
function updateCommand(st,played,ready,champion){
 const next=t.matches.find(m=>st.get(m.id)?.state==="ready"),bar=$("match-command"),btn=$("score-next"),finished=!next&&canFinalize(t);
 bar.dataset.state=next?"ready":finished?(champion?"champion":"complete"):"waiting";
 const title=bar.querySelector(".aurora-panel-title strong");title.textContent=next?"Next match":finished?"Final results":"Tournament status";
 $("command-state").textContent=next?"NEXT MATCH":finished?(champion?"CHAMPION":"COMPLETE"):"TOURNAMENT STATUS";
 if(finished){$("command-match").textContent=champion?label(t,champion):"All required matches complete";$("command-detail").textContent=t.finalizedAt?"Results locked · review final results":"Tournament complete · review final results";}
 else if(next){const p=st.get(next.id);$("command-match").textContent=label(t,p.a)+" vs "+label(t,p.b);$("command-detail").textContent=next.id+" · "+roundTitle(next)+" · "+ready+" ready";}
 else{$("command-match").textContent="No matches ready";$("command-detail").textContent=t.mode==="swiss-system"?"Generate the next round when the current round is complete.":t.groups&&!t.groupLocked?"Advance groups when results are complete.":played+" matches completed";}
 const duel=$("aurora-duel");duel.replaceChildren();duel.hidden=!next;if(next){const p=st.get(next.id);for(const [i,id] of [p.a,p.b].entries()){if(i)duel.append(el("span","VS","aurora-vs"));const name=label(t,id),team=el("div",undefined,"aurora-team");team.append(el("span",auroraInitials(name),"aurora-avatar"),el("strong",name));duel.append(team);}}
 renderAuroraOverview(st,played,ready,champion);
 btn.disabled=!next;btn.hidden=finished;$("locate-next").disabled=btn.disabled;$("locate-next").onclick=()=>{if(next)locateMatch(next.id)};btn.onclick=()=>{if(!next)return;const current=resolve(t).get(next.id);if(current?.state!=="ready")return;if(view!=="bracket")setView("bracket");if(window.innerWidth<=700&&!mobileDiagram){roundKey=next.stage+"/"+next.round;renderRoundSheet(resolve(t))}openMatch(next.id)};
}
function sync(){pendingDraw=null;syncQuick();mode.value=t.mode;count.value=t.teams.length;cycles.value=t.options.cycles||1;$("best-of").value=t.options.bestOf||1;$("third-place").checked=t.options.thirdPlace===true;$("points-win").value=t.options.win;$("points-draw").value=t.options.draw;$("points-loss").value=t.options.loss;$("tie-rules").value=tieBreakRules(t.mode,t.options.tieBreaks).join(", ");$("rounds").value=t.options.rounds||3;$("groups").value=t.options.groups||2;$("group-assignment").value=t.options.groupAssignment?.join(", ")||"";names.value=t.teams.map(x=>x.name).join("\n");syncFields()}
function syncFields(){const m=mode.value;$("third-place-field").hidden=m!=="single-elimination";$("cycles-field").hidden=!["round-robin","league-schedule","group-stage"].includes(m);$("swiss-field").hidden=m!=="swiss-system";$("groups-field").hidden=m!=="group-stage";$("group-assignment-field").hidden=m!=="group-stage";$("points-field").hidden=!["round-robin","league-schedule","swiss-system","group-stage","3-game-guarantee"].includes(m)}
mode.value=root.dataset.mode;count.value=root.dataset.count;cycles.value=root.dataset.cycles;fill();generate(true);syncFields();mode.addEventListener("change",syncFields);
$("fill").onclick=()=>{try{fill();err("")}catch(e){err(e.message)}};
function openRosterTools(target){
 const source=target.value,initial=source.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
 let list=initial.slice(),undo=[],rows=null,readToken=0;
 const dialog=el("dialog",undefined,"roster-dialog"),title=el("h2","Roster and seed order"),note=el("p","Import CSV locally, choose a name column, or move participants into seed order. Changes are applied only when confirmed.");
 dialog.setAttribute("aria-label","Roster and seed order");const feedback=el("p");feedback.setAttribute("role","status");const errors=el("p");errors.setAttribute("role","alert");const file=el("input");file.type="file";file.accept=".csv,text/csv";file.setAttribute("aria-label","Import roster CSV");
 const csvPanel=el("div");csvPanel.hidden=true;const header=el("input");header.type="checkbox";header.checked=true;const headerLabel=el("label","First row is header ");headerLabel.append(header);const column=el("select");column.setAttribute("aria-label","Name column");const preview=el("div",undefined,"data-scroll");preview.tabIndex=0;preview.setAttribute("aria-label","CSV preview");const use=el("button","Use selected column");use.type="button";csvPanel.append(headerLabel,column,preview,use);
 const toolbar=el("div",undefined,"roster-tools-actions"),restore=el("button","Undo roster change"),number=el("button","Number names"),reset=el("button","Reset draft");for(const b of [restore,number,reset])b.type="button";toolbar.append(restore,number,reset);const entries=el("ol",undefined,"roster-order");
 const controls=el("div",undefined,"roster-tools-actions"),apply=el("button","Apply roster","primary"),cancel=el("button","Cancel");apply.type=cancel.type="button";controls.append(apply,cancel);dialog.append(title,note,file,csvPanel,feedback,errors,toolbar,entries,controls);document.body.append(dialog);
 function change(next){undo.push(list.slice());if(undo.length>30)undo.shift();list=next;renderList()}
 function renderList(){entries.replaceChildren();errors.textContent="";const duplicates=duplicateNames(list);feedback.textContent=list.length+" participants"+(duplicates.length?" · Repeated names at seeds "+duplicates.map(x=>x.join(", ")).join("; ")+" (distinct IDs)":"");restore.disabled=!undo.length;list.forEach((name,i)=>{const li=el("li"),label=el("span",name),up=el("button","↑"),down=el("button","↓");up.type=down.type="button";up.setAttribute("aria-label","Move seed "+(i+1)+" up");down.setAttribute("aria-label","Move seed "+(i+1)+" down");up.disabled=i===0;down.disabled=i===list.length-1;up.onclick=()=>{try{change(moveSeed(list,i,i-1));entries.children[i-1].querySelector("button").focus()}catch(e){errors.textContent=e.message}};down.onclick=()=>{try{change(moveSeed(list,i,i+1));entries.children[i+1].querySelectorAll("button")[1].focus()}catch(e){errors.textContent=e.message}};li.append(label,up,down);entries.append(li)});}
 function previewCSV(){preview.replaceChildren();const table=el("table"),head=el("tr");const columns=Math.max(...rows.map(x=>x.length));for(let i=0;i<columns;i++)head.append(el("th",(i===Number(column.value)?"✓ ":"")+"Column "+(i+1)));table.append(head);for(const record of rows.slice(0,6)){const row=el("tr");for(let i=0;i<columns;i++)row.append(el("td",record[i]??""));table.append(row)}preview.append(table);use.disabled=false;try{const selected=rosterColumn(rows,Number(column.value),header.checked);use.textContent="Use "+selected.length+" names";}catch(e){use.disabled=true;use.textContent="Use selected column";errors.textContent=e.message;return;}errors.textContent="";}
 file.onchange=async()=>{const token=++readToken;try{const f=file.files[0];if(!f)return;if(f.size>256000)throw Error("CSV exceeds 256 KB.");const parsed=parseRosterCSV(await f.text());if(token!==readToken||!dialog.open)return;rows=parsed;column.replaceChildren();for(let i=0;i<Math.max(...rows.map(r=>r.length));i++)column.append(new Option("Column "+(i+1)+" · "+(rows[0][i]||"(empty)").slice(0,40),String(i)));csvPanel.hidden=false;previewCSV();}catch(e){if(token===readToken){csvPanel.hidden=true;rows=null;errors.textContent=e.message;}}};
 header.onchange=column.onchange=previewCSV;use.onclick=()=>{try{change(rosterColumn(rows,Number(column.value),header.checked));csvPanel.hidden=true;}catch(e){errors.textContent=e.message}};
 restore.onclick=()=>{if(undo.length){list=undo.pop();renderList()}};reset.onclick=()=>change(initial.slice());number.onclick=()=>{try{change(validateRoster(list).map((n,i)=>String(i+1)+". "+n));}catch(e){errors.textContent=e.message}};
 apply.onclick=()=>{try{requireEditable();const next=validateRoster(list);if(duplicateNames(next).length&&!confirm("Repeated names remain separate participants. Apply anyway?"))return;pendingDraw=null;target.value=next.join("\n");target.dispatchEvent(new Event("input",{bubbles:true}));if(target===names)count.value=next.length;dialog.close();}catch(e){errors.textContent=e.message}};
 cancel.onclick=()=>dialog.close();dialog.addEventListener("close",()=>{readToken++;dialog.remove();target.focus()},{once:true});renderList();dialog.showModal();
}
for(const [id,anchor] of [["wizard-names","wizard-fill"],["names","shuffle"]]){const button=el("button","CSV / seed order");button.type="button";button.id=id+"-tools";button.onclick=()=>openRosterTools($(id));$(anchor)?.after(button);}

function randomSeed(){return crypto.getRandomValues(new Uint32Array(1))[0]}
$("shuffle").onclick=()=>{try{const roster=names.value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean),entered=prompt("Enter an unsigned 32-bit draw seed (0–4294967295). Use the same original roster order and seed to reproduce.",String(randomSeed()));if(entered===null)return;const result=drawRoster(roster,parseDrawSeed(entered));pendingDraw=result.draw;names.value=result.names.join("\n");msg("Draw seed "+result.draw.seed+" · "+result.draw.version+". Generate to apply; editing the roster clears draw provenance.")}catch(e){err(e.message)}};
names.addEventListener("input",()=>{pendingDraw=null});
$("generate").onclick=()=>{if(generate(false,true)){$("setup-dialog").close();setView("bracket");if(window.innerWidth>700)fitCanvas();else setMobileDiagram(false)}};$("undo").onclick=()=>{if(t?.finalizedAt||archiveBusy||!undo.length)return;redo.push(t);restoreHistoryTournament(undo.pop(),"undo")};$("redo").onclick=()=>{if(t?.finalizedAt||archiveBusy||!redo.length)return;undo.push(t);restoreHistoryTournament(redo.pop(),"redo")};
function setView(next){const prior=view;$("view-options").open=false;if($("score-dialog").open)$("score-dialog").close();view=next;document.querySelectorAll("[data-view]").forEach(x=>x.setAttribute("aria-pressed",String(x.dataset.view===view)));render();if(prior!==next&&root.classList.contains("editor-open"))enterUI(next==="bracket"?($("round-sheet").getClientRects().length?$("round-sheet"):$("canvas")):$(next==="matches"?"match-list":next),"view",1,190)}
document.querySelectorAll("[data-view]").forEach(b=>b.onclick=()=>{selectedMatch=null;setView(b.dataset.view)});
let scoreReturn=null,arenaScoreModel=null,arenaScoreSaving=false;
const arenaScoreHome=document.createComment("Score editor origin");
$("score-dialog").before(arenaScoreHome);
const arenaDesktop=matchMedia("(min-width:1051px)");
function arenaMarkSelection(id){for(const n of document.querySelectorAll("#canvas [data-node-id],#round-sheet [data-node-id]")){if(id&&n.dataset.nodeId===id)n.setAttribute("data-arena-selected","true");else n.removeAttribute("data-arena-selected")}}

function arenaCloseInline(){const d=$("score-dialog");if(d.open&&d.classList.contains("arena-inline")){scoreReturn=null;d.close();}}
arenaDesktop.addEventListener("change",arenaCloseInline);

function openMatch(id){if(t?.finalizedAt){msg("Results locked. Reopen tournament to edit.");return;}$("view-options").open=false;const dialog=$("score-dialog");
 if(!id)return;const resolveState=resolve(t),m=t.matches.find(x=>x.id===id),p=resolveState.get(id);if(!m||!p||!["ready","completed"].includes(p.state))return;
 if(!dialog.open)scoreReturn={element:document.activeElement,id};arenaScoreModel=t;selectedMatch=id;arenaMarkSelection(id);err("");$("score-context").textContent=m.id+" / "+m.stage+" "+m.round;$("score-title").textContent=m.result?"Update result":"Record result";
 const content=$("score-content");content.replaceChildren();const form=el("form",undefined,"score-form");const scores=[];
 for(const [i,team] of [p.a,p.b].entries()){const field=el("label",undefined,"score-field"),name=el("span",label(t,team)),input=el("input");input.type="number";input.inputMode="decimal";input.min="0";input.step="any";input.required=true;input.setAttribute("aria-label","Score "+label(t,team));input.value=(i?m.result?.sb:m.result?.sa)??"";field.append(name,input);form.append(field);scores.push(input)}
 const commit=(winner,continueScoring=false,forfeit=false)=>{
  try{
   if(winner===undefined&&scores.some(input=>input.value===""))throw Error("Enter both scores.");
   if(arenaScoreModel!==t)throw Error("Tournament changed. Reopen the match before saving.");
   let saved;arenaScoreSaving=true;try{saved=saveResult(id,Number(scores[0].value),Number(scores[1].value),winner,forfeit)}finally{arenaScoreSaving=false}if(!saved)return;
   if(continueScoring){
    const state=resolve(t),next=t.matches.find(match=>state.get(match.id).state==="ready");
    if(next){
     if(window.innerWidth<=700&&!mobileDiagram&&view==="bracket"){
      roundKey=next.stage+"/"+next.round;
      renderRoundSheet(state);
     }
     openMatch(next.id);
     return;
    }
   }
   dialog.close();
  }catch(e){err(e.message)}
 };
 form.onsubmit=event=>{event.preventDefault();commit(undefined,event.submitter?.value==="next")};
 const actions=el("div",undefined,"score-actions"),submit=el("button","Save result","primary");
 submit.type="submit";
 actions.append(submit);
 if(t.matches.some(match=>match.id!==id&&["ready","pending","conditional"].includes(resolveState.get(match.id).state))){
  const next=el("button","Save & next");
  next.type="submit";
  next.value="next";
  actions.append(next);
 }
 form.append(actions);
 const other=el("details"),summary=el("summary","Decide winner without score");
 other.append(summary);
 for(const team of [p.a,p.b]){
  const button=el("button",label(t,team)+" wins");
  button.type="button";
  button.onclick=()=>commit(team);
  other.append(button);
 }
 form.append(other);
  const forfeits=el("details");forfeits.append(el("summary","Record a match forfeit"));
  for(const team of [p.a,p.b]){const button=el("button",label(t,team)+" forfeits");button.type="button";button.onclick=()=>{if(confirm("Record a forfeit by "+label(t,team)+"? This affects this match only."))commit(team===p.a?p.b:p.a,false,true)};forfeits.append(button);}
  form.append(forfeits);
  content.append(form);
 const timing=sessionFor(t,id);
 if(timing||p.state==="ready"){
  const field=el("div",undefined,"actual-match-timing"),status=el("p",timing?(timing.finishedAt?"Actual start: ":"In progress · Started: ")+new Date(timing.startedAt).toLocaleString()+(timing.finishedAt?" · Finished: "+new Date(timing.finishedAt).toLocaleString():""):"Actual start not recorded.");
  status.setAttribute("role","status");field.append(status);
  if(p.state==="ready"){const action=el("button",timing?"Clear actual start":"Start match");action.type="button";action.id="actual-match-start";action.onclick=()=>{try{if(arenaScoreModel!==t)throw Error("Tournament changed. Reopen the match.");if(timing&&!confirm("Clear the recorded actual start time?"))return;arenaScoreSaving=true;try{change(c=>timing?resetMatchStart(c,id):startMatch(c,id),timing?"reset-start":"start-match",[id]);}finally{arenaScoreSaving=false}openMatch(id);msg(timing?"Actual start cleared.":"Match started on this device.");}catch(e){err(e.message)}};field.append(action);}
  field.append(el("p","Actual times are recorded locally from this device, separate from planned schedule times."));content.append(field);
 }
 if(!dialog.open){if(arenaDesktop.matches&&view==="bracket"&&!document.body.classList.contains("presentation")){document.querySelector(".aurora-inspector").insertBefore(dialog,$("aurora-overview"));dialog.classList.add("arena-inline");dialog.show()}else{arenaScoreHome.after(dialog);dialog.classList.remove("arena-inline");dialog.showModal()}}
 scores[0].focus();
}
$("close-score").onclick=()=>$("score-dialog").close();$("score-dialog").addEventListener("close",()=>{const dialog=$("score-dialog");if(dialog.open)return;dialog.classList.remove("inspector-open","arena-inline");arenaScoreHome.after(dialog);arenaScoreModel=null;arenaMarkSelection(null);const previous=scoreReturn;scoreReturn=null;if(!previous)return;if(previous.element?.isConnected&&previous.element.getClientRects().length){previous.element.focus({preventScroll:true});return}const candidates=[...document.querySelectorAll("#canvas [data-match],#round-sheet [data-sheet-match]")];const match=candidates.find(n=>(n.dataset.match||n.dataset.sheetMatch)===previous.id&&n.getClientRects().length&&!n.disabled);const fallback=$("score-next").hidden?$("command-match"):$("score-next");if(fallback.id==="command-match")fallback.tabIndex=-1;(match||fallback).focus({preventScroll:true})});document.addEventListener("keydown",e=>{if(e.key==="Escape"&&$("score-dialog").open)$("score-dialog").close()});

$("canvas").addEventListener("click",e=>openMatch(e.target.closest("[data-match]")?.dataset.match));
$("canvas").addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){const node=e.target.closest("[data-match]");if(node){e.preventDefault();openMatch(node.dataset.match)}}});
function fitCanvas(){if(view!=="bracket")setView("bracket");if(useRoundBoard())return;if(window.innerWidth<=700)setMobileDiagram(true);const svg=$("canvas").querySelector("svg");if(svg){setBoardZoom(Math.max(.25,Math.min(arenaDesktop.matches?1.12:1,($("canvas").clientWidth-24)/Number(svg.getAttribute("width")))));$("canvas").scrollTo(0,0)}}
$("fit-canvas").onclick=()=>{fitCanvas();$("view-options").open=false};
document.addEventListener("pointerdown",e=>{const menu=$("view-options");if(menu.open&&!menu.contains(e.target))menu.open=false});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&$("view-options").open){$("view-options").open=false;$("view-options").querySelector("summary").focus()}});

$("toggle-settings").onclick=()=>{err("");$("setup-dialog").showModal();$("toggle-settings").setAttribute("aria-expanded","true")};
$("close-setup").onclick=()=>$("setup-dialog").close();
function setMobileDiagram(on){mobileDiagram=on;document.body.classList.toggle("mobile-diagram",on);$("mobile-round-mode").setAttribute("aria-pressed",String(!on));$("mobile-diagram-mode").setAttribute("aria-pressed",String(on))}
$("mobile-round-mode").onclick=()=>setMobileDiagram(false);$("mobile-diagram-mode").onclick=()=>setMobileDiagram(true);
function roundTitle(m){if(m.stage==="Third place")return "Third place";if(t.mode==="single-elimination"&&m.stage==="Winners"){const last=Math.max(...t.matches.map(q=>q.round));return last===m.round?"Final":last===m.round+1?"Semifinals":last===m.round+2?"Quarterfinals":"Round "+m.round}return m.stage+" · Round "+m.round}
function renderRoundSheet(st){
 const host=$("round-sheet"),groups=new Map();for(const m of t.matches){const k=m.stage+"/"+m.round;if(!groups.has(k))groups.set(k,[]);groups.get(k).push(m)}
 if(!groups.has(roundKey))roundKey=groups.keys().next().value||"";
 const oldScroll=host.querySelector(".sheet-tabs")?.scrollLeft||0;host.replaceChildren();const keys=[...groups.keys()],index=keys.indexOf(roundKey);
 function chooseRound(k,focus){if(!groups.has(k)||k===roundKey)return;const direction=keys.indexOf(k)>index?1:-1;roundKey=k;renderRoundSheet(st);for(const child of host.querySelectorAll(".sheet-heading,.sheet-match"))enterUI(child,"round",direction,190);if(focus==="tab")host.querySelector('.sheet-tabs [aria-pressed="true"]')?.focus();else if(focus)host.querySelector("#"+focus)?.focus({preventScroll:true});}
 if(keys.length>8){const controls=el("div",undefined,"sheet-round-controls"),prev=el("button","‹ Previous"),next=el("button","Next ›"),field=el("label","Jump to round"),jump=el("select"),summary=el("span",(index+1)+" of "+keys.length+" rounds");
 prev.id="sheet-prev-round";next.id="sheet-next-round";jump.id="sheet-jump-round";prev.type=next.type="button";prev.disabled=index<=0;next.disabled=index>=keys.length-1;summary.className="sheet-round-position";summary.setAttribute("aria-live","polite");
 for(const k of keys)jump.add(new Option(roundTitle(groups.get(k)[0]),k));jump.value=roundKey;field.append(jump);
 prev.onclick=()=>chooseRound(keys[index-1],index===1?"sheet-jump-round":prev.id);next.onclick=()=>chooseRound(keys[index+1],index===keys.length-2?"sheet-jump-round":next.id);jump.onchange=()=>chooseRound(jump.value,jump.id);
 controls.append(prev,field,next,summary);host.append(controls);}
 const tabs=el("div",undefined,"sheet-tabs");tabs.setAttribute("aria-label","Select round");
 for(const [k,ms] of groups){const b=el("button",roundTitle(ms[0]));b.type="button";b.setAttribute("aria-pressed",String(k===roundKey));b.onclick=()=>chooseRound(k,"tab");tabs.append(b)}
 host.append(tabs);tabs.scrollLeft=oldScroll;const activeTab=tabs.querySelector('[aria-pressed="true"]');if(activeTab&&tabs.clientWidth){const a=activeTab.getBoundingClientRect(),b=tabs.getBoundingClientRect();if(a.left<b.left)tabs.scrollLeft+=a.left-b.left;else if(a.right>b.right)tabs.scrollLeft+=a.right-b.right;}const rows=groups.get(roundKey)||[],head=el("div",undefined,"sheet-heading");const done=rows.filter(m=>st.get(m.id)?.state==="completed").length,playable=rows.filter(m=>!["bye","not needed","canceled","conditional","walkover","void"].includes(st.get(m.id)?.state)).length,detail=el("div",undefined,"sheet-round-detail");detail.append(el("span",done+" / "+playable+" completed"));const progress=el("progress");progress.max=Math.max(1,playable);progress.value=done;progress.setAttribute("aria-label","Round completion");detail.append(progress);head.append(el("span","MATCH SHEET"),el("h3",rows.length?roundTitle(rows[0]):"No matches"),detail);host.append(head);
 for(const m of rows){const p=st.get(m.id),row=el("article",undefined,"sheet-match"),meta=el("div",undefined,"sheet-meta");meta.append(el("span",m.id),el("span",m.result?.kind==="walkover"?"FORFEIT":p.state.toUpperCase(),"sheet-state"));row.dataset.nodeId=m.id;row.dataset.state=p.state;row.append(meta);if(p.state==="bye"){const advancing=el("div",undefined,"bye-result");advancing.append(el("strong",p.winner?label(t,p.winner):"Unassigned"),el("span",p.winner?"Advances automatically":"No opponent"));row.append(advancing);host.append(row);continue}const duel=el("div",undefined,"sheet-duel");for(const [i,id] of [p.a,p.b].entries()){const ref=i?m.b:m.a;const name=id===undefined&&ref&&typeof ref==="object"?(ref.out==="loser"?"Loser ":"Winner ")+ref.id:label(t,id);const cell=el("div",undefined,"sheet-team");cell.append(el("strong",name),el("span",m.result?(i?m.result.sb:m.result.sa)??"—":"—","sheet-score"));if(["completed","walkover"].includes(p.state)&&p.winner===id&&id)cell.classList.add("sheet-winner");duel.append(cell);if(!i)duel.append(el("small","VS"))}row.append(duel);const b=el("button",p.state==="completed"?"Edit result":p.state==="ready"?"Enter score":p.state==="walkover"?"Advanced by withdrawal":p.state==="canceled"?"Canceled":"Not ready");b.type="button";b.dataset.sheetMatch=m.id;b.disabled=!["ready","completed"].includes(p.state);b.onclick=()=>openMatch(m.id);row.append(b);host.append(row)}
}
function diagramOffset(canvas,svg){const a=canvas.getBoundingClientRect(),b=svg.getBoundingClientRect();return {x:b.left-a.left+canvas.scrollLeft-canvas.clientLeft,y:b.top-a.top+canvas.scrollTop-canvas.clientTop}}
function locateMatch(id){
 if(view!=="bracket")setView("bracket");if(useRoundBoard()){const match=t.matches.find(m=>m.id===id);if(!match)return;roundKey=match.stage+"/"+match.round;renderRoundSheet(resolve(t));const row=[...$("round-sheet").querySelectorAll("[data-node-id]")].find(n=>n.dataset.nodeId===id);if(row){row.scrollIntoView({block:"nearest",behavior:"auto"});const button=row.querySelector("button:not(:disabled)");if(button)button.focus({preventScroll:true});else{row.tabIndex=-1;row.focus({preventScroll:true});}}return;}if(window.innerWidth<=700)setMobileDiagram(true);
 const canvas=$("canvas");let node=[...canvas.querySelectorAll("[data-node-id]")].find(g=>g.dataset.nodeId===id);
 if(!node)return;
 if(zoom<.75){setBoardZoom(.85);node=[...canvas.querySelectorAll("[data-node-id]")].find(g=>g.dataset.nodeId===id)}
 if(!node)return;
 const a=canvas.getBoundingClientRect(),b=node.getBoundingClientRect();
 canvas.scrollTo({left:Math.max(0,canvas.scrollLeft+b.left-a.left+b.width/2-canvas.clientWidth/2),top:Math.max(0,canvas.scrollTop+b.top-a.top+b.height/2-canvas.clientHeight/2),behavior:reducedMotion.matches?"auto":"smooth"});
 highlightBoardMatch(id);if(!node.hasAttribute("tabindex"))node.setAttribute("tabindex","-1");const r=node.querySelector("rect");const color=canvasTheme==="dark"?P.darkReady:P.accent;animateUI(r,[{stroke:color,strokeWidth:"4px"},{stroke:color,strokeWidth:"2px"}],620,"locate");node.focus?.({preventScroll:true});
}
function highlightBoardMatch(id){
 const svg=$("canvas").querySelector("svg");if(!svg)return;
 for(const n of svg.querySelectorAll("[data-board-highlight]"))n.removeAttribute("data-board-highlight");
 if(!id)return;
 for(const n of svg.querySelectorAll("[data-node-id]"))if(n.dataset.nodeId===id)n.setAttribute("data-board-highlight","match");
 for(const e of svg.querySelectorAll("[data-edge-from]"))if(e.dataset.edgeFrom===id||e.dataset.edgeTo===id)e.setAttribute("data-board-highlight","edge");
}
$("canvas").addEventListener("focusin",e=>highlightBoardMatch(e.target.closest?.("[data-node-id]")?.dataset.nodeId));
$("canvas").addEventListener("focusout",e=>{if(!e.relatedTarget||!$("canvas").contains(e.relatedTarget))highlightBoardMatch(null)});
const boardFind=$("board-find-dialog"),boardQuery=$("board-find-input");let boardFindReturn=null;
function renderBoardSearch(){
 const query=boardQuery.value.trim().toLowerCase(),st=resolve(t),results=$("board-find-results");results.replaceChildren();
 const matches=query?t.matches.filter(m=>{const p=st.get(m.id);return [m.id,label(t,p.a),label(t,p.b)].some(v=>v.toLowerCase().includes(query))}):t.matches.filter(m=>st.get(m.id)?.state==="ready");
 $("board-find-status").textContent=matches.length?(matches.length>24?"Showing first 24 of "+matches.length:matches.length+" matches")+(query?"":" ready to score"):"No matching matches. Try a participant name or match ID.";
 for(const m of matches.slice(0,24)){const p=st.get(m.id),button=el("button",undefined,"board-search-result");button.type="button";button.append(el("strong",m.id+" · "+label(t,p.a)+" vs "+label(t,p.b)),el("span",roundTitle(m)+" · "+p.state));button.onclick=()=>{boardFindReturn=null;boardFind.close();locateMatch(m.id)};results.append(button)}
}
function openBoardSearch(){boardFindReturn=document.activeElement;$("view-options").open=false;boardQuery.value="";renderBoardSearch();boardFind.showModal();boardQuery.focus()}
$("board-find").onclick=$("board-find-tools").onclick=openBoardSearch;
boardQuery.oninput=renderBoardSearch;
$("board-find-close").onclick=()=>boardFind.close();
boardFind.addEventListener("close",()=>{if(boardFindReturn?.getClientRects().length)boardFindReturn.focus({preventScroll:true});else if(boardFindReturn)$("board-find").focus({preventScroll:true});boardFindReturn=null});
function renderRoundNav(svg){
 const nav=$("round-nav"),select=$("jump-round"),prior=select.value;nav.replaceChildren();select.replaceChildren(new Option("Choose a round",""));
 const headings=[...svg.querySelectorAll("[data-round-x]")],targets=[];
 const jump=target=>{if(!target)return;const canvas=$("canvas"),o=diagramOffset(canvas,svg);canvas.scrollTo({left:Math.max(0,o.x+target.x*zoom-12),top:Math.max(0,o.y+target.y*zoom-10),behavior:reducedMotion.matches?"auto":"smooth"})};
 if(headings.length>=2){nav.append(el("span","Round","round-label"));for(const [i,h] of headings.entries()){const duplicates=headings.filter(x=>x.textContent===h.textContent),side=duplicates.length>1?(duplicates.indexOf(h)===0?" · L":" · R"):"",title=h.textContent+side,target={x:Number(h.dataset.roundX),y:Number(h.dataset.roundY)};targets.push(target);select.add(new Option(title,String(i)));const b=el("button",title);b.type="button";b.onclick=()=>{select.value=String(i);jump(target);$("view-options").open=false};nav.append(b)}}
 select.disabled=!targets.length;if(prior!==""&&Number(prior)<targets.length)select.value=prior;
 select.onchange=()=>{if(select.value!=="")jump(targets[Number(select.value)])};
}
$("board-fit").onclick=()=>{fitCanvas();$("jump-round").value=""};
function setBoardZoom(value){
 const canvas=$("canvas"),svg=canvas.querySelector("svg"),old=zoom;if(!svg)return;
 const offset=diagramOffset(canvas,svg),x=(canvas.scrollLeft+canvas.clientWidth/2-offset.x)/old,y=(canvas.scrollTop+canvas.clientHeight/2-offset.y)/old;
 zoom=Math.min(2,Math.max(.25,Math.round(value*100)/100));if(zoom===old)return;
 // Zoom changes geometry only: keep SVG, focus, match state, and scroll position intact.
 svg.style.width=(Number(svg.getAttribute("width"))*zoom)+"px";svg.style.height="auto";
 $("zoom-label").textContent=$("board-zoom-value").textContent=Math.round(zoom*100)+"%";
 const o=diagramOffset(canvas,svg);canvas.scrollTo({left:Math.max(0,o.x+x*zoom-canvas.clientWidth/2),top:Math.max(0,o.y+y*zoom-canvas.clientHeight/2),behavior:"auto"});
}
function zoomBoard(delta){setBoardZoom(zoom+delta)}
$("board-actual").onclick=()=>setBoardZoom(1);
$("board-zoom-out").onclick=()=>zoomBoard(-.15);$("board-zoom-in").onclick=()=>zoomBoard(.15);

document.querySelectorAll("[data-size]").forEach(b=>b.onclick=()=>{$("quick-count").value=b.dataset.size;$("quick-count").focus()});
$("top-print").onclick=()=>$("print").click();$("stage-next").onclick=()=>$("next-round").click();$("stage-advance").onclick=()=>$("advance-groups").click();
$("top-download").onclick=()=>$("png").click();
$("quick-generate").onclick=()=>{
 const n=Number($("quick-count").value),nextMode=$("quick-mode").value;
 if(!Number.isInteger(n)||n<2||n>64){err("Choose 2–64 teams.");return}
 if(nextMode==="3-game-guarantee"&&n<4){err("Choose at least four teams for this format.");return}
 const current=t.teams.map(x=>x.name);
 if(n<current.length&&current.slice(n).some((s,i)=>s!=="Team "+(n+i+1))&&!confirm("Remove "+(current.length-n)+" participant names?"))return;
 const old={mode:mode.value,count:count.value,names:names.value,cycles:cycles.value};
 mode.value=nextMode;count.value=n;names.value=Array.from({length:n},(_,i)=>current[i]??"Team "+(i+1)).join("\n");
 if(nextMode!==t.mode)cycles.value="1";syncFields();
 if(generate(false,true)){$("editor-reconfigure").open=false;setView("bracket");if(window.innerWidth>700)fitCanvas();else setMobileDiagram(false)}else{mode.value=old.mode;count.value=old.count;names.value=old.names;cycles.value=old.cycles;syncFields()}
};

$("setup-dialog").addEventListener("close",()=>$("toggle-settings").setAttribute("aria-expanded","false"));
function setAppearance(light){studioTheme.setAttribute("aria-pressed",String(!light));studioTheme.title=light?"Use dark mode":"Use light mode";document.documentElement.dataset.uiTheme=light?"light":"dark";$("ui-theme").textContent=light?"Dark appearance":"Light appearance";$("ui-theme").setAttribute("aria-pressed",String(!light));try{localStorage.setItem(appearanceKey,light?"light":"dark")}catch{}}
const appearanceKey="bracketlab-studio-theme";
let storedLight=true;try{storedLight=localStorage.getItem(appearanceKey)!=="dark"}catch{}
const studioTheme=$("studio-theme");
studioTheme.hidden=false;
setAppearance(storedLight);
studioTheme.onclick=()=>{$("ui-theme").click();if(!root.classList.contains("editor-open")){showPlan.redraw?.()}};
$("ui-theme").onclick=()=>{setAppearance(document.documentElement.dataset.uiTheme!=="light");$("view-options").open=false};
$("theme-toggle").onclick=()=>{canvasTheme=canvasTheme==="dark"?"light":"dark";$("theme-toggle").textContent=canvasTheme==="dark"?"Light canvas":"Dark canvas";$("theme-toggle").setAttribute("aria-pressed",String(canvasTheme==="dark"));$("canvas").dataset.theme=canvasTheme;render();$("view-options").open=false};
count.addEventListener("change",()=>{const lines=names.value.split(/\r?\n/).filter(s=>s.trim());if(lines.every((s,i)=>s==="Team "+(i+1)))try{fill()}catch(e){err(e.message)}});
requestAnimationFrame(()=>{if(window.innerWidth>=1000)fitCanvas()});


$("search").oninput=$("match-filter").onchange=()=>{matchPage=0;renderMatches()};
$("match-prev").onclick=()=>{matchPage--;renderMatches()};
$("match-next").onclick=()=>{matchPage++;renderMatches()};
$("zoom-out").onclick=()=>{if(view!=="bracket")setView("bracket");zoomBoard(-.15)};$("zoom-in").onclick=()=>{if(view!=="bracket")setView("bracket");zoomBoard(.15)};
$("advance-groups").onclick=()=>{try{const q=t.mode==="3-game-guarantee"?1:Number(prompt("Qualifiers per group", "2"));if(!q)return;const orders={};for(let i=0;i<t.groups.length;i++){const rows=standings(t,"Group "+(i+1)).filter(x=>t.groups[i].includes(x.id)&&!x.withdrawn);for(let j=0;j<rows.length;){let k=j+1;while(k<rows.length&&rows[j].rank===rows[k].rank)k++;if(k-j>1){const tied=rows.slice(j,k),ids=tied.map(x=>x.id);const answer=prompt("Resolve tied teams using your event's tie-break rule. Enter IDs in rank order: "+tied.map(x=>x.id+" "+x.name).join(", "),ids.join(","));if(answer===null)return;orders[ids.slice().sort().join("|")]=answer.split(",").map(x=>x.trim())}j=k}}let format="single-elimination",avoid=true;if(t.mode!=="3-game-guarantee"){const choice=prompt("Playoff format: enter 1 for single elimination, or 2 for strict double elimination.","1");if(choice===null)return;if(!["1","2"].includes(choice.trim()))throw Error("Select 1 or 2.");format=choice.trim()==="2"?"double-elimination":"single-elimination";}
 let candidate=structuredClone(t);try{advanceGroups(candidate,q,format,orders,{avoidSameGroup:true});}catch(e){if(!e.message.startsWith("Cannot avoid all first-round"))throw e;if(!confirm(e.message+" Proceed with standard seed order?"))return;avoid=false;candidate=structuredClone(t);advanceGroups(candidate,q,format,orders,{avoidSameGroup:false});}
 const stage=candidate.matches.filter(m=>!m.stage.startsWith("Group ")),seedList=candidate.playoffSeedOrder?.map((id,i)=>(i+1)+". "+label(candidate,id)+" ("+id+", Group "+(candidate.groups.findIndex(g=>g.includes(id))+1)+")").join("\n")||"Placement matches by group rank";
 const first=stage.filter(m=>m.round===1&&typeof m.a==="string"&&typeof m.b==="string"),same=first.filter(m=>candidate.groups.some(g=>g.includes(m.a)&&g.includes(m.b)));
 const report="Confirm "+format+" playoff / placement:\n"+seedList+"\n\nFirst-round pairs:\n"+first.map(m=>label(candidate,m.a)+" vs "+label(candidate,m.b)).join("\n")+"\n\nSame-group first-round matches: "+same.length+". Advance and lock group standings?";
 if(!confirm(report))return;applyTournament(candidate,"advance");msg("Next stage generated; group standings locked.")}catch(e){err(e.message)}};
$("presentation").onclick=()=>{const on=document.body.classList.toggle("presentation");$("presentation").setAttribute("aria-pressed",String(on));if(on){setView("bracket");$("view-options").open=false}};
$("blank-svg").onclick=()=>{try{const file=imageExport(true);download(file.svg,file.file+".svg","image/svg+xml")}catch(e){err(e.message)}};
$("next-round").onclick=()=>{try{change(nextSwiss,"pair");msg("Swiss round generated.")}catch(e){err(e.message)}};
function currentCalendar(){return parseCalendar($("event-windows").value,$("event-zone").value)}
$("weekly-apply").onclick=()=>{const feedback=$("weekly-feedback");try{requireEditable();if(locks.length)throw Error("Unlock existing matches before replacing calendar windows.");const text=weeklyWindows($("weekly-first").value,$("weekly-start").value,$("weekly-end").value,Number($("weekly-count").value),$("event-zone").value);if($("event-windows").value.trim()&&$("event-windows").value!==text&&!confirm("Replace current calendar windows? The schedule must be replanned."))return;$("event-windows").value=text;$("event-windows").dispatchEvent(new Event("change"));feedback.textContent=Number($("weekly-count").value)+" weekly windows added. Review or edit the dates, then plan the schedule.";err("");}catch(e){feedback.textContent=e.message;}};

function scheduleSettings(){const calendar=currentCalendar(),anchor=calendarKey(calendar);if(locks.some(l=>(l.calendarKey||"relative")!==anchor))throw Error("Event date or time zone changed. Unlock existing matches before replanning.");const blackouts=$("blackouts").value.split(/\r?\n/).filter(s=>s.trim()).map(s=>{const a=s.split(",").map(x=>Number(x.trim()));if(a.length!==3)throw Error("Use court,start,end for each blackout.");return {court:a[0],start:a[1],end:a[2]}});const rows=(id,convert)=>$(id).value.split(/\r?\n/).filter(s=>s.trim()).map(s=>{const p=s.split(",").map(x=>x.trim());if(p.length!==3||p.some(x=>!x))throw Error("Use three comma-separated values per line in "+id+".");return convert(p)});
 const unavailable=rows("participant-unavailable",p=>({team:p[0],start:Number(p[1]),end:Number(p[2])})),travel=rows("court-travel",p=>({from:Number(p[0]),to:Number(p[1]),minutes:Number(p[2])}));
 return {referees:Number($("referees").value),limit:calendar?.limit??Number($("schedule-limit").value),windows:calendar?.windows,blackouts,unavailable,travel,locks}}
function checkSchedule(rows){return validateSchedule(t,rows,Number($("courts").value),Number($("duration").value),Number($("rest").value),scheduleSettings())}
function moveScheduledMatch(id){try{requireEditable();
 if(!lastSchedule||locks.some(l=>l.id===id))throw Error("Unlock this match before editing.");
 const row=slots.find(s=>s.id===id);if(!row)throw Error("Unknown scheduled match.");
 const answer=prompt("Edit "+id+": court,start minute,referee. Use minutes from event opening; 0 means no referee.",[row.court,row.start,row.referee||0].join(","));if(answer===null)return;
 const p=answer.split(",").map(x=>x.trim());if(p.length!==3||p.some(x=>!x))throw Error("Enter court,start minute,referee.");
 const [court,start,referee]=p.map(Number),candidate=slots.map(s=>s.id===id?{...s,court,start,end:start+Number($("duration").value),referee}:s);
 checkSchedule(candidate);stopSchedule();slots=candidate.sort((a,b)=>a.start-b.start||a.court-b.court);lastSchedule={...lastSchedule,slots};showSchedule(lastSchedule);logEvent("move",null,null,[id]);err("");markDirty();msg("Schedule updated.");
 }catch(e){err(e.message);$("schedule-feedback").textContent=e.message;}}

function filteredSlots(result,filter=scheduleFilter){const by=new Map(t.matches.map(m=>[m.id,m]));return result.slots.filter(s=>{const m=by.get(s.id);return (!filter.team||[s.a,s.b].includes(filter.team))&&(!filter.court||String(s.court)===filter.court)&&(!filter.round||m&&m.stage+" / "+m.round===filter.round)}).sort((a,b)=>a.start-b.start||a.court-b.court||a.id.localeCompare(b.id,undefined,{numeric:true}));}
function scheduleFilterLabel(blank=false){return [scheduleFilter.team?(blank?scheduleFilter.team:label(t,scheduleFilter.team)):"All participants",scheduleFilter.court?"Court "+scheduleFilter.court:"All courts",scheduleFilter.round||"All rounds"].join(" · ")}
function addScheduleReview(div,result){
 const panel=el("details",undefined,"schedule-quality");panel.id="schedule-review";panel.append(el("summary","Schedule validation & fixture balance"),el("p","Review all placed matches, not just the visible filter. A valid partial schedule does not mean every match is placed."));
 const run=el("button","Check schedule constraints");run.type="button";run.id="schedule-check";const feedback=el("p");feedback.id="schedule-check-status";feedback.setAttribute("role","status");const findings=el("ul",undefined,"schedule-quality-list");const save=el("button","Download validation report (JSON)");save.type="button";save.id="schedule-review-download";save.disabled=true;save.title="Includes participant names for league balance. Review before sharing.";
 const getReport=()=>scheduleReview(t,result.slots,Number($("courts").value),Number($("duration").value),Number($("rest").value),scheduleSettings());
 run.onclick=()=>{try{const r=getReport();feedback.textContent=(r.validPlacedSlots?"Placed matches pass the configured constraints.":"Validation failed: "+r.error)+" "+r.scheduled+" placed / "+r.eligible+" currently eligible; "+r.omitted.length+" eligible not placed; "+r.unresolved.length+" unresolved or conditional.";findings.replaceChildren(...r.checks.map(x=>el("li",x)),...r.limitations.map(x=>el("li",x)));save.disabled=false;}catch(e){feedback.textContent=e.message;save.disabled=true;}};
 save.onclick=()=>{try{const r=getReport();download(JSON.stringify(r,null,2),"schedule-validation.json","application/json");}catch(e){feedback.textContent=e.message;}};
 panel.append(run,feedback,findings,save);
 const balance=fixtureSideReview(t,result.slots);if(balance){panel.append(el("h3","Participant A/B balance (home/away if used that way)"),el("p","All original generated fixtures, including canceled or unplayed fixtures, are counted separately from placed matches. A/B is not actual home venue assignment. No automatic rebalancing or streak guarantee."),el("p","Largest A/B difference: "+balance.maximumFixtureDifference+" in generated fixtures · "+balance.maximumScheduledDifference+" in placed matches."));const list=el("ul",undefined,"schedule-quality-list");list.id="schedule-side-balance";for(const q of balance.participants){const item=el("li");item.append(el("strong",q.name+" ("+q.id+")"),el("span","Fixtures A "+q.fixtureA+" / B "+q.fixtureB+" · Placed A "+q.scheduledA+" / B "+q.scheduledB));list.append(item);}panel.append(list);}
 div.append(panel);
}
function showSchedule(result){const div=$("schedule-results");div.replaceChildren();const metrics=el("div",undefined,"schedule-metrics");for(const [title,value] of [["Scheduled",result.slots.length],["Unscheduled",result.unscheduled],["Not placed",result.omitted?.length||0]]){const cell=el("div");cell.append(el("strong",String(value)),el("span",title));metrics.append(cell)}div.append(metrics);const quality=scheduleQuality(t,result.slots,Number($("courts").value),Number($("referees").value)),review=el("details",undefined,"schedule-quality"),summary=el("summary","Schedule load and waiting times"),num=v=>v===null?"—":Math.round(v)+" min";review.append(summary,el("p","Scheduled matches only. Gaps include travel and overnight closures; they are not net rest time. The planner prioritizes early feasible starts and balances resources at equal start times. For small new league or round-robin plans, it also compares a second fixture order and adopts it only if waiting improves without worsening finish time, span or resource balance. Existing slots and locks retain priority. No optimality guarantee."),el("p","Event span: "+quality.span+" min · Shortest gap: "+num(quality.minGap)+" · Average gap: "+num(quality.meanGap)+" · Longest gap: "+num(quality.maxGap)),el("p","Court match counts: "+quality.courtCounts.map((v,i)=>(i+1)+": "+v).join(" · ")));if(quality.refereeCounts.length)review.append(el("p","Referee match counts: "+quality.refereeCounts.map((v,i)=>(i+1)+": "+v).join(" · ")));const qualityList=el("ul",undefined,"schedule-quality-list");for(const q of quality.participants){const item=el("li");item.append(el("strong",q.name),el("span",q.matches+" scheduled · shortest "+num(q.minGap)+" · average "+num(q.meanGap)+" · longest "+num(q.maxGap)));qualityList.append(item)}review.append(qualityList);div.append(review);addScheduleReview(div,result);$("schedule-feedback").textContent="Schedule planned.";const filters=el("div",undefined,"schedule-filter-bar"),rounds=[...new Set(t.matches.map(m=>m.stage+" / "+m.round))];for(const [key,title,options] of [["team","Participant",t.teams.map(q=>[q.id,q.name+" ("+q.id+")"])],["court","Court",Array.from({length:Number($("courts").value)},(_,i)=>[String(i+1),"Court "+(i+1)])],["round","Stage / round",rounds.map(q=>[q,q])]]){const field=el("label",title),select=el("select");select.id="schedule-filter-"+key;select.append(new Option("All "+title.toLowerCase(),""));for(const [id,name] of options)select.append(new Option(name,id));select.value=scheduleFilter[key];if(select.value!==scheduleFilter[key])scheduleFilter[key]="";select.onchange=()=>{scheduleFilter[key]=select.value;showSchedule(result);$("schedule-filter-"+key).focus({preventScroll:true})};field.append(select);filters.append(field);}const reset=el("button","Reset filters");reset.type="button";reset.onclick=()=>{scheduleFilter={team:"",court:"",round:""};showSchedule(result);$("schedule-filter-team").focus({preventScroll:true})};filters.append(reset);div.append(filters);const visible=filteredSlots(result),filterStatus=el("p",visible.length+" of "+result.slots.length+" scheduled matches");filterStatus.id="schedule-filter-count";filterStatus.setAttribute("role","status");div.append(filterStatus);const printFiltered=el("button","Print filtered schedule");printFiltered.type="button";printFiltered.disabled=!visible.length;printFiltered.onclick=()=>{$("print-layout").value="schedule";$("print-dialog").showModal();refreshPrint()};div.append(printFiltered);const ics=el("button","Download filtered calendar (.ics)");ics.id="schedule-ics";ics.type="button";ics.disabled=!visible.length||!currentCalendar();ics.title="Requires actual calendar dates. Contains participant names; review before sharing.";ics.onclick=()=>{try{checkSchedule(result.slots);const calendar=currentCalendar(),namespace=key.startsWith("event:")&&/^[A-Za-z0-9-]{1,100}$/.test(key.slice(6))?key.slice(6):crypto.randomUUID();download(scheduleICS(t,visible,calendar,namespace),"tournament-schedule.ics","text/calendar;charset=utf-8");msg("Calendar file exported. Import it into your calendar; this is not a live subscription.");}catch(e){err(e.message);}};div.append(ics);const scroll=el("div",undefined,"data-scroll");scroll.tabIndex=0;scroll.setAttribute("role","region");scroll.setAttribute("aria-label","Scheduled matches table");const calendar=currentCalendar(),table=el("table"),head=el("tr");["Match","Court","Referee",calendar?"Start ("+calendar.zone+")":"Start minute",calendar?"End ("+calendar.zone+")":"End minute","Participant A","Participant B","Stage / round","Locked","Edit"].forEach(x=>head.append(el("th",x)));table.append(head);for(const s of visible){const tr=el("tr"),m=t.matches.find(x=>x.id===s.id);[s.id,s.court,s.referee||"—",calendar?calendarTime(calendar,s.start):s.start,calendar?calendarTime(calendar,s.end):s.end,label(t,s.a),label(t,s.b),m.stage+" / "+m.round].forEach(x=>tr.append(el("td",x)));const td=el("td"),check=el("input");check.type="checkbox";check.checked=locks.some(l=>l.id===s.id);check.setAttribute("aria-label","Lock "+s.id);check.onchange=()=>{if(t.finalizedAt||archiveBusy){check.checked=locks.some(l=>l.id===s.id);return;}locks=locks.filter(l=>l.id!==s.id);if(check.checked)locks.push({...s,locked:true,calendarKey:calendarKey(calendar)});logEvent(check.checked?"lock":"unlock",null,null,[s.id]);markDirty()};td.append(check);const editCell=el("td"),edit=el("button","Edit");edit.type="button";edit.setAttribute("aria-label","Edit schedule "+s.id);edit.disabled=check.checked||!!t.finalizedAt;check.disabled=!!t.finalizedAt;edit.onclick=()=>moveScheduledMatch(s.id);check.addEventListener("change",()=>edit.disabled=check.checked);editCell.append(edit);tr.append(td,editCell);table.append(tr)}scroll.append(table);div.append(scroll)}
$("make-schedule").onclick=()=>{try{requireEditable();stopSchedule();const payload={t,courts:Number($("courts").value),duration:Number($("duration").value),rest:Number($("rest").value),options:{...scheduleSettings(),preferred:lastSchedule?slots:[]}};const worker=new Worker("/assets/schedule-worker.mjs",{type:"module"});scheduleWorker=worker;$("make-schedule").disabled=true;$("cancel-schedule").disabled=false;$("schedule-feedback").textContent="Planning locally…";$("schedule-results").setAttribute("aria-busy","true");msg("Planning schedule in the background on this device…");worker.onmessage=e=>{if(scheduleWorker!==worker)return;stopSchedule();if(e.data.error){err(e.data.error);$("schedule-feedback").textContent="Planning failed. Existing schedule unchanged.";msg("Schedule not changed.");return}const result=e.data.result;try{checkSchedule(result.slots)}catch(error){err(error.message);return}slots=result.slots;lastSchedule=result;showSchedule(result);logEvent("schedule",null,null,slots.map(s=>s.id));err("");markDirty();msg("Schedule planned.")};worker.onerror=()=>{if(scheduleWorker!==worker)return;stopSchedule();err("Schedule worker failed. Existing schedule unchanged.");$("schedule-feedback").textContent="Planning failed. Existing schedule unchanged."};scheduleTimeout=setTimeout(()=>{if(scheduleWorker!==worker)return;stopSchedule();err("Search reached its 15-second budget. Reduce the event size, courts or time window.");$("schedule-feedback").textContent="Search time limit reached. Existing schedule unchanged.";msg("Schedule not changed.")},15000);worker.postMessage(payload)}catch(e){stopSchedule();err(e.message)}};
$("cancel-schedule").onclick=()=>{stopSchedule();$("schedule-feedback").textContent="Planning canceled. Existing schedule unchanged.";msg("Scheduling canceled. Existing schedule unchanged.")};
$("unlock-all").onclick=()=>{if(t?.finalizedAt||archiveBusy)return;stopSchedule();logEvent("unlock-all",null,null,locks.map(l=>l.id));locks=[];slots=[];lastSchedule=null;render();markDirty();msg("All schedule locks released.")};
$("svg").onclick=()=>{try{const file=imageExport();download(file.svg,file.file+".svg","image/svg+xml");if(useRoundBoard())msg("Current round SVG exported. Use CSV or JSON for the complete event.")}catch(e){err(e.message)}};
$("png").onclick=()=>{let url;try{const file=imageExport(),dimensions=file.svg.match(/width="(\d+)" height="(\d+)"/);if(!dimensions||Number(dimensions[1])*Number(dimensions[2])>16000000||Math.max(Number(dimensions[1]),Number(dimensions[2]))>8192)throw Error("Image exceeds the PNG size limit. Use SVG or print instead.");url=URL.createObjectURL(new Blob([file.svg],{type:"image/svg+xml"}));const im=new Image();im.onload=()=>{try{const c=document.createElement("canvas");c.width=im.width;c.height=im.height;c.getContext("2d").drawImage(im,0,0);c.toBlob(b=>{if(b){download(b,file.file+".png","image/png");if(file.file.startsWith("round-"))msg("Current round PNG exported. Use CSV or JSON for the complete event.")}else err("PNG unavailable. Use SVG instead.");},"image/png")}catch(e){err(e.message)}finally{URL.revokeObjectURL(url)}};im.onerror=()=>{URL.revokeObjectURL(url);err("PNG rendering failed. Use SVG instead.")};im.src=url}catch(e){err(e.message)}};
$("csv").onclick=()=>{try{download(csv(t,slots,slots.length?currentCalendar():null),"matches.csv","text/csv;charset=utf-8")}catch(e){err(e.message)}};$("json").onclick=()=>download(JSON.stringify(snapshot()),"tournament.json","application/json");
$("share-setup").onclick=()=>{try{download(JSON.stringify(blankSetup(t)),"blank-tournament-setup.json","application/json");msg("Anonymous setup exported. Import it on another device to create a new event without real names or results.");}catch(e){err(e.message)}};
$("share-snapshot").onclick=()=>{try{
 if(!confirm("Create a read-only snapshot link containing your tournament name, participant names and scores? Anyone with the link can read or forward them. It is not encrypted or access-controlled. Use an anonymous setup or file export instead if needed."))return;
 const fragment=encodeSnapshot(makeSnapshot(t)),link=location.origin+"/snapshot/"+fragment;
 const dialog=$("share-dialog");$("share-url").value=link;$("share-size").textContent=link.length+" characters · Fixed snapshot, not live.";dialog.showModal();$("share-url").focus();$("share-url").select();
 }catch(e){err(e.message)}};
$("copy-share").onclick=async()=>{try{await navigator.clipboard.writeText($("share-url").value);$("share-size").textContent="Link copied. Review before sending.";}catch{$("share-url").focus();$("share-url").select();$("share-size").textContent="Select and copy the link manually.";}};
$("share-dialog").addEventListener("close",()=>{$("share-url").value="";});const printRoot=el("div");printRoot.id="print-output";printRoot.hidden=true;document.body.append(printRoot);const printToolbar=el("div",undefined,"print-toolbar");const backPrint=el("button","Close preview"),printAgain=el("button","Print / Save PDF");printToolbar.append(el("strong","Print preview"),backPrint,printAgain);backPrint.onclick=()=>{printRoot.hidden=true;$("print").focus({preventScroll:true});$("print").scrollIntoView({block:"center",behavior:"auto"})};printAgain.onclick=()=>$("print-now").click();
$("print-layout").append(new Option("Current round match list","round"),new Option("Filtered schedule","schedule"),new Option("Standings","standings"));
function preparePrint(){const paper=$("paper").value,orientation=$("orientation").value,layout=$("print-layout").value,blank=$("print-blank").checked;printRoot.replaceChildren();document.getElementById("paper-rule")?.remove();const style=el("style");style.id="paper-rule";style.textContent="@page {size: "+paper+" "+orientation+"; margin: 10mm;}";document.head.append(style);
 if(layout==="schedule"||layout==="standings"){
 const createSheet=(title,subtitle,heads,rows,perPage)=>{if(!rows.length)throw Error("No rows to print.");for(let i=0;i<rows.length;i+=perPage){const section=el("section",undefined,"print-sheet"),table=el("table"),head=el("tr");section.append(el("h2",title+" · "+(Math.floor(i/perPage)+1)+" / "+Math.ceil(rows.length/perPage)),el("p",subtitle));for(const h of heads)head.append(el("th",h));table.append(head);for(const row of rows.slice(i,i+perPage)){const tr=el("tr");for(const cell of row)tr.append(el("td",String(cell??"")));table.append(tr)}section.append(table);printRoot.append(section)}};
 const pageSize=needsNameKey(t)&&!blank?4:10;
 if(layout==="schedule"){if(!lastSchedule)throw Error("Generate a valid schedule before printing.");checkSchedule(lastSchedule.slots);const calendar=currentCalendar(),selected=filteredSlots(lastSchedule);const rows=selected.map(s=>[s.id,s.court,s.referee||"—",calendar?calendarTime(calendar,s.start):s.start,calendar?calendarTime(calendar,s.end):s.end,blank?"________":label(t,s.a),blank?"________":label(t,s.b)]);createSheet("Tournament schedule",scheduleFilterLabel(blank)+" · "+(calendar?calendar.zone:"Relative minutes")+" · "+selected.length+" of "+lastSchedule.slots.length+" scheduled matches",["Match","Court","Referee","Start","End","A","B"],rows,pageSize);}
 else{if(!["round-robin","league-schedule","swiss-system","group-stage","3-game-guarantee"].includes(t.mode))throw Error("Standings are available for pool and Swiss formats.");const groups=t.groups?t.groups.map((ids,i)=>["Group "+(i+1),ids]):[["",t.teams.map(q=>q.id)]];for(const [stage,ids] of groups){const ranked=standings(t,stage||undefined).filter(q=>ids.includes(q.id));let rank=0,prior=null;const rows=ranked.map((q,i)=>{rank=q.rank;return [q.withdrawn?"—":rank,blank?"________":q.name+(q.withdrawn?" (Withdrawn)":""),blank?"":q.played,blank?"":q.wins,blank?"":q.draws,blank?"":q.losses,blank?"":q.diff,blank?"":q.points]});createSheet("Tournament standings"+(stage?" · "+stage:""),blank?"Blank template":"Points, then "+(tieBreakRules(t.mode,t.options.tieBreaks).join(" → ")||"no further criteria")+"; equal results share rank",["Rank","Participant","P","W","D","L","GD","Pts"],rows,pageSize);}}
 }else if(layout==="matches"||layout==="round"){const state=resolve(t),scope=layout==="round"?exportRound():null,matchRows=scope?t.matches.filter(m=>m.stage+"/"+m.round===scope):t.matches,perPage=needsNameKey(t)&&!blank?4:!blank&&t.liveSessions?.length?10:18;for(let i=0;i<matchRows.length;i+=perPage){const section=el("section",undefined,"print-sheet"),table=el("table"),head=el("tr");section.append(el("h2","Tournament matches"+(scope?" · "+scope.replace("/"," · Round "):"")+" · "+(Math.floor(i/perPage)+1)));const actual=!blank&&t.liveSessions?.length>0;["Match","Stage","A","B","Score","Status",...(actual?["Actual start (UTC)","Actual finish (UTC)"]:[])].forEach(x=>head.append(el("th",x)));table.append(head);for(const m of matchRows.slice(i,i+perPage)){const p=state.get(m.id),r=el("tr"),timing=actual?sessionFor(t,m.id):null;[m.id,m.stage,blank?"________":label(t,p.a),blank?"________":label(t,p.b),blank?"":m.result?.sa==null?"":m.result.sa+" : "+m.result.sb,blank?"":timing&&timing.finishedAt===null?"in progress":p.state,...(actual?[timing?.startedAt||"",timing?.finishedAt||""]:[])].forEach(x=>r.append(el("td",x)));table.append(r)}section.append(table);printRoot.append(section)}}else{const result=printTiles(t,{paper,orientation,layout,blank});result.pages.forEach((p,i)=>{const section=el("section",undefined,"print-sheet");section.append(el("h2","Tournament bracket · "+(i+1)+" / "+result.pages.length),el("p","Tile "+p.row+", "+p.col+" · "+paper+" "+orientation+" · W = winner, L = loser. Overlap for assembly."));const drawing=el("div",undefined,"print-drawing");const scale=Math.min(result.width/p.box[2],(result.height-10)/p.box[3]);drawing.style.setProperty("--paper-drawing-width",(p.box[2]*scale).toFixed(3)+"mm");drawing.style.setProperty("--paper-drawing-height",(p.box[3]*scale).toFixed(3)+"mm");drawing.innerHTML=p.svg;section.append(drawing);printRoot.append(section)});if(!blank&&needsNameKey(t)){for(let i=0;i<t.teams.length;i+=8){const section=el("section",undefined,"print-sheet"),table=el("table"),head=el("tr");section.append(el("h2","Tournament participant name key · "+(Math.floor(i/8)+1)));head.append(el("th","Seed / ID"),el("th","Full participant name"));table.append(head);for(const team of t.teams.slice(i,i+8)){const row=el("tr");row.append(el("td",team.id.replace(/^T/,"")),el("td",team.name));table.append(row)}section.append(table);printRoot.append(section)}}}
 const pages=printRoot.children.length;printRoot.prepend(printToolbar);$("print-info").textContent=pages+" planned pages. Verify paper size and margins in your print dialog.";return pages}
function refreshPrint(){try{preparePrint()}catch(e){$("print-info").textContent=e.message}}$("print").onclick=()=>{if(useRoundBoard()&&["tiles","fit"].includes($("print-layout").value))$("print-layout").value="round";$("print-dialog").showModal();refreshPrint()};for(const id of ["paper","orientation","print-layout","print-blank"])$(id).addEventListener("change",refreshPrint);
$("print-preview").onclick=()=>{try{preparePrint();printRoot.hidden=false;printRoot.scrollIntoView({behavior:"auto"});$("print-dialog").close();}catch(e){$("print-info").textContent=e.message}};
$("print-now").onclick=()=>{try{preparePrint();document.body.classList.add("printing");window.print()}catch(e){$("print-info").textContent=e.message}finally{document.body.classList.remove("printing")}};
window.addEventListener("afterprint",()=>document.body.classList.remove("printing"));

function readBackup(raw){if(!raw||raw.version!==1||!raw.project||!Array.isArray(raw.project.teams)||!Array.isArray(raw.project.matches)||raw.project.matches.length>4096)throw Error("Invalid backup.");const p=raw.project, opts={cycles:p.options?.cycles===2?2:1,rounds:Number(p.options?.rounds)||3,groups:Number(p.options?.groups)||2,groupAssignment:p.options?.groupAssignment,bestOf:Number(p.options?.bestOf)||1,thirdPlace:p.options?.thirdPlace===true,win:p.options?.win??3,draw:p.options?.draw??1,loss:p.options?.loss??0,withdrawalPolicy:p.options?.withdrawalPolicy,tieBreaks:p.options?.tieBreaks,...(p.mode==="3-game-guarantee"?{guaranteeVersion:p.options?.guaranteeVersion??"legacy-rr-v1"}:{})},next=createTournament(p.teams.map(x=>x.name),p.mode,opts);
 // Reconstruct trusted match graph and replay only validated scores; no arbitrary imported graph.
 const verifiedDraw=validateDraw(p.draw,next.teams.map(x=>x.name));if(verifiedDraw)next.draw=verifiedDraw;
 if(p.teams.some(x=>x.withdrawn!==undefined&&typeof x.withdrawn!=="boolean"))throw Error("Invalid participant status.");
 if(p.teams.some(x=>x.withdrawn)&&!["single-elimination","double-elimination","round-robin","league-schedule","group-stage","swiss-system","3-game-guarantee"].includes(p.mode))throw Error("Unsupported withdrawal data.");
 if(p.withdrawalPolicyLocked===true)next.withdrawalPolicyLocked=true;
 if(p.mode==="swiss-system"){restoreSwiss(next,p);restoreSessions(next,p.liveSessions);if(typeof p.name==="string")next.name=p.name.slice(0,100);if(p.finalizedAt!==undefined)finalizeEvent(next,p.finalizedAt);return next;}
 if(p.teams.some(x=>x.stageWithdrawn!==undefined&&typeof x.stageWithdrawn!=="boolean"||x.stageWithdrawn&&(!p.groupLocked||!["group-stage","3-game-guarantee"].includes(p.mode)||x.withdrawn)))throw Error("Invalid final-stage withdrawal.");
 p.teams.forEach((team,i)=>{if(team.withdrawn===true)next.teams[i].withdrawn=true;if(team.stageWithdrawn===true)next.teams[i].stageWithdrawn=true});
 for(const m of p.matches){if(m.canceled){if(m.result)throw Error("Canceled match cannot have a result.");setCanceled(next,m.id,true);continue}if(!m.result)continue;if(p.mode==="swiss-system"&&!next.matches.find(x=>x.id===m.id))nextSwiss(next);if(next.groups&&!next.matches.find(x=>x.id===m.id))advanceGroups(next,p.qualifiers||2,p.playoffFormat||"single-elimination",p.tieOrders||{},{avoidSameGroup:p.avoidSameGroup===true});const q=next.matches.find(x=>x.id===m.id);if(!q)throw Error("Invalid match reference.");const s=resolve(next).get(q.id);if(m.result.a!==s.a||m.result.b!==s.b)throw Error("Inconsistent participants.");if(m.result.sa===null&&m.result.sb===null)record(next,q.id,0,0,m.result.winner,{historical:true,kind:m.result.kind});else record(next,q.id,m.result.sa,m.result.sb,undefined,{historical:true,kind:m.result.kind})}
 if(next.groups&&p.groupLocked&&!next.groupLocked)advanceGroups(next,p.qualifiers||2,p.playoffFormat||"single-elimination",p.tieOrders||{},{avoidSameGroup:p.avoidSameGroup===true});if(p.mode==="swiss-system"&&next.matches.length<p.matches.length)nextSwiss(next);restoreSessions(next,p.liveSessions);if(typeof p.name==="string")next.name=p.name.slice(0,100);if(p.finalizedAt!==undefined)finalizeEvent(next,p.finalizedAt);return next;
}
function restoreSchedule(raw){
 locks=Array.isArray(raw.locks)?raw.locks:[];
 for(const id of scheduleFields){
  const field=$(id);
  field.value=raw.settings?.[id]??field.defaultValue;
 }
}
function restoreScheduleResult(raw){
 if(!raw.schedule)return;
 try{const data=raw.schedule;if(data.calendarKey!==calendarKey(currentCalendar()))throw Error("Schedule calendar changed.");checkSchedule(data.slots);
 const state=resolve(t),eligible=t.matches.filter(m=>["ready","completed"].includes(state.get(m.id).state)&&m.result?.kind!=="walkover"),placed=new Set(data.slots.map(s=>s.id)),omitted=eligible.filter(m=>!placed.has(m.id)).map(m=>m.id);
 slots=data.slots.map(s=>({id:s.id,a:s.a,b:s.b,court:s.court,start:s.start,end:s.end,referee:s.referee??0,locked:locks.some(l=>l.id===s.id)}));lastSchedule={slots,omitted,unscheduled:omitted.length+t.matches.filter(m=>["pending","conditional"].includes(state.get(m.id).state)).length};showSchedule(lastSchedule);
 }catch(e){slots=[];lastSchedule=null;$("schedule-feedback").textContent="Saved schedule rejected: "+e.message;err("Saved schedule rejected: "+e.message);}
}
function resetMatchSelection(){
 selectedMatch=null;
 roundKey="";
 matchPage=0;
 $("search").value="";
 $("match-filter").value="";
}
$("import").onchange=async()=>{
 try{requireEditable();
  const f=$("import").files[0];
  if(!f)return;
  if(f.size>3000000)throw Error("Backup exceeds 3 MB.");
  const raw=JSON.parse(await f.text()),next=readBackup(raw),history=readHistory(raw.history);
  if((dirty||t.matches.some(m=>m.result))&&!confirm("Replace the current tournament with this backup?"))return;
  restoreSchedule(raw);
  resetMatchSelection();
  eventHistory=history;undo=[];redo=[];t=next;logEvent("import");invalidateSchedule();markDirty();
  restoreScheduleResult(raw);
  sync();
  showEditor(false);
  msg("Backup restored.");
 }catch(e){err(e.message)}finally{$("import").value=""}
};
function snapshot(){
 return {version:1,project:t,history:eventHistory,locks,schedule:lastSchedule?{slots,calendarKey:calendarKey(currentCalendar())}:null,settings:Object.fromEntries(scheduleFields.map(id=>[id,$(id).value]))};
}
function renderEventLock(){
 const locked=!!t.finalizedAt,blocked=locked||archiveBusy;
 $("event-lock-panel").hidden=!locked&&!canFinalize(t);$("finalize-event").hidden=locked;$("finalize-event").disabled=blocked||!canFinalize(t);$("reopen-event").hidden=!locked;$("reopen-event").disabled=archiveBusy;
 $("event-lock-state").textContent=locked?"Results locked · "+t.finalizedAt:"Lock results when all required stages and matches are complete.";
 for(const id of ["undo","redo","back-setup","toggle-settings","quick-generate","quick-mode","quick-count","generate","score-next","next-round","stage-next","advance-groups","stage-advance","make-schedule","unlock-all","import","weekly-apply","weekly-first","weekly-start","weekly-end","weekly-count",...scheduleFields]){const node=$(id);if(blocked)node.disabled=true;else if(["back-setup","toggle-settings","quick-generate","quick-mode","quick-count","generate","next-round","stage-next","advance-groups","stage-advance","unlock-all","import","weekly-apply","weekly-first","weekly-start","weekly-end","weekly-count",...scheduleFields].includes(id))node.disabled=false;}
 for(const node of document.querySelectorAll("#standings button,#standings select,#schedule-results input[type=checkbox]"))if(blocked&&!/history|export|download/i.test(node.textContent))node.disabled=true;
 if(!blocked&&!scheduleWorker)$("make-schedule").disabled=false;
}
$("finalize-event").onclick=()=>{try{
 requireEditable();if(!canFinalize(t))throw Error("Finish all required matches first.");if(!confirm("Lock this completed tournament? Results and schedule settings become read-only until explicit reopen."))return;
 stopSchedule();if($("score-dialog").open)$("score-dialog").close();if($("setup-dialog").open)$("setup-dialog").close();
 finalizeEvent(t);undo=[];redo=[];logEvent("finalize");markDirty();render();msg("Tournament locked. Save locally or export a backup.");
}catch(e){err(e.message)}};
$("reopen-event").onclick=async()=>{try{
 if(!t?.finalizedAt||archiveBusy||saveBusy||projectLoading)return;
 if(!confirm("Reopen this tournament? A separate locked copy of the completed event will be saved first. If saving fails, the event stays locked."))return;
 archiveBusy=true;renderEventLock();showSaveState();
 const data=structuredClone(snapshot()),archiveKey="project:Completed "+t.finalizedAt+" "+crypto.getRandomValues(new Uint32Array(1))[0].toString(16);
 const archivedRevision=await storage.save(archiveKey,data,0);announceRevision(archiveKey,archivedRevision);
 delete t.finalizedAt;undo=[];redo=[];logEvent("reopen-event");markDirty();msg("Tournament reopened. The completed version is available in Local projects.");
 await refreshProjects().catch(()=>{});
 }catch(e){err("Could not archive completed version: "+e.message);}
 finally{archiveBusy=false;render();showSaveState();flushPendingSave();}
};
function announceRevision(projectKey,rev){try{projectChannel?.postMessage({key:projectKey,revision:rev})}catch{}}
function showRevisionNotice(){
 const node=$("remote-revision"),stale=remoteRevision>revision||remoteDeleted;
 node.hidden=!stale;$("remote-revision-text").textContent=remoteDeleted?"This saved event was deleted in another tab. Your current workspace remains available; export JSON or save a new project to keep it.":stale?(dirty?"Another tab saved a newer version. Your edits remain local. Export JSON or save a new project before refreshing.":"A newer saved version is available in another tab."):"";
 $("refresh-remote").disabled=saveBusy||projectLoading||archiveBusy||remoteDeleted;
}
async function checkRevision(){
 const token=++syncCheck,target=key;try{const saved=await storage.load(target);
 if(token!==syncCheck||target!==key)return;if(!saved){if(revision>0&&target.startsWith("event:")){remoteDeleted=true;clearTimeout(saveTimer);savePending=false;$("autosave").checked=false;clearResumeMarker();showRevisionNotice();}return;}if(saved.revision<=revision)return;
 remoteRevision=Math.max(remoteRevision,saved.revision);showRevisionNotice();
 if(!dirty&&!saveBusy&&!projectLoading&&!archiveBusy&&document.body.classList.contains("presentation")&&!document.querySelector("dialog[open]")){
  const priorView=view;await loadProject(target,false);setView(priorView);
 }
 }catch(e){console.warn("Local revision check failed:",e.message)}
}
if(projectChannel)projectChannel.onmessage=e=>{const d=e.data;if(!d||typeof d.key!=="string"||!Number.isSafeInteger(d.revision)||d.revision<1)return;if(d.key===key&&d.revision>revision)checkRevision();else refreshProjects().catch(()=>{});};
window.addEventListener("focus",checkRevision);
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")checkRevision()});
$("refresh-remote").onclick=async()=>{try{await loadProject(key)}catch(e){err(e.message)}};
function showSaveState(){
 const status=$("project-state");
 const busy=saveBusy||projectLoading||archiveBusy;for(const id of ["save","quick-save","load","new-project","projects","resume-local"])$(id).disabled=busy;
 const state=saveBusy?"Saving…":dirty?"Unsaved changes":revision?"Saved locally":"Local workspace";
 status.dataset.state=saveBusy?"saving":dirty?"dirty":revision?"saved":"local";
 status.textContent=key.startsWith("project:")?key.slice(8)+" · "+state:state;showRevisionNotice();
}
async function refreshProjects(){
 const rows=await storage.list(),picker=$("projects");
 const home=el("option","This page");home.value="";
 const named=rows.filter(row=>typeof row.key==="string"&&row.key!==pageKey).sort((a,b)=>a.key.localeCompare(b.key));
 picker.replaceChildren(home);
 for(const row of named){const option=el("option",projectLabel(row.key,row));option.value=row.key;picker.append(option)}
 // Do not accidentally select or overwrite another project if enumeration is stale.
 if(key!==pageKey&&!named.some(row=>row.key===key)){const option=el("option",projectLabel(key));option.value=key;picker.append(option)}
 picker.value=key===pageKey?"":key;
}
function projectLabel(value,row){if(value.startsWith("event:"))return (row?.name||"Tournament")+" · "+(row?.count?row.count+" teams · ":"")+value.slice(6,14);return value.startsWith("project:")?value.slice(8):value==="/"?"Home tournament":"Saved tournament · "+value;}
function autoPreference(){try{return localStorage.getItem("bracket-autosave")}catch{return null}}
function newEventKey(){return "event:"+Array.from(crypto.getRandomValues(new Uint32Array(4)),x=>x.toString(16).padStart(8,"0")).join("");}
function beginCreatedEvent(){
 clearTimeout(saveTimer);savePending=false;clearResumeMarker();key=newEventKey();revision=0;remoteRevision=0;remoteDeleted=false;syncCheck++;undo=[];redo=[];eventHistory=[];logEvent("generate");
 $("autosave").checked=autoPreference()!=="false";
 if($("autosave").checked)try{localStorage.setItem("bracket-autosave","true")}catch{}
}
function resumeAddress(){const url=new URL(location.href);url.searchParams.delete("workspace");return url;}
function resumeSessionKey(){const url=resumeAddress();return "bracket-workspace:"+url.pathname+url.search;}
function clearResumeMarker(){try{sessionStorage.removeItem(resumeSessionKey())}catch{}try{history.replaceState(null,"",resumeAddress())}catch{}}
function rememberProject(){
 try{localStorage.setItem("bracket-project:"+pageKey,key)}catch{}
 // The URL contains only a generic workspace flag, never an event ID or roster.
 // A per-tab pointer survives reloads even when navigation timing reports navigate.
 try{sessionStorage.setItem(resumeSessionKey(),key);const url=resumeAddress();url.searchParams.set("workspace","1");history.replaceState(null,"",url)}catch{}
}
function flushPendingSave(){
 if(!savePending)return;
 savePending=false;
 if(dirty&&$("autosave").checked)scheduleSave();
}
async function persist(target=key){
 if(saveBusy||projectLoading||archiveBusy){savePending=true;return}
 clearTimeout(saveTimer);
 saveBusy=true;
 showSaveState();
 const version=editVersion, expected=target===key?revision:0;
 try{
  const data=structuredClone(snapshot());
  const next=await storage.save(target,data,expected);
  key=target;
  revision=next;
  remoteRevision=0;remoteDeleted=false;announceRevision(target,next);
  if(editVersion===version)dirty=false;
  rememberProject();
  err("");
  msg("Saved locally on this browser.");
 }catch(e){
  if(target===key){
   $("autosave").checked=false;
   try{localStorage.setItem("bracket-autosave","false")}catch{}
   err(e.message+" Auto-save paused. Export JSON to keep a copy.");await checkRevision();
  }else{
   err(e.message);
  }
 }finally{
  // List rendering must never reinterpret a committed IndexedDB transaction as a save failure.
  try{await refreshProjects()}catch(e){console.warn("Could not refresh project list:",e.message)}
  saveBusy=false;
  showSaveState();
  flushPendingSave();
 }
}
function scheduleSave(){
 clearTimeout(saveTimer);
 saveTimer=setTimeout(persist,250);
}
function markDirty(){
 editVersion++;
 dirty=true;
 showSaveState();
 if($("autosave").checked)scheduleSave();
}
async function loadProject(target,ask=true){
 if(saveBusy||projectLoading||archiveBusy)throw Error("A local project operation is in progress.");
 projectLoading=true;
 showSaveState();
 try{
  const x=await storage.load(target);
  if(!x)throw Error("No saved tournament for this project.");
  const next=readBackup(x.data),history=readHistory(x.data.history);
  if(dirty&&(!ask||!confirm("Discard unsaved changes and open the saved tournament?")))return false;
  clearTimeout(saveTimer);
  restoreSchedule(x.data);
  resetMatchSelection();
  undo=[];
  redo=[];
  t=next;eventHistory=history;
  key=target;
  if(target.startsWith("event:"))$("autosave").checked=autoPreference()!=="false";
  revision=x.revision;remoteRevision=0;remoteDeleted=false;
  dirty=false;
  rememberProject();
  invalidateSchedule();
   restoreScheduleResult(x.data);
   sync();
   showEditor(false);
  showSaveState();
  if(!x.data.schedule||lastSchedule)err("");
   msg("Local save restored.");
  await refreshProjects().catch(()=>{});
  return true;
 }finally{
  projectLoading=false;
  showSaveState();
  flushPendingSave();
 }
}
function showEditor(scroll=true){const wasOpen=root.classList.contains("editor-open");$("editor-reconfigure").open=false;root.classList.add("editor-open");root.querySelector(".workspace").hidden=false;root.querySelector(".landing").hidden=true;setView("bracket");if(window.innerWidth>700)fitCanvas();else setMobileDiagram(false);if(scroll)window.scrollTo({top:0,behavior:"auto"});if(!wasOpen&&scroll)enterUI(root.querySelector(".results"),"editor",1,280)}
function setPreviewZoom(expanded){const panel=$("plan-diagram"),b=$("preview-zoom"),changed=panel.classList.contains("preview-expanded")!==expanded;panel.classList.toggle("preview-expanded",expanded);b.setAttribute("aria-pressed",String(expanded));b.textContent=expanded?"Fit overview ↙":"Expand diagram ↗";panel.scrollTo(0,0);if(changed)enterUI(panel.querySelector("svg"),"preview-zoom",1,180)}
$("preview-zoom").onclick=()=>setPreviewZoom($("preview-zoom").getAttribute("aria-pressed")!=="true");
// A read-only, keyboard-accessible view of the current draw.
function installDrawViewer(){
 const panel=$("plan-diagram"), open=el("button","Full screen ⛶");
 open.type="button";open.id="draw-open";open.setAttribute("aria-haspopup","dialog");
 $("preview-toolbar").append(open);
 const dialog=el("dialog"), bar=el("div"), stage=el("div"), title=el("strong"), scale=el("output");
 dialog.id="draw-viewer";dialog.setAttribute("aria-label","Bracket preview");
 stage.tabIndex=0;stage.setAttribute("role","region");stage.setAttribute("aria-label","Scrollable tournament bracket");
 const controls=el("div");
 function control(label,name,action){
  const b=el("button",label);b.type="button";b.title=name;b.setAttribute("aria-label",name);b.onclick=action;controls.append(b);return b
 }
 let svg,zoom=1;
 function resize(next){
  if(!svg)return;
  const x=(stage.scrollLeft+stage.clientWidth/2)/zoom,y=(stage.scrollTop+stage.clientHeight/2)/zoom;
  zoom=Math.max(.04,Math.min(next,4));
  svg.style.width=svg.viewBox.baseVal.width*zoom+"px";svg.style.height=svg.viewBox.baseVal.height*zoom+"px";
  scale.textContent=Math.round(zoom*100)+"%";
  stage.scrollTo(x*zoom-stage.clientWidth/2,y*zoom-stage.clientHeight/2);
 }
 function fit(){const box=svg.viewBox.baseVal;resize(Math.min(stage.clientWidth/box.width,stage.clientHeight/box.height))}
 control("−","Zoom out",()=>resize(zoom/1.25));controls.append(scale);control("+","Zoom in",()=>resize(zoom*1.25));
 control("Fit","Fit entire bracket",fit);control("1:1","Actual size",()=>resize(1));control("×","Close preview",()=>dialog.close());
 bar.append(title,controls);dialog.append(bar,stage);document.body.append(dialog);
 open.onclick=()=>{
  const source=panel.querySelector("svg");if(!source)return;
  svg=source.cloneNode(true);svg.removeAttribute("style");stage.replaceChildren(svg);
  title.textContent=$("plan-title").textContent+" · "+$("plan-size").textContent;
  dialog.showModal();fit();if(zoom<.8)resize(1);stage.scrollTo(0,0);stage.focus()
 };
 dialog.onclose=()=>{stage.replaceChildren();svg=null;open.focus({preventScroll:true})};
 for(const area of [panel,stage]){
  const clear=()=>area.querySelectorAll(".draw-trace").forEach(n=>n.classList.remove("draw-trace"));
  function trace(event){
   clear();const start=event.target.closest("g[data-node-id]");if(!start)return;
   const ids=new Set([start.dataset.nodeId]),edges=area.querySelectorAll("[data-edge-from]");
   for(const id of ids)for(const edge of edges)if(edge.dataset.edgeFrom===id){
    edge.classList.add("draw-trace");ids.add(edge.dataset.edgeTo)
   }
   for(const node of area.querySelectorAll("g[data-node-id]"))if(ids.has(node.dataset.nodeId))node.classList.add("draw-trace")
  }
  area.addEventListener("pointerover",e=>{if(e.pointerType==="mouse")trace(e)});
  area.addEventListener("click",trace);area.addEventListener("pointerleave",e=>{if(e.pointerType==="mouse")clear()})
 }
}
if($("explorer-count"))installDrawViewer();
const smallDraw=matchMedia("(max-width: 760px)");
smallDraw.addEventListener("change",()=>{if($("explorer-count"))showPlan.redraw?.()});
function showPlan(format,roster,options={}){
 showPlan.redraw=()=>showPlan(format,roster,options);
 const panel=$("plan-diagram");try{
 const p=formatPlan(roster.length,format,options),planKey=JSON.stringify([format,roster.length,options.cycles,options.rounds,options.bestOf,options.thirdPlace]),formatChanged=previousPlan?.format!==format,planChanged=previousPlan&&previousPlan.key!==planKey;const title=[...mode.options].find(x=>x.value===format)?.text||format;
 $("plan-title").textContent=title;$("plan-size").textContent=roster.length+" entrants";
 const metrics=$("plan-metrics");metrics.replaceChildren();for(const [label,value] of [["Planned games",p.games],["Rounds / stages",p.rounds],["Min. games",p.minimum]]){const cell=el("div");cell.append(el("strong",value),el("span",label));metrics.append(cell)}
 $("plan-note").textContent=p.note.replace(" 0 first-round byes in the seeded tree.","");
 // Cap preview geometry, not the actual competition. Labels clearly disclose sample size.
 const knockout=["single-elimination","double-elimination"].includes(format);
 panel.classList.toggle("fixture-preview",!knockout);$("preview-toolbar").hidden=!knockout;if(!previousPlan||planChanged||previousPlan.small!==smallDraw.matches)setPreviewZoom(Boolean($("explorer-count")&&knockout&&((smallDraw.matches&&roster.length>=5)||roster.length>16||(format==="double-elimination"&&roster.length>8))));
 if(knockout){
  const sampleNames=roster,sample=createTournament(sampleNames,format,options);
  panel.innerHTML=diagram(sample,{interactive:true,theme:$("explorer-count")?"dark":document.documentElement.dataset.uiTheme==="light"?"light":"dark",layout:$("explorer-count")&&format==="single-elimination"&&roster.length>=5&&roster.length<=16&&!smallDraw.matches?"arena":"preview"});
  const svg=panel.querySelector("svg");svg.setAttribute("role","img");svg.setAttribute("aria-label","Illustrative "+sampleNames.length+"-participant "+title+" diagram");svg.querySelectorAll("[data-match]").forEach(g=>{for(const key of ["data-match","tabindex","role","aria-label"])g.removeAttribute(key)});
  const w=Number(svg.getAttribute("width")),h=Number(svg.getAttribute("height"));svg.style.setProperty("--diagram-width",w+"px");svg.style.setProperty("--diagram-height",h+"px");
  if(roster.length>8)$("plan-note").textContent+=" Full seeded tree · "+roster.length+" entrants. Expand or scroll to inspect every match.";
 }else{
  const sample=createTournament(roster,format,options),state=resolve(sample);
  panel.replaceChildren();const heading=el("div",undefined,"fixture-heading");heading.append(el("strong","Opening fixtures"),el("span","ROUND 1 / EXAMPLE"));panel.append(heading);
  const fixtures=sample.matches.filter(m=>m.round===1&&state.get(m.id).state==="ready"),visible=fixtures.slice(0,4);
  for(const m of visible){const st=state.get(m.id),row=el("div",undefined,"fixture-row");row.append(el("span",m.stage==="League"?"M"+m.id.replace(/^M/,""):m.stage,"fixture-stage"),el("strong",label(sample,st.a)),el("span","vs","fixture-vs"),el("strong",label(sample,st.b)));panel.append(row)}
  if(fixtures.length>visible.length)panel.append(el("p","+"+(fixtures.length-visible.length)+" more opening fixtures","fixture-more"));
  if(!visible.length)panel.append(el("p","Opening matches will appear when participants are ready."));
 }
 if(planChanged){
  for(const [i,cell] of [...metrics.querySelectorAll("strong")].entries())if(previousPlan.values[i]!==cell.textContent)enterUI(cell,"metric",1,180);
  if(formatChanged)enterUI(panel,"format",1,230);
 }
 previousPlan={format,small:smallDraw.matches,key:planKey,values:[...metrics.querySelectorAll("strong")].map(x=>x.textContent)};
 }catch(e){$("preview-toolbar").hidden=true;panel.replaceChildren(el("p","Enter a valid roster to preview the format."));$("plan-title").textContent="Tournament preview";$("plan-size").textContent="";$("plan-metrics").replaceChildren();$("plan-note").textContent=e.message}
}
if($("explorer-count")){
 let chosen=root.dataset.mode;const input=$("explorer-count"),buttons=[...document.querySelectorAll("[data-format]")];
 const n=()=>Math.min(64,Math.max(chosen==="3-game-guarantee"?4:2,Math.round(Number(input.value)||2)));
 const presets=[...document.querySelectorAll(".quick-size button")];
 const demoNames=size=>Array.from({length:size},(_,i)=>["Falcons","Wolves","Comets","Bears","Sharks","Tigers","Ravens","Bulls"][i]||"Team "+(i+1));
 const refresh=()=>{const size=n();$("explorer-minus").disabled=size<=(chosen==="3-game-guarantee"?4:2);$("explorer-plus").disabled=size>=64;for(const b of presets)b.setAttribute("aria-pressed",String(+b.dataset.size===size));const roster=demoNames(size);showPlan(chosen,roster,{rounds:3,cycles:1});
 for(const b of buttons){const format=b.dataset.format;const count=b.querySelector(".format-matches");b.setAttribute("aria-pressed",String(format===chosen));try{count.textContent=formatPlan(size,format,{rounds:3,cycles:1}).games+" games"}catch{count.textContent="4+ entrants"}}
 $("explorer-start").href="/"+chosen+"/?teams="+size;const p=formatPlan(size,chosen,{rounds:3,cycles:1});$("explorer-start").firstChild.textContent=(chosen==="league-schedule"||chosen==="round-robin")?"Create schedule ":"Create bracket ";$("selected-summary").textContent=p.games+" games · "+size+" entrants";
 };
 for(const b of presets)b.onclick=()=>{input.value=b.dataset.size;refresh()};
 input.oninput=refresh;input.onchange=()=>{input.value=n();refresh()};$("explorer-minus").onclick=()=>{input.value=Math.max(chosen==="3-game-guarantee"?4:2,n()-1);refresh()};$("explorer-plus").onclick=()=>{input.value=Math.min(64,n()+1);refresh()};
 for(const b of buttons)b.onclick=()=>{chosen=b.dataset.format;input.value=n();refresh()};refresh();
 $("open-example").onclick=()=>{const size=n();mode.value=chosen;count.value=size;names.value=demoNames(size).join("\n");cycles.value=1;syncFields();if(generate())showEditor()};
}else $("open-example").onclick=()=>showEditor();
const resumeStatus=el("p");resumeStatus.setAttribute("role","status");resumeStatus.hidden=true;$("resume-local").after(resumeStatus);
function resumeMessage(message){resumeStatus.textContent=message;resumeStatus.hidden=!message;}
function chooseSaved(rows){
 const dialog=el("dialog",undefined,"saved-project-dialog"),heading=el("h2","Open a saved tournament"),search=el("input"),select=el("select"),sort=el("select"),filter=el("select"),details=el("p"),feedback=el("p"),actions=el("div",undefined,"saved-project-actions"),manage=el("details",undefined,"saved-project-manage"),name=el("input"),manageActions=el("div",undefined,"saved-project-actions"),rename=el("button","Rename"),duplicate=el("button","Duplicate with results"),reuse=el("button","Reuse roster and rules"),remove=el("button","Delete saved event"),open=el("button","Open","primary"),backup=el("button","Export JSON backup"),cancel=el("button","Cancel");let changing=false;
 heading.id="saved-project-heading";dialog.setAttribute("aria-labelledby",heading.id);select.setAttribute("aria-label","Saved tournaments");select.size=5;search.type="search";search.placeholder="Search by name or format";search.setAttribute("aria-label","Search saved tournaments");
 sort.setAttribute("aria-label","Sort saved tournaments");sort.append(new Option("Recently saved","recent"),new Option("Name A–Z","name"));
 filter.setAttribute("aria-label","Filter saved tournaments");filter.append(new Option("All tournaments","all"),new Option("In progress","active"),new Option("Completed","finished"));
 details.setAttribute("aria-live","polite");feedback.setAttribute("role","status");
 const labelOf=row=>projectLabel(row.key,row),get=()=>rows.find(row=>row.key===select.value);
 function describe(){const row=get();details.textContent=row?[row.mode.replaceAll("-"," ")||"Tournament",row.count?row.count+" participants":"",row.finished?"Completed":"In progress",row.updatedAt?"Saved "+new Date(row.updatedAt).toLocaleString():"Older save · date unavailable"].filter(Boolean).join(" · "):"No matching tournaments";open.disabled=backup.disabled=duplicate.disabled=reuse.disabled=changing||!row;rename.disabled=changing||!row||!row.key.startsWith("event:")||row.key===key&&dirty;remove.disabled=changing||!row||!row.key.startsWith("event:")||row.key===key;cancel.disabled=changing;search.disabled=sort.disabled=filter.disabled=select.disabled=name.disabled=changing;}
 function refresh(){const before=select.value,q=search.value.trim().toLowerCase(),visible=rows.filter(row=>(filter.value==="all"||(filter.value==="finished")===row.finished)&&[labelOf(row),row.name,row.mode.replaceAll("-"," ")].join(" ").toLowerCase().includes(q));visible.sort((a,b)=>sort.value==="recent"?b.updatedAt-a.updatedAt||labelOf(a).localeCompare(labelOf(b)):labelOf(a).localeCompare(labelOf(b)));select.replaceChildren(...visible.map(row=>new Option(labelOf(row),row.key)));if(visible.some(row=>row.key===before))select.value=before;else select.selectedIndex=visible.length?0:-1;describe();}
 search.oninput=sort.onchange=filter.onchange=refresh;select.onchange=describe;
 name.setAttribute("aria-label","New tournament name");name.placeholder="New tournament name (optional for copies)";name.maxLength=100;open.type=backup.type=cancel.type=rename.type=duplicate.type=reuse.type=remove.type="button";actions.append(open,backup,cancel);manageActions.append(rename,duplicate,reuse,remove);manage.append(el("summary","Manage saved event"),el("p","Manage the last saved version. Copies get independent IDs. Reusing a setup retains participant names and rules, but clears results, history and scheduled slots. Older route or named saves can be copied; rename and delete apply to independent events. The currently open event cannot be deleted."),name,manageActions);dialog.append(heading,el("p","Stored only in this browser. Export a backup before clearing browser data."),search,sort,filter,select,details,actions,manage,feedback);document.body.append(dialog);refresh();
 function setList(items,target){rows=items;search.value="";filter.value="all";refresh();if(target&&rows.some(r=>r.key===target))select.value=target;describe();}
 async function manageEvent(action){const row=get();if(!row||changing||saveBusy||projectLoading||archiveBusy)return;const entered=name.value.trim();if(action==="rename"&&(!entered||!row.key.startsWith("event:")||row.key===key&&dirty)){feedback.textContent="Enter a new name. Save any unsaved changes before renaming.";return;}if(action==="delete"&&(!row.key.startsWith("event:")||row.key===key))return;changing=true;projectLoading=true;showSaveState();describe();let target=row.key,changed=false;try{const record=await storage.load(row.key);if(!record||record.revision!==row.revision)throw Error("Saved tournament changed. Reopen or refresh the library.");const raw=structuredClone(record.data),validated=readBackup(raw);if(action==="delete"){if(!confirm("Download a JSON backup and permanently delete this saved event? This cannot be undone in the library."))return;download(JSON.stringify(raw),"tournament-backup.json","application/json");await storage.removeEvent(row.key,row.revision);announceRevision(row.key,row.revision+1);try{for(const k of Object.keys(localStorage))if(k.startsWith("bracket-project:")&&localStorage.getItem(k)===row.key)localStorage.removeItem(k)}catch{}target=null;changed=true;feedback.textContent="Saved event deleted. Keep the downloaded backup if you need it again.";}else if(action==="rename"){raw.project.name=entered;const next=await storage.save(row.key,raw,row.revision);announceRevision(row.key,next);if(row.key===key){t.name=entered;for(const old of [...undo,...redo])old.name=entered;revision=next;remoteRevision=0;remoteDeleted=false;render();}changed=true;feedback.textContent="Tournament renamed.";}else{const title=(entered||(validated.name||"Tournament")+(action==="reuse"?" · new event":" · copy")).slice(0,100);let data=raw;if(action==="reuse"){const clean=blankSetup(validated);clean.project=createTournament(validated.teams.map(q=>q.name),validated.mode,clean.project.options);clean.settings=Object.fromEntries(["courts","duration","rest","referees","schedule-limit"].filter(k=>raw.settings?.[k]!==undefined).map(k=>[k,raw.settings[k]]));data=clean;}data.project.name=title;target=newEventKey();readBackup(data);const next=await storage.save(target,data,0);announceRevision(target,next);changed=true;feedback.textContent=action==="reuse"?"New tournament saved with roster and rules; no old scores or schedule.":"Independent copy saved with results.";}name.value="";}catch(e){feedback.textContent=e.message;}finally{if(changed){try{setList(await storage.list(),target);await refreshProjects()}catch(e){feedback.textContent+=" List refresh failed: "+e.message;}}changing=false;projectLoading=false;describe();showSaveState();flushPendingSave();}}
 rename.onclick=()=>manageEvent("rename");duplicate.onclick=()=>manageEvent("duplicate");reuse.onclick=()=>manageEvent("reuse");remove.onclick=()=>manageEvent("delete");dialog.addEventListener("cancel",e=>{if(changing)e.preventDefault()});
 return new Promise(resolve=>{let choice=null;open.onclick=()=>{if(!get())return;choice=select.value;dialog.close()};backup.onclick=async()=>{const target=get();if(!target)return;backup.disabled=true;try{const record=await storage.load(target.key);if(!record)throw Error("This tournament is no longer saved.");download(JSON.stringify(record.data),"tournament-backup.json","application/json");feedback.textContent="Backup exported."}catch(e){feedback.textContent=e.message}finally{describe()}};cancel.onclick=()=>dialog.close();dialog.addEventListener("close",()=>{dialog.remove();resolve(choice)},{once:true});dialog.showModal();search.focus()});
}
async function openProjectLibrary(){if(saveBusy||projectLoading||archiveBusy||document.querySelector(".saved-project-dialog[open]"))return;resumeMessage("");try{const rows=await storage.list();if(!rows.length){resumeMessage("No saved tournaments in this browser yet. Create or import a tournament first.");if(root.classList.contains("editor-open"))msg("No saved tournaments in this browser yet.");return;}const target=await chooseSaved(rows);if(target&&await loadProject(target))showEditor()}catch(e){resumeMessage(e.message);if(root.classList.contains("editor-open"))err(e.message)}}
const libraryButton=el("button","My tournaments","resume-local");libraryButton.type="button";libraryButton.id="project-library";libraryButton.onclick=openProjectLibrary;$("resume-local").after(libraryButton);
const editorLibrary=el("button","My tournaments");editorLibrary.type="button";editorLibrary.id="editor-project-library";editorLibrary.onclick=openProjectLibrary;$("projects").closest("label").after(editorLibrary);
// Keep the old origin usable for existing browser-local projects. No automatic redirect,
// cross-origin storage read, data upload or transfer in a URL.
if(location.hostname==="tournament-bracket-maker-64w.pages.dev"){
 const notice=el("aside",undefined,"standings-group"),heading=el("strong","New official domain: bracketmakertools.com"),open=el("button","Open saved tournaments"),go=el("a","Continue to official website");
 notice.id="legacy-domain-migration";notice.setAttribute("aria-label","Move locally saved tournaments");open.type="button";open.onclick=openProjectLibrary;go.href="https://bracketmakertools.com"+location.pathname+location.search;
 notice.append(heading,el("p","Your saved tournaments stay in this browser on the old address. Open saved tournaments and export JSON backups first. On the official website, open a sample or create a bracket, import each backup and save it locally. Keep the original backups."),open,el("p"),go);
 root.querySelector(".landing").before(notice);
}
$("resume-local").onclick=async()=>{resumeMessage("");try{let previous=pageKey;try{previous=localStorage.getItem("bracket-project:"+pageKey)||pageKey}catch{}const rows=await storage.list();if(!rows.length){resumeMessage("No saved tournaments in this browser yet. Create or import a tournament first.");return;}const target=rows.some(row=>row.key===previous)?previous:await chooseSaved(rows);if(target&&await loadProject(target))showEditor()}catch(e){resumeMessage(e.message)}};
$("back-setup").onclick=()=>{if(t?.finalizedAt||archiveBusy)return;clearResumeMarker();root.classList.remove("editor-open");root.querySelector(".workspace").hidden=true;root.querySelector(".landing").hidden=false;window.scrollTo(0,0);enterUI(root.querySelector(".landing-inner"),"setup-return",-1,200)};
if($("wizard-next")){
 const wizardClear=el("button","Clear names");wizardClear.type="button";wizardClear.id="arena-wizard-clear";$("wizard-fill").after(wizardClear);wizardClear.onclick=()=>{$("wizard-names").value="";$("wizard-names").dispatchEvent(new Event("input"));$("wizard-names").focus()};
 let step=0,players=false;const quickCreate=el("button","Quick create");quickCreate.type="button";quickCreate.id="wizard-quick-create";$("wizard-next").before(quickCreate);const wn=$("wizard-names"),list=()=>wn.value.split(/\r?\n/).map(s=>s.trim()).filter(Boolean),updateCount=()=>{const roster=list(),size=roster.length,min=routeMode==="3-game-guarantee"?4:2,valid=size>=min&&size<=64&&roster.every(n=>n.length<=100);const counter=$("wizard-count");counter.textContent=size+" participants";counter.dataset.valid=String(valid);wn.setAttribute("aria-invalid",String(!valid));$("wizard-roster-hint").textContent=valid?min+"–64 participants · one name per line":size<min?"Add "+(min-size)+" more participant"+(min-size===1?"":"s")+" to continue.":size>64?"Remove "+(size-64)+" participant"+(size-64===1?"":"s")+" to continue.":"Each name must be at most 100 characters.";if(valid&&$("wizard-error").dataset.kind==="roster"){$("wizard-error").textContent="";delete $("wizard-error").dataset.kind;}showPlan(routeMode,list(),{cycles:Number($("wizard-cycles").value),rounds:Number($("wizard-rounds").value),bestOf:Number($("wizard-best").value),thirdPlace:routeMode==="single-elimination"&&$("wizard-third-place").checked})};
 $("wizard-cycles").value=root.dataset.cycles;const routeMode=root.dataset.mode;const syncDrawField=()=>{$("wizard-draw-field").hidden=$("wizard-seed").value!=="random"};$("wizard-seed").addEventListener("change",syncDrawField);syncDrawField();
 $("wizard-third-place-field").hidden=routeMode!=="single-elimination";$("wizard-cycles-field").hidden=!["round-robin","league-schedule"].includes(routeMode);$("wizard-rounds-field").hidden=routeMode!=="swiss-system";$("wizard-points-field").hidden=!["round-robin","league-schedule","swiss-system","3-game-guarantee"].includes(routeMode);
 const queryCount=Number(new URLSearchParams(location.search).get("teams"));const initialCount=Number.isInteger(queryCount)&&queryCount>=(routeMode==="3-game-guarantee"?4:2)&&queryCount<=64?queryCount:Number(root.dataset.count);
 function useSample(){wn.value=Array.from({length:initialCount},(_,i)=>(players?"Player ":"Team ")+(i+1)).join("\n");updateCount()}
 // The sample action must honor the participant count selected on the explorer.
 $("open-example").onclick=()=>{if(Number(root.dataset.count)!==initialCount){mode.value=routeMode;count.value=initialCount;names.value=Array.from({length:initialCount},(_,i)=>"Team "+(i+1)).join("\n");cycles.value=root.dataset.cycles;if(!generate())return;}showEditor()};
 function setType(on){players=on;$("wizard-players").setAttribute("aria-pressed",String(on));$("wizard-teams").setAttribute("aria-pressed",String(!on));$("wizard-names-label").textContent=on?"Player names":"Team names";if(!wn.value||list().every(s=>/^(Team|Player) \d+$/.test(s)))useSample()}
 $("wizard-players").onclick=()=>setType(true);$("wizard-teams").onclick=()=>setType(false);$("wizard-fill").onclick=useSample;wn.oninput=updateCount;for(const id of ["wizard-cycles","wizard-rounds","wizard-best","wizard-third-place"])$(id).addEventListener("change",updateCount);useSample();
 function updateStep(direction=0){document.querySelectorAll("[data-wizard-step]").forEach(e=>e.hidden=Number(e.dataset.wizardStep)!==step);document.querySelectorAll("[data-step-indicator]").forEach(e=>{e.classList.toggle("current",Number(e.dataset.stepIndicator)===step);e.classList.toggle("done",Number(e.dataset.stepIndicator)<step);if(Number(e.dataset.stepIndicator)===step)e.setAttribute("aria-current","step");else e.removeAttribute("aria-current")});quickCreate.hidden=step!==0;$("wizard-back").hidden=step===0;$("wizard-next").textContent=step===3?"Create tournament":"Next ›";$("wizard-error").textContent="";delete $("wizard-error").dataset.kind;if(step===3)$("wizard-review").textContent=list().length+" participants · "+[...mode.options].find(o=>o.value===routeMode)?.text+" · "+$("wizard-courts").value+" courts";if(direction){const current=document.querySelector('[data-wizard-step="'+step+'"]');animateUI(current,[{opacity:.70,transform:"translateX("+(direction*10)+"px)"},{opacity:1,transform:"translateX(0)"}],230,"wizard");current?.querySelector("h2")?.focus({preventScroll:true})}}
 $("wizard-back").onclick=()=>{step=Math.max(0,step-1);updateStep(-1)};
 function validateWizardSettings(index){const section=document.querySelector('[data-wizard-step="'+index+'"]');for(const input of section.querySelectorAll("input")){const hidden=input.closest("[hidden]");if(hidden&&hidden!==section)continue;if(input.value===""||!input.checkValidity()){step=index;updateStep();input.focus();input.setAttribute("aria-invalid","true");input.addEventListener("input",()=>input.removeAttribute("aria-invalid"),{once:true});throw Error("Check the highlighted numeric settings.");}}}
 function createOrNext(quick=false){try{const roster=list(),min=routeMode==="3-game-guarantee"?4:2;if(roster.length<min||roster.length>64){$("wizard-error").dataset.kind="roster";if(step!==0){step=0;updateStep();$("wizard-error").dataset.kind="roster";}wn.focus();throw Error("Enter "+min+"–64 participant names.");}if(step===1||step===2)validateWizardSettings(step);
 validateRoster(roster);if(!quick&&step<3){step++;updateStep(1);return}
 validateWizardSettings(1);validateWizardSettings(2);
 let drawn=null;pendingDraw=null;if($("wizard-seed").value==="random"){const seed=$("wizard-draw-seed").value.trim();drawn=drawRoster(roster,seed?parseDrawSeed(seed):randomSeed());$("wizard-draw-seed").value=String(drawn.draw.seed);}const shuffled=drawn?drawn.names:roster.slice();
 mode.value=routeMode;count.value=shuffled.length;names.value=shuffled.join("\n");cycles.value=$("wizard-cycles").value;$("best-of").value=$("wizard-best").value;$("third-place").checked=routeMode==="single-elimination"&&$("wizard-third-place").checked;$("rounds").value=$("wizard-rounds").value;for(const key of ["win","draw","loss"])$("points-"+key).value=$("wizard-"+key).value;$("tie-rules").value=$("wizard-tie-rules").value;
 if(saveBusy||projectLoading||archiveBusy)throw Error("Finish the current local save first.");
 if(dirty&&!t?.matches.some(m=>m.result)&&!confirm("Create a new tournament? Unsaved changes to the current tournament will be discarded."))return;
 if(generate(false,false,drawn?.draw??null)){beginCreatedEvent();t.name=$("wizard-name").value.trim().slice(0,100)||(quick?"Tournament · "+new Date().toLocaleDateString("en-US"):"");for(const id of ["courts","duration","rest"])$(id).value=$("wizard-"+id).value;markDirty();showEditor()}else $("wizard-error").textContent=$("error").textContent;
 }catch(e){$("wizard-error").textContent=e.message}}
 $("wizard-next").onclick=()=>createOrNext();quickCreate.onclick=()=>{if(step!==0)return;createOrNext(true)};
 updateStep()
}
$("save").onclick=$("quick-save").onclick=()=>persist();
for(const id of scheduleFields)$(id).addEventListener("change",()=>{if(t?.finalizedAt||archiveBusy)return;
 logEvent("settings");invalidateSchedule();
  if(view==="schedule")render();
 markDirty();
});
$("load").onclick=async()=>{try{await loadProject(key)}catch(e){err(e.message)}};
$("new-project").onclick=async()=>{
 try{
  if(saveBusy||projectLoading)throw Error("A local project operation is in progress.");
  const name=prompt("Save a copy as a new local project. Enter its name:");
  if(!name?.trim())return;
  const target="project:"+name.trim().slice(0,80);
  if(target===key)throw Error("This is already the current project name.");
  await persist(target);
 }catch(e){err(e.message)}
};
$("projects").onchange=async()=>{const target=$("projects").value||pageKey;try{await loadProject(target)}catch(e){err(e.message)}finally{$("projects").value=key===pageKey?"":key;await refreshProjects().catch(()=>{})}};
$("autosave").onchange=()=>{try{localStorage.setItem("bracket-autosave",String($("autosave").checked))}catch{}if($("autosave").checked)markDirty();else clearTimeout(saveTimer)};
window.addEventListener("beforeunload",e=>{if(dirty){e.preventDefault();e.returnValue=""}});
(async()=>{
 try{
  // Restore the preference before any asynchronous list request. A list failure cannot block restoration.
  const preference=autoPreference(),marked=new URLSearchParams(location.search).get("workspace")==="1";
  let tabProject=null;try{if(marked)tabProject=sessionStorage.getItem(resumeSessionKey())}catch{}
  const reload=performance.getEntriesByType("navigation")[0]?.type==="reload";
  const previous=tabProject||(!marked&&reload?localStorage.getItem("bracket-project:"+pageKey)||pageKey:pageKey);
  const auto=(!!tabProject||(!marked&&reload))&&(previous.startsWith("event:")?preference!=="false":preference==="true");
  $("autosave").checked=auto;
  if(auto){await loadProject(previous,false).catch(e=>{if(e.message!=="No saved tournament for this project.")throw e;clearResumeMarker();$("autosave").checked=false;});}

 }catch(e){err("Could not restore the local tournament: "+e.message)}
 finally{await refreshProjects().catch(e=>console.warn("Could not list saved projects:",e.message));showSaveState()}
})();


initOffline();
