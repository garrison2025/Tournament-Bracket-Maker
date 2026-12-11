import {decodeSnapshot} from "./snapshot.mjs";
const root=document.getElementById("shared-view"),status=document.getElementById("shared-status");
function element(tag,text){const node=document.createElement(tag);if(text!==undefined)node.textContent=String(text);return node;}
function render(){
 root.replaceChildren();try{const data=decodeSnapshot(location.hash),by=new Map(data.teams.map(q=>[q[0],q[1]+(q[2]?" (Withdrawn)":"")])),name=id=>id===null?"—":id==="?"?"TBD":by.get(id);
 document.getElementById("shared-title").textContent=data.title||"Shared tournament";
 status.textContent=data.mode.replaceAll("-"," ")+" · "+data.teams.length+" participants · Created "+data.at;
 root.append(element("p","This is a fixed, unverified copy supplied by its sender. It is not a live event, private link or editable project. Names and results are encoded in the link; anyone with the link can read or forward them."));
 const scroll=element("div");scroll.className="data-scroll";scroll.tabIndex=0;scroll.setAttribute("aria-label","Shared results");const table=element("table"),head=element("thead"),tr=element("tr");
 for(const h of ["Match","Stage","Round","Participant A","Participant B","Result","Status","Winner"]){const th=element("th",h);th.scope="col";tr.append(th);}head.append(tr);table.append(head);const body=element("tbody");
 for(const m of data.matches){const row=element("tr");for(const v of [m[0],m[1],m[2],name(m[3]),name(m[4]),m[6]===null?"—":m[6]+" – "+m[7],m[5],name(m[8])])row.append(element("td",v));body.append(row);}table.append(body);scroll.append(table);root.append(scroll);
 document.getElementById("shared-print").hidden=false;
 }catch{document.getElementById("shared-title").textContent="Snapshot unavailable";status.textContent="The link is missing, invalid or too large. Ask the sender for a new link or exported file.";document.getElementById("shared-print").hidden=true;}
}
document.getElementById("shared-print").onclick=()=>window.print();window.addEventListener("hashchange",render);render();
