// Generated build supplies CACHE_NAME and STATIC_FILES (path, SHA-256).
const STATIC_PATHS=new Set(STATIC_FILES.map(([path])=>path));
const hash=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),x=>x.toString(16).padStart(2,"0")).join("");
self.addEventListener("install",event=>event.waitUntil((async()=>{
 const cache=await caches.open(CACHE_NAME);
 try{
  // Verify bytes before caching; a partially propagated deployment cannot mix releases.
  for(let i=0;i<STATIC_FILES.length;i+=8)await Promise.all(STATIC_FILES.slice(i,i+8).map(async([path,expected])=>{
   const request=new Request(new URL(path,self.location.origin),{cache:"reload",credentials:"same-origin",redirect:"error"});
   const response=await fetch(request);
   if(!response.ok||response.type==="opaque"||await hash(await response.clone().arrayBuffer())!==expected)throw Error("Offline resource integrity failed: "+path);
   await cache.put(path,response);
  }));
 }catch(error){await caches.delete(CACHE_NAME);throw error;}
})()));
// Do not skipWaiting: an old active workspace keeps its consistent asset version until closed.
self.addEventListener("activate",event=>event.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith("bracketlab-static-")&&key!==CACHE_NAME)await caches.delete(key);
 await self.clients.claim();
})()));
self.addEventListener("fetch",event=>{
 const request=event.request,url=new URL(request.url);
 if(request.method!=="GET"||url.origin!==self.location.origin)return;
 let path=url.pathname;
 // Navigation query parameters are non-persistent configuration; use the static route shell.
 if(request.mode==="navigate"&&!STATIC_PATHS.has(path)&&STATIC_PATHS.has(path+"/"))path+="/";
 if(!STATIC_PATHS.has(path)||request.mode!=="navigate"&&url.search)return;
 event.respondWith((async()=>{const cache=await caches.open(CACHE_NAME),stored=await cache.match(path);if(stored)return stored;
  // Do not silently mix scripts from different versions if the browser evicted an entry.
  return new Response("Offline resource missing. Disable offline mode or reload after reinstalling the offline files.",{status:503,headers:{"Content-Type":"text/plain;charset=utf-8","Cache-Control":"no-store"}});
 })());
});
