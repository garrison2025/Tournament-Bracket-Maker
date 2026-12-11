// Explicit opt-in. Static resources only; actual tournament data remain in IndexedDB.
export function initOffline(){
 const enable=document.getElementById("offline-enable"),disable=document.getElementById("offline-disable"),status=document.getElementById("offline-status");
 if(!enable||!disable||!status)return;
 if(!("serviceWorker" in navigator)||!isSecureContext){enable.disabled=true;status.textContent="Offline caching requires a supported secure browser.";return;}
 const show=(message,ready=false)=>{status.textContent=message;enable.hidden=ready;disable.hidden=!ready;};
 let operation=false;
 function ready(){return !!navigator.serviceWorker.controller;}
 async function refresh(){
  if(operation)return;
  try{const reg=await navigator.serviceWorker.getRegistration("/");if(ready())show(reg?.waiting?"Offline ready · update activates after all workspace tabs close.":"Offline files ready on this browser.",true);
   else if(reg?.installing||reg?.waiting)show("Offline files preparing; keep this page connected.");
   else show("Enable once while online to cache the application.");
  }catch{show("Offline cache unavailable.");}
 }
 navigator.serviceWorker.addEventListener("controllerchange",()=>{if(!operation)refresh()});
 enable.onclick=async()=>{
  if(operation)return;operation=true;enable.disabled=true;status.textContent="Downloading and verifying static offline files…";
  try{
   const reg=await navigator.serviceWorker.register("/sw.js",{scope:"/",updateViaCache:"none"});
   if(reg.installing){const worker=reg.installing;await new Promise((ok,fail)=>{
    let timer;const check=()=>{if(["installed","activating","activated"].includes(worker.state)){clearTimeout(timer);ok();}else if(worker.state==="redundant"){clearTimeout(timer);fail(Error("Static resources failed integrity or quota checks."));}};timer=setTimeout(()=>fail(Error("Offline download did not finish.")),120000);worker.addEventListener("statechange",check);check();
   });}
   if(!ready()){await new Promise((ok,fail)=>{let timer;const handler=()=>{if(ready()){clearTimeout(timer);navigator.serviceWorker.removeEventListener("controllerchange",handler);ok();}};timer=setTimeout(()=>{navigator.serviceWorker.removeEventListener("controllerchange",handler);fail(Error("Offline activation is pending; reopen the workspace."))},15000);navigator.serviceWorker.addEventListener("controllerchange",handler);handler();});}
   show(reg.waiting?"Offline ready · update pending.":"Offline files ready on this browser.",true);
  }catch(e){status.textContent="Offline setup not complete: "+e.message;}
  finally{operation=false;enable.disabled=false;}
 };
 disable.onclick=async()=>{
  if(operation||!confirm("Remove offline application files? Saved tournament projects are not deleted."))return;
  operation=true;disable.disabled=true;
  try{const reg=await navigator.serviceWorker.getRegistration("/");await reg?.unregister();for(const k of await caches.keys())if(k.startsWith("bracketlab-static-"))await caches.delete(k);
   // The active document must be closed before reconnecting to the online build.
   status.textContent="Offline files removed. Close this workspace and open it online again.";disable.hidden=true;enable.hidden=true;
  }catch(e){status.textContent="Unable to remove offline files: "+e.message;}
  finally{operation=false;disable.disabled=false;}
 };
 refresh();
}
