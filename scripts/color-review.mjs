import {palette} from "../src/theme.mjs";
import {chromium} from "playwright";
import {mkdir,readFile,writeFile} from "node:fs/promises";
import {spawn,execFileSync} from "node:child_process";
import assert from "node:assert/strict";
const dest="release-evidence/color-review";await mkdir(dest,{recursive:true});
const variants={
"ink-paper":{ink:"#262922",secondary:"#42473e",muted:"#62675d",accent:"#333b32",accentHover:"#222a22",accentSoft:"#e9ede5",accentBorder:"#a6b19f",focus:"#6b8064",page:"#f6f5ef",surface:"#ffffff",subtle:"#faf9f5",canvas:"#f8f7f2",line:"#e0dfd6",control:"#bfc3b5",connector:"#a1a99a",shadow:"#222b2010",shadowStrong:"#222b2024",overlay:"#222b2075",success:"#19734b",successSoft:"#e8f5ed"},
"copper-clay":{ink:"#302722",secondary:"#51433b",muted:"#6b6057",accent:"#9a462c",accentHover:"#7b3521",accentSoft:"#faeee7",accentBorder:"#d9aa96",focus:"#b3684e",page:"#f7f3ed",surface:"#ffffff",subtle:"#fcf9f5",canvas:"#faf7f2",line:"#e6ddd3",control:"#c9bbaf",connector:"#b4a497",shadow:"#33241b12",shadowStrong:"#33241b26",overlay:"#33241b75",success:"#19734b",successSoft:"#e8f5ed"},
"iris-mist":{ink:"#282637",secondary:"#464357",muted:"#635f72",accent:"#59478e",accentHover:"#473572",accentSoft:"#f1edf8",accentBorder:"#b9abda",focus:"#8874bb",page:"#f6f4f7",surface:"#ffffff",subtle:"#faf8fb",canvas:"#f8f6fa",line:"#e1dce7",control:"#c4bccc",connector:"#ada3ba",shadow:"#29233712",shadowStrong:"#29233726",overlay:"#29233775",success:"#19734b",successSoft:"#e8f5ed"}
};
const original=await readFile("src/theme.mjs","utf8"),report=[];let browser,server;
const L=h=>{const v=h.slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);return v[0]*.2126+v[1]*.7152+v[2]*.0722};
const contrast=(a,b)=>(Math.max(L(a),L(b))+.05)/(Math.min(L(a),L(b))+.05);
try{
 browser=await chromium.launch({channel:"chrome"});
 for(const [name,changes] of Object.entries(variants)){
  const p={...palette,...changes};
  const pairs=[[p.ink,p.page],[p.ink,p.surface],[p.muted,p.surface],[p.muted,p.page],[p.accent,p.surface],[p.accent,p.accentSoft],[p.success,p.successSoft]];
  const minimum=Math.min(...pairs.map(([a,b])=>contrast(a,b)));assert.ok(minimum>=4.5,name+" contrast "+minimum);
  await writeFile("src/theme.mjs","export const palette=Object.freeze("+JSON.stringify(p)+");\nexport const themeCSS=':root{'+Object.entries(palette).map(([k,v])=>'--c-'+k.replace(/[A-Z]/g,x=>'-'+x.toLowerCase())+':'+v).join(';')+';}\\n';\n");
  execFileSync(process.execPath,["scripts/build.mjs"],{stdio:"ignore"});
  server=spawn("python3",["-m","http.server","4179","--directory","dist"],{stdio:"ignore"});const base="http://127.0.0.1:4179";
  for(let i=0;i<40;i++){try{if((await fetch(base)).ok)break}catch{}await new Promise(r=>setTimeout(r,250))}
  for(const width of [1440,390]){
   const page=await browser.newPage({viewport:{width,height:900},reducedMotion:"reduce"}),errors=[];page.on("pageerror",e=>errors.push(e.message));
   try{
    await page.goto(base);await page.locator("#plan-metrics strong").first().waitFor();await page.screenshot({path:dest+"/"+name+"-"+width+"-home.png"});
    assert.equal(await page.locator("#explorer-start").evaluate(e=>getComputedStyle(e).backgroundColor), "rgb("+p.accent.slice(1).match(/../g).map(x=>parseInt(x,16)).join(", ")+")");
    await page.goto(base+"/single-elimination/8-team/");await page.locator("#plan-metrics strong").first().waitFor();await page.screenshot({path:dest+"/"+name+"-"+width+"-creator.png"});
    await page.locator("#open-example").click();if(width===390)await page.locator("#round-sheet [data-sheet-match]:enabled").first().click();else await page.locator("#canvas svg [data-match]").first().press("Enter");
    await page.locator("#score-content input").nth(0).fill("3");await page.locator("#score-content input").nth(1).fill("1");await page.getByRole("button",{name:"Save result"}).click();assert.match(await page.locator("#summary").innerText(),/1 completed/);
    await page.screenshot({path:dest+"/"+name+"-"+width+"-editor.png"});
    assert.deepEqual(errors,[]);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),true);
    report.push({name,width,minimumContrast:minimum,passed:true});
   }finally{await page.close()}
  }
  server.kill();server=null;
 }
}finally{server?.kill();await browser?.close();await writeFile("src/theme.mjs",original);await writeFile(dest+"/report.json",JSON.stringify(report,null,2))}
