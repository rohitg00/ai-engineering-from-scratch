"""Read-only SAA-C03 capstone tool using stateless MCP 2025-11-25.

Lesson: certifications/aws/lessons/121-mcp-service-capstone/docs/en.md
Transport: https://modelcontextprotocol.io/specification/2025-11-25/basic/transports
"""

import base64
import json
import re
from http.server import BaseHTTPRequestHandler, HTTPServer


VERSION = "2025-11-25"
MAX_BYTES = 4096
STOP_WORDS = frozenset("a an and are for how in is it its of on or that the to was what when where which who with".split())
CORPUS = {
    "evaluation": "Evaluate each model revision on the same held-out questions.",
    "rollback": "Restore the previous index snapshot and pin its embedding model revision.",
}
TOOL = {
    "name": "retrieve_context",
    "description": "Retrieve a synthetic source passage for a RAG prompt.",
    "inputSchema": {
        "type": "object",
        "properties": {"query": {"type": "string", "minLength": 1, "maxLength": 160}},
        "required": ["query"],
        "additionalProperties": False,
    },
}


def terms(text):
    words = set(re.findall(r"[a-z]+", text.lower())) - STOP_WORDS
    return {re.sub(r"(\w{3,})at(?:e[ds]?|ing|ion[s]?)$", r"\1ate", word) for word in words}


def retrieve(query):
    words = terms(query)
    scores = {source: len(words & terms(passage)) for source, passage in CORPUS.items()}
    best = max(scores.values())
    matches = [source for source, score in scores.items() if score == best]
    if not best or len(matches) != 1:
        return None
    source = matches[0]
    return f"{source}: {CORPUS[source]}"


def respond(method, headers, raw):
    """Return (HTTP status, body); authorization is outside this handler."""
    if "origin" in headers:
        return 403, {"error": "Browser origins are not supported"}
    if method != "POST":
        return 405, {"error": "POST required"}
    if len(raw) > MAX_BYTES:
        return 413, {"error": "Body exceeds the fixture limit"}
    if headers.get("content-type", "").partition(";")[0].strip() != "application/json":
        return 415, {"error": "application/json required"}
    if headers.get("mcp-protocol-version", VERSION) != VERSION:
        return 400, {"error": "Unsupported MCP version"}
    try:
        request = json.loads(raw)
    except (ValueError, RecursionError):
        return 400, {"jsonrpc": "2.0", "id": None, "error": {"code": -32700, "message": "Invalid JSON"}}
    if not isinstance(request, dict) or request.get("jsonrpc") != "2.0":
        return 400, {"jsonrpc": "2.0", "id": None, "error": {"code": -32600, "message": "Invalid request"}}
    name = request.get("method")
    params = request.get("params", {})
    request_id = request.get("id")
    if not isinstance(name, str) or not isinstance(params, dict) or (
        "id" in request and type(request_id) not in (str, int)
    ):
        return 400, {"jsonrpc": "2.0", "id": None, "error": {"code": -32600, "message": "Invalid request"}}
    if "id" not in request:
        return 202, None
    reply = {"jsonrpc": "2.0", "id": request_id}
    if name == "initialize":
        result = {
            "protocolVersion": VERSION,
            "capabilities": {"tools": {}},
            "serverInfo": {"name": "saa-rag-retriever", "version": "1.0.0"},
        }
    elif name == "ping":
        result = {}
    elif name == "tools/list":
        result = {"tools": [TOOL]}
    elif name == "tools/call":
        arguments = params.get("arguments")
        query = arguments.get("query") if isinstance(arguments, dict) else None
        if params.get("name") != TOOL["name"]:
            return 200, {**reply, "error": {"code": -32602, "message": "Unknown tool"}}
        if not isinstance(query, str) or not query.strip() or len(query) > 160 or set(arguments) != {"query"}:
            result = {"isError": True, "content": [{"type": "text", "text": "Expected one bounded query"}]}
        else:
            result = {"content": [{"type": "text", "text": retrieve(query) or "No matching context"}]}
    else:
        return 200, {**reply, "error": {"code": -32601, "message": "Method not found"}}
    return 200, {**reply, "result": result}


def lambda_handler(event, _context):
    request = event["requestContext"]["http"]
    if event["rawPath"] != "/mcp":
        status, payload = 404, {"error": "Unknown path"}
    else:
        headers = {k.lower(): v for k, v in (event.get("headers") or {}).items()}
        raw = (event.get("body") or "").encode()
        if event.get("isBase64Encoded"):
            try:
                raw = base64.b64decode(raw, validate=True)
            except ValueError:
                return {"statusCode": 400, "body": ""}
        status, payload = respond(request["method"], headers, raw)
    return {
        "statusCode": status,
        "headers": {"Content-Type": "application/json", **({"Allow": "POST"} if status == 405 else {})},
        "body": "" if payload is None else json.dumps(payload),
    }


class Handler(BaseHTTPRequestHandler):
    def setup(self):
        self.request.settimeout(2)
        super().setup()

    def do_POST(self):
        if self.path != "/mcp":
            self.send_error(404)
            return
        if self.headers.get("Host") != f"127.0.0.1:{self.server.server_port}":
            self.send_error(403)
            return
        try:
            length = int(self.headers.get("Content-Length", ""))
        except ValueError:
            self.send_error(411)
            return
        if not 0 <= length <= MAX_BYTES:
            self.send_error(413)
            return
        status, payload = respond("POST", {k.lower(): v for k, v in self.headers.items()}, self.rfile.read(length))
        self.send_response(status)
        if payload is not None:
            self.send_header("Content-Type", "application/json")
        self.end_headers()
        if payload is not None:
            self.wfile.write(json.dumps(payload).encode())

    def do_GET(self):
        self.send_response(405)
        self.send_header("Allow", "POST")
        self.end_headers()

    def log_message(self, _format, *_args):
        pass


def loopback_service():
    return HTTPServer(("127.0.0.1", 0), Handler)
