import {createTournament,resolve,record} from "../../../src/engine.mjs";
import {diagram,csv,label} from "../../../src/export.mjs";
import {palette as P} from "../../../src/theme.mjs";
const $=id=>document.getElementById(id);
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e};
const sample=["Northstar","Ironwood","Coastal FC","Red Hawks","Blue Harbor","Summit Club","River City","Westfield"];
let t=createTournament(sample),selected="M3",round=1,history=[],zoom=1;
record(t,"M1",3,1);record(t,"M2",2,0);
const playable=p=>["ready","completed"].includes(p.state);
const title=m=>m.round===Math.max(...t.matches.map(x=>x.round))?"Final":m.round===Math.max(...t.matches.map(x=>x.round))-1?"Semifinals":"Round "+m.round;
function snapshot(){history.push({t:structuredClone(t),selected,round});}
function select(id,focus=true){const m=t.matches.find(x=>x.id===id);if(!m||!playable(resolve(t).get(id)))return;selected=id;round=m.round;render();if(focus)$("sa").focus();}
function draw(){const light=document.documentElement.dataset.theme==="light",s=getComputedStyle(document.documentElement),v=x=>s.getPropertyValue("--"+x).trim(),replace=light?{[P.canvas]:v("canvas"),[P.surface]:v("surface"),[P.line]:v("line"),[P.ink]:v("ink"),[P.muted]:v("muted"),[P.secondary]:v("muted"),[P.connector]:v("control"),[P.accent]:v("accent"),[P.success]:v("win"),[P.successSoft]:v("wintint"),[P.subtle]:v("surface")}:{[P.darkBg]:v("canvas"),[P.darkCard]:v("surface"),[P.darkLine]:v("line"),[P.darkInk]:v("ink"),[P.darkMuted]:v("muted"),[P.darkConnector]:v("control"),[P.darkReady]:v("accent"),[P.darkSuccess]:v("win"),[P.darkWin]:v("wintint"),[P.darkWinInk]:v("win"),[P.darkSeed]:v("surface")};
 const canvas=$("canvas"),oldLeft=canvas.scrollLeft,oldTop=canvas.scrollTop;canvas.innerHTML=diagram(t,{interactive:true,theme:light?"light":"dark",layout:"standard"});
 const svg=canvas.querySelector("svg");svg.setAttribute("aria-label","Single elimination tournament bracket");
 for(const n of svg.querySelectorAll("[fill],[stroke]"))for(const k of ["fill","stroke"]){const a=n.getAttribute(k);if(replace[a])n.setAttribute(k,replace[a]);}
 const natural=Number(svg.getAttribute("width"));svg.style.width=Math.max(natural,canvas.clientWidth)*zoom+"px";
 const node=svg.querySelector('[data-match="'+selected+'"]');if(node)node.dataset.selected="true";canvas.scrollLeft=oldLeft;canvas.scrollTop=oldTop;
}
function render(){const st=resolve(t),completed=t.matches.filter(m=>st.get(m.id).state==="completed").length,ready=t.matches.filter(m=>st.get(m.id).state==="ready").length,total=t.matches.filter(m=>st.get(m.id).state!=="bye").length;
 $("summary").textContent="Single elimination · "+t.teams.length+" participants · "+total+" matches";$("count").textContent=completed+" / "+total+" complete";$("progress").max=total;$("progress").value=completed;$("ready").textContent=ready+" ready to score";$("undo").disabled=!history.length;
 const winner=st.get(t.final)?.winner;$("champ").hidden=!winner;$("champ").textContent=winner?"Champion · "+label(t,winner):"";
 const groups=[...new Set(t.matches.map(m=>m.round))];if(!groups.includes(round))round=groups[0];$("tabs").replaceChildren();for(const r of groups){const b=el("button",title(t.matches.find(m=>m.round===r)));b.type="button";b.setAttribute("aria-pressed",String(r===round));b.onclick=()=>{round=r;render();$("tabs").querySelector('[aria-pressed=true]')?.focus()};$("tabs").append(b);}
 $("matches").replaceChildren();for(const m of t.matches.filter(m=>m.round===round)){const p=st.get(m.id),b=el("button",undefined,"match");b.type="button";b.disabled=!playable(p);b.dataset.row=m.id;b.setAttribute("aria-current",String(selected===m.id));const meta=el("div",undefined,"match-meta");meta.append(el("span",m.id),el("span",p.state.toUpperCase()));b.append(meta);for(const [i,id] of [p.a,p.b].entries()){const pair=el("div",undefined,"pair"+(id&&p.winner===id?" won":""));pair.append(el("span",label(t,id)),el("strong",String(m.result?(i?m.result.sb:m.result.sa)??"—":"—")));b.append(pair)}b.onclick=()=>select(m.id);$("matches").append(b);}
 const match=t.matches.find(m=>m.id===selected),p=st.get(selected);$("match-title").textContent=match?match.id+" · "+title(match):"Choose a match";$("match-detail").textContent=p?.state==="completed"?"Edit recorded result":p?.state==="ready"?"Ready to play":"Awaiting participants";$("team-a").textContent=label(t,p?.a);$("team-b").textContent=label(t,p?.b);$("sa").value=match?.result?.sa??"";$("sb").value=match?.result?.sb??"";for(const k of ["sa","sb","save"])$(k).disabled=!p||!playable(p);$("error").textContent="";draw();}
 $("canvas").addEventListener("click",e=>{const m=e.target.closest("[data-match]");if(m)select(m.dataset.match)});
 $("canvas").addEventListener("keydown",e=>{const m=e.target.closest("[data-match]");if(m&&["Enter"," "].includes(e.key)){e.preventDefault();select(m.dataset.match)}});
 $("score").onsubmit=e=>{e.preventDefault();const a=$("sa").value,b=$("sb").value;if(a===""||b===""||!Number.isInteger(Number(a))||!Number.isInteger(Number(b))){$("error").textContent="Enter two whole scores.";return}const next=structuredClone(t);try{const cleared=record(next,selected,Number(a),Number(b));snapshot();t=next;const m=t.matches.find(x=>resolve(t).get(x.id).state==="ready");if(m){selected=m.id;round=m.round}render();$("feedback").textContent="Result recorded"+(cleared.length?" · "+cleared.length+" later result(s) cleared":"");if(m)$("sa").focus({preventScroll:true})}catch(err){$("error").textContent=err.message}};
 $("undo").onclick=()=>{const state=history.pop();if(state){({t,selected,round}=state);render();$("feedback").textContent="Last change undone"}};
 $("edit").onclick=()=>{$("names").value=t.teams.map(x=>x.name).join("\n");$("roster-error").textContent="";$("roster").showModal()};$("cancel").onclick=()=>$("roster").close();
 $("generate").onclick=()=>{try{const next=createTournament($("names").value.split(/\r?\n/).map(s=>s.trim()).filter(Boolean));snapshot();t=next;selected=t.matches.find(m=>resolve(t).get(m.id).state==="ready")?.id||t.matches[0].id;round=t.matches.find(m=>m.id===selected).round;$("roster").close();render()}catch(e){$("roster-error").textContent=e.message}};
 $("export").onclick=()=>{const url=URL.createObjectURL(new Blob([csv(t)],{type:"text/csv;charset=utf-8"})),a=document.createElement("a");a.href=url;a.download="matches.csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
 $("toggle").onclick=()=>{const on=document.body.classList.toggle("show-board");$("toggle").textContent=on?"Hide bracket":"Show bracket";$("toggle").setAttribute("aria-expanded",String(on));if(on)draw()};
 $("fit").onclick=()=>{const canvas=$("canvas"),svg=canvas.querySelector("svg");zoom=Math.min(1,canvas.clientWidth/Math.max(Number(svg.getAttribute("width")),canvas.clientWidth));draw();canvas.scrollTo(0,0)};
 $("zoom").onclick=()=>{zoom=Math.min(2,zoom+.25);draw()};
 $("theme").onclick=()=>{const light=document.documentElement.dataset.theme!=="light";document.documentElement.dataset.theme=light?"light":"dark";$("theme").textContent=light?"Dark appearance":"Light appearance";draw()};
 window.addEventListener("resize",draw);render();
