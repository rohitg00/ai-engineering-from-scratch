#!/usr/bin/env python3
import contextlib
import io
import json
import os
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import check_quiz_bias as bias
import rebalance_quiz_lengths as rebalance


def q(options, correct, text="Which one is right?"):
    return {"stage": "check", "question": text, "options": options, "correct": correct, "explanation": "why"}


def read(path):
    with open(path, encoding="utf-8") as handle:
        return handle.read()


def run(func, argv):
    out, err = io.StringIO(), io.StringIO()
    with contextlib.redirect_stdout(out), contextlib.redirect_stderr(err):
        code = func(argv)
    return code, out.getvalue(), err.getvalue()


BIASED = q(["Short wrong one", "Another wrong one", "The correct answer spelled out in far more detail", "Third wrong"], 2, "What is biased?")
FAIR = q(["A wrong answer of similar size", "The right answer, same size", "Another wrong answer here", "Wrong answer number four"], 1, "What is fair?")


class VisibleLength(unittest.TestCase):
    def test_strips_code_ticks_and_emphasis(self):
        self.assertEqual(bias.visible_text("use `torch.cuda` **now**"), "use torch.cuda now")
        self.assertEqual(bias.visible_text("an *emphasised* and _underlined_ word"), "an emphasised and underlined word")
        self.assertEqual(bias.visible_text("```x```"), "x")

    def test_keeps_math_stars_and_identifier_underscores(self):
        self.assertEqual(bias.visible_text("v3 = 2*v1 + v2"), "v3 = 2*v1 + v2")
        self.assertEqual(bias.visible_text("Var(w) = 2/(fan_in + fan_out)"), "Var(w) = 2/(fan_in + fan_out)")
        self.assertEqual(bias.visible_text("P(a) * P(b) * P(c)"), "P(a) * P(b) * P(c)")

    def test_collapses_whitespace(self):
        self.assertEqual(bias.visible_length("  a \n\t b  "), 3)

    def test_counts_unicode_characters_not_bytes(self):
        self.assertEqual(bias.visible_length("café — naïve"), 12)
        self.assertEqual(bias.visible_length("café"), 4)
        self.assertEqual(bias.visible_length("模型训练"), 4)


class FlagRule(unittest.TestCase):
    def status(self, options, correct):
        return bias.evaluate(q(options, correct))["status"]

    def test_tie_never_flags(self):
        self.assertEqual(self.status(["x" * 40, "y" * 40, "z" * 5, "w" * 5], 0), "ok")

    def test_small_options_need_ten_characters(self):
        self.assertEqual(self.status(["a" * 30, "b" * 20, "c" * 5, "d" * 5], 0), "flagged")
        self.assertEqual(self.status(["a" * 29, "b" * 20, "c" * 5, "d" * 5], 0), "ok")

    def test_long_options_need_twenty_percent(self):
        self.assertEqual(self.status(["a" * 120, "b" * 100, "c" * 5, "d" * 5], 0), "flagged")
        self.assertEqual(self.status(["a" * 119, "b" * 100, "c" * 5, "d" * 5], 0), "ok")

    def test_correct_not_longest_is_ok(self):
        self.assertEqual(self.status(["a" * 10, "b" * 100, "c" * 5, "d" * 5], 0), "ok")

    def test_markdown_does_not_count(self):
        padded = "**" + "a" * 20 + "**" + "`" * 10
        self.assertEqual(self.status([padded, "b" * 20, "c" * 20, "d" * 20], 0), "ok")

    def test_two_option_question(self):
        self.assertEqual(self.status(["a long correct answer with detail", "no"], 0), "flagged")
        self.assertEqual(self.status(["yes", "no"], 0), "ok")

    def test_anchor_options_are_measured_normally(self):
        short = ["Caching the prompt prefix", "Batching requests", "Streaming tokens", "All of the above"]
        self.assertEqual(self.status(short, 3), "ok")
        long = ["Caching", "Batching", "None", "Both A and B, because each one cuts latency on its own"]
        self.assertEqual(self.status(long, 3), "flagged")

    def test_code_options_are_exempt(self):
        options = ["x.sum()", "x.mean(dim=0)", "torch.einsum('ij,jk->ik', a, b)", "x.T"]
        self.assertTrue(all(bias.is_code_like(o) for o in options))
        self.assertEqual(self.status(options, 2), "exempt")

    def test_numeric_and_formula_options_are_exempt(self):
        self.assertEqual(self.status(["14 GB", "28 GB", "7 GB", "56,000,000 GB"], 3), "exempt")
        self.assertEqual(self.status(["i = -1", "i^2 = -1", "i^2 = 1", "cos(theta) + i*sin(theta)"], 3), "exempt")

    def test_one_prose_option_removes_the_exemption(self):
        options = ["x.sum()", "x.mean(dim=0)", "It multiplies the two matrices together row by column", "x.T"]
        self.assertFalse(bias.is_code_like(options[2]))
        self.assertEqual(self.status(options, 2), "flagged")

    def test_prose_with_a_number_is_not_code(self):
        self.assertFalse(bias.is_code_like("The server returns HTTP 429 and you must wait to retry"))
        self.assertTrue(bias.is_code_like("`sed -i '' file`"))


