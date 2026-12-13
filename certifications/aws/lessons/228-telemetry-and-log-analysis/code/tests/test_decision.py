import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from main import decide


class DecisionTests(unittest.TestCase):
    def test_mixed_revisions(self):
        self.assertEqual(decide(*([[1, 'a', True], [2, 'b', True], [3, 'a', False]], 'a', 0, 4)), '1/2 errors')

    def test_time_range_excludes_endpoint(self):
        self.assertEqual(decide(*([[1, 'a', False], [4, 'a', True]], 'a', 0, 4)), '0/1 errors')

    def test_unknown_revision(self):
        self.assertEqual(decide(*([[1, 'a', False]], 'b', 0, 4)), 'no samples')

    def test_include_lower_boundary(self):
        self.assertEqual(decide(*([[1, 'a', True]], 'a', 1, 4)), '1/1 errors')

    def test_empty_stream(self):
        self.assertEqual(decide(*([], 'a', 0, 4)), 'no samples')


if __name__ == "__main__":
    unittest.main()
