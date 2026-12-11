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
// A's flat cards and compact rhythm, applied only to interactive standard trees.
// Preserve original group/conditional/third-place topology and all navigation attributes.
const oldGeometry='W=preview?174:compact?190:208,H=compact?62:interactive?88:66,C=preview?210:compact?242:256,G=preview?82:compact?102:interactive?126:100';
assert.ok(source.includes(oldGeometry),"geometry anchor missing");
source=source.replace(oldGeometry,'W=preview?174:compact&&!blank?210:compact?190:208,H=compact?62:interactive?88:66,C=preview?210:compact&&!blank?278:compact?242:256,G=preview?82:compact&&!blank?96:compact?102:interactive?126:100');
const oldTitle='winnerGroups.length>1&&i===winnerGroups.length-1?"Final":"Round "+(i+1)';
assert.ok(source.includes(oldTitle),"round title anchor missing");
source=source.replace(oldTitle,'interactive&&!blank&&t.mode==="single-elimination"?(winnerGroups.length-i===1?"Final":winnerGroups.length-i===2?"Semifinals":winnerGroups.length-i===3?"Quarterfinals":"Round "+(i+1)):'+oldTitle);
source=source.replace('avatar=dark&&compact&&!preview&&id!=null','avatar=false');
await writeFile(ep,source);
// Reuse the actual score editor and all its controls, rather than duplicate score handling.
const ap=out+"/assets/app.mjs";let app=await readFile(ap,"utf8");
function replaceOnce(s,a,b){assert.ok(s.includes(a)&&s.indexOf(a)===s.lastIndexOf(a),"Missing or ambiguous app anchor: "+a);return s.replace(a,b);}
app=replaceOnce(app,'let scoreReturn=null;',`let scoreReturn=null,arenaScoreModel=null,arenaScoreSaving=false;
const arenaScoreHome=document.createComment("Score editor origin");
$("score-dialog").before(arenaScoreHome);
const arenaDesktop=matchMedia("(min-width:1051px)");
function arenaCloseInline(){const d=$("score-dialog");if(d.open&&d.classList.contains("arena-inline")){scoreReturn=null;d.close();}}
arenaDesktop.addEventListener("change",arenaCloseInline);
`);
app=replaceOnce(app,'function render(){if(!t)return;', 'function render(){if(!t)return;if($("score-dialog").open&&$("score-dialog").classList.contains("arena-inline")&&!arenaScoreSaving&&arenaScoreModel!==t)arenaCloseInline();');
app=replaceOnce(app,'if(!dialog.open)scoreReturn={element:document.activeElement,id};selectedMatch=id;', 'if(!dialog.open)scoreReturn={element:document.activeElement,id};arenaScoreModel=t;selectedMatch=id;');
app=replaceOnce(app,'if(!saveResult(id,Number(scores[0].value),Number(scores[1].value),winner,forfeit))return;',`if(arenaScoreModel!==t)throw Error("Tournament changed. Reopen the match before saving.");
   let saved;arenaScoreSaving=true;try{saved=saveResult(id,Number(scores[0].value),Number(scores[1].value),winner,forfeit)}finally{arenaScoreSaving=false}if(!saved)return;`);
app=replaceOnce(app,'if(!dialog.open)dialog.showModal();','if(!dialog.open){if(arenaDesktop.matches&&view==="bracket"&&!document.body.classList.contains("presentation")){document.querySelector(".aurora-inspector").insertBefore(dialog,$("aurora-overview"));dialog.classList.add("arena-inline");dialog.show()}else{arenaScoreHome.after(dialog);dialog.classList.remove("arena-inline");dialog.showModal()}}');
app=replaceOnce(app,'dialog.classList.remove("inspector-open");if(dialog.open)return;','if(dialog.open)return;dialog.classList.remove("inspector-open","arena-inline");arenaScoreHome.after(dialog);arenaScoreModel=null;');
// Creator preview uses the actual seeded roster; the full tree is capped only visually.
app=replaceOnce(app,'const sampleNames=roster.slice(0,8),sample=createTournament(sampleNames,format,options);','const sampleNames=roster,sample=createTournament(sampleNames,format,options);');
app=replaceOnce(app,'if(roster.length>8)$("plan-note").textContent+=" Diagram illustrates 8 entrants; figures use all "+roster.length+".";','if(roster.length>8)$("plan-note").textContent+=" Full seeded tree · "+roster.length+" entrants. Expand or scroll to inspect every match.";');
app=replaceOnce(app,'const size=list().length,min=routeMode==="3-game-guarantee"?4:2,valid=size>=min&&size<=64;','const roster=list(),size=roster.length,min=routeMode==="3-game-guarantee"?4:2,valid=size>=min&&size<=64&&roster.every(n=>n.length<=100);');
app=replaceOnce(app,'size<min?"Add "+(min-size)+" more participant"+(min-size===1?"":"s")+" to continue.":"Remove "+(size-64)+" participant"+(size-64===1?"":"s")+" to continue."','size<min?"Add "+(min-size)+" more participant"+(min-size===1?"":"s")+" to continue.":size>64?"Remove "+(size-64)+" participant"+(size-64===1?"":"s")+" to continue.":"Each name must be at most 100 characters."');
app=replaceOnce(app,'if(step<3){step++;updateStep(1);return}', 'validateRoster(roster);if(step<3){step++;updateStep(1);return}');
app=replaceOnce(app,'if($("wizard-next")){','if($("wizard-next")){\n const wizardClear=el("button","Clear names");wizardClear.type="button";wizardClear.id="arena-wizard-clear";$("wizard-fill").after(wizardClear);wizardClear.onclick=()=>{$("wizard-names").value="";$("wizard-names").dispatchEvent(new Event("input"));$("wizard-names").focus()};');

