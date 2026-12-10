import {resolve} from "./engine.mjs";
export const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
export function label(t,id){return id===null?"BYE":id===undefined?"TBD":t.teams.find(x=>x.id===id)?.name||"TBD"}
export function diagram(t,{blank=false}={}){
 const state=resolve(t),cols=new Map(),nodes=new Map();let max=0;
 for(const m of t.matches){const key=m.stage+" / "+m.round;if(!cols.has(key))cols.set(key,[]);cols.get(key).push(m)}
 const groups=[...cols],width=Math.max(360,groups.length*230+24),height=Math.max(160,...groups.map(([,ms])=>ms.length*84+65));if(width*height>36000000)throw Error("Diagram too large; use CSV or print the match list.");
 let lines="",boxes="";groups.forEach(([key,ms],i)=>{let x=i*230+16;boxes+='<text x="'+x+'" y="27" font-size="13" font-weight="700" fill="#42536a">'+esc(key)+'</text>';ms.forEach((m,j)=>nodes.set(m.id,{x,y:j*84+46}))});
 for(const m of t.matches){const {x,y}=nodes.get(m.id),p=state.get(m.id);[m.a,m.b].forEach((r,i)=>{if(r&&typeof r==="object"&&nodes.has(r.id)){const q=nodes.get(r.id),mid=q.x+204+(x-q.x-204)/2;lines+='<path d="M'+(q.x+204)+' '+(q.y+32)+' H'+mid+' V'+(y+19+i*26)+' H'+x+'" fill="none" stroke="#94a3b8" stroke-width="1.5"/>'}});
 const name=i=>blank?"____________":label(t,i);const score=(id,v)=>!blank&&m.result&&v!==null?" · "+v:"";
 boxes+='<g><rect x="'+x+'" y="'+y+'" width="204" height="64" rx="8" fill="#fff" stroke="#cbd5e1"/><path d="M'+x+' '+(y+32)+' h204" stroke="#e2e8f0"/><text x="'+(x+10)+'" y="'+(y+21)+'" font-size="12" fill="#152a40">'+esc((name(p.a)+score(p.a,m.result?.sa)+(p.state==="canceled"?" (X)":"")).slice(0,27))+'</text><text x="'+(x+10)+'" y="'+(y+51)+'" font-size="12" fill="#152a40">'+esc((name(p.b)+score(p.b,m.result?.sb)).slice(0,27))+'</text></g>'}
 return '<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="'+height+'" viewBox="0 0 '+width+' '+height+'" font-family="Arial,sans-serif"><rect width="100%" height="100%" fill="#f4f7fb"/>'+lines+boxes+'</svg>'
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
