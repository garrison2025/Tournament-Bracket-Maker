"""Verify owner approval is distinct from release authorization."""
import json
import subprocess
import sys
import unittest
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
class ArenaPreflightTest(unittest.TestCase):
    def test_candidate_decision_and_release_gates(self):
        candidate=json.loads((ROOT/"design/arena-v3/real-pages/REVIEW-CANDIDATE.json").read_text(encoding="utf8"))
        if candidate.get("deployment_allowed") is True:
            self.skipTest("Pending-release regression only")
        r=subprocess.run([sys.executable,"tools/arena_release_preflight.py"],cwd=ROOT,capture_output=True,text=True)
        self.assertEqual(r.returncode,1,r.stderr)
        report=json.loads(r.stdout)
        self.assertEqual(report["status"],"BLOCKED")
        self.assertIn("Native release integration and deployment authorization absent",report["errors"])
        if candidate["status"]=="APPROVED":
            self.assertEqual(candidate["candidate_commit"],"e55fa9d5de73dc163860e221a07129a3d7ae2262")
            self.assertEqual(candidate["owner_decision"],"APPROVE")
            self.assertTrue(candidate["mobile_score_modal_accepted"])
            self.assertNotIn("Exact candidate is NOT APPROVED",report["errors"])
            self.assertNotIn("Explicit owner decision for candidate required",report["errors"])
            self.assertNotIn("Mobile score modal approval required",report["errors"])
        else:
            self.assertIn("Exact candidate is NOT APPROVED",report["errors"])
if __name__=="__main__":
    unittest.main()