// Creation preview follows appearance. Actual competition canvas keeps independent control.
app=replaceOnce(app,'panel.innerHTML=diagram(sample,{interactive:true,theme:"dark",layout:"preview"});','panel.innerHTML=diagram(sample,{interactive:true,theme:document.documentElement.dataset.uiTheme==="light"?"light":"dark",layout:"preview"});');
// Persist selected-match state independently from transient keyboard/locate highlight.
app=replaceOnce(app,'const arenaDesktop=matchMedia("(min-width:1051px)");',`const arenaDesktop=matchMedia("(min-width:1051px)");
function arenaMarkSelection(id){for(const n of document.querySelectorAll("#canvas [data-node-id],#round-sheet [data-node-id]")){if(id&&n.dataset.nodeId===id)n.setAttribute("data-arena-selected","true");else n.removeAttribute("data-arena-selected")}}
`);
app=replaceOnce(app,'arenaScoreModel=t;selectedMatch=id;err("");','arenaScoreModel=t;selectedMatch=id;arenaMarkSelection(id);err("");');
app=replaceOnce(app,'arenaScoreModel=null;const previous=scoreReturn;','arenaScoreModel=null;arenaMarkSelection(null);const previous=scoreReturn;');
app=replaceOnce(app,'renderRoundSheet(st)}','renderRoundSheet(st);if($("score-dialog").open)arenaMarkSelection(selectedMatch)}');
app=replaceOnce(app,'Math.max(.25,Math.min(1,($("canvas").clientWidth-24)/Number(svg.getAttribute("width"))))','Math.max(.25,Math.min(arenaDesktop.matches?1.12:1,($("canvas").clientWidth-24)/Number(svg.getAttribute("width"))))');
await writeFile(ap,app);
execFileSync(process.execPath,["--check",ap],{stdio:"inherit"});

let pages=0;async function walk(dir){for(const entry of await readdir(dir,{withFileTypes:true})){const p=dir+"/"+entry.name;if(entry.isDirectory())await walk(p);else if(entry.name.endsWith(".html")){let h=await readFile(p,"utf8");h=h.replace('<html lang="en">','<html lang="en" data-arena-experiment="true">').replaceAll("AURORA TOURNAMENT STUDIO","MATCH CONTROL / COMPETITION SETUP");await writeFile(p,h);pages++;}}}
await walk(out);
const orig=await readFile("dist/assets/engine.mjs"),copy=await readFile(out+"/assets/engine.mjs");assert.equal(sha(orig),sha(copy));
const {createTournament,record}=await import("../dist/assets/engine.mjs");const original=await import("../dist/assets/export.mjs"),arena=await import("../dist-arena-experiment/assets/export.mjs");const t=createTournament(Array.from({length:8},(_,i)=>"Team "+(i+1)));
record(t,"M1",3,1);
for(const mode of ["single-elimination","double-elimination","round-robin","league-schedule","swiss-system","group-stage","3-game-guarantee"]){
 const sample=mode==="single-elimination"?t:createTournament(Array.from({length:8},(_,i)=>"Team "+(i+1)),mode);
 assert.equal(arena.csv(sample),original.csv(sample),mode+" CSV changed");
 assert.equal(arena.diagram(sample,{blank:true}),original.diagram(sample,{blank:true}),mode+" blank SVG changed");
 assert.equal(arena.diagram(sample),original.diagram(sample),mode+" export SVG changed");
 assert.deepEqual(arena.printTiles(sample),original.printTiles(sample),mode+" print changed");
 assert.notEqual(arena.diagram(sample,{interactive:true,theme:"dark"}),original.diagram(sample,{interactive:true,theme:"dark"}));
}
assert.ok(arena.diagram(t,{interactive:true,theme:"dark"}).includes("Quarterfinals"));
assert.ok(arena.diagram(t,{interactive:true,theme:"dark"}).includes('data-edge-from="M1"'));
assert.ok(!/#7141c8|#7541d1/.test(arena.diagram(t,{interactive:true,theme:"dark"})));
await mkdir("release-evidence/arena-real-pages",{recursive:true});await writeFile("release-evidence/arena-real-pages/build.json",JSON.stringify({scope:"isolated visual experiment; not release-ready",htmlFiles:pages,engineIdentical:true,csvIdentical:true,blankSvgIdentical:true,nonInteractiveSvgIdentical:true,printTilesIdentical:true,formatsChecked:7,originalStyleSha256:sha(oldCSS)},null,2));
