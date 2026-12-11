import {guaranteePlan,COMPACT,PLACEMENT} from "./guarantee-plan.mjs";
// Exact planned game counts under the engine's supported format rules.
export function formatPlan(n,format,{cycles=1,rounds=3,thirdPlace=false,guaranteeTemplate}={}){
 if(!Number.isInteger(n)||n<2||n>64)throw Error("Choose 2–64 participants.");
 const tree=Math.ceil(Math.log2(n)),rr=n*(n-1)/2,rrRounds=n%2?n:n-1;
 if(format==="single-elimination"){if(thirdPlace&&n<4)throw Error("Third-place matches need at least four participants.");return {games:String(n-1+(thirdPlace?1:0)),rounds:String(tree),minimum:"1",note:(thirdPlace?"Semifinal losers contest third place. ":"One loss eliminates a participant. ")+(2**tree-n)+" first-round byes in the seeded tree."}}
 if(format==="double-elimination")return {games:(2*n-2)+"–"+(2*n-1),rounds:"2 brackets",minimum:"2",note:"Includes a conditional reset final. Automatic byes are not played games."};
 if(["round-robin","league-schedule"].includes(format)){const c=cycles===2?2:1;return {games:String(rr*c),rounds:String(rrRounds*c),minimum:String((n-1)*c),note:"Each opponent is played "+(c===2?"twice.":"once.")}}
 if(format==="3-game-guarantee"){const p=guaranteePlan(n,guaranteeTemplate);return {games:String(p.games),rounds:p.rounds,minimum:String(p.minimum),note:p.template===PLACEMENT?"Two groups of three, then rank-matched placement games. Preview shows group stage.":p.template===COMPACT&&p.sizes.length>1?"Groups of "+p.sizes.join(", ")+"; group champions enter single elimination. Preview shows group stage.":"For this participant count, the generator uses a full round robin."}}
 if(format==="swiss-system"){const r=Math.min(n-1,Math.max(1,Math.floor(Number(rounds)||3)));return {games:String(Math.floor(n/2)*r),rounds:String(r),minimum:String(n%2?Math.max(0,r-1):r),note:"Target game count if all rounds can be paired. Preview shows round one; later pairings depend on results."}}
 throw Error("Unsupported format.");
}