class LegacyAndBadData(unittest.TestCase):
    def test_legacy_keys_are_read(self):
        legacy = {"q": "Old style?", "choices": ["a long correct answer with detail", "no", "nah", "nope"], "answer": 0}
        self.assertEqual(bias.evaluate(legacy)["status"], "flagged")
        letter = dict(legacy, answer="A")
        self.assertEqual(bias.evaluate(letter)["status"], "flagged")

    def test_bad_data_is_reported(self):
        cases = {
            "empty": q(["", "b", "c", "d"], 0),
            "markdown only": q(["``", "b", "c", "d"], 0),
            "duplicate": q(["Same", "same", "c", "d"], 2),
            "out of range": q(["a", "b", "c", "d"], 4),
            "negative": q(["a", "b", "c", "d"], -1),
            "not int": q(["a", "b", "c", "d"], "1"),
            "bool": q(["a", "b", "c", "d"], True),
            "one option": q(["a"], 0),
            "not a list": q("abcd", 0),
            "no text": q(["a", "b"], 0, text=" "),
        }
        for name, question in cases.items():
            with self.subTest(name):
                result = bias.evaluate(question)
                self.assertEqual(result["status"], "error")
                self.assertTrue(result["errors"])


class QuestionKey(unittest.TestCase):
    def test_hash_ignores_option_order_and_whitespace(self):
        first = bias.scan_questions("phases/x/y/quiz.json", [BIASED])[0]["key"]
        shuffled = dict(BIASED, options=list(reversed(BIASED["options"])), correct=1)
        second = bias.scan_questions("phases/x/y/quiz.json", [shuffled])[0]["key"]
        self.assertEqual(first, second)
        self.assertEqual(bias.question_hash("What  is\nbiased? "), bias.question_hash("What is biased?"))

    def test_hash_changes_with_text_and_path(self):
        self.assertNotEqual(bias.question_key("a/quiz.json", "Q?"), bias.question_key("a/quiz.json", "Q!"))
        self.assertNotEqual(bias.question_key("a/quiz.json", "Q?"), bias.question_key("b/quiz.json", "Q?"))

    def test_repeated_question_text_in_one_file_is_an_error(self):
        records = bias.scan_questions("p/quiz.json", [FAIR, dict(FAIR)])
        self.assertEqual(records[1]["status"], "error")


