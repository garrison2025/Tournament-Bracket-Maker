import {createTournament,schedule,scheduleQuality} from "./engine.mjs";
import {parseCalendar} from "./calendar.mjs";
// Public task-level editorial flags only; no proprietary keyword text or metrics.
const taskFlags = {
  "/": [
    "draw",
    "print"
  ],
  "/single-elimination/32-team/": [
    "draw",
    "print"
  ],
  "/single-elimination/10-team/": [
    "draw"
  ],
  "/single-elimination/5-team/": [
    "draw"
  ],
  "/single-elimination/16-team/": [
    "print",
    "draw"
  ],
  "/single-elimination/23-team/": [
    "print"
  ],
  "/single-elimination/8-team/": [
    "draw"
  ],
  "/single-elimination/7-team/": [
    "draw"
  ],
  "/single-elimination/6-team/": [
    "draw"
  ],
  "/single-elimination/11-team/": [
    "draw"
  ],
  "/single-elimination/12-team/": [
    "print",
    "draw"
  ],
  "/single-elimination/9-team/": [
    "draw"
  ],
  "/double-elimination/6-team/": [
    "draw"
  ],
  "/double-elimination/10-team/": [
    "draw"
  ],
  "/double-elimination/5-team/": [
    "draw"
  ],
  "/double-elimination/7-team/": [
    "draw"
  ],
  "/double-elimination/": [
    "print"
  ],
  "/double-elimination/16-team/": ["print","seeded16"],
  "/round-robin/": ["schedule","courtExample"],
  "/round-robin/double/": [
    "schedule","mirrored"
  ],
  "/round-robin/6-team/": [
    "schedule"
  ],
  "/round-robin/5-team/": [
    "schedule"
  ],
  "/round-robin/10-team/": [
    "schedule"
  ],
  "/league-schedule/": [
    "schedule","weeklyExample"
  ]
};
export function taskFaq(r,{directPdf=false}={}){
 const n=r.count,teamPage=r.path.includes("-team/"),who=teamPage?n+"-team tournament":"tournament",qs=[];
 for(const task of taskFlags[r.path]||[]){
  if(task==="print")qs.push(["How do I make a printable "+(teamPage?n+"-team bracket":"tournament bracket")+" or save a PDF?","Download the blank SVG below for a reusable template, or enter participant names and open Print center. Select A4, Letter or A3 and choose blank or completed output. "+(n>=16?"Use tiled pages for a larger bracket rather than shrinking all matches to one sheet. ":"")+"Choose Save as PDF in your browser print dialog. "+(directPdf?"The fixed blank A4 PDF below is a direct download; customized PDFs use the browser print dialog. ":"PDF is browser-generated, not a direct file download. ")+"CSV is available for match data."]);
  if(task==="draw")qs.push(["How do I seed or randomly draw a "+who+"?","In the creation wizard choose seeded order to keep the entered ranking, with the highest seed first, or select random draw to shuffle the roster. A random draw can retain a seed for reproducibility. "+(teamPage&&r.mode.includes("elimination")?"This preset has "+(2**Math.ceil(Math.log2(n))-n)+" initial bye slots; automatic advances do not count as played games. ":"")+"Check the preview before creating the event; changing the draw after recording results may invalidate dependent matches."]);
  if(task==="seeded16"){const t=createTournament(Array.from({length:16},(_,i)=>"Seed "+(i+1)),"double-elimination"),first=t.matches.filter(m=>m.stage==="Winners"&&m.round===1),pairs=first.map(m=>t.teams.find(q=>q.id===m.a).name+" vs "+t.teams.find(q=>q.id===m.b).name);qs.push(["What are the first-round matchups in a seeded 16-team double elimination bracket?","With all 16 seeds present there are eight opening matches and no byes: "+pairs.join("; ")+". The first loss sends a team to the losers bracket. Normal play requires 30 games, or 31 if the first grand final triggers a reset. Keep the reset match on the printed template even when it may not be needed."]);}
  if(task==="courtExample"){const t=createTournament(Array.from({length:6},(_,i)=>"Team "+(i+1)),"round-robin"),plan=schedule(t,2,30,15,{limit:720}),q=scheduleQuality(t,plan.slots,2);qs.push(["How long does a six-team round robin take on two courts?","Six teams create 15 matches in five fixture rounds. With two courts, 30-minute matches, a 15-minute minimum gap and a 12-hour available window, this generator places "+plan.slots.length+" matches across "+q.span+" minutes in its deterministic example. The shortest interval between consecutive matches for a participant is "+q.minGap+" minutes. This is a feasible example, not a mathematical minimum; dates, blackouts, referees and travel can change the result."]);}
  if(task==="mirrored"){const t=createTournament(Array.from({length:6},(_,i)=>"Team "+(i+1)),"round-robin",{cycles:2}),first=t.matches[0],second=t.matches.find(m=>m.a===first.b&&m.b===first.a),names=id=>t.teams.find(q=>q.id===id).name;qs.push(["Does a double round robin reverse home and away fixtures?","Yes: the first cycle has "+t.matches.length/2+" matches and the second repeats every pairing with A and B reversed. For the six-team example, "+names(first.a)+" vs "+names(first.b)+" is in round "+first.round+"; "+names(second.a)+" vs "+names(second.b)+" is in round "+second.round+". There are "+t.matches.length+" games over ten fixture rounds, and each team appears five times on each side. Read Participant A as home and Participant B as away if your league uses those roles. Open Schedule validation & fixture balance to compare A/B totals for all generated fixtures and the placed subset. The schedule does not automatically assign each team a home venue or enforce home/away streak limits."]);}
  if(task==="weeklyExample"){const t=createTournament(["Team 1","Team 2","Team 3","Team 4"],"league-schedule"),dates=["2027-01-10","2027-01-17","2027-01-24"],calendar=parseCalendar(dates.map(d=>d+",09:00,09:30").join("\n"),"America/New_York"),plan=schedule(t,2,30,0,{limit:calendar.limit,windows:calendar.windows}),counts=calendar.windows.map(w=>plan.slots.filter(s=>s.start>=w.start&&s.end<=w.end).length);qs.push(["Can I make a weekly league schedule with real dates?","Yes. For a four-team single round robin, use two courts and 30-minute games. Open Calendar dates & time zone and set America/New_York. Enter these availability lines: "+dates.map(d=>d+",09:00,09:30").join("; ")+". In this example the planner places "+plan.slots.length+" games, "+counts.join(", ")+" on the three dates. Use Repeat a weekly time window with first date 2027-01-10, 09:00–09:30, and three weeks to generate those lines automatically. Edit individual dates for holidays. Larger windows can contain multiple fixture rounds, so use short windows if you want one matchday per week. Export the dated schedule as CSV, print it, or download a filtered ICS calendar file. ICS is a static export, not live calendar synchronization."]);}
  if(task==="schedule")qs.push(["How do I turn the "+(teamPage?n+"-team ":"")+"fixtures into a timed schedule?","Open Schedule in the tournament workspace. Set court count, match duration and minimum rest; add actual dates, time zone, unavailable windows and referees if needed. Generate the schedule, review unscheduled matches and lock confirmed slots before replanning. Unknown future knockout participants are not scheduled. Run Check schedule constraints for the placed matches and download a JSON report listing coverage and limitations. Export the result as CSV or use Print center. With actual calendar dates, download a filtered ICS file for import into a calendar application."]);
 }
 if(r.path==="/")qs.push(["Can I run round robin pool play followed by double elimination?","Open the example workspace and choose Settings, then Group stage. Set the participant count and groups and generate the pool fixtures. Complete pool scores and resolve qualifying ties, then advance groups and choose double elimination for the playoffs. For a four-team event with two groups of two, the two pool matches determine group rankings; choose the number of qualifiers before generating the playoff. For a five-team pool-play schedule, use the group-stage schedule view to arrange the opening fixtures. The group sizes, standings and playoff selection determine the actual match count; this is not an independent SEO tool or a sport-specific official rule."]);
 return qs;
}
export function taskTypes(path){return taskFlags[path]||[];}
