// Read-only public reference capture. No accounts, submissions or bypasses.
import {chromium} from "playwright";
import {mkdir,writeFile} from "node:fs/promises";
const dest="release-evidence/reference";await mkdir(dest,{recursive:true});
const out=[];let browser;try{
browser=await chromium.launch({channel:"chrome",headless:true});
const pages=[["home","https://bracketmaker.app/"],["single","https://bracketmaker.app/single-elimination/"],["double","https://bracketmaker.app/double-elimination/6-team/"],["round-robin","https://bracketmaker.app/round-robin/"]];
for(const [name,url] of pages)for(const width of [1440,390]){
const page=await browser.newPage({viewport:{width,height:900},deviceScaleFactor:1,reducedMotion:"reduce"});
try{const response=await page.goto(url,{waitUntil:"domcontentloaded",timeout:18000});await page.waitForLoadState("load",{timeout:6000}).catch(()=>{});await page.evaluate(()=>Promise.race([document.fonts.ready,new Promise(r=>setTimeout(r,2000))]));
const data=await page.evaluate(()=>({title:document.title,heading:document.querySelector("h1")?.textContent,body:document.body.innerText.slice(0,1000),geometry:[...document.querySelectorAll("h1,header,main,form")].slice(0,12).map(e=>{const b=e.getBoundingClientRect(),s=getComputedStyle(e);return {tag:e.tagName,top:b.top,left:b.left,width:b.width,height:b.height,bg:s.backgroundColor,color:s.color,font:s.fontFamily}})}));
await page.screenshot({path:dest+"/"+name+"-"+width+".png",timeout:10000});out.push({name,width,url,status:response?.status(),...data});
}catch(e){out.push({name,width,url,error:e.message});await page.screenshot({path:dest+"/"+name+"-"+width+"-error.png",timeout:5000}).catch(()=>{})}finally{await page.close()}
}
}finally{await browser?.close();await writeFile(dest+"/reference.json",JSON.stringify(out,null,2))}
console.log(JSON.stringify(out.map(({name,width,status,heading,error})=>({name,width,status,heading,error}))));
