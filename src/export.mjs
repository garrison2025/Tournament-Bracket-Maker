import {resolve} from "./engine.mjs";
import {palette as P} from "./theme.mjs";
import {calendarTime} from "./calendar.mjs";
export const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
export function label(t,id){return id===null?"BYE":id===undefined?"TBD":t.teams.find(x=>x.id===id)?.name||"TBD"}
export function diagram(t,{blank=false,interactive=false,theme="light",layout="standard"}={}){
 const dark=interactive&&!blank&&theme==="dark",color=dark?{bg:P.darkBg,card:P.darkCard,border:P.darkLine,ink:P.darkInk,muted:P.darkMuted,line:P.darkConnector,ready:P.darkReady,confirmed:P.darkSuccess,win:P.darkWin,winInk:P.darkWinInk,seed:P.darkSeed,header:P.darkMuted}:{bg:P.canvas,card:P.surface,border:P.line,ink:P.ink,muted:P.muted,line:P.connector,ready:P.accent,confirmed:P.success,win:P.successSoft,winInk:P.success,seed:P.subtle,header:P.secondary};
 const state=resolve(t),nodes=new Map(),groups=new Map(),headers=[];const preview=interactive&&layout==="preview",compact=interactive&&(layout==="standard"||preview),W=preview?174:compact?190:208,H=compact?62:interactive?88:66,C=preview?210:compact?242:256,G=preview?82:compact?102:interactive?126:100,pad=preview?16:compact?24:32,band=compact?0:interactive?22:0;
 for(const m of t.matches){const k=m.stage+" / "+m.round;if(!groups.has(k))groups.set(k,[]);groups.get(k).push(m)}
 const winnerGroups=[...groups].filter(([k])=>k.startsWith("Winners / "));
 const lowerGroups=[...groups].filter(([k])=>k.startsWith("Losers / "));
 const finals=[...groups].filter(([k])=>k.startsWith("Grand final / ")||k.startsWith("Reset final / "));
 const pure=winnerGroups.length+lowerGroups.length+finals.length===groups.size&&winnerGroups.length>0;
 function column(ms,x,top,height,title){headers.push({x,y:top,title});const step=height/ms.length;ms.forEach((m,i)=>nodes.set(m.id,{x,y:Math.round(top+34+step*(i+.5)-H/2)}))}
 let width,height,mirrored=false,centerX=0;const sections=[];
 if(interactive&&layout==="broadcast"&&t.mode==="single-elimination"&&pure&&winnerGroups.length>=2){
  mirrored=true;const levels=winnerGroups.length,span=Math.max(350,winnerGroups[0][1].length/2*126);width=pad*2+(2*levels-2)*C+W;height=span+100;centerX=pad+(levels-1)*C;
  winnerGroups.forEach(([k,ms],i)=>{const title=i===levels-1?"Championship":i===levels-2?"Semifinals":i===levels-3?"Quarterfinals":"Round "+(i+1);if(i===levels-1){headers.push({x:centerX,y:32,title});nodes.set(ms[0].id,{x:centerX,y:Math.round(height/2-H/2)});return}const half=ms.length/2,left=ms.slice(0,half),right=ms.slice(half);for(const [side,arr] of [[0,left],[1,right]]){const x=side?pad+(2*levels-2-i)*C:pad+i*C;headers.push({x,y:32,title});arr.forEach((m,j)=>nodes.set(m.id,{x,y:Math.round(65+(height-110)*(j+.5)/arr.length-H/2)}))}});
 }else if(pure){
  const upperHeight=Math.max(120,winnerGroups[0][1].length*G),lowerHeight=lowerGroups.length?Math.max(120,lowerGroups[0][1].length*G):0;
  const upperTop=compact&&lowerGroups.length?63:preview?22:30,lowerTop=upperTop+upperHeight+(preview?68:82);
  if(compact&&lowerGroups.length){sections.push({title:"Winners bracket",y:25},{title:"Losers bracket",y:lowerTop-38})}winnerGroups.forEach(([k,ms],i)=>column(ms,pad+i*C,upperTop,upperHeight,winnerGroups.length>1&&i===winnerGroups.length-1?"Final":"Round "+(i+1)));
  lowerGroups.forEach(([k,ms],i)=>column(ms,pad+i*C,lowerTop,lowerHeight,"Losers · Round "+(i+1)));
  const finalsX=Math.max(winnerGroups.length,lowerGroups.length);
  finals.forEach(([k,ms],i)=>column(ms,pad+(finalsX+i)*C,upperTop,Math.max(120,upperHeight+(lowerHeight?lowerHeight+52:0)),i===0?"Grand final":"Reset if required"));
  width=Math.max(350,pad*2+Math.max(winnerGroups.length,lowerGroups.length,finalsX+finals.length)*C-C+W);
  height=lowerHeight?lowerTop+lowerHeight+(preview?46:64):upperTop+upperHeight+(preview?46:64);
 }else{
  const list=[...groups];const max=Math.max(1,...list.map(([,ms])=>ms.length));
  list.forEach(([k,ms],i)=>column(ms,pad+i*C,30,Math.max(120,max*G),k.replace(" / "," · ")));
  width=Math.max(350,pad*2+list.length*C-C+W);height=Math.max(220,max*G+100);
 }
 if(width*height>36000000)throw Error("Diagram too large; use CSV or the match list.");
 let lines="",boxes="";for(const sec of sections)boxes+='<text x="'+pad+'" y="'+sec.y+'" font-size="19" font-weight="700" fill="'+color.ink+'">'+sec.title+'</text><path d="M'+pad+' '+(sec.y+11)+'H'+(width-pad)+'" stroke="'+color.border+'"/>';if(mirrored){const champion=state.get(t.final)?.winner;const cx=centerX+W/2,cy=height/2;boxes+='<path d="M'+cx+' 50V'+(height-32)+'" stroke="'+color.border+'" stroke-dasharray="3 7" opacity=".7"/><text x="'+cx+'" y="'+(cy-95)+'" text-anchor="middle" font-size="13" font-weight="700" letter-spacing="2" fill="'+color.ready+'">THE FINAL</text><text x="'+cx+'" y="'+(cy-57)+'" text-anchor="middle" font-size="32" fill="'+color.ready+'">✳</text><text x="'+cx+'" y="'+(cy+93)+'" text-anchor="middle" font-size="11" letter-spacing="2" fill="'+color.muted+'">CHAMPION</text><text x="'+cx+'" y="'+(cy+116)+'" text-anchor="middle" font-size="16" font-weight="700" fill="'+color.ink+'">'+esc(champion?Array.from(label(t,champion)).slice(0,23).join(""):"To be decided")+'</text>'}
 for(const h of headers)boxes+='<text '+(interactive?'data-round-x="'+h.x+'" data-round-y="'+h.y+'" ':'')+'x="'+h.x+'" y="'+h.y+'" font-size="13" font-weight="700" fill="'+color.header+'">'+esc(h.title)+'</text><path d="M'+h.x+' '+(h.y+10)+'h'+W+'" stroke="'+color.border+'"/>';
 for(const m of t.matches){const {x,y}=nodes.get(m.id),p=state.get(m.id);
 [m.a,m.b].forEach((r,i)=>{if(r&&typeof r==="object"&&nodes.has(r.id)){const q=nodes.get(r.id),sx=q.x+W,sy=q.y+H/2,ey=y+band+17+i*(compact?31:33);let d;if(mirrored&&q.x>x){const start=q.x,target=x+W,mid=(start+target)/2;d="M"+start+" "+sy+" H"+mid+" V"+ey+" H"+target}else if(x>sx){const mid=(sx+x)/2;d="M"+sx+" "+sy+" H"+mid+" V"+ey+" H"+x}else{const mid=Math.max(sx,x+W)+20;d="M"+sx+" "+sy+" H"+mid+" V"+(ey-9)+" H"+(x-10)+" V"+ey+" H"+x}const source=state.get(r.id),participant=i?p.b:p.a,confirmed=interactive&&source?.state==="completed"&&participant!=null&&source[r.out]===participant;lines+='<path '+(interactive?'data-edge-from="'+esc(r.id)+'" data-edge-to="'+esc(m.id)+'" data-edge-confirmed="'+String(confirmed)+'" ':"")+'d="'+d+'" fill="none" stroke="'+(confirmed?color.confirmed:color.line)+'" stroke-width="'+(confirmed?2:1.4)+'" '+(r.out==="loser"?'stroke-dasharray="4 5" opacity="'+(confirmed?1:.7)+'"':'')+'/>'}});
 const nm=(id,ref)=>blank?"________________":id===undefined&&ref&&typeof ref==="object"?(ref.out==="loser"?"Loser ":"Winner ")+ref.id:label(t,id);
 const status=blank?"":p.state==="ready"?"READY":p.state==="completed"?(m.result?.kind==="walkover"?"FORFEIT":"FINAL"):p.state==="walkover"?"WALKOVER":p.state==="void"?"VOID":p.state==="canceled"?"CANCELED":p.state==="bye"?"BYE":p.state==="not needed"?"SKIP":"PENDING";
 const live=!blank&&p.state==="ready",attr=interactive&&!blank&&["ready","completed"].includes(p.state)?' data-match="'+esc(m.id)+'" tabindex="0" role="button" aria-label="'+esc("Edit "+m.id+": "+nm(p.a,m.a)+" versus "+nm(p.b,m.b))+'"':'';
 boxes+='<g'+(interactive?' data-node-id="'+esc(m.id)+'"':"")+attr+'><title>'+esc(nm(p.a,m.a)+" vs "+nm(p.b,m.b))+'</title><rect x="'+x+'" y="'+y+'" width="'+W+'" height="'+H+'" rx="8" fill="'+color.card+'" stroke="'+(live?color.ready:color.border)+'" stroke-width="'+(live?1.6:1)+'"/>';
 if(interactive&&!compact)boxes+='<rect x="'+(x+1)+'" y="'+(y+1)+'" width="'+(W-2)+'" height="21" rx="4" fill="'+color.seed+'"/><text x="'+(x+10)+'" y="'+(y+15)+'" font-size="10" font-weight="700" fill="'+color.muted+'">'+esc(m.id)+'</text><text x="'+(x+W-10)+'" y="'+(y+15)+'" text-anchor="end" font-size="10" font-weight="700" fill="'+(live?color.ready:color.muted)+'">'+esc(status)+'</text>';
 if(compact)boxes+='<text x="'+x+'" y="'+(y-7)+'" font-size="10" font-weight="700" fill="'+(live?color.ready:color.muted)+'">'+esc(m.id+" · "+status)+'</text>';
 [p.a,p.b].forEach((id,i)=>{const yy=y+band+i*(compact?31:33),win=!blank&&["completed","walkover"].includes(p.state)&&p.winner===id&&id!=null,score=blank||!m.result?"":i?m.result.sb:m.result.sa;
 if(win)boxes+='<rect x="'+(x+1)+'" y="'+(yy+1)+'" width="'+(W-2)+'" height="31" rx="5" fill="'+color.win+'"/><rect x="'+(x+1)+'" y="'+(yy+3)+'" width="3" height="27" rx="1.5" fill="'+color.confirmed+'"/>';
 const seed=blank||compact?"":id==null?"–":id.replace(/^T/,"");if(seed)boxes+='<rect x="'+(x+9)+'" y="'+(yy+7)+'" width="20" height="19" rx="4" fill="'+color.seed+'"/><text x="'+(x+19)+'" y="'+(yy+20)+'" font-size="10" font-weight="700" text-anchor="middle" fill="'+color.muted+'">'+esc(seed)+'</text>';
 boxes+='<text x="'+(x+(blank||compact?10:37))+'" y="'+(yy+21)+'" font-size="'+(preview?14:13)+'" font-weight="'+(win?"700":"500")+'" fill="'+(win?color.winInk:id==null&&!blank?color.muted:color.ink)+'">'+esc(Array.from(nm(id,i?m.b:m.a)).slice(0,compact?18:18).join(""))+'</text>';
 if(compact&&!preview){const scoreBg=dark?P.darkSeed:P.subtle;boxes+='<rect x="'+(x+W-33)+'" y="'+(yy+1)+'" width="32" height="30" rx="3" fill="'+(win?color.win:scoreBg)+'"/><text x="'+(x+W-17)+'" y="'+(yy+20)+'" font-size="13" font-weight="700" text-anchor="middle" fill="'+color.ink+'">'+esc(score===null||score===undefined||score===""?"–":score)+'</text>'}else if(score!==null&&score!==undefined&&score!=="")boxes+='<text x="'+(x+W-11)+'" y="'+(yy+21)+'" text-anchor="end" font-size="13" font-weight="700" fill="'+color.ink+'">'+esc(score)+'</text>'});
 boxes+='<path d="M'+(x+1)+' '+(y+band+(compact?31:33))+'h'+(W-2)+'" stroke="'+color.border+'" opacity=".7"/>'+(interactive?"":'<text x="'+x+'" y="'+(y-6)+'" font-size="10" font-weight="700" fill="'+(live?color.ready:color.muted)+'">'+esc(m.id+(status?" · "+status:""))+'</text>')+'</g>';
 }
 return '<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="'+height+'" viewBox="0 0 '+width+' '+height+'" font-family="Arial,sans-serif"><rect width="100%" height="100%" fill="'+color.bg+'"/>'+lines+boxes+'</svg>'
}
export function csv(t,slots=[],calendar=null){const q=v=>{let s=String(v??"");if(/^\s*[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'};const state=resolve(t);return [["Match","Stage","Round","Participant A","Participant B","Score A","Score B","Status","Court","Start minute","End minute",...(calendar?["Start local","End local","Event time zone"]:[])],...t.matches.map(m=>{const p=state.get(m.id),slot=slots.find(s=>s.id===m.id);return [m.id,m.stage,m.round,label(t,p.a),label(t,p.b),m.result?.sa,m.result?.sb,p.state==="completed"&&m.result?.kind==="walkover"?"forfeit":p.state,slot?.court,slot?.start,slot?.end,...(calendar?[calendarTime(calendar,slot?.start),calendarTime(calendar,slot?.end),calendar.zone]:[])]})].map(r=>r.map(q).join(",")).join("\r\n")}

/** Tile a generated diagram into paper-sized viewports. Crop only at cell/column boundaries where practical. */
export function printTiles(t,{paper="A4",orientation="landscape",layout="tiles",blank=false}={}){
 const papers={A4:[210,297],Letter:[215.9,279.4],A3:[297,420]};
 if(!Object.hasOwn(papers,paper)||!["portrait","landscape"].includes(orientation)||!["fit","tiles"].includes(layout))throw Error("Invalid print settings.");
 const [short,long]=papers[paper],w=(orientation==="landscape"?long:short)-20,h=(orientation==="landscape"?short:long)-30;
 const svg=diagram(t,{blank});const match=svg.match(/width="(\d+)" height="(\d+)" viewBox="0 0 \d+ \d+"/);if(!match)throw Error("Diagram dimensions unavailable.");
 const width=Number(match[1]),height=Number(match[2]);const tileW=layout==="fit"?width:Math.max(230,Math.floor(w*96/25.4/230)*230),tileH=layout==="fit"?height:Math.max(84,Math.floor(h*96/25.4/84)*84);
 const cols=Math.ceil(width/tileW),rows=Math.ceil(height/tileH);if(cols*rows>160)throw Error("Too many pages. Use fit-to-page, A3 or the match list.");
 const pages=[];for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){const box=[x*tileW,y*tileH,Math.min(tileW,width-x*tileW),Math.min(tileH,height-y*tileH)];const [bx,by,bw,bh]=box;pages.push({row:y+1,col:x+1,box,svg:svg.replace(match[0],'width="'+bw+'" height="'+bh+'" viewBox="'+box.join(" ")+'"')})}return {pages,paper,orientation,cols,rows,width:w,height:h}
}
