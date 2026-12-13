import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import bucket_request, endpoint_policy_allows, listener_gaps

POLICY = {"deny_insecure_transport": True, "required_vpce": "vpce-1"}


class LessonTests(unittest.TestCase):

    def test_http_denied_first(self):
        result = bucket_request(POLICY, {"secure_transport": False, "source_vpce": "vpce-1"})
        self.assertIn("SecureTransport", result)

    def test_wrong_endpoint(self):
        self.assertIn("VPC endpoint", bucket_request(POLICY, {"secure_transport": True, "source_vpce": "vpce-2"}))

    def test_allowed(self):
        self.assertEqual(bucket_request(POLICY, {"secure_transport": True, "source_vpce": "vpce-1"}),
                         "allowed by bucket policy")

    def test_endpoint_policy_blocks_other_bucket(self):
        self.assertFalse(endpoint_policy_allows({"allowed_buckets": {"a"}}, "b"))
        self.assertTrue(endpoint_policy_allows({"allowed_buckets": {"a"}}, "a"))

    def test_listener_old_tls(self):
        self.assertEqual(listener_gaps({"protocol": "HTTPS", "min_tls": "TLSv1.1"}), ["security policy allows TLSv1.1"])

    def test_listener_http(self):
        self.assertEqual(listener_gaps({"protocol": "HTTP", "min_tls": "TLSv1.2"}), ["listener does not use HTTPS"])

    def test_end_to_end(self):
        listener = {"protocol": "HTTPS", "min_tls": "TLSv1.3", "target_protocol": "HTTP", "end_to_end_required": True}
        self.assertEqual(listener_gaps(listener), ["traffic to targets is not encrypted"])


if __name__ == "__main__":
    unittest.main()
