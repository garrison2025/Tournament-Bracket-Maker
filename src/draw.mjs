// Versioned deterministic Fisher-Yates. Non-cryptographic draw, uint32 seed.
export const drawVersion="mulberry32-fy-v1";
export function drawRoster(roster,seed){
 if(!Array.isArray(roster)||roster.length<2||roster.length>64||roster.some(x=>typeof x!=="string"||!x.trim()||x.length>100))throw Error("Use 2–64 valid names, up to 100 characters each.");
 if(!Number.isInteger(seed)||seed<0||seed>4294967295)throw Error("Draw seed must be an integer from 0 to 4294967295.");
 const source=roster.map(x=>x.trim()),out=source.slice();let state=seed>>>0;
 function next(){state=(state+0x6D2B79F5)>>>0;let x=state;x=Math.imul(x^(x>>>15),x|1);x^=x+Math.imul(x^(x>>>7),x|61);return (x^(x>>>14))>>>0}
 for(let i=out.length-1;i>0;i--){const bound=i+1,limit=Math.floor(4294967296/bound)*bound;let value;do{value=next()}while(value>=limit);const j=value%bound;[out[i],out[j]]=[out[j],out[i]];}
 return {names:out,draw:{version:drawVersion,seed,source}};
}
export function validateDraw(raw,roster){
 if(raw===undefined||raw===null)return null;
 if(raw.version!==drawVersion)throw Error("Unsupported draw algorithm version.");
 const result=drawRoster(raw.source,raw.seed);
 if(JSON.stringify(result.names)!==JSON.stringify(roster))throw Error("Draw seed and input roster do not reproduce saved seed order.");
 return result.draw;
}
export function parseDrawSeed(value){const s=String(value).trim();if(!/^\d{1,10}$/.test(s)||Number(s)>4294967295)throw Error("Enter a seed from 0 to 4294967295.");return Number(s);}
