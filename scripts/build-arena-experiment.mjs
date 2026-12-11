// Reproduce the immutable, pre-integration candidate from its frozen source.
import {mkdtemp,cp,rm,mkdir} from "node:fs/promises";
import {resolve,join} from "node:path";
import {execFileSync} from "node:child_process";
const root=process.cwd(),scratch=await mkdtemp(join(root,".arena-baseline-"));
try{
 await cp("design/arena-v3/real-pages/frozen-review/source",scratch,{recursive:true});
 execFileSync(process.execPath,["scripts/build-arena-experiment.mjs"],{cwd:scratch,stdio:"inherit"});
 await rm("dist-arena-experiment",{recursive:true,force:true});
 await cp(join(scratch,"dist-arena-experiment"),"dist-arena-experiment",{recursive:true});
 await mkdir("release-evidence/arena-real-pages",{recursive:true});
 await cp(join(scratch,"release-evidence/arena-real-pages/build.json"),"release-evidence/arena-real-pages/build.json");
}finally{await rm(scratch,{recursive:true,force:true})}
