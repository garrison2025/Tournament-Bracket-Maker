// Read-only preview deployment check. No credentials, deployment, indexing or production mutations.
import {readFile,readdir,mkdir,writeFile} from "node:fs/promises";
import {join} from "node:path";
import {createHash} from "node:crypto";
const hash=b=>createHash("sha256").update(b).digest("hex");
const dest="release-evidence/arena-cloudflare-preview";
await mkdir(dest,{recursive:true});
const origins=[
 {kind:"branch-preview",origin:"https://design-arena-match-control-v3.tournament-bracket-maker-64w.pages.dev"},
 {kind:"current-production",origin:"https://tournament-bracket-maker-64w.pages.dev"}
];
async function walk(dir,prefix=""){const paths=[];for(const e of await readdir(dir,{withFileTypes:true})){const p=prefix+e.name;if(e.isDirectory())paths.push(...await walk(join(dir,e.name),p+"/"));else if(!["_headers","_redirects","_routes.json"].includes(p))paths.push(p)}return paths.sort()}
const files=await walk("dist");
const expected=await Promise.all(files.map(async file=>({file,path:"/"+file.replace(/(^|\/)index\.html$/,"$1"),sha256:hash(await readFile(join("dist",file)))})));
const results=[];
for(const entry of origins){
 const initial=expected.find(x=>x.path==="/");
 const test=async item=>{try{
 const response=await fetch(entry.origin+item.path,{redirect:"manual",cache:"no-store",signal:AbortSignal.timeout(10000)});
 const body=Buffer.from(await response.arrayBuffer()),actual=hash(body),html=item.file.endsWith(".html");
 return {...item,status:response.status,actual,match:response.ok&&actual===item.sha256,noindex:html?(/<meta\s+name="robots"\s+content="noindex(?:,follow)?"/i.test(body.toString("utf8"))||/noindex/i.test(response.headers.get("x-robots-tag")||"")):null,location:response.headers.get("location")};
 }catch(e){return {...item,match:false,error:e.message}}};
 const first=await test(initial);
 let rows=[first];
 // If preview is missing/locked/wrong version, avoid unnecessary requests. Always record the five core files.
 const subset=first.match&&entry.kind==="branch-preview"?expected.filter(x=>x.path!=="/"):expected.filter(x=>["/single-elimination/8-team/","/assets/style.css","/assets/app.mjs","/assets/theme.mjs"].includes(x.path));
 for(let i=0;i<subset.length;i+=8)rows.push(...await Promise.all(subset.slice(i,i+8).map(test)));
 const full=rows.length===expected.length&&rows.every(x=>x.match&&x.noindex!==false);
 results.push({...entry,checked:rows.length,expected:expected.length,matches:rows.filter(x=>x.match).length,fullMatch:full,rows});
 console.log(entry.kind,JSON.stringify({checked:rows.length,matches:rows.filter(x=>x.match).length,fullMatch:full,root:first}));
}
await writeFile(dest+"/report.json",JSON.stringify({commit:process.env.GITHUB_SHA,scope:"native preview byte comparison; no deployment or approval",results},null,2));
if(!results[0].fullMatch){console.error("Branch preview NOT VERIFIED; production remains unchanged");process.exitCode=1}
