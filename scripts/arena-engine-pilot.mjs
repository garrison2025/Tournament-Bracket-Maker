import {chromium} from "playwright";
import {spawn} from "node:child_process";
import {mkdir,readFile,writeFile} from "node:fs/promises";
import assert from "node:assert/strict";
const dest="release-evidence/arena-engine-pilot",base="http://127.0.0.1:4199/design/arena-v3/pilot/",results=[];
await mkdir(dest,{recursive:true});const server=spawn("python3",["-m","http.server","4199"],{stdio:"ignore"});let browser;
try{
 for(let i=0;i<40;i++){try{if((await fetch(base)).ok)break}catch{}await new Promise(r=>setTimeout(r,250))}
 browser=await chromium.launch();
 for(const width of [320,360,390,768,1024,1440,1920])for(const theme of ["dark","light"]){
 const page=await browser.newPage({viewport:{width,height:900},reducedMotion:"reduce",acceptDownloads:true});const errors=[];page.on("pageerror",e=>errors.push(e.message));const name=theme+"-"+width;
 try{
 await page.goto(base);await page.locator("#count").filter({hasText:"2 / 7 complete"}).waitFor();
 if(theme==="light")await page.locator("#theme").click();
 await page.screenshot({path:dest+"/"+name+".png"});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),"page overflow");
 if(width===1440){const g=await page.evaluate(()=>{const svg=document.querySelector("#canvas svg"),canvas=document.querySelector("#canvas"),last=svg.querySelector('[data-node-id="M4"] .base').getBoundingClientRect(),r=canvas.getBoundingClientRect();return {lastBottom:last.bottom,canvasBottom:r.bottom,legacy:[...svg.querySelectorAll("[fill],[stroke]")].filter(n=>["#6d38c2","#713bc4","#703bc5"].includes(n.getAttribute("fill")||n.getAttribute("stroke"))).length,background:getComputedStyle(canvas).backgroundImage,title:svg.querySelector(".round-title").textContent}});assert.ok(g.lastBottom<=g.canvasBottom+1&&g.lastBottom<=900,"Fourth match clipped: "+JSON.stringify(g));assert.equal(g.legacy,0);assert.match(g.background,/radial-gradient/);assert.equal(g.title,"QUARTERFINALS");}
 // Tie invalid; valid score immediately advances actual engine.
 await page.locator("#sa").fill("1");await page.locator("#sb").fill("1");await page.locator("#save").click();assert.match(await page.locator("#error").innerText(),/winner/);
 await page.locator("#sa").fill("3");await page.locator("#sb").fill("0");await page.locator("#save").click();assert.match(await page.locator("#count").innerText(),/3 \/ 7/);
 await page.locator("#undo").click();assert.match(await page.locator("#count").innerText(),/2 \/ 7/);
 // Finish real semifinal and change a preceding winner; verify downstream result invalidation.
 if(width<=900)await page.locator("#toggle").click();
 await page.locator('#canvas [data-match="M5"]').press("Enter");await page.locator("#sa").fill("4");await page.locator("#sb").fill("1");await page.locator("#save").click();
 await page.locator('#canvas [data-match="M1"]').press("Enter");await page.locator("#sa").fill("0");await page.locator("#sb").fill("3");await page.locator("#save").click();assert.match(await page.locator("#feedback").innerText(),/1 later result/);assert.match(await page.locator("#count").innerText(),/2 \/ 7/);
 const pending=page.waitForEvent("download");await page.locator("#export").click();const download=await pending;const bytes=await readFile(await download.path(),"utf8");assert.match(bytes,/"M1","Winners","1"/);assert.match(bytes,/"0","3","completed"/);
 await page.locator("#edit").click();await page.locator("#names").fill(["Équipe São Paulo "+ "W".repeat(35),...Array.from({length:63},(_,i)=>"Team "+(i+2))].join("\n"));await page.locator("#generate").click();assert.match(await page.locator("#summary").innerText(),/64 participants/);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),"large roster overflow");assert.deepEqual(errors,[]);await page.screenshot({path:dest+"/"+name+"-64.png"});results.push({width,theme,pass:true});
 }catch(e){results.push({width,theme,pass:false,error:e.message});console.log(name,e.message);await page.screenshot({path:dest+"/"+name+"-error.png"}).catch(()=>{})}finally{await page.close()}
 }
