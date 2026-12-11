"""Regression test: the presently frozen, explicitly unapproved candidate must be blocked."""
import json
import subprocess
import sys
import unittest
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
class ArenaPreflightTest(unittest.TestCase):
    def test_current_unapproved_candidate(self):
        candidate=json.loads((ROOT/"design/arena-v3/real-pages/REVIEW-CANDIDATE.json").read_text())
        if candidate["status"]!="NOT APPROVED":
            self.skipTest("Unapproved-candidate regression applies only to a pending candidate")
        r=subprocess.run([sys.executable,"tools/arena_release_preflight.py"],cwd=ROOT,capture_output=True,text=True)
        self.assertEqual(r.returncode,1,r.stderr)
        report=json.loads(r.stdout)
        self.assertEqual(report["status"],"BLOCKED")
        self.assertIn("Exact candidate is NOT APPROVED",report["errors"])
        self.assertIn("Native release integration and deployment authorization absent",report["errors"])
if __name__=="__main__":
    unittest.main()
