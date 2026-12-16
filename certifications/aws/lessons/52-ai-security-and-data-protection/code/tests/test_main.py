import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from main import authorize


class LabTests(unittest.TestCase):
    def test_required_read(self):
        self.assertEqual(authorize("read", "public", {("read", "public")}, True), True)

    def test_unexpected_write(self):
        self.assertEqual(authorize("write", "public", {("read", "public")}, True), False)

    def test_unexpected_resource(self):
        self.assertEqual(authorize("read", "private", {("read", "public")}, True), False)

    def test_disallowed_data(self):
        self.assertEqual(authorize("read", "public", {("read", "public")}, False), False)

    def test_no_grants(self):
        self.assertEqual(authorize("read", "public", set(), True), False)


if __name__ == "__main__":
    unittest.main()
