import {resolve} from "../../../src/engine.mjs";
import {label} from "../../../src/export.mjs";
export function roundTitle(model,m){if(model.mode!=="single-elimination")return /^(Grand final|Reset final|Placement )/.test(m.stage)?m.stage:m.stage+" · R"+m.round;const remaining=Math.max(...model.matches.map(x=>x.round))-m.round;return remaining===0?"Final":remaining===1?"Semifinals":remaining===2?"Quarterfinals":"Round "+m.round;}
export function arenaTree(model,{selected=null,interactive=false}={}){
 const st=resolve(model),ns="http://www.w3.org/2000/svg",make=(tag,attrs={},value)=>{const e=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));if(value!==undefined)e.textContent=value;return e};
 const all=[...new Set(model.matches.map(m=>m.stage+" / "+m.round))].map(k=>model.matches.filter(m=>m.stage+" / "+m.round===k)),upper=all.filter(ms=>ms[0].stage==="Winners"),lower=all.filter(ms=>ms[0].stage==="Losers"),finals=all.filter(ms=>["Grand final","Reset final"].includes(ms[0].stage)),W=210,H=58,C=294,step=98,pad=22,upperN=Math.max(1,...upper.map(ms=>ms.length)),lowerN=Math.max(0,...lower.map(ms=>ms.length)),lowerTop=60+(upperN-1)*step+H+112;
 const columns=Math.max(upper.length,lower.length),width=Math.max(350,pad*2+(columns+finals.length-1)*C+W),height=Math.max(220,lowerN?lowerTop+(lowerN-1)*step+H+28:60+(upperN-1)*step+H+28);
 const svg=make("svg",{width,height,viewBox:"0 0 "+width+" "+height,role:"group","aria-label":model.mode==="single-elimination"?"Single elimination tournament bracket":"Double elimination tournament bracket",class:"arena-bracket"}),positions=new Map();
 const column=(ms,i,top,max)=>{const x=pad+i*C;svg.append(make("text",{x,y:top-36,class:"round-title"},roundTitle(model,ms[0]).toUpperCase()),make("path",{d:"M"+x+" "+(top-25)+"h"+W,class:"edge"}));ms.forEach((m,j)=>positions.set(m.id,[x,top+((j+.5)*max/ms.length-.5)*step]));};
 upper.forEach((ms,i)=>column(ms,i,60,upperN));lower.forEach((ms,i)=>column(ms,i,lowerTop,lowerN));finals.forEach((ms,i)=>column(ms,columns+i,60,upperN));
 for(const m of model.matches){const [tx,ty]=positions.get(m.id);for(const ref of [m.a,m.b])if(ref&&typeof ref==="object"&&positions.has(ref.id)){const [x,y]=positions.get(ref.id),p=st.get(ref.id),sx=x+W,mid=(sx+tx)/2;svg.append(make("path",{d:"M"+sx+" "+(y+H/2)+" H"+mid+" V"+(ty+H/2)+" H"+tx,class:"edge"+(p.winner?" done":"")}));}}
 for(const m of model.matches){const p=st.get(m.id),[x,y]=positions.get(m.id),done=p.state==="completed",ready=p.state==="ready",status=done?"FINAL":ready?"READY":p.state.toUpperCase(),name=id=>id===undefined?"To be decided":label(model,id),fullA=name(p.a),fullB=name(p.b),g=make("g",{class:"node "+(done?"final":ready?"ready":"pending"),"data-node-id":m.id,"data-selected":String(m.id===selected)});
 if(interactive&&["ready","completed"].includes(p.state)){g.setAttribute("data-match",m.id);g.setAttribute("role","button");g.setAttribute("tabindex","0");g.setAttribute("aria-label",m.id+" "+fullA+" versus "+fullB+" · "+status);}
 g.append(make("title",{},fullA+" vs "+fullB),make("rect",{x,y,width:W,height:H,rx:6,class:"base"}),make("text",{x,y:y-8,class:"match-id"},m.id),make("text",{x:x+W,y:y-8,"text-anchor":"end",class:"match-status"},status));
 [p.a,p.b].forEach((id,i)=>{if(id&&p.winner===id)g.append(make("rect",{x:x+2,y:y+2+i*28,width:W-4,height:26,rx:4,class:"winner"}));const txt=make("text",{x:x+10,y:y+19+i*28,class:"name"},name(id));g.append(txt,make("text",{x:x+W-14,y:y+19+i*28,"text-anchor":"end",class:"score"},done?String((i?m.result?.sb:m.result?.sa)??"–"):"–"));});
 g.append(make("line",{x1:x+1,y1:y+29,x2:x+W-1,y2:y+29,class:"separator"}));svg.append(g);
 }

 return svg;
}
export function fitNames(svg){for(const n of svg.querySelectorAll(".name")){const raw=n.textContent;let text=raw;while(text.length>1&&n.getComputedTextLength()>153){text=Array.from(text).slice(0,-1).join("");n.textContent=text+"…";}if(!text)n.textContent="…";}}
