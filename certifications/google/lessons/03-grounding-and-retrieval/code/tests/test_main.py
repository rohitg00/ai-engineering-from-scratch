from __future__ import annotations

import copy
import json
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import main as lesson_main


ARTIFACT_PATH = Path(__file__).resolve().parent.parent.parent / "outputs" / "grounding-architecture.json"


class TestGroundingArchitecture(unittest.TestCase):
    def setUp(self) -> None:
        self.record = json.loads(ARTIFACT_PATH.read_text(encoding="utf-8"))

    def test_shipped_architecture_is_valid(self) -> None:
        self.assertEqual(lesson_main.validate_architecture(self.record), [])
        summary = lesson_main.summarize(self.record)
        self.assertEqual(summary["benefits-policy-search"], "prebuilt-rag-agent-search")
        self.assertEqual(summary["financial-filings-analyzer"], "rag-apis")
        self.assertEqual(summary["regulatory-news-tracker"], "grounding-google-search")

    def test_rejects_public_search_for_first_party_data(self) -> None:
        broken = copy.deepcopy(self.record)
        broken["pipelines"][0]["offering"] = "grounding-google-search"
        errors = lesson_main.validate_architecture(broken)
        self.assertTrue(any("cannot use public grounding-google-search" in err for err in errors))

    def test_rejects_fine_tuning_only_for_dynamic_facts(self) -> None:
        broken = copy.deepcopy(self.record)
        broken["pipelines"][0]["offering"] = "fine-tuning-only"
        errors = lesson_main.validate_architecture(broken)
        self.assertTrue(any("not fine-tuning-only" in err for err in errors))

    def test_rejects_missing_acl_on_first_party_data(self) -> None:
        broken = copy.deepcopy(self.record)
        broken["pipelines"][0]["enforcesAcl"] = False
        errors = lesson_main.validate_architecture(broken)
        self.assertTrue(any("must enforce document ACLs" in err for err in errors))

    def test_rejects_missing_citations(self) -> None:
        broken = copy.deepcopy(self.record)
        broken["pipelines"][2]["requiresCitations"] = False
        errors = lesson_main.validate_architecture(broken)
        self.assertTrue(any("must require citations" in err for err in errors))


if __name__ == "__main__":
    unittest.main()
