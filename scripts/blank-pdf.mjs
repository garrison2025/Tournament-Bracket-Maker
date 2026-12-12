import {Resvg} from "@resvg/resvg-js";
import {deflateSync} from "node:zlib";
import {diagram,printTiles} from "../src/export.mjs";
const PT=72/25.4,W=297*PT,H=210*PT;
const buf=x=>Buffer.isBuffer(x)?x:Buffer.from(x,"ascii");
const num=x=>Number(x.toFixed(3)).toString();
const str=x=>"("+String(x).replace(/[^\x20-\x7e]/g,"-").replace(/[\\()]/g,"\\$&")+")";
const text=(x,y,size,s)=>"BT /F1 "+size+" Tf 1 0 0 1 "+num(x)+" "+num(y)+" Tm "+str(s)+" Tj ET\n";
const slug=p=>p==="/"?"home":p.replace(/^\/|\/$/g,"").replaceAll("/","-");
export const blankPdfPath=r=>"/assets/pdf/"+slug(r.path)+"-blank.pdf";
export function blankPdfScope(r){return r.mode==="swiss-system"?"Opening round only; later pairings depend on results.":r.mode==="3-game-guarantee"?"Opening group stage only; generate placement/playoff matches after results.":r.mode==="double-elimination"?"Reset final is played only when required. Seed slots can include byes.":r.mode==="single-elimination"?"Seed slots can include byes. Use the online tool to identify automatic advances.":"Blank match slots; use the online pairing table to assign participants.";}
export function blankPdf(r,t){
 const plan=printTiles(t,{paper:"A4",orientation:"landscape",layout:"tiles",blank:true}),objects=[null,null,null];
 const add=v=>{objects.push(v);return objects.length-1;};
 const stream=(dict,data)=>Buffer.concat([buf("<< "+dict+" /Length "+data.length+" >>\nstream\n"),data,buf("\nendstream")]);
 const font=add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"),kids=[];
 // Render the unmodified, full-viewBox SVG exactly once. Do not hand a cropped SVG
 // to the native renderer (resvg 2.6.2 aborted on clipped geometry in CI).
 const svg=diagram(t,{blank:true}),dims=svg.match(/width="(\d+)" height="(\d+)" viewBox="0 0 \d+ \d+"/);
 if(!dims)throw Error("Blank diagram dimensions unavailable");
 const sw=Number(dims[1]),sh=Number(dims[2]),factor=sw*sh*4<=16000000&&Math.max(sw,sh)*2<=8192?2:1;
 console.log("Blank PDF source",r.path,sw,sh,"scale",factor,"tiles",plan.pages.length);
 const im=new Resvg(svg,{fitTo:{mode:"zoom",value:factor},font:{loadSystemFonts:true,defaultFontFamily:"DejaVu Sans"}}).render(),rgba=im.pixels;
 if(im.width!==sw*factor||im.height!==sh*factor||rgba.length!==im.width*im.height*4)throw Error("Unexpected full PDF raster dimensions");
 for(const [i,tile] of plan.pages.entries()){
  const [bx,by,bw0,bh0]=tile.box,tx=bx*factor,ty=by*factor,tw=bw0*factor,th=bh0*factor;
  if(![tx,ty,tw,th].every(Number.isInteger)||tx<0||ty<0||tw<1||th<1||tx+tw>im.width||ty+th>im.height)throw Error("Invalid PDF crop");
  const rgb=Buffer.alloc(tw*th*3);for(let y=0,k=0;y<th;y++){let j=((ty+y)*im.width+tx)*4;for(let x=0;x<tw;x++,j+=4,k+=3){const a=rgba[j+3];if(a!==255)throw Error("Blank diagram must have opaque background");rgb[k]=rgba[j];rgb[k+1]=rgba[j+1];rgb[k+2]=rgba[j+2];}}
  const image=add(stream("/Type /XObject /Subtype /Image /Width "+tw+" /Height "+th+" /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode",deflateSync(rgb,{level:6})));
  const [,,bw,bh]=tile.box,scale=Math.min(.75,(W-20*PT)/bw,(H-38*PT)/bh),dw=bw*scale,dh=bh*scale,x=(W-dw)/2,y=24*PT+(H-38*PT-dh)/2;
  const commands="0.13 0.16 0.20 rg\n"+text(10*PT,H-10*PT,16,r.h1+" | "+r.count+" entrants")+text(10*PT,H-16*PT,9,"Blank printable template | A4 landscape | Page "+(i+1)+" of "+plan.pages.length+" (row "+tile.row+", column "+tile.col+")")+"q "+num(dw)+" 0 0 "+num(dh)+" "+num(x)+" "+num(y)+" cm /Im1 Do Q\n"+text(10*PT,15*PT,9,blankPdfScope(r))+text(10*PT,10*PT,9,"bracketmakertools.com"+r.path+" | Handwrite names and scores; not a fillable form.");
  const contents=add(stream("",buf(commands)));
  kids.push(add("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 "+num(W)+" "+num(H)+"] /Resources << /Font << /F1 "+font+" 0 R >> /XObject << /Im1 "+image+" 0 R >> >> /Contents "+contents+" 0 R >>"));
 }
 objects[1]="<< /Type /Catalog /Pages 2 0 R >>";objects[2]="<< /Type /Pages /Count "+kids.length+" /Kids ["+kids.map(x=>x+" 0 R").join(" ")+"] >>";
 const chunks=[Buffer.from("%PDF-1.4\n%\xe2\xe3\xcf\xd3\n","latin1")],offsets=[0];let len=chunks[0].length;
 for(let i=1;i<objects.length;i++){offsets.push(len);const chunk=Buffer.concat([buf(i+" 0 obj\n"),buf(objects[i]),buf("\nendobj\n")]);chunks.push(chunk);len+=chunk.length;}
 chunks.push(buf("xref\n0 "+objects.length+"\n0000000000 65535 f \n"+offsets.slice(1).map(x=>String(x).padStart(10,"0")+" 00000 n \n").join("")+"trailer\n<< /Size "+objects.length+" /Root 1 0 R >>\nstartxref\n"+len+"\n%%EOF\n"));
 return Buffer.concat(chunks);
}
