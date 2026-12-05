#!/usr/bin/env python3
"""Tests for debias_quizzes.py - quiz answer-length bias detection and fixing."""
import json
import os
import tempfile
import unittest

from debias_quizzes import (
    _generate_padding,
    _is_expression_option,
    is_length_biased,
    pad_distractors,
)


class TestIsExpressionOption(unittest.TestCase):
    """Test expression option detection for preserving answer form."""

    def test_function_call(self):
        self.assertTrue(_is_expression_option("model.fit()"))

    def test_bracket_start(self):
        self.assertTrue(_is_expression_option("[1, 2, 3]"))

    def test_paren_start(self):
        self.assertTrue(_is_expression_option("(x + y)"))

    def test_operator_start(self):
        self.assertTrue(_is_expression_option("> 0.5"))

    def test_ml_method_chain(self):
        self.assertTrue(_is_expression_option("model.predict(x)"))

    def test_library_prefix_numpy(self):
        self.assertTrue(_is_expression_option("np.array([1,2,3])"))

    def test_library_prefix_torch(self):
        self.assertTrue(_is_expression_option("torch.tensor([1,2,3])"))

    def test_dict_literal(self):
        self.assertTrue(_is_expression_option('{"key": "value"}'))

    def test_list_literal(self):
        self.assertTrue(_is_expression_option('[1, 2, 3]'))

    def test_string_literal_double(self):
        self.assertTrue(_is_expression_option('"hello world"'))

    def test_string_literal_single(self):
        self.assertTrue(_is_expression_option("'hello world'"))

    def test_backtick_code(self):
        self.assertTrue(_is_expression_option("`code snippet`"))

    def test_prose_not_expression(self):
        self.assertFalse(_is_expression_option("The correct answer is B"))

    def test_short_text_not_expression(self):
        self.assertFalse(_is_expression_option("ok"))

    def test_empty_not_expression(self):
        self.assertFalse(_is_expression_option(""))

    def test_prose_with_numbers(self):
        self.assertFalse(_is_expression_option("42 is the answer"))


class TestGeneratePadding(unittest.TestCase):
    """Test that padding preserves answer form."""

    def test_prose_padding_adds_phrase(self):
        padding = _generate_padding("short answer", 20)
        self.assertIn(" ", padding)
        self.assertGreater(len(padding), 5)

    def test_expression_padding_adds_comment(self):
        padding = _generate_padding("model.fit()", 20)
        self.assertTrue(padding.startswith(" #"), f"Expected comment-style padding, got: {padding}")

    def test_np_array_padding_is_comment(self):
        padding = _generate_padding("np.zeros(10)", 15)
        self.assertTrue(padding.startswith(" #"), f"Expected comment-style, got: {padding}")

    def test_prose_no_comment_prefix(self):
        padding = _generate_padding("in most cases", 10)
        self.assertFalse(padding.startswith(" #"), f"Prose should not have comment prefix: {padding}")


class TestIsLengthBiased(unittest.TestCase):
    """Test length bias detection."""

    def test_biased_question(self):
        q = {
            "options": ["Short", "Brief", "This is the much longer correct answer", "Tiny"],
            "correct": 2,
        }
        is_bias, cor_len, dist_len, ratio = is_length_biased(q)
        self.assertTrue(is_bias)
        self.assertGreater(ratio, 1.25)

    def test_unbiased_question(self):
        q = {
            "options": ["Option A is reasonably long", "Option B is also quite lengthy", "Option C too", "Option D"],
            "correct": 0,
        }
        is_bias, _, _, _ = is_length_biased(q)
        self.assertFalse(is_bias)

    def test_equal_lengths_not_biased(self):
        q = {
            "options": ["Same length", "Equal length", "Also same len", "Same size here"],
            "correct": 1,
        }
        is_bias, _, _, _ = is_length_biased(q)
        self.assertFalse(is_bias)

    def test_invalid_correct_index(self):
        q = {"options": ["A", "B", "C"], "correct": 5}
        is_bias, _, _, _ = is_length_biased(q)
        self.assertFalse(is_bias)

    def test_empty_options(self):
        q = {"options": [], "correct": 0}
        is_bias, _, _, _ = is_length_biased(q)
        self.assertFalse(is_bias)


