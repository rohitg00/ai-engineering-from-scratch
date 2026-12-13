import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import REQUIRED_ORDER, check_order, gate, target_for

OK = {"unit": True, "deployed": True, "rag_eval": True}


class LessonTests(unittest.TestCase):
    def test_order_ok(self):
        self.assertEqual(check_order(REQUIRED_ORDER), "ok")

    def test_order_wrong(self):
        self.assertEqual(check_order(["Source", "Build", "Production", "Test", "Approval"]), "out of order")

    def test_order_missing(self):
        self.assertEqual(check_order(["Source", "Build", "Production"]), "missing Test, Approval")

    def test_targets(self):
        self.assertEqual(target_for("refs/heads/main"), "test")
        self.assertEqual(target_for("refs/tags/v1.4.0"), "production")
        self.assertIsNone(target_for("refs/tags/v1.4"))
        self.assertIsNone(target_for("refs/tags/v2.0.0-rc1"))

    def test_gate_approve_and_hold(self):
        self.assertEqual(gate([{"logical_id": "F", "type": "AWS::Lambda::Function", "action": "Replace"}], OK), "approve")
        self.assertTrue(gate([{"logical_id": "B", "type": "AWS::S3::Bucket", "action": "Replace"}], OK).startswith("hold"))

    def test_gate_failed_checks(self):
        self.assertEqual(gate([], dict(OK, deployed=False)), "reject: failed deployed")


    def test_duplicates_and_cluster_replacement(self):
        stages = ["Source", "Build", "Production", "Test", "Approval", "Production"]
        self.assertEqual(check_order(stages), "duplicate Production")
        cluster = [{"logical_id": "ConversationsCluster", "type": "AWS::RDS::DBCluster", "action": "Replace"}]
        self.assertEqual(gate(cluster, OK), "hold: manual approval for replacing ConversationsCluster")

    def test_vector_index_and_eval_gate(self):
        domain = [{"logical_id": "VectorDomain", "type": "AWS::OpenSearchService::Domain", "action": "Replace"}]
        self.assertEqual(gate(domain, OK), "hold: manual approval for replacing VectorDomain")
        self.assertEqual(gate([], dict(OK, rag_eval=False)), "reject: failed rag_eval")
        self.assertEqual(gate([], {"unit": True, "deployed": True}), "reject: missing rag_eval")


if __name__ == "__main__":
    unittest.main()
