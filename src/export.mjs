import {resolve} from "./engine.mjs";
export const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
export function label(t,id){return id===null?"BYE":id===undefined?"TBD":t.teams.find(x=>x.id===id)?.name||"TBD"}
export function diagram(t,{blank=false,interactive=false,theme="light"}={}){
 const dark=interactive&&!blank&&theme==="dark",color=dark?{bg:"#111922",card:"#1b2733",border:"#405064",ink:"#f0f4f8",muted:"#a5b3c4",line:"#44566d",ready:"#b6ed5d",win:"#253d28",winInk:"#c5f58a",seed:"#2c3a49",header:"#a8b8c9"}:{bg:"#f7f8fa",card:"#fff",border:"#c3c8c1",ink:"#17201c",muted:"#515e55",line:"#89948a",ready:"#33734c",win:"#e2f4cb",winInk:"#26502d",seed:"#e9eee6",header:"#4c5b51"};
 const state=resolve(t),nodes=new Map(),groups=new Map(),headers=[];const W=208,H=66,C=256,G=100,pad=32;
 for(const m of t.matches){const k=m.stage+" / "+m.round;if(!groups.has(k))groups.set(k,[]);groups.get(k).push(m)}
 const winnerGroups=[...groups].filter(([k])=>k.startsWith("Winners / "));
 const lowerGroups=[...groups].filter(([k])=>k.startsWith("Losers / "));
 const finals=[...groups].filter(([k])=>k.startsWith("Grand final / ")||k.startsWith("Reset final / "));
 const pure=winnerGroups.length+lowerGroups.length+finals.length===groups.size&&winnerGroups.length>0;
 function column(ms,x,top,height,title){headers.push({x,y:top,title});const step=height/ms.length;ms.forEach((m,i)=>nodes.set(m.id,{x,y:Math.round(top+34+step*(i+.5)-H/2)}))}
 let width,height;
 if(pure){
  const upperHeight=Math.max(120,winnerGroups[0][1].length*G),lowerHeight=lowerGroups.length?Math.max(120,lowerGroups[0][1].length*G):0;
  const upperTop=30,lowerTop=upperTop+upperHeight+82;
  winnerGroups.forEach(([k,ms],i)=>column(ms,pad+i*C,upperTop,upperHeight,winnerGroups.length>1&&i===winnerGroups.length-1?"Winners final":"Winners · Round "+(i+1)));
  lowerGroups.forEach(([k,ms],i)=>column(ms,pad+i*C,lowerTop,lowerHeight,"Losers · Round "+(i+1)));
  const finalsX=Math.max(winnerGroups.length,lowerGroups.length);
  finals.forEach(([k,ms],i)=>column(ms,pad+(finalsX+i)*C,upperTop,Math.max(120,upperHeight+(lowerHeight?lowerHeight+52:0)),i===0?"Grand final":"Reset if required"));
  width=Math.max(350,pad*2+Math.max(winnerGroups.length,lowerGroups.length,finalsX+finals.length)*C-C+W);
  height=lowerHeight?lowerTop+lowerHeight+64:upperTop+upperHeight+64;
 }else{
  const list=[...groups];const max=Math.max(1,...list.map(([,ms])=>ms.length));
  list.forEach(([k,ms],i)=>column(ms,pad+i*C,30,Math.max(120,max*G),k.replace(" / "," · ")));
  width=Math.max(350,pad*2+list.length*C-C+W);height=Math.max(220,max*G+100);
 }
 if(width*height>36000000)throw Error("Diagram too large; use CSV or the match list.");
 let lines="",boxes="";
 for(const h of headers)boxes+='<text '+(interactive?'data-round-x="'+h.x+'" data-round-y="'+h.y+'" ':'')+'x="'+h.x+'" y="'+h.y+'" font-size="13" font-weight="700" fill="'+color.header+'">'+esc(h.title)+'</text><path d="M'+h.x+' '+(h.y+10)+'h'+W+'" stroke="'+color.border+'"/>';
 for(const m of t.matches){const {x,y}=nodes.get(m.id),p=state.get(m.id);
 [m.a,m.b].forEach((r,i)=>{if(r&&typeof r==="object"&&nodes.has(r.id)){const q=nodes.get(r.id),sx=q.x+W,sy=q.y+H/2,ey=y+17+i*33;let d;if(x>sx){const mid=(sx+x)/2;d="M"+sx+" "+sy+" H"+mid+" V"+ey+" H"+x}else{const mid=Math.max(sx,x+W)+20;d="M"+sx+" "+sy+" H"+mid+" V"+(ey-9)+" H"+(x-10)+" V"+ey+" H"+x}lines+='<path d="'+d+'" fill="none" stroke="'+color.line+'" stroke-width="1.4" '+(r.out==="loser"?'stroke-dasharray="4 5" opacity=".7"':'')+'/>'}});
 const nm=(id,ref)=>blank?"________________":id===undefined&&ref&&typeof ref==="object"?(ref.out==="loser"?"Loser ":"Winner ")+ref.id:label(t,id);
 const status=blank?"":p.state==="ready"?"READY":p.state==="completed"?"FINAL":p.state==="canceled"?"CANCELED":p.state==="bye"?"BYE":p.state==="not needed"?"SKIP":"PENDING";
 const live=!blank&&p.state==="ready",attr=interactive&&!blank&&["ready","completed"].includes(p.state)?' data-match="'+esc(m.id)+'" tabindex="0" role="button" aria-label="'+esc("Edit "+m.id+": "+nm(p.a,m.a)+" versus "+nm(p.b,m.b))+'"':'';
 boxes+='<g'+attr+'><title>'+esc(nm(p.a,m.a)+" vs "+nm(p.b,m.b))+'</title><rect x="'+x+'" y="'+y+'" width="'+W+'" height="'+H+'" rx="8" fill="'+color.card+'" stroke="'+(live?color.ready:color.border)+'" stroke-width="'+(live?1.6:1)+'"/>';
 [p.a,p.b].forEach((id,i)=>{const yy=y+i*33,win=!blank&&p.state==="completed"&&p.winner===id&&id!=null,score=blank||!m.result?"":i?m.result.sb:m.result.sa;
 if(win)boxes+='<rect x="'+(x+1)+'" y="'+(yy+1)+'" width="'+(W-2)+'" height="31" rx="5" fill="'+color.win+'"/><rect x="'+(x+1)+'" y="'+(yy+3)+'" width="3" height="27" rx="1.5" fill="'+color.ready+'"/>';
 const seed=blank?"":id==null?"–":id.replace(/^T/,"");if(seed)boxes+='<rect x="'+(x+9)+'" y="'+(yy+7)+'" width="20" height="19" rx="4" fill="'+color.seed+'"/><text x="'+(x+19)+'" y="'+(yy+20)+'" font-size="10" font-weight="700" text-anchor="middle" fill="'+color.muted+'">'+esc(seed)+'</text>';
 boxes+='<text x="'+(x+(blank?12:37))+'" y="'+(yy+21)+'" font-size="13" font-weight="'+(win?"700":"500")+'" fill="'+(win?color.winInk:id==null&&!blank?color.muted:color.ink)+'">'+esc(Array.from(nm(id,i?m.b:m.a)).slice(0,18).join(""))+'</text>';
 if(score!==null&&score!==undefined&&score!=="")boxes+='<text x="'+(x+W-11)+'" y="'+(yy+21)+'" text-anchor="end" font-size="13" font-weight="700" fill="'+color.ink+'">'+esc(score)+'</text>'});
 boxes+='<path d="M'+(x+1)+' '+(y+33)+'h'+(W-2)+'" stroke="'+color.border+'" opacity=".7"/><text x="'+x+'" y="'+(y-6)+'" font-size="10" font-weight="700" fill="'+(live?color.ready:color.muted)+'">'+esc(m.id+(status?" · "+status:""))+'</text></g>';
 }
 return '<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="'+height+'" viewBox="0 0 '+width+' '+height+'" font-family="Arial,sans-serif"><rect width="100%" height="100%" fill="'+color.bg+'"/>'+lines+boxes+'</svg>'
}
export function csv(t,slots=[]){const q=v=>{let s=String(v??"");if(/^\s*[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'};const state=resolve(t);return [["Match","Stage","Round","Participant A","Participant B","Score A","Score B","Status","Court","Start minute","End minute"],...t.matches.map(m=>{const p=state.get(m.id),slot=slots.find(s=>s.id===m.id);return [m.id,m.stage,m.round,label(t,p.a),label(t,p.b),m.result?.sa,m.result?.sb,p.state,slot?.court,slot?.start,slot?.end]})].map(r=>r.map(q).join(",")).join("\r\n")}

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
