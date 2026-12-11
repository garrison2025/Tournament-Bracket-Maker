"""Archive only first-party, owner-approved review evidence; never approve or deploy.
Run on the design branch with the original Actions archives downloaded to a temp directory.
"""
import argparse
import hashlib
import itertools
import json
import shutil
import subprocess
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
BASE=ROOT/"design/arena-v3/real-pages"
DEST=BASE/"approved-evidence"
def require(ok,msg):
    if not ok: raise ValueError(msg)
def digest(b): return hashlib.sha256(b).hexdigest()
def read(p): return json.loads(p.read_text(encoding="utf8"))
def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--matched",type=Path,required=True)
    parser.add_argument("--pages",type=Path,required=True)
    a=parser.parse_args()
    rec=read(BASE/"REVIEW-CANDIDATE.json")
    sha=rec["candidate_commit"]
    require(sha=="e55fa9d5de73dc163860e221a07129a3d7ae2262","Unexpected candidate")
    require(rec["status"]=="APPROVED" and rec["owner_decision"]=="APPROVE" and rec["mobile_score_modal_accepted"] is True,"Owner decision missing")
    matched=read(a.matched/"matched-report.json")
    pages=read(a.pages/"report.json")
    build=read(a.pages/"build.json")
    require(len(pages["results"])==228 and len(pages["scenarios"])==21 and all(x.get("pass") is True for x in pages["results"]+pages["scenarios"]),"Page cases incomplete")
    expected=set(itertools.product(("chromium","firefox","webkit"),(390,1440),("dark","light"),("reduce","no-preference")))
    actual={(r["engine"],r["width"],r["theme"],r["motion"]) for r in matched["results"]}
    require(actual==expected and len(matched["results"])==24 and all(r.get("pass") is True for r in matched["results"]),"Matched cases incomplete")
    require(all(not r[k]["violations"] for r in matched["results"] for k in ("scoreAccessibility","workspaceAccessibility")),"Axe violations")
    require(build["formatsChecked"]==7 and all(build[k] is True for k in ("engineIdentical","csvIdentical","blankSvgIdentical","nonInteractiveSvgIdentical","printTilesIdentical")),"Export guard failure")
    selected=[]
    for shot in rec["screenshots"]:
        path=a.matched/shot["path"]
        raw=path.read_bytes()
        require(digest(raw)==shot["sha256"],"Screenshot changed: "+shot["path"])
        require(raw[:8]==b"\x89PNG\r\n\x1a\n","Not PNG")
        expected_width=1440 if "-1440-" in path.name else 390
        require(int.from_bytes(raw[16:20],"big")==expected_width and int.from_bytes(raw[20:24],"big")==900,"Unexpected screenshot dimensions")
        selected.append(path)
    # Freeze all source files involved in the approved real-page prototype by content,
    # not by a newly generated replacement of the original offline A prototype.
    paths=subprocess.check_output(["git","ls-tree","-r","--name-only",sha,"src","scripts/build.mjs","scripts/build-arena-experiment.mjs","design/arena-v3/real-pages/arena.css","package.json"],cwd=ROOT,text=True).splitlines()
    require(len(paths)>10,"Source list incomplete")
    sources=[]
    for path in paths:
        old=subprocess.check_output(["git","show",sha+":"+path],cwd=ROOT)
        require((ROOT/path).read_bytes()==old,"Approved candidate source differs: "+path)
        sources.append({"path":path,"sha256":digest(old)})
    require(not DEST.exists(),"Archive already present; never overwrite approved captures")
    DEST.mkdir(parents=True)
    for src in selected+[a.matched/"matched-report.json",a.pages/"report.json",a.pages/"build.json"]:
        shutil.copyfile(src,DEST/src.name)
    files=[{"path":str(p.relative_to(ROOT)),"sha256":digest(p.read_bytes())} for p in sorted(DEST.iterdir())]
    receipt={"status":"OWNER_APPROVED_EVIDENCE_ARCHIVED","candidate_commit":sha,"owner_approved_date":rec["approved_date"],"reviewer":rec["reviewer"],"original_archive_ids":[16500997135,16499624908],"sources":sources,"evidence":files,"limitations":["Original offline prototype ZIP remains external; not replaced by these captures","Canonical Design Lock and art direction not approved as complete","External research and independent final review outstanding","No release or deployment authorization"]}
    (DEST/"receipt.json").write_text(json.dumps(receipt,indent=2)+"\n",encoding="utf8")
    print(json.dumps({"archived":len(files),"source_files_verified":len(sources),"status":receipt["status"]}))
if __name__=="__main__":
    main()
