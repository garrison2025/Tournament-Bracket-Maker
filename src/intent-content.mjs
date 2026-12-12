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
  "/round-robin/double/": [
    "schedule"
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
    "schedule"
  ]
};
export function taskFaq(r){
 const n=r.count,teamPage=r.path.includes("-team/"),who=teamPage?n+"-team tournament":"tournament",qs=[];
 for(const task of taskFlags[r.path]||[]){
  if(task==="print")qs.push(["How do I make a printable "+(teamPage?n+"-team bracket":"tournament bracket")+" or save a PDF?","Download the blank SVG below for a reusable template, or enter participant names and open Print center. Select A4, Letter or A3 and choose blank or completed output. "+(n>=16?"Use tiled pages for a larger bracket rather than shrinking all matches to one sheet. ":"")+"Choose Save as PDF in your browser print dialog. PDF is browser-generated, not a direct file download; CSV is available for match data."]);
  if(task==="draw")qs.push(["How do I seed or randomly draw a "+who+"?","In the creation wizard choose seeded order to keep the entered ranking, with the highest seed first, or select random draw to shuffle the roster. A random draw can retain a seed for reproducibility. "+(teamPage&&r.mode.includes("elimination")?"This preset has "+(2**Math.ceil(Math.log2(n))-n)+" initial bye slots; automatic advances do not count as played games. ":"")+"Check the preview before creating the event; changing the draw after recording results may invalidate dependent matches."]);
  if(task==="schedule")qs.push(["How do I turn the "+(teamPage?n+"-team ":"")+"fixtures into a timed schedule?","Open Schedule in the tournament workspace. Set court count, match duration and minimum rest; add actual dates, time zone, unavailable windows and referees if needed. Generate the schedule, review unscheduled matches and lock confirmed slots before replanning. Unknown future knockout participants are not scheduled. Export the result as CSV or use Print center."]);
 }
 if(r.path==="/")qs.push(["Can I run round robin pool play followed by double elimination?","Open the example workspace and choose Settings, then Group stage. Set the participant count and groups and generate the pool fixtures. Complete pool scores and resolve qualifying ties, then advance groups and choose double elimination for the playoffs. For a four-team event with two groups of two, the two pool matches determine group rankings; choose the number of qualifiers before generating the playoff. For a five-team pool-play schedule, use the group-stage schedule view to arrange the opening fixtures. The group sizes, standings and playoff selection determine the actual match count; this is not an independent SEO tool or a sport-specific official rule."]);
 return qs;
}
export function taskTypes(path){return taskFlags[path]||[];}
