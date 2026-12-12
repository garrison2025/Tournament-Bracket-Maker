// Exercise production-ready indexing without publishing or registering a real domain.
import {spawnSync} from "node:child_process";
import {readFile,readdir} from "node:fs/promises";
import assert from "node:assert/strict";
import {routes} from "../src/routes.mjs";
const pub="https://brackets.example",app="https://app.brackets.example",env={...process.env,BRACKET_TARGET:"public",BRACKET_PUBLIC_ORIGIN:pub,BRACKET_APP_ORIGIN:app,BRACKET_INDEX_PUBLIC:"1",BRACKET_TEST_ORIGINS:"0"};
function run(overrides){return spawnSync(process.execPath,["scripts/build.mjs"],{env:{...env,...overrides},encoding:"utf8"});}
for(const overrides of [{BRACKET_TARGET:"preview"},{BRACKET_TARGET:"app"},{BRACKET_PUBLIC_ORIGIN:"https://preview.pages.dev"},{BRACKET_APP_ORIGIN:pub}]){const r=run(overrides);assert.notEqual(r.status,0,"Unsafe indexing configuration accepted");}
const r=run({});if(r.status!==0)throw Error(r.stderr||r.stdout);
const sitemap=await readFile("dist-public/sitemap.xml","utf8"),locs=[...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);assert.deepEqual(locs,routes.map(x=>pub+x.path));assert.equal(new Set(locs).size,57);assert.match(await readFile("dist-public/robots.txt","utf8"),/Sitemap: https:\/\/brackets\.example\/sitemap\.xml/);
const headers=await readFile("dist-public/_headers","utf8");assert.ok(!/X-Robots-Tag:\s*noindex/i.test(headers));assert.ok(headers.includes("frame-ancestors 'none'"));
for(const p of routes){const h=await readFile("dist-public"+p.path+"index.html","utf8");assert.ok(h.includes('name="robots" content="index,follow"'));assert.ok(h.includes('rel="canonical" href="'+pub+p.path+'"'));assert.ok(h.includes('href="'+app+p.path+'"'));assert.ok(!/<(?:script|input|textarea|form|iframe)\b/i.test(h));}
for(const p of ["privacy/","about/","terms/","404.html"]){const h=await readFile("dist-public/"+p+(p.endsWith("/")?"index.html":""),"utf8");assert.ok(h.includes('name="robots" content="noindex,follow"'));}
assert.ok(!(await readdir("dist-public/assets")).some(x=>x.endsWith(".mjs")));assert.ok(!(await readdir("dist-public")).includes("snapshot"));assert.ok(!(await readdir("dist-public")).includes("sw.js"));
for(const out of ["dist","dist-app"]){assert.ok(!(await readdir(out)).includes("sitemap.xml"));assert.ok((await readFile(out+"/_headers","utf8")).includes("X-Robots-Tag: noindex, follow"));for(const p of routes){const h=await readFile(out+p.path+"index.html","utf8");assert.ok(h.includes('name="robots" content="noindex,follow"'));}}
console.log("57 production public canonical/sitemap routes; preview and app remain noindex; unsafe index configurations rejected");

// The one-project production default is selected by Cloudflare main, not by local CI.
const actual="https://bracketmakertools.com";
const defaults={...process.env,CF_PAGES:"1",CF_PAGES_BRANCH:"main"};
for(const k of ["BRACKET_TARGET","BRACKET_INDEX_PUBLIC","BRACKET_CONTACT_EMAIL","BRACKET_PUBLIC_ORIGIN","BRACKET_APP_ORIGIN"])delete defaults[k];
const prod=spawnSync(process.execPath,["scripts/build.mjs"],{env:defaults,encoding:"utf8"});if(prod.status!==0)throw Error(prod.stderr||prod.stdout);
const combinedSitemap=await readFile("dist/sitemap.xml","utf8");assert.deepEqual([...combinedSitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]),routes.map(x=>actual+x.path));
for(const route of routes){const h=await readFile("dist"+route.path+"index.html","utf8");assert.ok(h.includes('name="robots" content="index,follow"'));assert.ok(h.includes('rel="canonical" href="'+actual+route.path+'"'));assert.ok(h.includes('src="/assets/app.mjs"'));assert.ok(h.includes("Bracket Maker Tools"));assert.ok(!h.includes("app.bracketmakertools.com"));}
const contact=await readFile("dist/contact/index.html","utf8");assert.ok(contact.includes("mailto:contact@bracketmakertools.com"));assert.ok(contact.includes("<!--email_off-->")&&contact.includes("<!--/email_off-->"));
for(const path of ["contact/index.html","privacy/index.html","about/index.html","terms/index.html","snapshot/index.html","404.html"]){assert.ok((await readFile("dist/"+path,"utf8")).includes('name="robots" content="noindex,follow"'));}
const combinedHeaders=await readFile("dist/_headers","utf8");assert.ok(!combinedHeaders.split("\n\n")[0].includes("X-Robots-Tag"));assert.ok(combinedHeaders.includes("https://tournament-bracket-maker-64w.pages.dev/*\n  X-Robots-Tag: noindex"));assert.ok(combinedHeaders.includes("https://:version.tournament-bracket-maker-64w.pages.dev/*\n  X-Robots-Tag: noindex"));assert.ok(combinedHeaders.includes("https://bracketmakertools.com/*\n  ! X-Robots-Tag"));assert.ok(combinedHeaders.indexOf("https://bracketmakertools.com/*\n  ! X-Robots-Tag")<combinedHeaders.indexOf("/assets/pdf/*\n  X-Robots-Tag: noindex"));assert.ok(combinedHeaders.includes("script-src 'self'"));assert.ok(combinedHeaders.includes("/sw.js\n  ! Cache-Control\n  Cache-Control: no-cache, max-age=0, must-revalidate, no-store\n  CDN-Cache-Control: no-store\n  Cloudflare-CDN-Cache-Control: no-store"));assert.ok(combinedHeaders.includes("/contact/\n  ! Cache-Control\n  Cache-Control: no-cache, no-transform"));assert.ok(combinedHeaders.includes("connect-src 'self'"));assert.ok((await readdir("dist")).includes("sw.js"));
const branch=spawnSync(process.execPath,["scripts/build.mjs"],{env:{...defaults,CF_PAGES_BRANCH:"feature-test"},encoding:"utf8"});if(branch.status!==0)throw Error(branch.stderr||branch.stdout);assert.ok(!(await readdir("dist")).includes("sitemap.xml"));assert.ok((await readFile("dist/_headers","utf8")).includes("X-Robots-Tag: noindex"));
console.log("Single-project production: 57 interactive indexed pages, official contact, noindex aliases, CSP, offline; feature preview remains noindex");