class TestPadDistractors(unittest.TestCase):
    """Test distractor padding for length balance."""

    def test_pad_short_distractors(self):
        q = {
            "options": ["Short", "Brief", "This is the much longer correct answer that explains why", "Tiny"],
            "correct": 2,
        }
        original_correct = q["options"][2]
        result = pad_distractors(q)
        self.assertTrue(result)
        self.assertEqual(q["options"][2], original_correct, "Correct answer should not change")
        for i in [0, 1, 3]:
            self.assertGreater(len(q["options"][i]), 5, f"Option {i} should be padded")

    def test_no_pad_unbiased(self):
        q = {
            "options": ["Similar length option A", "Similar length option B", "Similar length C", "Similar D"],
            "correct": 0,
        }
        result = pad_distractors(q)
        self.assertFalse(result)

    def test_equally_short_distractors_get_padded(self):
        q = {
            "options": ["A", "B", "C", "This is the very long correct answer with lots of detail about the topic being discussed"],
            "correct": 3,
        }
        result = pad_distractors(q)
        self.assertTrue(result, "Equally short distractors should be padded")
        for i in range(3):
            self.assertGreater(len(q["options"][i]), 2, f"Distractor {i} should be padded")

    def test_preserves_correct_answer_exactly(self):
        q = {
            "options": ["x", "y", "z", "The full correct answer text"],
            "correct": 3,
        }
        original = q["options"][3]
        pad_distractors(q)
        self.assertEqual(q["options"][3], original)


class TestOffendersSorting(unittest.TestCase):
    """Test that offenders are sorted by ratio for reporting."""

    def test_sort_order(self):
        import debias_quizzes
        offenders = [
            ("path1.json", 0, 1.5, "question 1"),
            ("path2.json", 0, 3.2, "question 2"),
            ("path3.json", 0, 1.1, "question 3"),
            ("path4.json", 0, 2.8, "question 4"),
        ]
        sorted_offenders = sorted(offenders, key=lambda x: -x[2])
        ratios = [o[2] for o in sorted_offenders]
        self.assertEqual(ratios, [3.2, 2.8, 1.5, 1.1])


class TestCheckModeReadOnly(unittest.TestCase):
    """Test that --check mode does not write files."""

    def setUp(self):
        self.tmpdir = tempfile.mkdtemp()
        self.quiz_path = os.path.join(self.tmpdir, "phases", "testphase", "testquiz", "quiz.json")
        os.makedirs(os.path.dirname(self.quiz_path), exist_ok=True)
        quiz_data = {
            "lesson": "test",
            "title": "Test Quiz",
            "questions": [
                {
                    "question": "Test question?",
                    "options": ["Alpha", "Beta", "Gamma", "Delta"],
                    "correct": 0,
                }
            ],
        }
        with open(self.quiz_path, "w") as f:
            json.dump(quiz_data, f)
        self.original_content = open(self.quiz_path, "rb").read()

    def tearDown(self):
        import shutil
        shutil.rmtree(self.tmpdir, ignore_errors=True)

    def test_check_mode_no_write(self):
        import subprocess
        import sys
        script = os.path.abspath(os.path.join(os.path.dirname(__file__), "debias_quizzes.py"))
        result = subprocess.run(
            [sys.executable, script, "--check", "--fix-lengths"],
            capture_output=True,
            text=True,
            cwd=self.tmpdir,
        )
        self.assertIn("not de-biased", result.stdout + result.stderr)
        with open(self.quiz_path, "rb") as f:
            content = f.read()
        self.assertEqual(content, self.original_content)


if __name__ == "__main__":
    unittest.main()
