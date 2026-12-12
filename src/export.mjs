import {resolve} from "./engine.mjs";
import {palette as P} from "./theme.mjs";
import {calendarTime} from "./calendar.mjs";
export const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
export function label(t,id){return id===null?"BYE":id===undefined?"TBD":t.teams.find(x=>x.id===id)?.name||"TBD"}
// Width estimates are bounded using SVG textLength; grapheme clusters stay intact.
const segmenter=typeof Intl.Segmenter==="function"?new Intl.Segmenter(undefined,{granularity:"grapheme"}):null;
const graphemes=value=>segmenter?Array.from(segmenter.segment(String(value)),x=>x.segment):Array.from(String(value));
const glyphWidth=(s,size)=>/^[ilI.,' :|!]$/.test(s)?size*.38:/^[a-z0-9]$/.test(s)?size*.64:/^[A-Z]$/.test(s)?size*.8:size*1.1;
const textWidth=(value,size)=>graphemes(value).reduce((n,s)=>n+glyphWidth(s,size),0);
function fitText(value,pixels,size=13){
 const parts=graphemes(value),width=s=>glyphWidth(s,size);
 let used=0,i=0;for(;i<parts.length;i++){if(used+width(parts[i])>pixels)break;used+=width(parts[i]);}if(i===parts.length)return String(value);
 while(i>0&&used+size>pixels){used-=width(parts[--i]);}return parts.slice(0,i).join("")+"…";
}
export const needsNameKey=t=>t.teams.some(q=>fitText(q.name,108)!==q.name);
export const exportPalettes=Object.freeze({
 classic:Object.freeze({accent:"#334155",header:"#edf0f3"}),
 ink:Object.freeze({accent:"#111111",header:"#ffffff",bg:"#ffffff",card:"#ffffff",border:"#777777",ink:"#111111",muted:"#444444",line:"#555555",ready:"#111111",confirmed:"#111111",win:"#f0f0f0",winInk:"#111111",seed:"#ffffff"}),
 arena:Object.freeze({accent:"#365b35",header:"#e6efe2",bg:"#f3f6ef",card:"#ffffff",border:"#80917b",ink:"#1e2922",muted:"#4c5d52",line:"#77897b",ready:"#405d1b",confirmed:"#176244",win:"#e0efe3",winInk:"#176244",seed:"#f4f6f0"})
});
export function exportPalette(name="classic"){if(!Object.hasOwn(exportPalettes,name))throw Error("Invalid export theme.");return exportPalettes[name];}
export function diagram(t,{blank=false,interactive=false,theme="light",layout="standard",geometry,exportTheme="classic"}={}){
 const dark=interactive&&!blank&&theme==="dark";let color=dark?{bg:P.darkBg,card:P.darkCard,border:P.darkLine,ink:P.darkInk,muted:P.darkMuted,line:P.darkConnector,ready:P.darkReady,confirmed:P.darkSuccess,win:P.darkWin,winInk:P.darkWinInk,seed:P.darkSeed,header:P.darkMuted}:{bg:P.canvas,card:P.surface,border:P.line,ink:P.ink,muted:P.muted,line:P.connector,ready:P.accent,confirmed:P.success,win:P.successSoft,winInk:P.success,seed:P.subtle,header:P.secondary};
 if(interactive&&!blank)color=dark?{bg:"#111614",card:"#1c2220",border:"#55635a",ink:"#f2f4ee",muted:"#a6b1a9",line:"#758579",ready:"#dfed95",confirmed:"#a0e8bc",win:"#253c2d",winInk:"#a0e8bc",seed:"#242d27",header:"#a6b1a9"}:{bg:"#e8ece3",card:"#ffffff",border:"#77897b",ink:"#1e2922",muted:"#4c5d52",line:"#77897b",ready:"#405d1b",confirmed:"#176244",win:"#e0efe3",winInk:"#176244",seed:"#f4f6f0",header:"#35483a"};
 if(!interactive){const selected=exportPalette(exportTheme);if(exportTheme!=="classic")color={...color,...selected,header:selected.accent};}
 const state=resolve(t),nodes=new Map(),groups=new Map(),headers=[];const preview=interactive&&layout==="preview",compact=interactive&&(layout==="standard"||preview),W=preview?174:compact&&!blank?210:compact?190:208,H=compact?62:interactive?88:66,C=preview?210:compact&&!blank?278:compact?242:256,G=preview?82:compact&&!blank?96:compact?102:interactive?126:100,pad=preview?16:compact?24:32,band=compact?0:interactive?22:0;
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
  if(compact&&lowerGroups.length){sections.push({title:"Winners bracket",y:25},{title:"Losers bracket",y:lowerTop-38})}winnerGroups.forEach(([k,ms],i)=>column(ms,pad+i*C,upperTop,upperHeight,interactive&&!blank&&t.mode==="single-elimination"?(winnerGroups.length-i===1?"Final":winnerGroups.length-i===2?"Semifinals":winnerGroups.length-i===3?"Quarterfinals":"Round "+(i+1)):winnerGroups.length>1&&i===winnerGroups.length-1?"Final":"Round "+(i+1)));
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
 if(geometry)geometry.cards=[...nodes.values()].map(p=>({x:p.x,y:Math.max(0,p.y-15),w:W,h:H+15}));
 let lines="",boxes="";for(const sec of sections)boxes+='<text x="'+pad+'" y="'+sec.y+'" font-size="19" font-weight="700" fill="'+color.ink+'">'+sec.title+'</text><path d="M'+pad+' '+(sec.y+11)+'H'+(width-pad)+'" stroke="'+color.border+'"/>';if(mirrored){const champion=state.get(t.final)?.winner;const cx=centerX+W/2,cy=height/2;boxes+='<path d="M'+cx+' 50V'+(height-32)+'" stroke="'+color.border+'" stroke-dasharray="3 7" opacity=".7"/><text x="'+cx+'" y="'+(cy-95)+'" text-anchor="middle" font-size="13" font-weight="700" letter-spacing="2" fill="'+color.ready+'">THE FINAL</text><text x="'+cx+'" y="'+(cy-57)+'" text-anchor="middle" font-size="32" fill="'+color.ready+'">✳</text><text x="'+cx+'" y="'+(cy+93)+'" text-anchor="middle" font-size="11" letter-spacing="2" fill="'+color.muted+'">CHAMPION</text><text x="'+cx+'" y="'+(cy+116)+'" text-anchor="middle" font-size="16" font-weight="700" fill="'+color.ink+'">'+esc(champion?Array.from(label(t,champion)).slice(0,23).join(""):"To be decided")+'</text>'}
 for(const h of headers)boxes+='<text '+(interactive?'data-round-x="'+h.x+'" data-round-y="'+h.y+'" ':'')+'x="'+h.x+'" y="'+h.y+'" font-size="13" font-weight="700" fill="'+color.header+'">'+esc(h.title)+'</text><path d="M'+h.x+' '+(h.y+10)+'h'+W+'" stroke="'+color.border+'"/>';
 for(const m of t.matches){const {x,y}=nodes.get(m.id),p=state.get(m.id);
 [m.a,m.b].forEach((r,i)=>{if(r&&typeof r==="object"&&nodes.has(r.id)){const q=nodes.get(r.id),sx=q.x+W,sy=q.y+H/2,ey=y+band+17+i*(compact?31:33);let d;if(mirrored&&q.x>x){const start=q.x,target=x+W,mid=(start+target)/2;d="M"+start+" "+sy+" H"+mid+" V"+ey+" H"+target}else if(x>sx){const mid=(sx+x)/2;d="M"+sx+" "+sy+" H"+mid+" V"+ey+" H"+x}else{const mid=Math.max(sx,x+W)+20;d="M"+sx+" "+sy+" H"+mid+" V"+(ey-9)+" H"+(x-10)+" V"+ey+" H"+x}const source=state.get(r.id),participant=i?p.b:p.a,confirmed=interactive&&source?.state==="completed"&&participant!=null&&source[r.out]===participant;lines+='<path '+(interactive?'data-edge-from="'+esc(r.id)+'" data-edge-to="'+esc(m.id)+'" data-edge-confirmed="'+String(confirmed)+'" ':"")+'d="'+d+'" fill="none" stroke="'+(confirmed?color.confirmed:color.line)+'" stroke-width="'+(confirmed?2:1.4)+'" '+(r.out==="loser"?'stroke-dasharray="4 5" opacity="'+(confirmed?1:.7)+'"':'')+'/>'}});
 const nm=(id,ref)=>blank?"________________":id===undefined&&ref&&typeof ref==="object"?(ref.out==="loser"?"Loser ":"Winner ")+ref.id:label(t,id);
 const status=blank?"":p.state==="ready"?"READY":p.state==="completed"?(m.result?.kind==="walkover"?"FORFEIT":"FINAL"):p.state==="walkover"?"WALKOVER":p.state==="void"?"VOID":p.state==="canceled"?"CANCELED":p.state==="bye"?"BYE":p.state==="not needed"?"SKIP":"PENDING";
 const live=!blank&&p.state==="ready",attr=interactive&&!blank&&["ready","completed"].includes(p.state)?' data-match="'+esc(m.id)+'" tabindex="0" role="button" aria-label="'+esc("Edit "+m.id+": "+nm(p.a,m.a)+" versus "+nm(p.b,m.b)+" · "+status+(m.result?.sa!=null&&m.result?.sb!=null?" · "+m.result.sa+" to "+m.result.sb:""))+'"':'';
 boxes+='<g'+(interactive?' data-node-id="'+esc(m.id)+'"':"")+attr+'><title>'+esc(nm(p.a,m.a)+" vs "+nm(p.b,m.b))+'</title><rect x="'+x+'" y="'+y+'" width="'+W+'" height="'+H+'" rx="8" fill="'+color.card+'" stroke="'+(live?color.ready:color.border)+'" stroke-width="'+(live?1.6:1)+'"/>';
 if(interactive&&!compact)boxes+='<rect x="'+(x+1)+'" y="'+(y+1)+'" width="'+(W-2)+'" height="21" rx="4" fill="'+color.seed+'"/><text x="'+(x+10)+'" y="'+(y+15)+'" font-size="10" font-weight="700" fill="'+color.muted+'">'+esc(m.id)+'</text><text x="'+(x+W-10)+'" y="'+(y+15)+'" text-anchor="end" font-size="10" font-weight="700" fill="'+(live?color.ready:color.muted)+'">'+esc(status)+'</text>';
 if(compact){if(preview)boxes+='<text x="'+x+'" y="'+(y-7)+'" font-size="10" font-weight="700" fill="'+(live?color.ready:color.muted)+'">'+esc(m.id+" · "+status)+'</text>';else{const statusColor=p.state==="completed"?color.confirmed:live?color.ready:color.muted;const badgeWidth=Math.max(49,status.length*6+14);boxes+='<text x="'+x+'" y="'+(y-8)+'" font-size="11" font-weight="700" fill="'+color.muted+'">'+esc(m.id)+'</text><rect x="'+(x+W-badgeWidth)+'" y="'+(y-21)+'" width="'+badgeWidth+'" height="17" rx="5" fill="'+color.seed+'" stroke="'+statusColor+'" stroke-width=".7"/><text x="'+(x+W-badgeWidth/2)+'" y="'+(y-9)+'" font-size="9" font-weight="700" text-anchor="middle" fill="'+statusColor+'">'+esc(status)+'</text>';}}
 [p.a,p.b].forEach((id,i)=>{const yy=y+band+i*(compact?31:33),win=!blank&&["completed","walkover"].includes(p.state)&&p.winner===id&&id!=null,score=blank||!m.result?"":i?m.result.sb:m.result.sa;
 if(win)boxes+='<rect x="'+(x+1)+'" y="'+(yy+1)+'" width="'+(W-2)+'" height="31" rx="5" fill="'+color.win+'"/><rect x="'+(x+1)+'" y="'+(yy+3)+'" width="3" height="27" rx="1.5" fill="'+color.confirmed+'"/>';
 const seed=blank||compact?"":id==null?"–":id.replace(/^T/,"");if(seed)boxes+='<rect x="'+(x+9)+'" y="'+(yy+7)+'" width="20" height="19" rx="4" fill="'+color.seed+'"/><text x="'+(x+19)+'" y="'+(yy+20)+'" font-size="10" font-weight="700" text-anchor="middle" fill="'+color.muted+'">'+esc(seed)+'</text>';
 const full=nm(id,i?m.b:m.a),avatar=false;
 if(avatar){const initials=Array.from(full.trim()).filter(c=>!/\s/u.test(c)).slice(0,2).join("").toUpperCase();boxes+='<circle cx="'+(x+17)+'" cy="'+(yy+16)+'" r="10" fill="'+(win&&interactive?color.win:color.seed)+'"/><text x="'+(x+17)+'" y="'+(yy+19)+'" font-size="8" font-weight="700" text-anchor="middle" fill="'+color.ink+'">'+esc(initials)+'</text>';}
 const font=preview?14:13,left=avatar?32:blank||compact?10:37,reserve=compact&&!preview?38:44,space=Math.max(20,W-left-reserve);
 const short=fitText(full,space,font),length=Math.max(1,Math.min(space,textWidth(short,font)));
 boxes+='<text x="'+(x+left)+'" y="'+(yy+21)+'" font-size="'+font+'" textLength="'+length.toFixed(2)+'" lengthAdjust="spacingAndGlyphs" font-weight="'+(win?"700":"500")+'" fill="'+(win?color.winInk:id==null&&!blank?color.muted:color.ink)+'">'+esc(short)+'</text>';
 if(compact&&!preview){const scoreBg=color.seed;boxes+='<rect x="'+(x+W-33)+'" y="'+(yy+1)+'" width="32" height="30" rx="6" fill="'+(win?color.win:scoreBg)+'"/><text x="'+(x+W-17)+'" y="'+(yy+20)+'" font-size="13" font-weight="700" text-anchor="middle" fill="'+color.ink+'">'+esc(fitText(score===null||score===undefined||score===""?"–":score,29))+'</text>'}else if(score!==null&&score!==undefined&&score!=="")boxes+='<text x="'+(x+W-11)+'" y="'+(yy+21)+'" text-anchor="end" font-size="13" font-weight="700" fill="'+color.ink+'">'+esc(fitText(score,37))+'</text>'});
 boxes+='<path d="M'+(x+1)+' '+(y+band+(compact?31:33))+'h'+(W-2)+'" stroke="'+color.border+'" opacity=".7"/>'+(interactive?"":'<text x="'+x+'" y="'+(y-6)+'" font-size="10" font-weight="700" fill="'+(live?color.ready:color.muted)+'">'+esc(m.id+(status?" · "+status:""))+'</text>')+'</g>';
 }
 return '<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="'+height+'" viewBox="0 0 '+width+' '+height+'" font-family="Arial,sans-serif"><rect width="100%" height="100%" fill="'+color.bg+'"/>'+lines+boxes+'</svg>'
}
export function workbookRows(t,slots=[],calendar=null,blank=false){
 const state=resolve(t),slotMap=new Map(slots.map(s=>[s.id,s]));
 const rows=[["Match","Stage","Round","Participant A","Participant B","Score A","Score B","Status","Court","Start minute","End minute",...(calendar?["Start local","End local","Time zone"]:[])]];
 for(const m of t.matches){const p=state.get(m.id),s=slotMap.get(m.id);
 rows.push([m.id,m.stage,m.round,blank?"":label(t,p.a),blank?"":label(t,p.b),blank?"":m.result?.sa??"",blank?"":m.result?.sb??"",blank?"":p.state,s?.court??"",s?.start??"",s?.end??"",...(calendar?[calendarTime(calendar,s?.start),calendarTime(calendar,s?.end),calendar.zone]:[])])}
 const sheets=[{name:"Matches",rows},{name:"Participants",rows:[["ID","Name"],...t.teams.map(q=>[q.id,blank?"":q.name])]}];
 if(blank)return sheets;
 // Keep detailed results separate from match wins; no unfinished scores become official results.
 const gameRows=[["Match","Game","Participant A ID","Participant B ID","Game score A","Game score B","Status"]];
 const drafts=new Map((t.matchday?.drafts??[]).map(q=>[q.id,q]));
 for(const m of t.matches){const p=state.get(m.id),draft=drafts.get(m.id),games=m.result?.games??draft?.games;if(!games)continue;for(const [i,g] of games.entries())gameRows.push([m.id,i+1,m.result?.a??draft.a,m.result?.b??draft.b,g[0],g[1],m.result?p.state:"In progress"]);}
 // Split large events below the workbook's 10,000-row per-sheet cap.
 for(let i=1;i<gameRows.length;i+=9999)sheets.push({name:i===1?"Game scores":"Game scores "+(Math.floor((i-1)/9999)+1),rows:[gameRows[0],...gameRows.slice(i,i+9999)]});
 if(t.matchday?.checkins?.length){const byId=new Map(t.matchday.checkins.map(q=>[q.id,q.at]));sheets.push({name:"Attendance",rows:[["Participant ID","Name","Checked in","Check-in UTC"],...t.teams.map(q=>[q.id,q.name,byId.has(q.id)?"Yes":"No",byId.has(q.id)?new Date(byId.get(q.id)).toISOString():""])]});}
 if(t.matchday?.timers?.length)sheets.push({name:"Match timers",rows:[["Match","Participant A ID","Participant B ID","Accumulated seconds","Running since UTC"],...t.matchday.timers.map(q=>[q.id,q.a,q.b,q.elapsedMs/1000,q.startedAt===null?"":new Date(q.startedAt).toISOString()])]});
 return sheets;
}
export function csv(t,slots=[],calendar=null){const q=v=>{let s=String(v??"");if(/^\s*[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'};const state=resolve(t);return [["Match","Stage","Round","Participant A","Participant B","Score A","Score B","Status","Court","Start minute","End minute",...(calendar?["Start local","End local","Event time zone"]:[])],...t.matches.map(m=>{const p=state.get(m.id),slot=slots.find(s=>s.id===m.id);return [m.id,m.stage,m.round,label(t,p.a),label(t,p.b),m.result?.sa,m.result?.sb,p.state==="completed"&&m.result?.kind==="walkover"?"forfeit":p.state,slot?.court,slot?.start,slot?.end,...(calendar?[calendarTime(calendar,slot?.start),calendarTime(calendar,slot?.end),calendar.zone]:[])]})].map(r=>r.map(q).join(",")).join("\r\n")}

/** Tile a generated diagram into paper-sized viewports. Crop only at cell/column boundaries where practical. */
export function printTiles(t,{paper="A4",orientation="landscape",layout="tiles",blank=false,exportTheme="classic"}={}){
 const papers={A4:[210,297],Letter:[215.9,279.4],A3:[297,420]};
 if(!Object.hasOwn(papers,paper)||!["portrait","landscape"].includes(orientation)||!["fit","tiles"].includes(layout))throw Error("Invalid print settings.");
 const [short,long]=papers[paper],w=(orientation==="landscape"?long:short)-20,h=(orientation==="landscape"?short:long)-30;
 const geometry={},svg=diagram(t,{blank,geometry,exportTheme});const match=svg.match(/width="(\d+)" height="(\d+)" viewBox="0 0 \d+ \d+"/);if(!match)throw Error("Diagram dimensions unavailable.");
 const width=Number(match[1]),height=Number(match[2]);
 // Find a boundary with a small overlap in an empty gap. If not possible, repeat
 // at least the full maximum card span so a cut card is complete on another tile.
 function segments(total,max,intervals){
  if(layout==="fit"||total<=max)return [[0,total]];
  const span=Math.max(16,...intervals.map(([a,b])=>b-a)),out=[];let start=0;
  while(start<total){const nominal=Math.min(total,start+max);if(nominal===total){out.push([start,total]);break;}
   const candidates=[nominal,...intervals.flatMap(([a,b])=>[a,b+16])].filter(x=>x<=nominal&&x>=start+max*.55).sort((a,b)=>b-a);
   const safe=candidates.find(x=>intervals.every(([a,b])=>b<=x-16||a>=x));
   const end=safe??nominal;out.push([start,end]);start=end-(safe===undefined?span+2:16);
   if(out.length>160)throw Error("Too many pages. Choose a larger paper or match list.");
  }return out;
 }
 const xs=segments(width,Math.floor(w*96/25.4),geometry.cards.map(p=>[p.x,p.x+p.w])),ys=segments(height,Math.floor(h*96/25.4),geometry.cards.map(p=>[p.y,p.y+p.h]));
 const cols=xs.length,rows=ys.length;if(cols*rows>160)throw Error("Too many pages. Use fit-to-page, A3 or the match list.");
 const pages=[];for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){const [bx,ex]=xs[x],[by,ey]=ys[y],bw=ex-bx,bh=ey-by,box=[bx,by,bw,bh];pages.push({row:y+1,col:x+1,box,svg:svg.replace(match[0],'width="'+bw+'" height="'+bh+'" viewBox="'+box.join(" ")+'"')})}return {pages,paper,orientation,cols,rows,width:w,height:h,cards:geometry.cards}
}
