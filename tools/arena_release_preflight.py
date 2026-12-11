"""Read-only, fail-closed check for a future Arena release. Does not build or deploy.
This is an additional gate, not a replacement for the canonical V3 validators,
independent reviewer, protected branch settings or release verification.
"""
import json
import subprocess
import sys
from pathlib import Path
from datetime import date

ROOT=Path(__file__).resolve().parents[1]
def main():
    errors=[]
    checks=[]
    def need(ok,message):
        if not ok: errors.append(message)
    def load(path):
        try:
            return json.loads((ROOT/path).read_text(encoding="utf8"))
        except (OSError,ValueError) as e:
            errors.append(f"{path}: {e}")
            return {}
    candidate=load("design/arena-v3/real-pages/REVIEW-CANDIDATE.json")
    need(candidate.get("status")=="APPROVED","Exact candidate is NOT APPROVED")
    need(bool(candidate.get("reviewer")) and candidate.get("reviewer")!=candidate.get("designer"),"Distinct recorded reviewer required")
    try: date.fromisoformat(candidate.get("approved_date") or "")
    except ValueError: errors.append("Recorded approval date required")
    need(candidate.get("owner_decision")=="APPROVE","Explicit owner decision for candidate required")
    need(candidate.get("mobile_score_modal_accepted") is True,"Mobile score modal approval required")
    # The two canonical manifests are intentionally not created from incomplete evidence.
    lock="tests/design-lock.json"
    evidence="tests/ui-evidence.json"
    for manifest in [lock,evidence]:
        need((ROOT/manifest).is_file(),f"Missing canonical manifest: {manifest}")
    need(not candidate.get("open_gates"),"Open release gates remain")
    commands=[
       ("design-lock",lock,["tools/validate_design_lock.py","--manifest",lock,"--root","."]),
       ("art-direction",lock,["tools/validate_art_direction.py","--lock",lock,"--root","."]),
       ("ui-evidence",evidence,["tools/validate_ui_evidence.py","--manifest",evidence,"--evidence-dir","release-evidence","--output","release-evidence/arena-ui-contract.json"]),
    ]
    for name,manifest,args in commands:
        if not (ROOT/manifest).is_file():
            checks.append({"gate":name,"status":"MISSING"})
            continue
        result=subprocess.run([sys.executable,*args],cwd=ROOT,capture_output=True,text=True)
        checks.append({"gate":name,"status":"PASS" if result.returncode==0 else "FAIL","output":result.stdout,"error":result.stderr})
        need(result.returncode==0,name+" validator failed")
    # Even complete paperwork does not certify an actual native production build.
    need(candidate.get("deployment_allowed") is True,"Native release integration and deployment authorization absent")
    print(json.dumps({"status":"BLOCKED" if errors else "PREFLIGHT_PASS","meaning":"Preflight only; never a deployment or aesthetic approval","checks":checks,"errors":errors},indent=2))
    return 1 if errors else 0
if __name__=="__main__":
    raise SystemExit(main())
