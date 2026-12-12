// Transactional local saves, no remote access.
const OPEN_LIMIT=8000;
function db(){return new Promise((ok,fail)=>{
 let settled=false,r,timer;
 const reject=e=>{if(settled)return;settled=true;clearTimeout(timer);fail(e||Error("Local storage unavailable."));};
 try{r=indexedDB.open("bracketlab",1);}catch(e){reject(e);return;}
 timer=setTimeout(()=>reject(Error("Local database open timed out. Close other workspace tabs and retry.")),OPEN_LIMIT);
 r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains("projects"))r.result.createObjectStore("projects",{keyPath:"key"});};
 r.onblocked=()=>reject(Error("Local database blocked by another tab. Close other workspace tabs and retry."));
 r.onerror=()=>reject(r.error);
 r.onsuccess=()=>{const d=r.result;if(settled){d.close();return;}settled=true;clearTimeout(timer);d.onversionchange=()=>d.close();ok(d);};
})}
function transaction(d,mode,operation){return new Promise((ok,fail)=>{
 let tx,result,reason;
 try{tx=d.transaction("projects",mode);tx.oncomplete=()=>ok(result);tx.onabort=()=>fail(reason||tx.error||Error("Local transaction aborted."));tx.onerror=()=>{reason=reason||tx.error;};
 operation(tx.objectStore("projects"),v=>{result=v;},e=>{reason=e;try{tx.abort();}catch{fail(e);}});
 }catch(e){try{tx?.abort();}catch{}fail(e);}
})}
export async function load(key){const d=await db();try{return await transaction(d,"readonly",(s,set,abort)=>{const r=s.get(key);r.onsuccess=()=>set(r.result);r.onerror=()=>abort(r.error);});}finally{d.close();}}
export async function save(key,data,expected){
 if(typeof key!=="string"||!key||!Number.isSafeInteger(expected)||expected<0)throw Error("Invalid project save revision.");
 const d=await db();try{return await transaction(d,"readwrite",(s,set,abort)=>{const r=s.get(key);r.onerror=()=>abort(r.error);r.onsuccess=()=>{
 try{const revision=r.result?.revision||0;if(revision!==expected){abort(Error("A newer save exists. Load it or export this project first."));return;}
 if(!Number.isSafeInteger(revision+1))throw Error("Invalid project revision.");
 const next=revision+1,write=s.put({key,revision:next,data,updatedAt:Date.now()});write.onerror=()=>abort(write.error);set(next);
 }catch(e){abort(e);}
 };});}finally{d.close();}
}
export async function list(){const d=await db();try{return await transaction(d,"readonly",(s,set,abort)=>{const r=s.getAll();r.onsuccess=()=>{try{set(r.result.map(x=>({key:x.key,revision:x.revision,name:typeof x.data?.project?.name==="string"?x.data.project.name:"",count:Array.isArray(x.data?.project?.teams)?x.data.project.teams.length:0,mode:typeof x.data?.project?.mode==="string"?x.data.project.mode:"",finished:!!x.data?.project?.finalizedAt,updatedAt:Number.isFinite(x.updatedAt)?x.updatedAt:0})));}catch(e){abort(e);}};r.onerror=()=>abort(r.error);});}finally{d.close();}}

// Only generated event keys are deletable; they are never reused. An older tab
// cannot overwrite a deleted event because its expected revision is nonzero.
export async function removeEvent(key,expected){
 if(!/^event:[0-9a-f]{32}$/.test(key)||!Number.isSafeInteger(expected)||expected<1)throw Error("Only independent saved events can be deleted.");
 const d=await db();try{return await transaction(d,"readwrite",(s,set,abort)=>{const read=s.get(key);read.onerror=()=>abort(read.error);read.onsuccess=()=>{try{if(!read.result||read.result.revision!==expected)throw Error("Saved tournament changed. Reopen the library before deleting.");const del=s.delete(key);del.onerror=()=>abort(del.error);set(true);}catch(e){abort(e);}};});}finally{d.close();}
}
