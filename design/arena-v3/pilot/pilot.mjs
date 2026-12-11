import {createTournament,resolve,record} from "../../../src/engine.mjs";
import {csv,label} from "../../../src/export.mjs";
const $=id=>document.getElementById(id);
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e};
const sample=["Northstar","Ironwood","Coastal FC","Red Hawks","Blue Harbor","Summit Club","River City","Westfield"];
let t=createTournament(sample),selected="M3",round=1,history=[],zoom=1;
record(t,"M1",3,1);record(t,"M2",2,0);
const playable=p=>["ready","completed"].includes(p.state);
const title=m=>{const remaining=Math.max(...t.matches.map(x=>x.round))-m.round;return remaining===0?"Final":remaining===1?"Semifinals":remaining===2?"Quarterfinals":"Round "+m.round};
function snapshot(){history.push({t:structuredClone(t),selected,round});}
function select(id,focus=true){const m=t.matches.find(x=>x.id===id);if(!m||!playable(resolve(t).get(id)))return;selected=id;round=m.round;render();if(focus)$("sa").focus();}
// Screen-only geometry from approved A composition; actual pairings, scores and winners come exclusively from the production engine.
function draw(){
 const canvas=$("canvas"),oldLeft=canvas.scrollLeft,oldTop=canvas.scrollTop,st=resolve(t),ns="http://www.w3.org/2000/svg",make=(tag,attrs={},value)=>{const e=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));if(value!==undefined)e.textContent=value;return e};
 const groups=[...new Set(t.matches.map(m=>m.round))].map(r=>t.matches.filter(m=>m.round===r)),max=groups[0].length,W=210,H=58,C=294,step=98,pad=22,width=Math.max(350,pad*2+(groups.length-1)*C+W),height=Math.max(220,60+(max-1)*step+H+28);
 const svg=make("svg",{width,height,viewBox:"0 0 "+width+" "+height,role:"group","aria-label":"Single elimination tournament bracket",class:"arena-bracket"}),positions=new Map();
 groups.forEach((ms,i)=>{const x=pad+i*C;svg.append(make("text",{x,y:24,class:"round-title"},title(ms[0]).toUpperCase()),make("path",{d:"M"+x+" 35h"+W,class:"edge"}));ms.forEach((m,j)=>positions.set(m.id,[x,60+((j+.5)*max/ms.length-.5)*step]));});
 for(const m of t.matches){const [tx,ty]=positions.get(m.id);for(const ref of [m.a,m.b])if(ref&&typeof ref==="object"&&positions.has(ref.id)){const [x,y]=positions.get(ref.id),p=st.get(ref.id),sx=x+W,mid=(sx+tx)/2;svg.append(make("path",{d:"M"+sx+" "+(y+H/2)+" H"+mid+" V"+(ty+H/2)+" H"+tx,class:"edge"+(p.winner?" done":"")}));}}
 for(const m of t.matches){const p=st.get(m.id),[x,y]=positions.get(m.id),done=p.state==="completed",ready=p.state==="ready",status=done?"FINAL":ready?"READY":p.state.toUpperCase(),name=id=>id===undefined?"To be decided":label(t,id),fullA=name(p.a),fullB=name(p.b),g=make("g",{class:"node "+(done?"final":ready?"ready":"pending"),"data-node-id":m.id,"data-selected":String(m.id===selected)});
 if(playable(p)){g.setAttribute("data-match",m.id);g.setAttribute("role","button");g.setAttribute("tabindex","0");g.setAttribute("aria-label",m.id+" "+fullA+" versus "+fullB+" · "+status);}
 g.append(make("title",{},fullA+" vs "+fullB),make("rect",{x,y,width:W,height:H,rx:6,class:"base"}),make("text",{x,y:y-8,class:"match-id"},m.id),make("text",{x:x+W,y:y-8,"text-anchor":"end",class:"match-status"},status));
 [p.a,p.b].forEach((id,i)=>{if(id&&p.winner===id)g.append(make("rect",{x:x+2,y:y+2+i*28,width:W-4,height:26,rx:4,class:"winner"}));const txt=make("text",{x:x+10,y:y+19+i*28,class:"name"},name(id));g.append(txt,make("text",{x:x+W-14,y:y+19+i*28,"text-anchor":"end",class:"score"},done?String((i?m.result?.sb:m.result?.sa)??"–"):"–"));});
 g.append(make("line",{x1:x+1,y1:y+29,x2:x+W-1,y2:y+29,class:"separator"}));svg.append(g);
 }
 canvas.replaceChildren(svg);const available=canvas.clientWidth||width,normal=Math.max(width,available);svg.style.width=normal*zoom+"px";
 // Measure actual rendered font rather than assume character count fits. Full names remain in accessible labels and title.
 for(const n of svg.querySelectorAll(".name")){const raw=n.textContent;let text=raw;while(text.length>1&&n.getComputedTextLength()>W-57){text=Array.from(text).slice(0,-1).join("");n.textContent=text+"…";}if(!text)n.textContent="…";}
 canvas.scrollLeft=oldLeft;canvas.scrollTop=oldTop;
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
