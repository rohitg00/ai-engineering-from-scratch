import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from main import missing_evidence


class LabTests(unittest.TestCase):
    def test_current_evidence(self):
        self.assertEqual(missing_evidence(["owner", "review"], {"owner": 20, "review": 25}, 20), [])

    def test_expired_evidence(self):
        self.assertEqual(missing_evidence(["review"], {"review": 19}, 20), ["review"])

    def test_absent_evidence(self):
        self.assertEqual(missing_evidence(["approval"], {}, 20), ["approval"])

    def test_deterministic_order(self):
        self.assertEqual(missing_evidence(["b", "a"], {}, 20), ["a", "b"])

    def test_no_requirements(self):
        self.assertEqual(missing_evidence([], {"approval": 1}, 20), [])


if __name__ == "__main__":
    unittest.main()
