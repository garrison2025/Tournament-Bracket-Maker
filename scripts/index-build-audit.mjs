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
