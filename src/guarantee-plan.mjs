// Versioned 3GG topology; undefined deliberately preserves pre-V1.5 backups.
export const COMPACT="compact-pools-v1", LEGACY="legacy-round-robin-v1", PLACEMENT="placement-six-v1";
export function guaranteePlan(n,template){
 if(!Number.isInteger(n)||n<4||n>64)throw Error("Choose 4–64 participants.");
 const selected=template===undefined?(n===6?PLACEMENT:LEGACY):template;
 if(![COMPACT,LEGACY,PLACEMENT].includes(selected))throw Error("Unknown guarantee template.");
 if(selected===PLACEMENT&&n!==6)throw Error("Six-team placement requires exactly six participants.");
 if(selected===COMPACT&&n===6)throw Error("Choose six-team placement or full round robin for six participants.");
 const sizes=selected===PLACEMENT?[3,3]:selected===COMPACT&&n>=8?Array.from({length:Math.floor(n/4)},(_,i)=>Math.floor(n/Math.floor(n/4))+(i<n%Math.floor(n/4)?1:0)):[n];
 const poolGames=sizes.reduce((sum,s)=>sum+s*(s-1)/2,0);
 const playoffGames=selected===PLACEMENT?3:sizes.length-1;
 return {template:selected,sizes,poolGames,playoffGames,games:poolGames+playoffGames,minimum:selected===PLACEMENT?3:Math.min(...sizes)-1,rounds:sizes.length>1?"2 stages":String(n%2?n:n-1)};
}
// Seed in alternating group order, respecting predetermined capacities.
export function guaranteeGroups(ids,sizes){
 if(sizes.reduce((a,b)=>a+b,0)!==ids.length)throw Error("Invalid group capacities.");
 const groups=sizes.map(()=>[]);let at=0;
 for(let r=0;at<ids.length;r++){
  const order=groups.map((_,i)=>i);if(r%2)order.reverse();
  for(const i of order)if(groups[i].length<sizes[i])groups[i].push(ids[at++]);
 }
 return groups;
}

// UI recommendation is distinct from the historical default of guaranteePlan().
export function recommendedGuarantee(n,choice="recommended"){
 if(!["recommended",LEGACY].includes(choice))throw Error("Unknown guarantee selection.");
 return choice===LEGACY?LEGACY:n===6?PLACEMENT:COMPACT;
}
export function guaranteeChoice(n,template){
 return guaranteePlan(n,template).template===LEGACY?LEGACY:"recommended";
}
