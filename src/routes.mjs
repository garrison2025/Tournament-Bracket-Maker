import {formatPlan} from "./format-plan.mjs";
// Public route configuration distilled from approved V1.4; no proprietary research metrics.
const config = [
["single-elimination","Single Elimination Bracket",[3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,22,23,24,25,28,30,32]],
["double-elimination","Double Elimination Bracket",[3,4,5,6,7,8,9,10,11,12,13,14,15,16,20,24]],
["round-robin","Round Robin Generator",[3,4,5,6,8,9,10,12]],
["swiss-system","Swiss Bracket Generator",[]],
["league-schedule","League Schedule Maker",[]],
["3-game-guarantee","3 Game Guarantee Bracket Generator",[]]
];
export const routes=[{path:"/",mode:"single-elimination",count:8,h1:"Tournament Bracket Maker",title:"Free Tournament Bracket Maker – Create & Print Online",description:"Create a tournament bracket for free. Set up participants, customize rules, manage results, and print or export. No account required."}];
for(const [mode,name,counts] of config){
 const phrase=mode==="round-robin"?"round robin schedule":mode==="swiss-system"?"Swiss tournament":mode==="league-schedule"?"league schedule":name.toLowerCase();
 routes.push({path:"/"+mode+"/",mode,count:6,h1:name,title:"Free "+name+" – Create & Print Online",description:mode==="3-game-guarantee"?"Plan a three-game guarantee tournament with a supported format. Review the minimum planned games per eligible team before generating.":(mode==="round-robin"||mode==="league-schedule"?"Generate a ":"Create a ")+phrase+" for free. Set up participants, customize rules, manage results, and print or export. No account required."});
 for(const count of counts){const label=mode==="round-robin"?"Round Robin Schedule":name,h1=count+" Team "+label;routes.push({path:"/"+mode+"/"+count+"-team/",mode,count,h1,title:"Free "+h1+" – Maker & Printable Template",description:"Create a free "+count+"-team "+label.toLowerCase()+". Customize participants and rules, manage results, and print or export. No account required."})}
}
routes.push({path:"/round-robin/double/",mode:"round-robin",count:6,cycles:2,h1:"Double Round Robin Schedule Generator",title:"Free Double Round Robin Schedule Generator – Create & Print Online",description:"Generate a double round robin schedule for free. Set up participants, customize rules, manage results, and print or export. No account required."});
// Distinct search summaries for the four priority task routes; keep aligned with pageContract.
const taskDescriptions={
  "/double-elimination/16-team/": "Build a 16-team double elimination bracket with seeded matchups, winners and losers brackets, and a reset final. Download a blank PDF or edit and print.",
  "/round-robin/": "Build round robin fixtures for 2–64 teams with automatic byes, single or double cycles, timed court schedules, scores and standings. Free, no account.",
  "/round-robin/double/": "Generate double round robin fixtures with reversed A/B matchups, automatic byes, dates, courts and rest constraints. Export CSV or calendar ICS.",
  "/league-schedule/": "Make a sports league schedule with weekly dates, courts, referees, blackout windows and rest rules. Check conflicts and export CSV or calendar ICS."
};
for(const route of routes){if(taskDescriptions[route.path])route.description=taskDescriptions[route.path];}
export const formats=config.map(([id,name])=>[id,name]);
// Production-safe intent labels only; research metrics remain in the private planning manifest.
const hubPrimary={"/":"bracket maker","/single-elimination/":"single elimination bracket","/double-elimination/":"double elimination bracket","/round-robin/":"round robin generator","/round-robin/double/":"double round robin schedule generator","/swiss-system/":"swiss bracket generator","/league-schedule/":"league schedule maker","/3-game-guarantee/":"6 team 3 game guarantee bracket"};
export function primary(r){
 if(hubPrimary[r.path])return hubPrimary[r.path];
 const n=r.count;
 if(r.mode==="single-elimination")return n===24?"24 person bracket":n===23?"23 team single elimination bracket free pdf":[17,32].includes(n)?n+" team single elimination bracket":n+" team bracket";
 if(r.mode==="double-elimination")return n===10?"ten team double elimination bracket":n===4?"4 team tournament bracket double elimination":n+" team double elimination bracket";
 return n+" team round robin"+(n===5?" tournament":n===6?" schedule":"");
}
export function related(r){
 const hubs=routes.filter(x=>!x.path.includes("-team/"));
 if(r.path==="/")return hubs.filter(x=>x.path!==r.path);
 if(!r.path.includes("-team/"))return routes.filter(x=>x.path!==r.path&&(!x.path.includes("-team/")||x.mode===r.mode&&["/single-elimination/","/double-elimination/","/round-robin/"].includes(r.path)));
 const others=routes.filter(x=>x.path!==r.path&&x.path.includes("-team/")&&x.count===r.count&&x.mode!==r.mode);
 const neighbors=routes.filter(x=>x.path!==r.path&&x.path.includes("-team/")&&x.mode===r.mode&&Math.abs(x.count-r.count)===1);
 return [routes[0],routes.find(x=>x.path==="/"+r.mode+"/"),...others,...neighbors].filter(Boolean)
}
export function faq(r){
 const n=r.count, size=2**Math.ceil(Math.log2(n)), byes=size-n;
 if(r.path.includes("-team/")){
 if(r.mode==="single-elimination")return [["How many matches are needed for "+n+" teams?",(n-1)+" played matches determine the winner. This excludes byes and any optional placement match."],["How many first-round byes are in the standard seeded tree?",size+" slots minus "+n+" participants gives "+byes+" first-round byes. List higher seeds first to assign the standard seeded positions."]];
 if(r.mode==="double-elimination")return [["How many games are in a "+n+"-team double elimination tournament?",(2*n-2)+" games if the winners-bracket finalist wins the first grand final, or "+(2*n-1)+" with a reset. This counts played matches, not automatic bye advances."],["When is a grand final reset needed?","When the losers-bracket finalist wins the first grand final. The unbeaten finalist then has one loss, so both teams play a deciding reset match."]];
 return [["How many games does a "+n+"-team round robin have?",String(n*(n-1)/2)+" matches, with "+(n-1)+" opponents per team."],["How many rounds does it take?",(n%2?n:n-1)+" rounds of "+Math.floor(n/2)+" matches. "+(n%2?"One team rests per round.":"All teams can play in each round.")]];
 }
 let detail="Choose a format, enter the participant names, then generate. Put higher seeds earlier in the list or shuffle the names before generating.";
 if(r.mode==="swiss-system")detail="Choose the number of rounds before generating. Complete each round before requesting the next pairing. A bye awards win points and is not a played game. Pairing may stop if no non-repeat solution is found.";
 if(r.mode==="3-game-guarantee")detail="For six teams, two groups of three play two matches each, followed by a placement match. Four, five and seven teams use a full round robin. Eight to 64 teams use balanced groups of at least four; each group winner advances to a single-elimination playoff. Complete group results and resolve ties before generating the next stage.";
 if(r.mode==="league-schedule")detail="Enter names, choose single or double fixtures, then set courts, match minutes, rest, referees and scheduling window. Unscheduled matches are reported separately.";
 if(r.cycles===2)detail="Choose Double cycles to schedule each opponent twice, reversing the participant order on the second fixture.";
 return [["How do I choose the number of participants and rules?",detail],["How can I edit, save or print the result?","Edit ready match scores or record a winner without a score. Save on this browser or export a JSON backup. Use the print center for a blank template, a completed bracket, a match list or browser-generated PDF."]];
}
export function rule(r){const n=r.count, size=2**Math.ceil(Math.log2(n)),byes=size-n;
 if(r.mode==="single-elimination")return {count:n-1,detail:"A "+n+"-team single elimination tournament requires "+(n-1)+" played matches. A "+size+"-slot seeded tree has "+byes+" first-round byes; byes are advances, not played matches. Each loss eliminates a team."};
 if(r.mode==="double-elimination")return {count:2*n-2+"–"+(2*n-1),detail:"A "+n+"-team strict double elimination tournament requires "+(2*n-2)+" or "+(2*n-1)+" played matches. Each eliminated team loses twice. If the losers-bracket finalist wins the first grand final, a reset final determines the champion. A "+size+"-slot tree has "+byes+" empty seed slots."};
 if(r.mode==="swiss-system")return {count:"Varies",detail:"Swiss rounds are generated after the preceding round is completed. The general-purpose pairing engine prioritizes similar scores and avoids repeat opponents within a bounded search; it is not a certified chess pairing system."};
 if(r.mode==="3-game-guarantee"){const plan=formatPlan(n,r.mode);return {count:Number(plan.games),detail:plan.note+" Every eligible participant is scheduled for at least "+plan.minimum+" matches before withdrawals or cancellations."};}
 const cycles=r.cycles||1;return {count:n*(n-1)/2*cycles,detail:"A "+n+"-team "+(cycles===2?"double":"single")+" round robin schedules "+(n*(n-1)/2*cycles)+" matches. Each pair meets "+cycles+" time(s), and each participant plays "+((n-1)*cycles)+" times. "+(n%2?"One team has a bye in each round.":"All teams can play once per round.")};
}

// Merged V1.4 participant-count presets; not independent indexable routes.
export const mergedPresets=Object.freeze({"/single-elimination/":[21,26,29],"/round-robin/":[7,11,13,14,15,16,17,18,20,29,30],"/double-elimination/":[17,18,19,21,22,25,26,30,32],"/3-game-guarantee/":[5]});