class Corpus(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = self.tmp.name
        self.quiz = os.path.join(self.root, "phases", "01-p", "01-l", "quiz.json")
        os.makedirs(os.path.dirname(self.quiz))
        self.baseline = os.path.join(self.root, "baseline.json")
        self.glob = os.path.join(self.root, "phases", "*", "*", "quiz.json")
        self.write([BIASED, FAIR])

    def tearDown(self):
        self.tmp.cleanup()

    def write(self, questions):
        with open(self.quiz, "w", encoding="utf-8") as handle:
            json.dump({"lesson": "l", "title": "t", "questions": questions}, handle)

    def check(self, *extra):
        return run(bias.main, ["--glob", self.glob, "--baseline", self.baseline, *extra])

    def baseline_keys(self):
        with open(self.baseline, encoding="utf-8") as handle:
            return [entry["key"] for entry in json.load(handle)["questions"]]

    def test_new_flagged_question_fails_without_baseline(self):
        code, _, err = self.check("--check")
        self.assertEqual(code, 1)
        self.assertIn("What is biased?", err)

    def test_seeded_question_passes_and_stats_print(self):
        self.assertEqual(self.check("--seed-baseline")[0], 0)
        self.assertEqual(len(self.baseline_keys()), 1)
        code, out, _ = self.check("--check")
        self.assertEqual(code, 0)
        self.assertIn("1/2 gated questions are length-biased", out)
        self.assertIn("chance is 25.0%", out)

    def test_fixed_question_is_stale_until_the_baseline_shrinks(self):
        self.check("--seed-baseline")
        fixed = dict(BIASED, options=["Short wrong one but padded out", "Another wrong one", "The correct answer", "Third wrong"])
        self.write([fixed, FAIR])
        code, _, err = self.check("--check")
        self.assertEqual(code, 1)
        self.assertIn("--update-baseline", err)
        self.assertEqual(self.check("--update-baseline")[0], 0)
        self.assertEqual(self.baseline_keys(), [])
        self.assertEqual(self.check("--check")[0], 0)

    def test_removed_question_is_stale(self):
        self.check("--seed-baseline")
        self.write([FAIR])
        code, _, err = self.check("--check")
        self.assertEqual(code, 1)
        self.assertIn("gone:", err)
        self.check("--update-baseline")
        self.assertEqual(self.check("--check")[0], 0)

    def test_update_baseline_never_adds(self):
        self.check("--seed-baseline")
        other = dict(BIASED, question="A second biased question?")
        self.write([BIASED, other, FAIR])
        code, _, err = self.check("--update-baseline")
        self.assertEqual(code, 1)
        self.assertIn("were not added", err)
        self.assertEqual(len(self.baseline_keys()), 1)
        self.assertEqual(self.check("--check")[0], 1)

    def test_edited_question_text_must_pass(self):
        self.check("--seed-baseline")
        self.write([dict(BIASED, question="What is biased, reworded?"), FAIR])
        code, _, err = self.check("--check")
        self.assertEqual(code, 1)
        self.assertIn("reworded", err)

    def test_reordering_options_keeps_the_baseline_entry(self):
        self.check("--seed-baseline")
        self.write([dict(BIASED, options=list(reversed(BIASED["options"])), correct=1), FAIR])
        self.assertEqual(self.check("--check")[0], 0)

    def test_bad_data_fails_check_and_names_the_question(self):
        self.write([FAIR, q(["a", "a", "b", "c"], 9, "Broken?")])
        code, _, err = self.check("--check")
        self.assertEqual(code, 1)
        self.assertIn("[q1]", err)
        self.assertIn("duplicates", err)
        self.assertIn("out of range", err)


class Rebalance(unittest.TestCase):
    def setUp(self):
        self.cwd = os.getcwd()
        self.tmp = tempfile.TemporaryDirectory()
        os.chdir(self.tmp.name)
        self.path = "phases/01-p/01-l/quiz.json"
        os.makedirs(os.path.dirname(self.path))
        anchored = q(["Caching", "Batching", "None", "Both A and B, because each one cuts latency on its own"], 3, "Anchored?")
        code = q(["x.sum()", "x.mean(dim=0)", "It multiplies the two matrices together row by column", "x.T"], 2, "Code?")
        with open(self.path, "w", encoding="utf-8") as handle:
            json.dump({"lesson": "l", "title": "t", "questions": [BIASED, FAIR, anchored, code]}, handle, indent=2)
        self.rows = rebalance.export_rows("01-p", "phases/*/*/quiz.json")

    def tearDown(self):
        os.chdir(self.cwd)
        self.tmp.cleanup()

    def row(self, index, options, **extra):
        base = next(r for r in self.rows if r["index"] == index)
        return dict({"path": base["path"], "index": index, "key": base["key"], "options": options}, **extra)

    def apply(self, rows, phase="01-p", write=True):
        return rebalance.apply_rows(rows, phase, write=write)

    def test_export_lists_flagged_questions_with_explanations(self):
        self.assertEqual([r["index"] for r in self.rows], [0, 2, 3])
        self.assertEqual(self.rows[0]["explanation"], "why")
        self.assertTrue(self.rows[1]["anchored"])

    def test_good_rewrite_is_applied(self):
        options = ["A short wrong option here", "Another wrong one, padded", "The correct answer", "Third wrong one, padded"]
        changed, problems = self.apply([self.row(0, options, explanation="new why")])
        self.assertEqual((changed, problems), (1, []))
        with open(self.path, encoding="utf-8") as handle:
            saved = json.load(handle)["questions"][0]
        self.assertEqual(saved["options"], options)
        self.assertEqual(saved["correct"], 2)
        self.assertEqual(saved["explanation"], "new why")

    def assert_rejected(self, row, fragment):
        before = read(self.path)
        changed, problems = self.apply([row])
        self.assertTrue(any(fragment in p for p in problems), problems)
        self.assertEqual(read(self.path), before)

    def test_option_count_must_match(self):
        self.assert_rejected(self.row(0, ["a", "b", "c"]), "needs 4 options")

    def test_correct_index_must_not_change(self):
        options = ["A short wrong option here", "Another wrong one, padded", "The correct answer", "Third wrong one, padded"]
        self.assert_rejected(self.row(0, options, correct=1), "correct index changed")

    def test_correct_option_may_not_grow(self):
        longer = BIASED["options"][2] + " plus more words"
        self.assert_rejected(self.row(0, ["x" * 80, "y" * 80, longer, "z" * 80]), "stay the same or get shorter")

    def test_code_options_stay_untouched(self):
        options = ["x.sum(axis=1)", "x.mean(dim=0)", "It multiplies two matrices", "x.T"]
        self.assert_rejected(self.row(3, options), "code or numeric")

    def test_hedges_added_only_to_distractors_are_rejected(self):
        options = ["In practice a short wrong one", "Another wrong one, padded", "The correct answer", "Third wrong one, padded"]
        self.assert_rejected(self.row(0, options), "filler ['in practice']")

    def test_hedge_shared_with_correct_option_is_allowed(self):
        options = ["Typically a short wrong one", "Another wrong one, padded", "Typically the correct one", "Third wrong one, padded"]
        self.assertEqual(self.apply([self.row(0, options)])[1], [])

    def test_absolutes_added_only_to_distractors_are_rejected(self):
        options = ["It always fails to converge", "Another wrong one, padded", "The correct answer", "Third wrong one, padded"]
        self.assert_rejected(self.row(0, options), "absolute ['always']")

    def test_rewrite_must_pass_the_checker(self):
        self.assert_rejected(self.row(0, ["a", "b", "The correct answer", "c"]), "still length-biased")

    def test_duplicates_are_rejected(self):
        self.assert_rejected(self.row(0, ["The correct answer", "b", "The correct answer", "c"]), "duplicates")

    def test_anchor_rewrite_keeps_positions(self):
        options = ["Caching the prompt prefix", "Batching requests together", "None of these help", "Both A and B"]
        changed, problems = self.apply([self.row(2, options)])
        self.assertEqual(problems, [])
        with open(self.path, encoding="utf-8") as handle:
            self.assertEqual(json.load(handle)["questions"][2]["options"][3], "Both A and B")

    def test_stale_key_is_rejected(self):
        options = ["A short wrong option here", "Another wrong one, padded", "The correct answer", "Third wrong one, padded"]
        self.assert_rejected(self.row(0, options, key="phases/01-p/01-l/quiz.json#0000"), "export again")

    def test_rows_outside_the_phase_are_rejected(self):
        options = ["A short wrong option here", "Another wrong one, padded", "The correct answer", "Third wrong one, padded"]
        changed, problems = self.apply([self.row(0, options)], phase="02-other")
        self.assertIn("not a quiz.json in phase 02-other", problems[0])

    def test_one_bad_row_blocks_every_write(self):
        good = self.row(0, ["A short wrong option here", "Another wrong one, padded", "The correct answer", "Third wrong one, padded"])
        bad = self.row(2, ["a", "b", "c"])
        before = read(self.path)
        changed, problems = self.apply([good, bad])
        self.assertTrue(problems)
        self.assertEqual(read(self.path), before)


if __name__ == "__main__":
    unittest.main()