// All other supported format families use actual engine score and stage rules.
// 6 modes x 2 widths x 2 themes. The single-elimination checks above stay unchanged.
for(const mode of ["double-elimination","round-robin","league-schedule","swiss-system","group-stage","3-game-guarantee"])for(const width of [390,1440])for(const theme of ["dark","light"]){
 const page=await browser.newPage({viewport:{width,height:900},reducedMotion:"reduce"}),errors=[];page.on("pageerror",e=>errors.push(e.message));const name=mode+"-"+theme+"-"+width;
 try{
 await page.goto(base);await page.locator("#count").filter({hasText:"2 / 7 complete"}).waitFor();if(theme==="light")await page.locator("#theme").click();
 const n=["group-stage","3-game-guarantee"].includes(mode)?6:4;
 await page.locator("#edit").click();await page.locator("#format").selectOption(mode);await page.locator("#names").fill(Array.from({length:n},(_,i)=>"Team "+(i+1)).join("\n"));await page.locator("#generate").click();await page.locator("#summary").filter({hasText:n+" participants"}).waitFor();
 if(width===390)await page.locator("#toggle").click();await page.screenshot({path:dest+"/"+name+".png"});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
 if(mode==="double-elimination"){assert.ok(await page.locator(".round-title").filter({hasText:"LOSERS"}).count()>0);assert.ok(await page.locator(".round-title").filter({hasText:"RESET FINAL"}).count()>0);}
 else{assert.ok(await page.locator(".standings-panel table").count()>0);if(mode==="round-robin"||mode==="league-schedule"){await page.locator("#sa").fill("1");await page.locator("#sb").fill("1");await page.locator("#save").click();assert.match(await page.locator("#count").innerText(),/^1 \/ 6/);}}
 let scores=0,advances=0;for(let step=0;step<24;step++){
 if(await page.locator("#champ").isVisible())break;
 if(await page.locator("#save").isEnabled()){const a=await page.locator("#team-a").innerText(),b=await page.locator("#team-b").innerText(),title=await page.locator("#match-title").innerText();const left=Number(a.split(" ").at(-1)),right=Number(b.split(" ").at(-1)),forceReset=mode==="double-elimination"&&title.includes("Grand final");const awin=!forceReset&&left<right;await page.locator("#sa").fill(awin?"3":"0");await page.locator("#sb").fill(awin?"0":"3");await page.locator("#save").click();assert.equal(await page.locator("#error").innerText(),"");scores++;}
 else if(await page.locator("#advance").isVisible()&&await page.locator("#advance").isEnabled()){await page.locator("#advance").click();assert.equal(await page.locator("#stage-error").innerText(),"");advances++;}
 else break;
 // If no ready match is left, the previous completed match remains editable; stage action has priority.
 if(await page.locator("#advance").isVisible()&&await page.locator("#advance").isEnabled()){await page.locator("#advance").click();assert.equal(await page.locator("#stage-error").innerText(),"");advances++;}
 }
 assert.equal(await page.locator("#champ").isVisible(),true,"Event never reached completion");
 if(mode==="double-elimination")assert.match(await page.locator("#count").innerText(),/^7 \/ 7/);
 if(mode==="swiss-system"){assert.equal(advances,2);assert.match(await page.locator("#count").innerText(),/^6 \/ 6/);}
 if(mode==="3-game-guarantee"){assert.equal(advances,1);assert.match(await page.locator("#count").innerText(),/^9 \/ 9/);}
 if(mode==="group-stage")assert.equal(advances,1);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));assert.deepEqual(errors,[]);await page.screenshot({path:dest+"/"+name+"-complete.png"});results.push({mode,width,theme,pass:true,scores,advances});
 }catch(e){results.push({mode,width,theme,pass:false,error:e.message});console.log(name,e.message);await page.screenshot({path:dest+"/"+name+"-error.png"}).catch(()=>{})}finally{await page.close()}
}
// Creator: real preview and actual generated workspace, not a separate mock engine.
for(const mode of ["single-elimination","double-elimination","round-robin","league-schedule","swiss-system","group-stage","3-game-guarantee"])for(const width of [390,1440]){
 const page=await browser.newPage({viewport:{width,height:900},reducedMotion:"reduce"}),errors=[];page.on("pageerror",e=>errors.push(e.message));const name="create-"+mode+"-"+width;
 try{await page.goto(base+"?create=1");await page.locator("#create-screen").waitFor();await page.locator('#format-options [data-format="'+mode+'"]').click();
 await page.locator("#create-clear").click();assert.equal(await page.locator("#create-submit").isDisabled(),true);
 const n=mode==="3-game-guarantee"?6:8;await page.locator("#create-names").fill(Array.from({length:n},(_,i)=>"Team "+(i+1)).join("\n"));
 if(mode==="league-schedule"||mode==="round-robin")await page.locator("#create-cycles").selectOption("2");
 if(mode==="swiss-system")await page.locator("#create-rounds").fill("2");
 if(mode==="group-stage")await page.locator("#create-groups").fill("4");
 await page.locator("#event-name").fill("Winter Open");assert.equal(await page.locator("#create-submit").isEnabled(),true);
 const expected={"single-elimination":"7","double-elimination":"14–15","round-robin":"56","league-schedule":"56","swiss-system":"8","group-stage":"4","3-game-guarantee":"9"}[mode];
 assert.equal(await page.locator(".create-metric strong").first().innerText(),expected);
 if(["single-elimination","double-elimination"].includes(mode)){assert.ok(await page.locator(".preview-tree svg .node").count()>0);assert.equal(await page.locator(".preview-tree [data-match]").count(),0);}else assert.ok(await page.locator(".preview-fixture").count()>0);
 const geometry=await page.evaluate(()=>{window.scrollTo(0,0);const a=document.querySelector(".create-controls").getBoundingClientRect(),b=document.querySelector(".create-preview").getBoundingClientRect(),c=document.querySelector(".create-actions").getBoundingClientRect();return{a:a.top,b:b.top,previewBottom:b.bottom,actionTop:c.top,overflow:document.documentElement.scrollWidth>innerWidth+2}});
 if(width===1440)assert.ok(Math.abs(geometry.a-geometry.b)<=1,"Unaligned creator columns: "+JSON.stringify(geometry));assert.ok(geometry.actionTop>=geometry.previewBottom&&!geometry.overflow);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:dest+"/"+name+".png",fullPage:true});await page.screenshot({path:dest+"/"+name+"-viewport.png"});
 await page.locator("#create-submit").click();assert.equal(await page.locator("#workspace-title").textContent(),"Winter Open");assert.equal(await page.locator("#workspace-title").innerText(),"WINTER OPEN");assert.match(await page.locator("#count").innerText(),/^0 \/ /);assert.match(await page.locator("#summary").innerText(),new RegExp(n+" participants"));
 await page.locator("#undo").click();assert.equal(await page.locator("#workspace-title").textContent(),"Saturday Cup");assert.match(await page.locator("#count").innerText(),/^2 \/ 7/);assert.deepEqual(errors,[]);results.push({scope:"create",mode,width,pass:true});
 }catch(e){results.push({scope:"create",mode,width,pass:false,error:e.message});console.log(name,e.message);await page.screenshot({path:dest+"/"+name+"-error.png",fullPage:true}).catch(()=>{})}finally{await page.close()}
}
assert.equal(results.length,52);assert.equal(results.filter(r=>!r.pass).length,0);
}finally{await browser?.close();server.kill();await writeFile(dest+"/report.json",JSON.stringify({scope:"isolated real-engine pilot; not production",results},null,2))}
