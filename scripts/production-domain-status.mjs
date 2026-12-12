// Read-only diagnostics: distinguish DNS, HTTPS, redirects and actual deployed build.
import {Resolver} from "node:dns/promises";
import {mkdir,writeFile} from "node:fs/promises";
const dns=new Resolver({timeout:3500,tries:2});
const apex="bracketmakertools.com",www="www."+apex,preview="tournament-bracket-maker-64w.pages.dev";
const hosts=[apex,www,preview];
const lookup=async(host,type)=>{try{return {values:await dns.resolve(host,type)}}catch(e){return {error:e.code||e.message}}};
const records=await Promise.all(hosts.map(async host=>({host,records:Object.fromEntries(await Promise.all(["A","AAAA","CNAME",...(host===apex?["NS","MX"]:[])].map(async type=>[type,await lookup(host,type)])))})));
async function http(host,path){try{const res=await fetch("https://"+host+path,{redirect:"manual",signal:AbortSignal.timeout(12000)});const body=await res.text();return {host,path,status:res.status,location:res.headers.get("location"),robots:res.headers.get("x-robots-tag"),metaRobots:body.match(/<meta name="robots" content="([^"]+)"/)?.[1]??null,canonical:body.match(/<link rel="canonical" href="([^"]+)"/)?.[1]??null,brand:body.includes("Bracket Maker Tools"),workspace:body.includes('src="/assets/app.mjs"'),contact:body.includes("contact@bracketmakertools.com"),unexpectedAppLink:body.includes('href="https://app.bracketmakertools.com/'),sitemapCount:path==="/sitemap.xml"?[...body.matchAll(/<loc>/g)].length:null,sitemapAllApex:path==="/sitemap.xml"?[...body.matchAll(/<loc>([^<]+)<\/loc>/g)].every(m=>m[1].startsWith("https://"+apex+"/")):null};}catch(e){return {host,path,error:e.cause?.code||e.message}}}
const probes=await Promise.all([[apex,"/"],[apex,"/contact/"],[apex,"/robots.txt"],[apex,"/sitemap.xml"],[www,"/round-robin/?teams=8"],[apex,"/snapshot/"],[preview,"/"],[preview,"/round-robin/?teams=8"]].map(([h,p])=>http(h,p)));
const report={at:new Date().toISOString(),records,probes};await mkdir("release-evidence",{recursive:true});await writeFile("release-evidence/production-domain-status.json",JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
