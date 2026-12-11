"""Verify every currently frozen asset, even while canonical approval is incomplete."""
import hashlib,json,sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/"tools"))
from validate_design_lock import validate
data=json.loads((ROOT/"tests/design-lock.json").read_text(encoding="utf8"))
failures=validate(data,ROOT)
assert data["status"]=="NOT APPROVED" or data["status"]=="APPROVED"
if data["status"]=="NOT APPROVED":
    assert failures==["design not approved"],failures
else:
    assert not failures,failures
print(json.dumps({"frozen_artifacts":len(data["artifacts"]),"integrity":"PASS","formal_design_lock":data["status"],"canonical_validator_errors":failures},indent=2))
