from __future__ import annotations

import copy
import json
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import main as lesson_main


ARTIFACT_PATH = Path(__file__).resolve().parent.parent.parent / "outputs" / "prompt-contract-spec.json"


class TestPromptContractSpec(unittest.TestCase):
    def setUp(self) -> None:
        self.spec = json.loads(ARTIFACT_PATH.read_text(encoding="utf-8"))

    def test_shipped_spec_is_valid(self) -> None:
        self.assertEqual(lesson_main.validate_spec(self.spec), [])
        summary = lesson_main.summarize(self.spec)
        self.assertEqual(summary["profileCount"], 3)

    def test_rejects_high_temperature_on_deterministic_profile(self) -> None:
        broken = copy.deepcopy(self.spec)
        broken["profiles"][0]["temperature"] = 0.9
        errors = lesson_main.validate_spec(broken)
        self.assertTrue(any("exceeds 0.25" in err for err in errors))

    def test_rejects_few_shot_without_examples(self) -> None:
        broken = copy.deepcopy(self.spec)
        broken["profiles"][0]["exampleCount"] = 1
        errors = lesson_main.validate_spec(broken)
        self.assertTrue(any("at least 2 examples" in err for err in errors))

    def test_rejects_prompt_chaining_with_single_step(self) -> None:
        broken = copy.deepcopy(self.spec)
        broken["profiles"][1]["chainSteps"] = 1
        errors = lesson_main.validate_spec(broken)
        self.assertTrue(any("at least 2 chainSteps" in err for err in errors))

    def test_rejects_context_window_overflow(self) -> None:
        broken = copy.deepcopy(self.spec)
        broken["profiles"][1]["estimatedInputTokens"] = 130000
        errors = lesson_main.validate_spec(broken)
        self.assertTrue(any("exceeds contextWindowTokens" in err for err in errors))


if __name__ == "__main__":
    unittest.main()
