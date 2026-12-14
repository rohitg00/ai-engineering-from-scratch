import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from main import valid_fields


class LabTests(unittest.TestCase):
    def test_matches_schema(self):
        self.assertEqual(valid_fields(["status"], {"status": "open"}), True)

    def test_missing_field(self):
        self.assertEqual(valid_fields(["status"], {}), False)

    def test_extra_field(self):
        self.assertEqual(valid_fields(["status"], {"status": "open", "extra": "x"}), False)

    def test_wrong_type(self):
        self.assertEqual(valid_fields(["status"], {"status": 2}), False)

    def test_blank_string(self):
        self.assertEqual(valid_fields(["status"], {"status": " "}), False)


if __name__ == "__main__":
    unittest.main()
