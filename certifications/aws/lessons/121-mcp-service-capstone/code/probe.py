"""Start, exercise, and remove a loopback-only MCP deployment.

Lesson: certifications/aws/lessons/121-mcp-service-capstone/docs/en.md
Transport: https://modelcontextprotocol.io/specification/2025-11-25/basic/transports
"""

import json
import socket
from threading import Thread
from urllib.error import HTTPError
from urllib.request import ProxyHandler, Request, build_opener

from service import VERSION, loopback_service


LOOPBACK_OPENER = build_opener(ProxyHandler({}))


def exchange(url, method, params=None, *, notification=False, headers=None):
    payload = {"jsonrpc": "2.0", "method": method, "params": params or {}}
    if not notification:
        payload["id"] = 1
    request = Request(url, data=json.dumps(payload).encode(), headers={
        "Content-Type": "application/json",
        "Accept": "application/json, text/event-stream",
        "MCP-Protocol-Version": VERSION,
        **(headers or {}),
    })
    try:
        with LOOPBACK_OPENER.open(request, timeout=3) as response:
            body = response.read()
            return response.status, json.loads(body) if body else None
    except HTTPError as error:
        with error:
            return error.code, None


def exercise():
    with loopback_service() as server:
        host, port = server.server_address
        url = f"http://{host}:{port}/mcp"
        thread = Thread(target=server.serve_forever, kwargs={"poll_interval": 0.02})
        thread.start()
        try:
            _, init = exchange(url, "initialize", {"protocolVersion": VERSION, "capabilities": {}, "clientInfo": {
                "name": "saa-probe", "version": "1.0.0",
            }})
            notification, _ = exchange(url, "notifications/initialized", notification=True)
            _, tools = exchange(url, "tools/list")
            _, known = exchange(url, "tools/call", {"name": "retrieve_context", "arguments": {"query": "restore index snapshot"}})
            _, unknown = exchange(url, "tools/call", {"name": "retrieve_context", "arguments": {"query": "Where is the volcano?"}})
            origin, _ = exchange(url, "tools/list", headers={"Origin": "https://example.invalid"})
        finally:
            server.shutdown()
            thread.join()

    try:
        with socket.create_connection((host, port), timeout=1):
            removed = False
    except ConnectionRefusedError:
        removed = True

    return {
        "protocol": init["result"]["protocolVersion"],
        "notification_status": notification,
        "tool": tools["result"]["tools"][0]["name"],
        "retrieval": known["result"]["content"][0]["text"],
        "no_hit": unknown["result"]["content"][0]["text"],
        "browser_origin_status": origin,
        "socket_removed": removed,
    }


if __name__ == "__main__":
    evidence = exercise()
    print(json.dumps(evidence, indent=2))
    if tuple(evidence.values()) != (VERSION, 202, "retrieve_context",
            "rollback: Restore the previous index snapshot and pin its embedding model revision.",
            "No matching context", 403, True):
        raise SystemExit("MCP deployment evidence did not meet expectations")
