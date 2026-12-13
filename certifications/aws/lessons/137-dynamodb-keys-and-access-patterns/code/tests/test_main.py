import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import CONVERSATIONS, choose_store, conditional_put, plan_read, read_capacity_units


class LessonTests(unittest.TestCase):
    def test_store_choice(self):
        self.assertEqual(choose_store({"ad_hoc_sql": True}), "Amazon RDS or Aurora")
        self.assertEqual(choose_store({}), "Amazon DynamoDB")

    def test_get_and_query(self):
        self.assertEqual(plan_read(CONVERSATIONS, {"conversationId", "turnAt"}), "GetItem")
        self.assertEqual(plan_read(CONVERSATIONS, {"conversationId"}), "Query table")

    def test_gsi_consistency(self):
        self.assertEqual(plan_read(CONVERSATIONS, {"feedback"}), "Query GSI feedback-index")
        self.assertTrue(plan_read(CONVERSATIONS, {"feedback"}, consistent=True).startswith("error"))

    def test_lsi_query(self):
        table = dict(CONVERSATIONS, pk="conversationId", lsis={"tokens-index": ("conversationId", "tokenCount")})
        self.assertEqual(plan_read(table, {"conversationId", "tokenCount"}, consistent=True), "Query LSI tokens-index")
        self.assertEqual(plan_read(table, {"conversationId"}), "Query table")

    def test_scan_fallback(self):
        self.assertTrue(plan_read(CONVERSATIONS, {"tokenCount"}).startswith("Scan"))

    def test_capacity(self):
        self.assertEqual(read_capacity_units(6, 2, True), 4)
        self.assertEqual(read_capacity_units(6, 2, False), 2)
        self.assertEqual(read_capacity_units(4, 3, False), 2)

    def test_optimistic_lock(self):
        store = {"k": {"version": 1}}
        self.assertEqual(conditional_put(store, "k", {}, 1), "written")
        self.assertEqual(conditional_put(store, "k", {}, 1), "ConditionalCheckFailedException")


if __name__ == "__main__":
    unittest.main()
