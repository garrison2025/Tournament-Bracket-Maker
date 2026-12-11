"""Preserve actual native rehearsal reports and immutable owner-approved source bytes.
Not a Design Lock approval, publication, or third-party screenshot collector.
"""
import hashlib,json,shutil,sys,subprocess
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
BASE=ROOT/"design/arena-v3/real-pages"
DEST=BASE/"frozen-review"
def sha(p): return hashlib.sha256(p.read_bytes()).hexdigest()
def require(ok,msg):
    if not ok: raise ValueError(msg)
def read(p): return json.loads(p.read_text(encoding="utf8"))
def main():
    reg,printperf=map(Path,sys.argv[1:])
    rec=read(BASE/"REVIEW-CANDIDATE.json")
    receipt=read(BASE/"approved-evidence/receipt.json")
    commit=rec["candidate_commit"]
    require(rec["status"]=="APPROVED" and rec["mobile_score_modal_accepted"] is True and receipt["candidate_commit"]==commit,"Owner evidence mismatch")
    require(not DEST.exists(),"Frozen evidence already exists; never overwrite")
    expected=[
      (reg,"report.json","native-regression.json","2f2b59aa3c9d5f7385f2ca3cf31f7d7745a863f61434349379d81fdd55ee1478"),
      (reg,"native-ui/final-audit/report.json","native-ui.json","439ba9b5fe53e00053e247ee0bbe5c37c0b6f44ed8207f00b5774a292194e949"),
      (reg,"native-ui/large-board/report.json","large-board.json","e5711ef07dfea6fdba6e4406997e84cd2afdf5d00586c711e64670c5c4a8f4bc"),
      (reg,"native-ui/motion/report.json","motion.json","2804bcc0bf7ae8f99dac4ba53882b39e495e37735551b80c66ea0eaf680374e9"),
      (reg,"native-ui/release-widths/report.json","release-widths.json","7fa9824b44bd80a5de225b9d6963173fa639eeae7ad4c325e9cccc2543727848"),
      (printperf,"report.json","native-pdf-performance.json","8ff8fe6229b17a32c9f000d654bbb2a362af545b34570e6d2dd2493f202efb62"),
      (printperf,"native-performance/report.json","performance.json","12b4b26f7538f6a43ce6a0fb66d13339e4271d1396f151bd3a7556060ff26ace"),
      (printperf,"print-deployment/report.json","pdf.json","cfcbef43a5e4b87c6672402f7002ba548529a34ec3eda7543ac900b8e70cf363"),
    ]
    for parent,src,_,digest in expected: require(sha(parent/src)==digest,"Report changed: "+src)
    r=read(reg/"report.json")
    require(r["status"]=="PASS" and r["nativeRegression"]=={"total":19,"passed":19,"failed":[]},"Native regression incomplete")
    ui=read(reg/"native-ui/final-audit/report.json")
    require(len(ui["routes"])==114 and len(ui["visual"])==298 and len(ui["a11y"])==24,"UI case count mismatch")
    require(all(x["pass"] for x in ui["routes"]+ui["visual"]) and all(not x["violations"] for x in ui["a11y"]),"UI failures")
    pf=read(printperf/"native-performance/report.json")
    require(len(pf["results"])==18 and all(x["pass"] for x in pf["results"]) and len(pf["aggregates"])==6,"Performance cases incomplete")
    require(all(x["medianLcpMs"]<=2500 and x["maxCumulativeShift"]<=.1 and x["medianScorePaintProxyMs"]<=200 for x in pf["aggregates"]),"Budget failure")
    pdf=read(printperf/"print-deployment/report.json")
    require(len(pdf["prints"])==6 and all(x["passed"] for x in pdf["prints"]),"PDF failure")
    for e in receipt["evidence"]: require(sha(ROOT/e["path"])==e["sha256"],"Existing approved evidence changed")
    for e in receipt["sources"]:
        p=Path(e["path"])
        require(not p.is_absolute() and ".." not in p.parts,"Unsafe source path")
        data=subprocess.check_output(["git","show",commit+":"+str(p)],cwd=ROOT)
        require(hashlib.sha256(data).hexdigest()==e["sha256"],"Historical source mismatch "+str(p))
        target=DEST/"source"/p
        target.parent.mkdir(parents=True,exist_ok=True)
        target.write_bytes(data)
    (DEST/"reports").mkdir()
    for parent,src,name,_ in expected: shutil.copyfile(parent/src,DEST/"reports"/name)
    files=[{"path":str(p.relative_to(ROOT)),"sha256":sha(p)} for p in sorted(DEST.rglob("*")) if p.is_file()]
    (DEST/"receipt.json").write_text(json.dumps({"status":"FROZEN_OWNER_APPROVED_SOURCE_AND_NATIVE_REPORTS","candidate_commit":commit,"source_count":len(receipt["sources"]),"reports":len(expected),"native_runs":[48751550445,48751992657],"files":files,"canonical_lock":"PENDING","deployment_authorized":False},indent=2)+"\n",encoding="utf8")
    print("Frozen",len(files),"files; canonical lock still pending")
if __name__=="__main__": main()
