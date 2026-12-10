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
