import {chromium} from "playwright";
import {mkdir,writeFile} from "node:fs/promises";
import {spawn} from "node:child_process";
const dest="release-evidence/ui/production";await mkdir(dest,{recursive:true});
const server=spawn("python3",["-m","http.server","4175","--directory","dist"],{stdio:"ignore"}),base="http://127.0.0.1:4175";
const routes=["/","/single-elimination/8-team/","/double-elimination/6-team/","/round-robin/","/swiss-system/","/league-schedule/","/3-game-guarantee/"];
const results=[];let failures=0,browser;
try{
 for(let i=0;i<40;i++){try{if((await fetch(base)).ok)break}catch{}await new Promise(r=>setTimeout(r,250))}
 browser=await chromium.launch();
 for(const route of routes)for(const width of [390,768,1440]){
  const page=await browser.newPage({viewport:{width,height:900},reducedMotion:"reduce"});const name=(route==="/"?"home":route.replace(/^\/|\/$/g,"").replaceAll("/","-"))+"-"+width;
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  try{
   await page.goto(base+route);await page.locator("#canvas svg").waitFor({state:"attached"});await page.evaluate(()=>document.fonts.ready);
   await page.locator("#plan-metrics strong").first().waitFor({state:"visible"});const landingGeometry=await page.evaluate(()=>{const r=s=>{const e=document.querySelector(s);if(!e)return null;const b=e.getBoundingClientRect();return {top:Math.round(b.top),bottom:Math.round(b.bottom),width:Math.round(b.width),height:Math.round(b.height)}};return {title:r(".landing h1"),preview:r("#live-preview"),primary:r("#explorer-start")||r("#wizard-next"),previewFits:(()=>{const p=document.querySelector("#plan-diagram"),s=p?.querySelector("svg");if(!s)return true;const a=p.getBoundingClientRect(),b=s.getBoundingClientRect();if(p.classList.contains("preview-expanded")){const style=getComputedStyle(p);return ["auto","scroll"].includes(style.overflowX)&&["auto","scroll"].includes(style.overflowY)&&p.clientWidth>0&&p.clientHeight>0;}return b.left>=a.left-1&&b.right<=a.right+1&&b.top>=a.top-1&&b.bottom<=a.bottom+1})(),horizontalOverflow:document.documentElement.scrollWidth>innerWidth+2}});await page.screenshot({path:dest+"/"+name+"-landing.png"});const landingVisible=await page.locator(".landing-panel").isVisible();await page.locator("#open-example").click();await page.screenshot({path:dest+"/"+name+".png"});
   const m=await page.evaluate(()=>{const rect=s=>{const e=document.querySelector(s);if(!e||!e.getClientRects().length)return null;const b=e.getBoundingClientRect();return {top:Math.round(b.top),width:Math.round(b.width),height:Math.round(b.height)}};return {header:rect("header"),title:rect("h1"),setup:rect(".quick-create"),canvas:rect("#canvas"),firstMatch:rect("#round-sheet .sheet-match"),mobileActionsFit:(()=>{if(innerWidth>700)return true;const b=document.querySelector("#toggle-settings");const tabs=document.querySelector(".view-tabs");return b.getBoundingClientRect().height<=45&&tabs.scrollWidth<=tabs.clientWidth+2})(),horizontalOverflow:document.documentElement.scrollWidth>innerWidth+2}});
   const colors=await page.evaluate(()=>{const r=s=>{const e=document.querySelector(s);if(!e)return null;const c=getComputedStyle(e);return {color:c.color,background:c.backgroundColor,border:c.borderColor}};return {title:r("#result-title"),header:r(".result-head"),primary:r("#toggle-settings"),canvas:r("#canvas")}});const gate=landingVisible&&landingGeometry.previewFits&&!landingGeometry.horizontalOverflow&&(!(route==="/"&&width===1440)||landingGeometry.preview?.bottom<=900)&&(!(route==="/"&&width===390)||landingGeometry.primary?.bottom<850)&&(route!=="/"||width===768||(width===1440?m.canvas?.top<430:m.firstMatch?.top<700));const pass=Boolean(gate&&m.mobileActionsFit&&!m.horizontalOverflow&&!errors.length);if(!pass)failures++;
   results.push({route,width,landingGeometry,...m,colors,errors,pass});console.log(name,JSON.stringify({landingGeometry,editor:m}),"pass",pass);
  }catch(e){failures++;results.push({route,width,pass:false,error:e.message});await page.screenshot({path:dest+"/"+name+"-error.png"}).catch(()=>{})}finally{await page.close()}
 }
}finally{if(browser)await browser.close();server.kill();await writeFile(dest+"/geometry.json",JSON.stringify({results,failures},null,2))}
if(failures)process.exitCode=1;
