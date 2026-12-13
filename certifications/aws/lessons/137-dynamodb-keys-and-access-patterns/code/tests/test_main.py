import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import ORDERS, choose_store, conditional_put, plan_read, read_capacity_units


class LessonTests(unittest.TestCase):
    def test_store_choice(self):
        self.assertEqual(choose_store({"ad_hoc_sql": True}), "Amazon RDS or Aurora")
        self.assertEqual(choose_store({}), "Amazon DynamoDB")

    def test_get_and_query(self):
        self.assertEqual(plan_read(ORDERS, {"customerId", "orderDate"}), "GetItem")
        self.assertEqual(plan_read(ORDERS, {"customerId"}), "Query table")

    def test_gsi_consistency(self):
        self.assertEqual(plan_read(ORDERS, {"status"}), "Query GSI status-index")
        self.assertTrue(plan_read(ORDERS, {"status"}, consistent=True).startswith("error"))

    def test_lsi_query(self):
        table = dict(ORDERS, pk="customerId", lsis={"total-index": ("customerId", "total")})
        self.assertEqual(plan_read(table, {"customerId", "total"}, consistent=True), "Query LSI total-index")
        self.assertEqual(plan_read(table, {"customerId"}), "Query table")

    def test_scan_fallback(self):
        self.assertTrue(plan_read(ORDERS, {"total"}).startswith("Scan"))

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
