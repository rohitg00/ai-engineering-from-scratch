"""Measure chat turns through a local actor proxy or replay a recorded session."""

import argparse
import csv
import http.client
import http.server
import json
import signal
import subprocess
import sys
import threading
import time
from contextlib import closing, contextmanager
from pathlib import Path

DEADLINE = 1.0
MAX_BODY = 64 * 1024


class Turns:
    def __init__(self):
        self.counts = {"on_time": 0, "late": 0, "failed": 0}
        self.lock = threading.Lock()

    def record(self, status, seconds):
        outcome = "failed"
        if status == 200:
            outcome = "on_time" if seconds <= DEADLINE else "late"
        with self.lock:
            self.counts[outcome] += 1

    def metrics(self):
        with self.lock:
            rows = [f'agent_turns_total{{outcome="{label}"}} {count}\n'
                    for label, count in self.counts.items()]
        return ("# HELP agent_turns_total Chat requests by result at the actor proxy.\n"
                "# TYPE agent_turns_total counter\n" + "".join(rows))


def replay(rows):
    turns = Turns()
    for row in csv.DictReader(rows, delimiter="\t"):
        if row["step"].startswith("turn "):
            turns.record(int(row["http"]), float(row["seconds"]))
    return turns


@contextmanager
def actor_proxy(actor, atespace, port):
    command = ["kubectl-ate", "proxy", "actor", actor, "-a", atespace, f"{port}:80"]
    ready = threading.Event()
    with subprocess.Popen(command, stderr=subprocess.PIPE, text=True) as proxy:
        def read_log():
            for line in proxy.stderr:
                sys.stderr.write(line)
                if line.startswith(f"Proxying 127.0.0.1:{port} -> "):
                    ready.set()
            proxy.wait()
            ready.set()

        reader = threading.Thread(target=read_log, daemon=True)
        reader.start()
        try:
            if not ready.wait(30) or proxy.poll() is not None:
                raise SystemExit("actor proxy failed to start")
            print(f"Proxy PID {proxy.pid}", flush=True)
            yield proxy
        finally:
            proxy.terminate()
            try:
                proxy.wait(timeout=3)
            except subprocess.TimeoutExpired:
                proxy.kill()
            reader.join()


class Gateway(http.server.BaseHTTPRequestHandler):
    timeout = 30

    def reply(self, status, body, content_type="application/json"):
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def check_proxy(self):
        if self.server.proxy.poll() is not None:
            raise ConnectionError("actor proxy stopped")

    def do_GET(self):
        if self.path != "/metrics":
            self.send_error(404)
            return
        self.reply(200, self.server.turns.metrics().encode(), "text/plain; version=0.0.4")

    def do_POST(self):
        if self.path != "/chat":
            self.send_error(404)
            return
        if self.headers.get_content_type() != "application/json":
            self.send_error(415)
            return
        try:
            size = int(self.headers.get("Content-Length", "0"))
            if not 0 < size <= MAX_BODY:
                self.send_error(413)
                return
            message = json.loads(self.rfile.read(size))["message"]
            if not isinstance(message, str) or not message.strip():
                raise ValueError
        except (ValueError, TypeError, KeyError, RecursionError):
            self.send_error(400)
            return

        start = time.monotonic()
        try:
            with closing(http.client.HTTPConnection("127.0.0.1", self.server.proxy_port, timeout=self.timeout)) as client:
                self.check_proxy()
                client.connect()
                # The port could have been reassigned during connect().
                self.check_proxy()
                client.request("POST", "/chat", json.dumps({"message": message}),
                               {"Content-Type": "application/json"})
                response = client.getresponse()
                status, body = response.status, response.read()
        except (OSError, http.client.HTTPException):
            status, body = 502, b""
        self.server.turns.record(status, time.monotonic() - start)
        if status != 200:
            body = b'{"error":"actor request failed"}'
        self.reply(status, body)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--replay", type=Path)
    mode.add_argument("--actor")
    parser.add_argument("--atespace")
    parser.add_argument("--proxy-port", type=int, default=8803)
    parser.add_argument("--listen", type=int, default=8090)
    args = parser.parse_args()
    if args.replay:
        with args.replay.open(encoding="utf-8") as rows:
            print(replay(rows).metrics(), end="")
        return
    if not args.atespace:
        parser.error("--actor requires --atespace")
    if not 0 < args.listen <= 65535:
        parser.error("choose a listening port between 1 and 65535")
    if not 0 < args.proxy_port <= 65535 or args.proxy_port == args.listen:
        parser.error("choose a valid proxy port distinct from the gateway port")
    signal.signal(signal.SIGTERM, lambda *_: sys.exit(0))
    with http.server.ThreadingHTTPServer(("127.0.0.1", args.listen), Gateway) as server:
        server.proxy_port = args.proxy_port
        server.turns = Turns()
        with actor_proxy(args.actor, args.atespace, args.proxy_port) as server.proxy:
            try:
                server.serve_forever()
            except KeyboardInterrupt:
                pass


if __name__ == "__main__":
    main()
