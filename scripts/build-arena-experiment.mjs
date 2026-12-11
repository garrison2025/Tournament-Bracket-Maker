// Local-only experiment: build the unchanged production project, then patch a separate copy.
// Never point Cloudflare output to this directory. Do not reuse its release integrity manifest.
import {execFileSync} from "node:child_process";
import {cp,rm,mkdir,readFile,writeFile,readdir} from "node:fs/promises";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
const out="dist-arena-experiment";
execFileSync(process.execPath,["scripts/build.mjs"],{stdio:"inherit",env:{...process.env,BRACKET_TARGET:"preview"}});
await rm(out,{recursive:true,force:true});await cp("dist",out,{recursive:true});
const sha=b=>createHash("sha256").update(b).digest("hex");
const cssPath=out+"/assets/style.css",oldCSS=await readFile(cssPath,"utf8");
await writeFile(cssPath,oldCSS+"\n"+await readFile("design/arena-v3/real-pages/arena.css","utf8"));
const ep=out+"/assets/export.mjs";let source=await readFile(ep,"utf8");
const marker=' const state=resolve(t),nodes=new Map(),groups=new Map(),headers=[];';
assert.ok(source.includes(marker));source=source.replace("theme===\"dark\",color=dark?",'theme==="dark";let color=dark?');
assert.ok(source.includes("let color=dark?"),"interactive palette anchor missing");
source=source.replace(marker,` if(interactive&&!blank)color=dark?{bg:"#111614",card:"#1c2220",border:"#55635a",ink:"#f2f4ee",muted:"#a6b1a9",line:"#758579",ready:"#dfed95",confirmed:"#a0e8bc",win:"#253c2d",winInk:"#a0e8bc",seed:"#242d27",header:"#a6b1a9"}:{bg:"#e8ece3",card:"#ffffff",border:"#77897b",ink:"#1e2922",muted:"#4c5d52",line:"#77897b",ready:"#405d1b",confirmed:"#176244",win:"#e0efe3",winInk:"#176244",seed:"#f4f6f0",header:"#35483a"};
`+marker);
source=source.replace('win?"#7141c8":color.seed','win&&interactive?color.win:color.seed').replace('const scoreBg=dark?P.darkSeed:P.subtle','const scoreBg=color.seed').replace('win&&dark?"#7541d1":win?color.win:scoreBg','win?color.win:scoreBg');
await writeFile(ep,source);
let pages=0;async function walk(dir){for(const entry of await readdir(dir,{withFileTypes:true})){const p=dir+"/"+entry.name;if(entry.isDirectory())await walk(p);else if(entry.name.endsWith(".html")){let h=await readFile(p,"utf8");h=h.replace('<html lang="en">','<html lang="en" data-arena-experiment="true">').replaceAll("AURORA TOURNAMENT STUDIO","MATCH CONTROL / COMPETITION SETUP");await writeFile(p,h);pages++;}}}
await walk(out);
const orig=await readFile("dist/assets/engine.mjs"),copy=await readFile(out+"/assets/engine.mjs");assert.equal(sha(orig),sha(copy));
const {createTournament}=await import("../dist/assets/engine.mjs");const original=await import("../dist/assets/export.mjs"),arena=await import("../dist-arena-experiment/assets/export.mjs");const t=createTournament(Array.from({length:8},(_,i)=>"Team "+(i+1)));
assert.equal(arena.csv(t),original.csv(t));assert.equal(arena.diagram(t,{blank:true}),original.diagram(t,{blank:true}));assert.equal(arena.diagram(t),original.diagram(t));assert.notEqual(arena.diagram(t,{interactive:true,theme:"dark"}),original.diagram(t,{interactive:true,theme:"dark"}));
await mkdir("release-evidence/arena-real-pages",{recursive:true});await writeFile("release-evidence/arena-real-pages/build.json",JSON.stringify({scope:"isolated visual experiment; not release-ready",htmlFiles:pages,engineIdentical:true,csvIdentical:true,blankSvgIdentical:true,nonInteractiveSvgIdentical:true,originalStyleSha256:sha(oldCSS)},null,2));
