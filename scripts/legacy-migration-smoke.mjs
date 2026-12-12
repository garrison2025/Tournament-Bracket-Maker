// Actual deployed old/new origins; synthetic records only. No account, real project
// access, or upload. If a future deliberate redirect is enabled, report that explicitly.
import {chromium} from "playwright";
import assert from "node:assert/strict";
import {readFile,mkdir,writeFile} from "node:fs/promises";
const old="https://tournament-bracket-maker-64w.pages.dev",apex="https://bracketmakertools.com",route="/single-elimination/4-team/",evidence={old,apex,route,status:"pending"};
const browser=await chromium.launch();
const context=await browser.newContext({viewport:{width:1440,height:900},acceptDownloads:true});
async function wait(read,predicate){for(let i=0;i<120;i++){if(predicate(await read()))return;await new Promise(r=>setTimeout(r,250));}throw Error("Timed out waiting for migration state");}
try{
 const p=await context.newPage();
 const response=await p.goto(old+route);
 assert.equal(response.status(),200);
 assert.equal(new URL(p.url()).origin,old,"Old origin must remain accessible for migration");
 const notice=p.locator("#legacy-domain-migration");
 await notice.waitFor();assert.equal(await notice.getByRole("link").getAttribute("href"),apex+route);
 await p.locator("#open-example").click();
 await p.locator("#score-next").click();
 await p.getByRole("button",{name:"Start match",exact:true}).click();
 await p.locator("#score-content input").nth(0).fill("7");
 await p.locator("#score-content input").nth(1).fill("2");
 await p.getByRole("button",{name:"Save result",exact:true}).click();
 await p.locator("#save").click();
 await p.locator('#project-state[data-state="saved"]').waitFor();
 const dl=p.waitForEvent("download");await p.locator("#json").click();const file=await(await dl).path(),raw=JSON.parse(await readFile(file,"utf8"));
 assert.equal(raw.project.matches[0].result.sa,7);assert.ok(raw.project.liveSessions[0].finishedAt);
 await p.goto(apex+route);assert.equal(new URL(p.url()).origin,apex);assert.equal(await p.locator("#legacy-domain-migration").count(),0);
 await p.locator("#open-example").click();
 p.on("dialog",d=>d.accept());
 await p.locator("#import").setInputFiles(file);
 await wait(()=>p.locator("#summary").textContent(),s=>s.includes("1 completed"));
 await p.locator("#save").click();await p.locator('#project-state[data-state="saved"]').waitFor();
 const migrated=p.waitForEvent("download");await p.locator("#json").click();const copy=JSON.parse(await readFile(await(await migrated).path(),"utf8"));
 assert.deepEqual(copy.project,raw.project);
 await p.goto(old+route);await p.locator("#legacy-domain-migration").waitFor();await p.locator("#legacy-domain-migration button").click();await p.locator(".saved-project-dialog").waitFor();assert.ok(await p.locator('.saved-project-dialog select[aria-label="Saved tournaments"] option').count());
 evidence.status="passed";evidence.validated=["legacy notice","JSON export","score and timing preserved on import","saved on official origin","old saved project remains accessible"];
 console.log("Legacy migration: synthetic score, actual timings and independent local saves verified");
}catch(e){evidence.status="failed";evidence.error=e.message;throw e;}finally{await context.close();await browser.close();await mkdir("release-evidence/arena-live-browser",{recursive:true});await writeFile("release-evidence/arena-live-browser/legacy-migration.json",JSON.stringify(evidence,null,2));}
