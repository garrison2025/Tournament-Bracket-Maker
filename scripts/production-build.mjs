// Actual production origin pair. No network calls, credentials or DNS changes.
import {spawnSync} from "node:child_process";
const target=process.argv[2];
if(!["public","app"].includes(target))throw Error("Choose public or app.");
const result=spawnSync(process.execPath,["scripts/build.mjs"],{stdio:"inherit",env:{...process.env,BRACKET_TARGET:target,BRACKET_PUBLIC_ORIGIN:"https://bracketmakertools.com",BRACKET_APP_ORIGIN:"https://app.bracketmakertools.com",BRACKET_CONTACT_EMAIL:"contact@bracketmakertools.com",BRACKET_TEST_ORIGINS:"0",BRACKET_INDEX_PUBLIC:target==="public"?(process.env.BRACKET_INDEX_PUBLIC||"0"):"0"}});
if(result.error)throw result.error;process.exit(result.status??1);
