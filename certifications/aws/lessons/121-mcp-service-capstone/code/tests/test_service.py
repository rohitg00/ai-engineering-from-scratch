import json
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from probe import exercise
from service import MAX_BYTES, VERSION, lambda_handler, respond, retrieve


HEADERS = {"content-type": "application/json", "mcp-protocol-version": VERSION}


class ServiceTests(unittest.TestCase):
    @patch.dict("os.environ", {"http_proxy": "http://127.0.0.1:1", "no_proxy": ""})
    def test_local_deployment_and_teardown(self):
        self.assertEqual(exercise(), {
            "protocol": VERSION,
            "notification_status": 202,
            "tool": "retrieve_context",
            "retrieval": "rollback: Restore the previous index snapshot and pin its embedding model revision.",
            "no_hit": "No matching context",
            "browser_origin_status": 403,
            "socket_removed": True,
        })

    def test_lambda_function_url_adapter(self):
        event = {
            "rawPath": "/mcp",
            "requestContext": {"http": {"method": "POST"}},
            "headers": HEADERS,
            "body": json.dumps({"jsonrpc": "2.0", "id": 3, "method": "tools/list"}),
        }
        response = lambda_handler(event, None)
        self.assertEqual(response["statusCode"], 200)
        body = json.loads(response["body"])
        self.assertEqual(body["id"], 3)
        self.assertEqual(body["result"]["tools"][0]["name"], "retrieve_context")

    def test_retrieval_selects_evaluation_passage(self):
        self.assertTrue(retrieve("HELD-out questions!").startswith("evaluation:"))

    def test_retrieval_returns_no_context_without_overlap(self):
        self.assertIsNone(retrieve("volcano"))

    def test_retrieval_ignores_overlap_on_common_words(self):
        for query in ("Where is the volcano?", "What is its price?"):
            with self.subTest(query=query):
                self.assertIsNone(retrieve(query))

    def test_retrieval_normalizes_evaluated_and_evaluation(self):
        for query in ("What is the model evaluated on?", "model evaluation"):
            with self.subTest(query=query):
                self.assertEqual(retrieve(query), "evaluation: Evaluate each model revision on the same held-out questions.")

    def test_retrieval_does_not_choose_between_equal_matches(self):
        self.assertIsNone(retrieve("model"))

    def test_rejects_blank_or_oversized_retrieval_query(self):
        for query in ("  ", "x" * 161):
            with self.subTest(query=query):
                request = json.dumps({
                    "jsonrpc": "2.0", "id": 1, "method": "tools/call",
                    "params": {"name": "retrieve_context", "arguments": {"query": query}},
                }).encode()
                status, reply = respond("POST", HEADERS, request)
                self.assertEqual(status, 200)
                self.assertTrue(reply["result"]["isError"])

    def test_rejects_body_above_limit(self):
        self.assertEqual(respond("POST", HEADERS, b" " * (MAX_BYTES + 1))[0], 413)

    def test_rejects_unexpected_protocol_header(self):
        self.assertEqual(respond("POST", {**HEADERS, "mcp-protocol-version": "1999-01-01"}, b"{}")[0], 400)

    def test_rejects_invalid_json(self):
        status, reply = respond("POST", HEADERS, b"{")
        self.assertEqual(status, 400)
        self.assertEqual(reply["error"]["code"], -32700)

    def test_rejects_unknown_method(self):
        request = json.dumps({"jsonrpc": "2.0", "id": 1, "method": "deploy"}).encode()
        status, reply = respond("POST", HEADERS, request)
        self.assertEqual(status, 200)
        self.assertEqual(reply["error"]["code"], -32601)


if __name__ == "__main__":
    unittest.main()
