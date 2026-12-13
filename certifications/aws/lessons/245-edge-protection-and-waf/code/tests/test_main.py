import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import evaluate, origin_exposure

ACL = {"default_action": "allow", "rules": [
    {"name": "allow-partner", "priority": 20, "kind": "ip_set", "ips": {"p"}, "action": "allow"},
    {"name": "rate", "priority": 10, "kind": "rate", "limit": 100, "action": "block"},
    {"name": "count-admin", "priority": 1, "kind": "path_prefix", "prefix": "/admin", "action": "count"},
]}


class LessonTests(unittest.TestCase):

    def test_lowest_priority_first(self):
        result = evaluate(ACL, {"ip": "p", "path": "/"}, {"p": 500})
        self.assertEqual(result["rule"], "rate")

    def test_count_does_not_stop(self):
        result = evaluate(ACL, {"ip": "p", "path": "/admin"}, {})
        self.assertEqual(result["counted"], ["count-admin"])
        self.assertEqual(result["rule"], "allow-partner")

    def test_default_action(self):
        result = evaluate(ACL, {"ip": "x", "path": "/"}, {})
        self.assertEqual((result["action"], result["rule"]), ("allow", "default"))

    def test_header_rule(self):
        acl = {"default_action": "allow", "rules": [
            {"name": "origin", "priority": 1, "kind": "missing_header", "header": "x-origin", "value": "s", "action": "block"}]}
        self.assertEqual(evaluate(acl, {"ip": "x", "path": "/"})["action"], "block")
        self.assertEqual(evaluate(acl, {"ip": "x", "path": "/", "headers": {"x-origin": "s"}})["action"], "allow")

    def test_s3_without_oac(self):
        self.assertEqual(len(origin_exposure({"type": "s3", "bucket_policy_restricted": True})), 1)

    def test_s3_needs_oac_and_bucket_policy(self):
        self.assertEqual(len(origin_exposure({"type": "s3", "origin_access_control": True})), 1)
        self.assertEqual(origin_exposure({"type": "s3", "origin_access_control": True,
                                          "bucket_policy_restricted": True}), [])

    def test_protected_alb(self):
        self.assertEqual(origin_exposure({"type": "alb", "cloudfront_prefix_list_only": True,
                                          "secret_header_checked": True}), [])


    def test_duplicate_priorities_rejected(self):
        acl = {"default_action": "allow", "rules": [
            {"name": "a", "priority": 5, "kind": "ip_set", "ips": {"x"}, "action": "allow"},
            {"name": "b", "priority": 5, "kind": "ip_set", "ips": {"x"}, "action": "block"}]}
        with self.assertRaises(ValueError):
            evaluate(acl, {"ip": "x", "path": "/"})

    def test_captcha_stops_without_token(self):
        acl = {"default_action": "allow", "rules": [
            {"name": "login-captcha", "priority": 1, "kind": "path_prefix", "prefix": "/login", "action": "captcha"}]}
        self.assertEqual(evaluate(acl, {"ip": "x", "path": "/login"})["action"], "captcha")
        result = evaluate(acl, {"ip": "x", "path": "/login", "token_valid": True})
        self.assertEqual((result["action"], result["counted"]), ("allow", ["login-captcha"]))

if __name__ == "__main__":
    unittest.main()
