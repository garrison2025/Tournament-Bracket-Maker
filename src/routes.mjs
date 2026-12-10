// Public route configuration distilled from approved V1.4; no proprietary research metrics.
const config = [
["single-elimination","Single Elimination Bracket",[3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,22,23,24,25,28,30,32]],
["double-elimination","Double Elimination Bracket",[3,4,5,6,7,8,9,10,11,12,13,14,15,16,20,24]],
["round-robin","Round Robin Generator",[3,4,5,6,8,9,10,12]],
["swiss-system","Swiss Bracket Generator",[]],
["league-schedule","League Schedule Maker",[]],
["3-game-guarantee","3 Game Guarantee Bracket Generator",[]]
];
export const routes=[{path:"/",mode:"single-elimination",count:6,h1:"Tournament Bracket Maker",title:"Free Tournament Bracket Maker – Create & Print Online",description:"Create a tournament bracket for free. Set up participants, customize rules, manage results, and print or export. No account required."}];
for(const [mode,name,counts] of config){
 const phrase=mode==="round-robin"?"round robin schedule":mode==="swiss-system"?"Swiss tournament":mode==="league-schedule"?"league schedule":name.toLowerCase();
 routes.push({path:"/"+mode+"/",mode,count:6,h1:name,title:"Free "+name+" – Create & Print Online",description:mode==="3-game-guarantee"?"Plan a three-game guarantee tournament with a supported round-robin format.":(mode==="round-robin"||mode==="league-schedule"?"Generate a ":"Create a ")+phrase+" for free. Set up participants, customize rules, manage results, and print or export. No account required."});
 for(const count of counts){const label=mode==="round-robin"?"Round Robin Schedule":name,h1=count+" Team "+label;routes.push({path:"/"+mode+"/"+count+"-team/",mode,count,h1,title:"Free "+h1+" – Maker & Printable Template",description:"Create a free "+count+"-team "+label.toLowerCase()+". Customize participants and rules, manage results, and print or export. No account required."})}
}
routes.push({path:"/round-robin/double/",mode:"round-robin",count:6,cycles:2,h1:"Double Round Robin Schedule Generator",title:"Free Double Round Robin Schedule Generator – Create & Print Online",description:"Generate a double round robin schedule for free. Set up participants, customize rules, manage results, and print or export. No account required."});
export const formats=config.map(([id,name])=>[id,name]);
export function related(r){return routes.filter(x=>x.path!==r.path&&(x.path==="/"||x.path.split("/").length===3||x.mode===r.mode&&Math.abs(x.count-r.count)<=2)).slice(0,18)}
export function rule(r){const n=r.count, size=2**Math.ceil(Math.log2(n)),byes=size-n;
 if(r.mode==="single-elimination")return {count:n-1,detail:"A "+n+"-team single elimination tournament requires "+(n-1)+" played matches. A "+size+"-slot seeded tree has "+byes+" first-round byes; byes are advances, not played matches. Each loss eliminates a team."};
 if(r.mode==="double-elimination")return {count:2*n-2+"–"+(2*n-1),detail:"A "+n+"-team strict double elimination tournament requires "+(2*n-2)+" or "+(2*n-1)+" played matches. Each eliminated team loses twice. If the losers-bracket finalist wins the first grand final, a reset final determines the champion. A "+size+"-slot tree has "+byes+" empty seed slots."};
 if(r.mode==="swiss-system")return {count:"Varies",detail:"Swiss rounds are generated after the preceding round is completed. The general-purpose pairing engine prioritizes similar scores and avoids repeat opponents within a bounded search; it is not a certified chess pairing system."};
 if(r.mode==="3-game-guarantee")return {count:n===6?9:n*(n-1)/2,detail:n===6?"Six teams play in two groups of three (six group matches), then teams of equal group rank meet in three placement matches. Every eligible team is scheduled for exactly three matches. Complete group scores and resolve ties before generating placement matches.":"For other supported counts, at least four teams can use a full single round robin. Cancellations and withdrawals can change actual match counts."};
 const cycles=r.cycles||1;return {count:n*(n-1)/2*cycles,detail:"A "+n+"-team "+(cycles===2?"double":"single")+" round robin schedules "+(n*(n-1)/2*cycles)+" matches. Each pair meets "+cycles+" time(s), and each participant plays "+((n-1)*cycles)+" times. "+(n%2?"One team has a bye in each round.":"All teams can play once per round.")};
}
