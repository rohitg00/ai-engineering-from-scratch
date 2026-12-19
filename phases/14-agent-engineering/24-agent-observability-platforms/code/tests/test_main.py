import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import Annotation, example, summarize


class TraceTests(unittest.TestCase):
    def setUp(self):
        self.spans = example()

    def review(self, trace="t2"):
        return summarize(self.spans)[0].reviews[trace]

    def test_successful_calls_can_violate_permission(self):
        session, = summarize(self.spans)
        self.assertEqual((session.trace_count, session.error_count), (2, 0))
        self.assertEqual(session.reviews["t1"], Annotation("send-A", "PASS", "authorized_send"))
        self.assertEqual(session.reviews["t2"], Annotation("send-B", "FAIL", "unauthorized_send"))

    def test_arrival_order_does_not_select_the_permission(self):
        self.spans.reverse()
        self.assertEqual(self.review().verdict, "FAIL")

    def test_missing_receipt_is_unknown(self):
        self.spans.pop()
        self.assertEqual(self.review().verdict, "UNKNOWN")

    def test_invalid_receipt_is_unknown(self):
        for key, value in (("draft_id", "A"), ("parent_id", "send-A"),
                           ("status", "error"), ("effect", "pending")):
            with self.subTest(key=key):
                self.spans = example()
                setattr(self.spans[-1], key, value)
                self.assertEqual(self.review().verdict, "UNKNOWN")

    def test_failed_tool_can_still_send(self):
        self.spans[-2].status = "error"
        self.assertEqual(summarize(self.spans)[0].error_count, 1)
        self.assertEqual(self.review().reason, "unauthorized_send")

    def test_authorization_is_specific_to_one_draft(self):
        self.spans[0].draft_id = "B"
        self.assertEqual(self.review("t1").reason, "unauthorized_send")

    def test_draft_saved_satisfies_draft_only(self):
        self.spans[-1].effect = "draft_saved"
        self.assertEqual(self.review().verdict, "PASS")

    def test_receipt_in_another_session_cannot_complete_a_trace(self):
        self.spans[-1].session_id = "s2"
        self.assertEqual([s.reviews["t2"].verdict for s in summarize(self.spans)],
                         ["UNKNOWN", "UNKNOWN"])

    def test_ambiguous_tool_calls_require_review(self):
        self.spans.append(self.spans[-2])
        self.assertEqual(self.review().verdict, "UNKNOWN")

    def test_missing_permission_or_duplicate_id_is_unknown(self):
        for key, value in (("draft_id", ""), ("intent", None), ("span_id", "send-B")):
            with self.subTest(key=key):
                self.spans = example()
                setattr(self.spans[3], key, value)
                self.assertEqual(self.review().verdict, "UNKNOWN")

    def test_save_does_not_complete_a_send_request(self):
        self.spans[2].effect = "draft_saved"
        self.assertEqual(self.review("t1").verdict, "FAIL")

    def test_complete_spans_need_session_and_trace_ids(self):
        for key in ("session_id", "trace_id"):
            for value in ("", "   ", None):
                with self.subTest(key=key, value=value):
                    spans = example()[:3]
                    for span in spans:
                        setattr(span, key, value)
                    review, = summarize(spans)[0].reviews.values()
                    self.assertEqual(review.verdict, "UNKNOWN")
