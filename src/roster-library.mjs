import {validateRoster} from "./roster.mjs";
export const ROSTER_KEY="bracketlab-roster-library-v1";
export function readRosters(raw){
 if(raw==null)return [];
 const data=typeof raw==="string"?JSON.parse(raw):raw;
 if(!Array.isArray(data)||data.length>20)throw Error("Invalid saved roster library.");
 const keys=new Set();
 return data.map(row=>{
  if(!row||typeof row.name!=="string"||!row.name.trim()||row.name.length>80||keys.has(row.name))throw Error("Invalid saved roster.");
  keys.add(row.name);return {name:row.name,names:validateRoster(row.names)};
 });
}
export function putRoster(rows,name,names){
 const library=readRosters(rows);if(typeof name!=="string"||!name.trim()||name.trim().length>80)throw Error("Use a roster label of 1–80 characters.");
 const id=name.trim();if(library.some(x=>x.name===id))throw Error("This roster label already exists. Choose another or delete the old roster.");
 if(library.length>=20)throw Error("Save up to 20 rosters. Delete an unused roster first.");
 return [...library,{name:id,names:validateRoster(names)}];
}

// Independent library revision; no tournament object is ever shared with a roster.
export const ROSTER_STORAGE_KEY="roster-library:v1";
export function editRoster(rows,oldName,newName,names){
 const library=readRosters(rows);if(!library.some(x=>x.name===oldName))throw Error("Roster no longer exists.");
 return putRoster(library.filter(x=>x.name!==oldName),newName,names);
}
export function rosterFile(row){const [validated]=readRosters([row]);return {version:1,roster:validated}}
export function readRosterFile(raw){if(!raw||raw.version!==1)throw Error("Invalid roster file.");return rosterFile(raw.roster).roster}
