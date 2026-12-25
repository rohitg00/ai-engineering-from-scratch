import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import decide


class DecisionTests(unittest.TestCase):
    def test_first_failure_or_boundary(self):
        self.assertEqual(decide(False, False, False, False, False), "collect incident evidence", "RAG incident lacks a validated timeline")

    def test_second_fixture(self):
        self.assertEqual(decide(True, False, False, False, False), "validate recovery or rollback", "Retrieval rollback lacks compatible restore proof")

    def test_third_fixture(self):
        self.assertEqual(decide(True, True, False, False, False), "continue workload verification", "Rollback ran but new documents are not retrievable")

    def test_fourth_fixture(self):
        self.assertEqual(decide(True, True, True, False, True), "seek independent verification", "Only an internal RAG probe succeeded")

    def test_final_or_alternate(self):
        self.assertEqual(decide(True, True, True, True, True), "close with evidence", "Client citation probe and second observer agree")

    def test_wrong_citation_blocks_handoff_despite_healthy_inference(self):
        self.assertEqual(decide(True, True, True, True, False), "continue workload verification")


if __name__ == '__main__':
    unittest.main()
