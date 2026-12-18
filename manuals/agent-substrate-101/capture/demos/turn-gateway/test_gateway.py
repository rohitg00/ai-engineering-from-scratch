import http.client
import http.server
import json
import threading
import unittest
from contextlib import closing, contextmanager
from pathlib import Path
from unittest.mock import Mock, patch

from gateway import Gateway, Turns, replay

RECORDED = Path(__file__).resolve().parents[2] / "lab/N-demos/stateful-agent"


class Actor(http.server.BaseHTTPRequestHandler):
    def do_POST(self):
        data = self.rfile.read(int(self.headers["Content-Length"]))
        self.server.received.append((self.path, json.loads(data), self.headers.get("Authorization")))
        self.send_response(self.server.status)
        self.end_headers()
        self.wfile.write(b'{"reply":"from the actor"}')


@contextmanager
def serve(handler, port=0):
    with http.server.ThreadingHTTPServer(("127.0.0.1", port), handler) as server:
        if handler is Gateway:
            server.proxy = Mock()
            server.proxy.poll.return_value = None
            server.turns = Turns()
        thread = threading.Thread(target=server.serve_forever, args=(0.01,))
        thread.start()
        try:
            yield server
        finally:
            server.shutdown()
            thread.join()


class GatewayTests(unittest.TestCase):
    def test_recordings_skip_notes(self):
        for fidelity, late in [("memory", 0), ("volumes", 4)]:
            with self.subTest(fidelity=fidelity):
                with (RECORDED / f"session-{fidelity}.tsv").open() as rows:
                    turns = replay(rows)
                self.assertEqual(turns.counts, {"on_time": 8 - late, "late": late, "failed": 0})

    def test_inclusive_deadline_and_single_outcome(self):
        turns = Turns()
        turns.record(200, 1.0)
        turns.record(200, 1.01)
        turns.record(503, 5)
        self.assertEqual(turns.counts, {"on_time": 1, "late": 1, "failed": 1})

    def request(self, gateway, method, path, body=None):
        headers = {"Content-Type": "application/json", "Authorization": "unused"}
        with closing(http.client.HTTPConnection(*gateway.server_address, timeout=3)) as client:
            client.request(method, path, body, headers)
            response = client.getresponse()
            return response.status, response.read()

    def test_only_chat_reaches_actor(self):
        with serve(Actor) as actor, serve(Gateway) as gateway:
            actor.received = []
            gateway.proxy_port = actor.server_port
            self.assertEqual(self.request(gateway, "GET", "/history")[0], 404)
            self.assertEqual(self.request(gateway, "POST", "/chat", b"{}")[0], 400)
            actor.status = 200
            data = b'{"message":"hello","actor":"unrelated"}'
            self.assertEqual(self.request(gateway, "POST", "/chat", data), (200, b'{"reply":"from the actor"}'))
            self.assertEqual(actor.received, [("/chat", {"message": "hello"}, None)])

    def test_excessive_json_nesting_is_a_bad_request(self):
        with serve(Gateway) as gateway, patch("gateway.json.loads", side_effect=RecursionError):
            status, _ = self.request(gateway, "POST", "/chat", b'{"message":"hello"}')
            self.assertEqual(status, 400)
            self.assertEqual(sum(gateway.turns.counts.values()), 0)

    def test_reused_port_gets_no_message_after_proxy_exits(self):
        with serve(Gateway) as gateway:
            with serve(Actor) as original:
                gateway.proxy_port = original.server_port
            gateway.proxy.poll.side_effect = [None, 0]
            with serve(Actor, gateway.proxy_port) as replacement:
                replacement.received = []
                replacement.status = 200
                status, _ = self.request(gateway, "POST", "/chat", b'{"message":"private"}')
                self.assertEqual(status, 502)
                self.assertEqual(replacement.received, [])
                self.assertEqual(gateway.turns.counts, {"on_time": 0, "late": 0, "failed": 1})

    def test_count_one_failure_without_retry(self):
        with serve(Actor) as actor, serve(Gateway) as gateway:
            actor.received = []
            actor.status = 503
            gateway.proxy_port = actor.server_port
            status, body = self.request(gateway, "POST", "/chat", b'{"message":"busy"}')
            self.assertEqual(status, 503)
            self.assertNotIn(b"from the actor", body)
            self.assertEqual(len(actor.received), 1)
            status, metrics = self.request(gateway, "GET", "/metrics")
            self.assertEqual(status, 200)
            self.assertIn(b'agent_turns_total{outcome="failed"} 1', metrics)
            self.assertNotIn(b"busy", metrics)
            self.assertEqual(sum(gateway.turns.counts.values()), 1)
