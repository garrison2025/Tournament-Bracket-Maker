"""Import exact historical first-party prototypes once. Never approve or deploy."""
import hashlib, io, json, stat, sys, zipfile
from pathlib import Path, PurePosixPath
ROOT=Path(__file__).resolve().parents[1]
BUNDLE_HASH="4af6df10d646321088568c36334de4a982d59e6dc5ba7b9ceae41a7fd4f6eb2c"
ARCHIVES={
 "arena-lock-candidate.zip":("86e0adc416b7adb4f60b5d3ca4735bf35f4d887a591a69a666bf6190d4d53f84","initial-a"),
 "arena-v3-prototypes.zip":("1d9bd4c545d5b6772d76446bdcdef320bc1d57743f6459b2f3994c00d2ef78f1","three-directions"),
}
def sha(data): return hashlib.sha256(data).hexdigest()
def require(ok,msg):
    if not ok: raise ValueError(msg)
def read_safe(z):
    result={}
    for info in z.infolist():
        p=PurePosixPath(info.filename)
        require(not p.is_absolute() and ".." not in p.parts and "\\" not in info.filename and not stat.S_ISLNK(info.external_attr>>16),"Unsafe ZIP entry")
        if info.is_dir(): continue
        require(info.filename not in result and info.file_size<=10_000_000,"Duplicate or oversized file")
        result[info.filename]=z.read(info)
    require(sum(map(len,result.values()))<=20_000_000,"Archive exceeds budget")
    return result
def main(root,bundle):
    dest=root/"design/arena-v3/historical-evidence"
    require(not dest.exists(),"Historical evidence already imported; do not replace")
    raw=bundle.read_bytes()
    require(sha(raw)==BUNDLE_HASH,"Bundle bytes differ")
    with zipfile.ZipFile(io.BytesIO(raw)) as z: outer=read_safe(z)
    require(set(outer)==set(ARCHIVES),"Unexpected nested archives")
    outputs={}
    for name,(digest,prefix) in ARCHIVES.items():
        require(sha(outer[name])==digest,"Original archive changed: "+name)
        with zipfile.ZipFile(io.BytesIO(outer[name])) as z: files=read_safe(z)
        if prefix=="initial-a":
            manifest=json.loads(files["lock-candidate.json"])
            require(manifest["status"]=="NOT APPROVED" and len(manifest["artifacts"])==23,"Historical manifest changed")
            for item in manifest["artifacts"]:
                require(sha(files[item["path"]])==item["sha256"],"Initial artifact mismatch: "+item["path"])
        else:
            cases=json.loads(files["arena-v3/test-report.json"])
            expected={(v,w,m) for v in ("a","b","c") for w in (390,1440) for m in ("reduce","no-preference")}
            require(len(cases)==12 and {(c["variant"],c["width"],c["motion"]) for c in cases}==expected and all(c["pass"] is True for c in cases),"Historical prototype report mismatch")
        for path,content in files.items(): outputs[prefix+"/"+path]=content
    for name,content in outputs.items():
        path=dest/name
        path.parent.mkdir(parents=True,exist_ok=True)
        path.write_bytes(content)
    receipt={"status":"IMPORTED_HISTORICAL_ORIGINALS","bundle_sha256":BUNDLE_HASH,"original_archives":{k:v[0] for k,v in ARCHIVES.items()},"initial_a_manifest_checks":23,"three_direction_report_cases":12,"files":[{"path":str((dest/name).relative_to(root)),"sha256":sha(data)} for name,data in sorted(outputs.items())],"limitations":["Historical source only; original provisional status retained","Current approved real-page candidate remains e55fa9d","No art direction, reference capture, independent review or deployment approval inferred"]}
    (dest/"receipt.json").write_text(json.dumps(receipt,indent=2)+"\n",encoding="utf8")
    # Add historical evidence using exact original bytes, never replace existing approved assets.
    lock_path=root/"tests/design-lock.json"
    lock=json.loads(lock_path.read_text(encoding="utf8"))
    require(lock["status"]=="NOT APPROVED","Unexpected lock approval state")
    previous=list(lock["artifacts"])
    existing={item["path"] for item in previous}
    added=[{"role":"historical-original",**item} for item in receipt["files"]]
    receipt_path=dest/"receipt.json"
    added.append({"role":"historical-import-receipt","path":str(receipt_path.relative_to(root)),"sha256":sha(receipt_path.read_bytes())})
    require(not any(item["path"] in existing for item in added),"Historical path overlaps frozen assets")
    lock["artifacts"]=previous+added
    lock["pending"]=[item for item in lock.get("pending",[]) if item!="Import original historical prototype and three-direction evidence without changing original bytes"]
    lock["scope_note"]+=" Historical source archives imported by exact bytes; original provisional decisions preserved."
    lock_path.write_text(json.dumps(lock,indent=2)+"\n",encoding="utf8")
    print(json.dumps({"status":receipt["status"],"files":len(outputs),"original_checks":23,"historical_cases":12,"total_lock_assets":len(lock["artifacts"]),"formal_lock":"NOT APPROVED"}))
if __name__=="__main__":
    main(ROOT,Path(sys.argv[1]))
