// Local CSV parser: comma, escaped quotes, CRLF/LF, multiline quoted fields.
export function parseRosterCSV(raw){
 if(typeof raw!=="string"||raw.length>256000)throw Error("CSV exceeds 256 KB.");
 const text=raw.replace(/^\uFEFF/,""),rows=[];let row=[],field="",quoted=false,closed=false;
 const push=()=>{row.push(field);field="";closed=false;if(row.length>64)throw Error("CSV exceeds 64 columns.");};
 const finish=()=>{push();if(row.some(x=>x.trim()))rows.push(row);row=[];if(rows.length>1000)throw Error("CSV exceeds 1000 nonempty rows.");};
 for(let i=0;i<text.length;i++){const c=text[i];if(quoted){if(c==='"'){if(text[i+1]==='"'){field+='"';i++;}else{quoted=false;closed=true;}}else field+=c;continue;}
 if(c===","){push();continue;}if(c==="\n"||c==="\r"){if(c==="\r"&&text[i+1]==="\n")i++;finish();continue;}if(closed)throw Error("Unexpected text after closing CSV quote.");if(c==='"'){if(field)throw Error("Unexpected CSV quote.");quoted=true;}else field+=c;
 }if(quoted)throw Error("Unclosed CSV quote.");if(field||row.length||closed)finish();
 if(!rows.length)throw Error("CSV contains no records.");return rows;
}
export function validateRoster(list){if(!Array.isArray(list)||list.length<2||list.length>64||list.some(n=>typeof n!=="string"||!n.trim()||n.length>100||/[\r\n]/.test(n)))throw Error("Use 2–64 names, each 1–100 characters on a single line.");return list.map(n=>n.trim());}
export function rosterColumn(rows,column,header){if(!Number.isInteger(column)||column<0||column>=Math.max(...rows.map(r=>r.length)))throw Error("Select a valid name column.");return validateRoster(rows.slice(header?1:0).map(r=>(r[column]??"").trim()).filter(Boolean));}
export function duplicateNames(list){const by=new Map();list.forEach((n,i)=>{const key=n.trim().normalize("NFKC").toLocaleLowerCase("en-US");if(!by.has(key))by.set(key,[]);by.get(key).push(i+1);});return [...by.values()].filter(v=>v.length>1);}
export function moveSeed(list,from,to){const copy=validateRoster(list);if(!Number.isInteger(from)||!Number.isInteger(to)||from<0||to<0||from>=copy.length||to>=copy.length)throw Error("Invalid seed position.");const [item]=copy.splice(from,1);copy.splice(to,0,item);return copy;}
