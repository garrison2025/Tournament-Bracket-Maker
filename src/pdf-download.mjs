// Dependency-free image PDF, using only locally generated print content.
// Raster pages preserve browser Unicode glyph rendering. Not searchable or fillable.
import {exportPalette} from "./export.mjs";
const encoder=new TextEncoder(),bytes=s=>encoder.encode(s);
const sizes={A4:[210,297],A3:[297,420],Letter:[215.9,279.4]};
const LIMIT=160, DPI=180;
function paperSize(paper,orientation){
 if(!Object.hasOwn(sizes,paper)||!["portrait","landscape"].includes(orientation))throw Error("Invalid paper settings.");
 const [a,b]=sizes[paper];return (orientation==="landscape"?[b,a]:[a,b]).map(x=>x*72/25.4);
}
function pdfBlob(images,width,height){
 const parts=[bytes("%PDF-1.4\n%"),new Uint8Array([226,227,207,211,10])],offsets=[0];let offset=parts.reduce((n,p)=>n+p.length,0);
 const push=p=>{parts.push(p);offset+=p.length};
 const obj=(id,body)=>{offsets[id]=offset;push(bytes(id+" 0 obj\n"));for(const p of body)push(typeof p==="string"?bytes(p):p);push(bytes("\nendobj\n"));};
 obj(1,["<< /Type /Catalog /Pages 2 0 R >>"]);
 obj(2,["<< /Type /Pages /Count "+images.length+" /Kids ["+images.map((_,i)=>(3+i*3)+" 0 R").join(" ")+"] >>"]);
 for(const [i,im] of images.entries()){
  const id=3+i*3,w=width.toFixed(3),h=height.toFixed(3),ops=bytes("q "+w+" 0 0 "+h+" 0 0 cm /Im0 Do Q\n");
  obj(id,["<< /Type /Page /Parent 2 0 R /MediaBox [0 0 "+w+" "+h+"] /Resources << /XObject << /Im0 "+(id+1)+" 0 R >> >> /Contents "+(id+2)+" 0 R >>"]);
  obj(id+1,["<< /Type /XObject /Subtype /Image /Width "+im.width+" /Height "+im.height+" /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length "+im.data.length+" >>\nstream\n",im.data,"\nendstream"]);
  obj(id+2,["<< /Length "+ops.length+" >>\nstream\n",ops,"endstream"]);
 }
 const xref=offset;push(bytes("xref\n0 "+offsets.length+"\n0000000000 65535 f \n"+offsets.slice(1).map(n=>String(n).padStart(10,"0")+" 00000 n \n").join("")+"trailer\n<< /Size "+offsets.length+" /Root 1 0 R >>\nstartxref\n"+xref+"\n%%EOF\n"));
 return new Blob(parts,{type:"application/pdf"});
}
function lines(ctx,text,width){
 const out=[];for(const para of String(text??"").split(/\r?\n/)){
  let row="";for(const ch of Array.from(para)){if(row&&ctx.measureText(row+ch).width>width){out.push(row);row=ch;}else row+=ch;}out.push(row);
 }return out;
}
async function imageFromSvg(svg){
 // Only the site's generated, self-contained SVG; never fetch external assets.
 if(svg.querySelector("image, foreignObject, script, use")||[...svg.querySelectorAll("*")].some(n=>[...n.attributes].some(a=>/^(?:href|xlink:href|on\w+)$/i.test(a.name))))throw Error("Unexpected SVG resource.");
 const url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)],{type:"image/svg+xml"}));
 try{return await new Promise((resolve,reject)=>{const im=new Image(),timer=setTimeout(()=>reject(Error("PDF diagram timed out.")),10000);im.onload=()=>{clearTimeout(timer);resolve(im)};im.onerror=()=>{clearTimeout(timer);reject(Error("PDF diagram rendering failed."))};im.src=url;});}finally{URL.revokeObjectURL(url)}
}
export async function printPDF(sections,{paper="A4",orientation="landscape"}={}){
 if(!sections.length||sections.length>LIMIT)throw Error("Choose up to 160 printable pages.");
 const [w,h]=paperSize(paper,orientation),scale=DPI/72,margin=28,usable=w-margin*2,bottom=h-margin-18,images=[];
 const canvas=document.createElement("canvas");canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
 const c=canvas.getContext("2d",{alpha:false});if(!c)throw Error("PDF canvas unavailable.");
 let colors=exportPalette();
 function start(title,subtitle,continued=false){
  c.setTransform(scale,0,0,scale,0,0);c.fillStyle="#fff";c.fillRect(0,0,w,h);c.fillStyle=colors.accent;c.textBaseline="top";c.font="bold 14px Arial, sans-serif";let y=margin;
  for(const line of lines(c,title+(continued?" (continued)":""),usable)){c.fillText(line,margin,y);y+=18}
  c.fillStyle="#111";c.font="10px Arial, sans-serif";for(const line of lines(c,subtitle,usable)){c.fillText(line,margin,y);y+=13}
  return y+8;
 }
 async function finish(){
  if(images.length>=LIMIT)throw Error("PDF exceeds 160 pages. Use a smaller event or another layout.");
  c.font="9px Arial, sans-serif";c.fillStyle="#555";c.textAlign="right";c.fillText("Page "+(images.length+1),w-margin,h-margin-9);c.textAlign="left";
  const blob=await new Promise((resolve,reject)=>canvas.toBlob(x=>x?resolve(x):reject(Error("PDF image encoding failed.")),"image/jpeg",.96));
  const data=new Uint8Array(await blob.arrayBuffer());images.push({width:canvas.width,height:canvas.height,data});
  if(images.reduce((n,p)=>n+p.data.length,0)>64*1024*1024)throw Error("PDF exceeds 64 MB. Choose fewer pages.");
  await new Promise(r=>setTimeout(r,0));
 }
 try{
  for(const section of sections){
   colors=exportPalette(section.dataset.exportTheme||"classic");
   const title=section.querySelector("h2")?.textContent||"Tournament",subtitle=section.querySelector("p")?.textContent||"";
   let y=start(title,subtitle);const svg=section.querySelector(".print-drawing svg"),table=section.querySelector("table");
   if(svg){
    const im=await imageFromSvg(svg);if(!im.naturalWidth||!im.naturalHeight)throw Error("Invalid diagram size.");
    const k=Math.min(usable/im.naturalWidth,(bottom-y)/im.naturalHeight);if(!(k>0))throw Error("PDF heading exceeds paper.");
    c.drawImage(im,margin+(usable-im.naturalWidth*k)/2,y,im.naturalWidth*k,im.naturalHeight*k);await finish();
   }else if(table){
    const rows=[...table.rows].map(r=>[...r.cells].map(td=>({text:td.textContent??"",head:td.tagName==="TH"})));
    if(!rows.length)throw Error("Empty print table.");
    const n=rows[0].length,header=rows[0].every(x=>x.head),weights=rows[0].map((x,i)=>n===2?[.28,.72][i]:/participant|^A$|^B$|^Name$/i.test(x.text)?2.1:/stage|start|end/i.test(x.text)?1.4:1);
    const total=weights.reduce((a,b)=>a+b,0),widths=weights.map(x=>usable*x/total);
    function rowInfo(row){const cells=row.map((td,i)=>{c.font=(td.head?"bold ":"")+"10px Arial, sans-serif";return lines(c,td.text,widths[i]-12)});return {cells,height:Math.max(26,...cells.map(x=>x.length*13+12))}}
    function draw(row,info){let x=margin;for(let i=0;i<n;i++){const td=row[i],cw=widths[i];if(td.head){c.fillStyle=colors.header;c.fillRect(x,y,cw,info.height)}c.strokeStyle="#9da3aa";c.strokeRect(x,y,cw,info.height);c.font=(td.head?"bold ":"")+"10px Arial, sans-serif";c.fillStyle="#111";info.cells[i].forEach((l,j)=>c.fillText(l,x+6,y+6+j*13));x+=cw}y+=info.height}
    const headerInfo=header?rowInfo(rows[0]):null;
    if(header){if(y+headerInfo.height>bottom)throw Error("Table heading exceeds paper.");draw(rows[0],headerInfo)}
    for(const row of rows.slice(header?1:0)){if(row.length!==n)throw Error("Unexpected print table structure.");const info=rowInfo(row);if(y+info.height>bottom){await finish();y=start(title,subtitle,true);if(header)draw(rows[0],headerInfo)}if(y+info.height>bottom)throw Error("A print row is too large. Use landscape or A3.");draw(row,info)}
    await finish();
   }else throw Error("Unsupported print content.");
  }
  return {blob:pdfBlob(images,w,h),pages:images.length};
 }finally{canvas.width=1;canvas.height=1}
}
