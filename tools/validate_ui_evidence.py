"""Evidence completeness only. Never certifies aesthetics or actual execution."""
import argparse
import json
import re
from pathlib import Path

REQUIRED = {"browser", "visual_baseline", "accessibility", "interaction", "mobile",
            "normal_motion", "reduced_motion", "performance", "seo", "ads_privacy"}

def validate(data, root):
    errors = []
    def need(ok, message):
        if not ok:
            errors.append(message)
    def artifact(value, label, screenshot=False):
        if not isinstance(value, str) or not value:
            errors.append(label + ": missing artifact")
            return
        p = (root / value).resolve()
        ok = not Path(value).is_absolute() and p.is_relative_to(root.resolve()) and p.is_file()
        need(ok and p.stat().st_size > 0 if ok else False, label + ": missing/unsafe/empty artifact")
        if screenshot:
            need(p.suffix.lower() in {".png", ".jpg", ".jpeg", ".webp"}, label + ": expected image")
    need(data.get("schema_version") == 2, "schema_version must be 2")
    need(data.get("scope") == "major-ui", "scope must be major-ui")
    need(bool(re.fullmatch(r"[0-9a-f]{40}", str(data.get("commit", "")))), "commit SHA required")
    research = data.get("research", [])
    need(len({r.get("url") for r in research if str(r.get("url", "")).startswith("https://")}) >= 5, "five distinct HTTPS references required")
    need(len({r.get("domain") for r in research if r.get("domain")}) >= 3, "three research domains required")
    need(len({r.get("url") for r in research if r.get("analogous") is True and r.get("url")}) >= 2, "two analogous references required")
    for i, r in enumerate(research):
        need(bool(re.fullmatch(r"\d{4}-\d{2}-\d{2}", str(r.get("checked_date", "")))), f"research {i}: checked date required")
        need(bool(r.get("learning")), f"research {i}: learning required")
        for k in ("desktop", "mobile"):
            artifact(r.get(k), f"research {i} {k}", True)
    prototypes = data.get("prototypes", [])
    ids = {p.get("id") for p in prototypes if p.get("id")}
    need(len(ids) >= 3, "three distinct prototypes required")
    need(data.get("selected_prototype") in ids, "selected prototype required")
    for i, p in enumerate(prototypes):
        for k in ("desktop", "mobile", "interaction"):
            artifact(p.get(k), f"prototype {i} {k}", k != "interaction")
        need(bool(p.get("difference")), f"prototype {i}: structural difference required")
    artifact(data.get("design_artifact"), "design")
    artifact(data.get("review_artifact"), "review")
    need(data.get("review_mode") == "INDEPENDENT" and bool(data.get("designer")) and bool(data.get("reviewer")) and data.get("designer") != data.get("reviewer"), "independent review required")
    routes = data.get("critical_routes", [])
    need(bool(routes) and all(isinstance(r, str) and r.startswith("/") for r in routes), "critical routes required")
    captures = data.get("captures", [])
    for route in routes:
        for viewport in ("desktop", "mobile"):
            matching = [c for c in captures if c.get("route") == route and c.get("viewport") == viewport]
            need(bool(matching), f"{route} {viewport}: missing capture")
    for i, c in enumerate(captures):
        need(bool(c.get("state")), f"capture {i}: state required")
        artifact(c.get("artifact"), f"capture {i}", True)
    checks = data.get("checks", {})
    for key in sorted(REQUIRED):
        c = checks.get(key, {})
        if key == "ads_privacy" and c.get("status") == "NOT APPLICABLE":
            need(bool(c.get("reason")), "ads_privacy: reason required")
        else:
            need(c.get("status") == "PASS", key + ": must PASS")
            artifact(c.get("artifact"), key)
    return errors

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--manifest", type=Path, required=True)
    p.add_argument("--evidence-dir", type=Path, required=True)
    p.add_argument("--output", type=Path, required=True)
    a = p.parse_args()
    try:
        errors = validate(json.loads(a.manifest.read_text(encoding="utf-8")), a.evidence_dir)
    except (OSError, ValueError, TypeError, AttributeError, KeyError) as exc:
        errors = ["Invalid evidence contract: " + str(exc)]
    report = {"status": "FAIL" if errors else "PASS", "meaning": "Evidence completeness only; not visual quality certification", "errors": errors}
    a.output.parent.mkdir(parents=True, exist_ok=True)
    a.output.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(report))
    return int(bool(errors))

if __name__ == "__main__":
    raise SystemExit(main())
