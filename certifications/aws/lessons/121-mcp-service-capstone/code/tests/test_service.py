import json
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from probe import exercise
from service import MAX_BYTES, VERSION, lambda_handler, respond


HEADERS = {"content-type": "application/json", "mcp-protocol-version": VERSION}


class ServiceTests(unittest.TestCase):
    @patch.dict("os.environ", {"http_proxy": "http://127.0.0.1:1", "no_proxy": ""})
    def test_local_deployment_and_teardown(self):
        self.assertEqual(exercise(), {
            "protocol": VERSION,
            "notification_status": 202,
            "tool": "inventory_status",
            "lookup": "ready",
            "unknown_key_rejected": True,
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
        self.assertEqual(body["result"]["tools"][0]["name"], "inventory_status")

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
