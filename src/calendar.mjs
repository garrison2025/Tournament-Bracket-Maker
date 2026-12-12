// Browser-local civil-time conversion. Reject ambiguous/nonexistent DST boundaries.
function formatter(zone){try{return new Intl.DateTimeFormat("en-CA",{timeZone:zone,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"})}catch{throw Error("Enter a valid IANA time zone, e.g. America/New_York or UTC.")}}
function parts(fmt,ms){const p=Object.fromEntries(fmt.formatToParts(new Date(ms)).map(x=>[x.type,x.value]));return [Number(p.year),Number(p.month),Number(p.day),Number(p.hour),Number(p.minute)]}
function utc([y,m,d,h,min]){return Date.UTC(y,m-1,d,h,min)}
function civil(date,time,fmt){
 const a=/^(\d{4})-(\d{2})-(\d{2})$/.exec(date),b=/^(\d{2}):(\d{2})$/.exec(time);
 if(!a||!b)throw Error("Use YYYY-MM-DD,HH:MM,HH:MM for each date.");
 const v=[...a.slice(1),...b.slice(1)].map(Number),guess=utc(v),iso=new Date(guess).toISOString();
 if(v[0]<2000||v[0]>2100||iso.slice(0,10)!==date||v[3]>23||v[4]>59)throw Error("Invalid calendar date or time: "+date+" "+time);
 const offsets=new Set();for(let h=-36;h<=36;h+=6){const ms=guess+h*3600000;offsets.add(utc(parts(fmt,ms))-ms)}
 const matches=[...offsets].map(o=>guess-o).filter(ms=>parts(fmt,ms).every((x,i)=>x===v[i]));
 if(matches.length!==1)throw Error("Ambiguous or nonexistent local time: "+date+" "+time+". Choose an unambiguous boundary.");
 return matches[0];
}
export function parseCalendar(input,zone="UTC"){
 const lines=String(input).split(/\r?\n/).map(x=>x.trim()).filter(Boolean);if(!lines.length)return null;
 if(lines.length>366)throw Error("Use at most 366 calendar windows.");
 zone=String(zone).trim();if(!zone)throw Error("Enter the event time zone.");
 const fmt=formatter(zone),intervals=lines.map(line=>{const p=line.split(",").map(x=>x.trim());if(p.length!==3)throw Error("Use YYYY-MM-DD,HH:MM,HH:MM for each date.");const start=civil(p[0],p[1],fmt),end=civil(p[0],p[2],fmt);if(end<=start)throw Error("Each daily window must end after it starts. Split overnight windows into dates.");return {start,end}}).sort((a,b)=>a.start-b.start);
 const origin=intervals[0].start,limit=(intervals.at(-1).end-origin)/60000;
 if(limit>525600)throw Error("Calendar span cannot exceed 365 elapsed days.");
 for(let i=1;i<intervals.length;i++)if(intervals[i].start<intervals[i-1].end)throw Error("Calendar windows overlap.");
 return {zone:fmt.resolvedOptions().timeZone,origin,limit,windows:intervals.map(x=>({start:(x.start-origin)/60000,end:(x.end-origin)/60000}))};
}
export function calendarTime(calendar,minute){if(!calendar||minute==null)return "";return new Intl.DateTimeFormat("en-GB",{timeZone:calendar.zone,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23",timeZoneName:"shortOffset"}).format(new Date(calendar.origin+minute*60000))}
export const calendarKey=c=>c?c.zone+"|"+c.origin:"relative";

// Expand local civil dates, not elapsed UTC weeks. Validate every window before returning.
export function weeklyWindows(first,start,end,weeks,zone="UTC"){
 if(!Number.isInteger(weeks)||weeks<1||weeks>53)throw Error("Choose 1–53 weekly windows.");
 const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(first);
 if(!m||Number(m[1])<2000||Number(m[1])>2100)throw Error("Enter a valid first date.");
 const day=Date.UTC(Number(m[1]),Number(m[2])-1,Number(m[3]));
 if(new Date(day).toISOString().slice(0,10)!==first)throw Error("Invalid first date.");
 const text=Array.from({length:weeks},(_,i)=>new Date(day+i*7*86400000).toISOString().slice(0,10)+","+start+","+end).join("\n");
 parseCalendar(text,zone);return text;
}
const icalText=v=>String(v??"").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g,"").replaceAll("\\","\\\\").replace(/\r\n|\r|\n/g,"\\n").replaceAll(";","\\;").replaceAll(",","\\,");
const utcStamp=ms=>new Date(ms).toISOString().replace(/[-:]/g,"").replace(/\.\d{3}Z$/,"Z");
function foldLine(line){const encoder=new TextEncoder();let result="",bytes=0;for(const ch of line){const size=encoder.encode(ch).length;if(bytes+size>75){result+="\r\n ";bytes=1;}result+=ch;bytes+=size;}return result;}
export function scheduleICS(t,slots,calendar,namespace,now=Date.now()){
 if(!calendar||!Number.isFinite(calendar.origin))throw Error("Set actual calendar dates before exporting ICS.");
 if(!slots.length)throw Error("No scheduled matches to export.");
 if(!/^[A-Za-z0-9-]{1,100}$/.test(namespace))throw Error("Invalid calendar export identity.");
 const lines=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Bracket Maker Tools//Tournament Schedule//EN","CALSCALE:GREGORIAN"],teams=new Map(t.teams.map(x=>[x.id,x.name])),matches=new Map(t.matches.map(x=>[x.id,x])),seen=new Set();
 for(const s of slots){const m=matches.get(s.id);if(!m||!teams.has(s.a)||!teams.has(s.b)||!Number.isInteger(s.start)||!Number.isInteger(s.end)||s.start<0||s.end<=s.start||seen.has(s.id))throw Error("Invalid scheduled match.");seen.add(s.id);
 const venue="Court "+s.court,summary=teams.get(s.a)+" vs "+teams.get(s.b),desc=[t.name||"Tournament",m.stage+" / round "+m.round,s.id,venue,s.referee?"Referee "+s.referee:"","Event time zone: "+calendar.zone].filter(Boolean).join("\n");
 lines.push("BEGIN:VEVENT","UID:"+namespace+"-"+icalText(s.id)+"@bracketmakertools.com","DTSTAMP:"+utcStamp(now),"DTSTART:"+utcStamp(calendar.origin+s.start*60000),"DTEND:"+utcStamp(calendar.origin+s.end*60000),"SUMMARY:"+icalText(summary),"LOCATION:"+icalText(venue),"DESCRIPTION:"+icalText(desc),"END:VEVENT");}
 lines.push("END:VCALENDAR");return lines.map(foldLine).join("\r\n")+"\r\n";
}
