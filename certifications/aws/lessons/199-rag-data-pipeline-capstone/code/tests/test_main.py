# Offline tests for the AWS DEA-C01 scenario.
# Lesson: certifications/aws/lessons/199-rag-data-pipeline-capstone/docs/en.md
# Reference: https://docs.aws.amazon.com/aws-certification/latest/data-engineer-associate-01/data-engineer-associate-01.html
# All fixtures are synthetic; no AWS services are called.

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import decide, release, view


class DecisionTests(unittest.TestCase):
    def test_case_1(self):
        self.assertEqual(decide(*[{"garden":1,"staff":2},[["garden",1,"public","read native plants in spring"],["staff",2,"internal","record maintenance weekly"]]]), ["publish","ready",3,2])

    def test_case_2(self):
        self.assertEqual(decide(*[{"garden":1,"staff":2},[["garden",1,"public","read native plants in spring"]]]), ["hold","incomplete delivery",0,0])

    def test_case_3(self):
        self.assertEqual(decide(*[{"garden":1},[["garden",1,"unknown","read native plants in spring"]]]), ["hold","invalid classification or content",0,0])

    def test_case_4(self):
        self.assertEqual(decide(*[{"garden":1},[["garden",1,"public","oak"],["garden",1,"public","oak"]]]), ["publish","ready",1,1])

    def test_case_5(self):
        self.assertEqual(decide(*[{"garden":1},[["garden",1,"public","oak"],["garden",1,"public","fir"]]]), ["hold","conflicting delivery",0,0])


class ReleaseTests(unittest.TestCase):
    def setUp(self):
        self.guide = ("garden", 1, "public", "read native plants in spring")
        self.staff = ("staff", 2, "internal", "record maintenance weekly")
        self.inventory = {"garden": 1, "staff": 2}
        _, self.manifest = release((), self.inventory, [self.guide, self.staff])

    def test_replay_is_independent_of_delivery_order(self):
        reason, replayed = release(self.manifest, self.inventory, [self.staff, self.guide, self.guide])
        self.assertEqual(reason, "ready")
        self.assertEqual(replayed, self.manifest)

    def test_incomplete_delivery_leaves_previous_manifest_visible(self):
        self.assertEqual(release(self.manifest, self.inventory, [self.guide]),
                         ("incomplete delivery", self.manifest))

    def test_unknown_role_denied_and_public_view_has_no_staff_chunks(self):
        self.assertEqual({entry["doc"] for entry in view(self.manifest, "public")}, {"garden"})
        self.assertEqual({entry["doc"] for entry in view(self.manifest, "staff")}, {"garden", "staff"})
        self.assertEqual(view(self.manifest, "unknown"), ())

    def test_published_chunks_cannot_be_changed_through_a_view(self):
        chunk = view(self.manifest, "public")[0]
        original = chunk["text"]
        with self.assertRaises(TypeError):
            chunk["text"] = "replaced"
        self.assertEqual(view(self.manifest, "public")[0]["text"], original)

    def test_replacement_removes_old_entries_and_changes_revision_ids(self):
        replacement = ("garden", 2, "public", self.guide[-1])
        reason, updated = release(self.manifest, {"garden": 2}, [replacement])
        self.assertEqual(reason, "ready")
        self.assertEqual({entry["doc"] for entry in updated}, {"garden"})
        self.assertTrue({entry["id"] for entry in updated}.isdisjoint(
            entry["id"] for entry in self.manifest))


if __name__ == "__main__":
    unittest.main()
