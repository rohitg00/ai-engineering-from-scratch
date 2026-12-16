#!/usr/bin/env python3
"""Contract checks for the site's agent-facing discovery surfaces."""

import hashlib
import json
import re
from pathlib import Path
from urllib.parse import parse_qsl, unquote, urlencode, urlsplit


ROOT = Path(__file__).resolve().parents[1]
SITE = ROOT / "site"
WEBSITE_ID = "https://aiengineeringfromscratch.com/#website"
COURSE_ID = "https://aiengineeringfromscratch.com/#course"
MAINTAINER_ID = "https://aiengineeringfromscratch.com/#maintainer"
ORIGIN = "https://aiengineeringfromscratch.com"
ACCEPT_MARKDOWN = [{"type": "header", "key": "accept", "value": r"(?i)(^|.*,)\s*text/markdown\s*(;\s*([^q;,\s][^;,]*|q\s*=\s*(1(\.0*)?|0?\.\d*[1-9]\d*)\s*))*(,.*)?$"}]
PARAMETER = re.compile(r":(\w+)(?:\(((?:[^()]|\([^()]*\))+)\))?(\*)?")
FUNCTION_PAGES = re.compile(r"^/(?:learn/[a-z0-9-]+/[a-z0-9-]+|lesson|certification|blogs)$")
DATA_FILES = {"/openapi.json", "/server.json", "/playground-map.json", "/api/interviews.json"}
COVERAGE_EXCLUSIONS = re.compile(
    r"^/(?:blog|pricing|about|careers?|jobs?|contact|legal|privacy|terms|login|signup|sign-up|sign-in|register|404|500)(?:/|$)"
)
COVERAGE_PASS = 0.95
MARKDOWN_LINKS_PASS = 0.9
SITE_SKILL = "ai-engineering-from-scratch"
CATCH_ALL = "/:path*"
HTTP_METHODS = ("get", "head", "post", "query")
ACCEPT_JSON = [{"type": "header", "key": "accept", "value": r"(?i)(^|.*,)\s*application/(problem\+)?json\s*(;\s*([^q;,\s][^;,]*|q\s*=\s*(1(\.0*)?|0?\.\d*[1-9]\d*)\s*))*(,.*)?$"}]


def source_pattern(source: str) -> re.Pattern:
    pattern = ""
    last = 0
    for match in PARAMETER.finditer(source):
        before = source[last : match.start()].replace(".", r"\.")
        name, body, star = match.groups()
        if body:
            pattern += f"{before}(?P<{name}>{body})"
        elif star and before.endswith("/"):
            pattern += f"{before[:-1]}(?:/(?P<{name}>.*))?"
        else:
            pattern += f"{before}(?P<{name}>{'.*' if star else '[^/]+'})"
        last = match.end()
    pattern += source[last:].replace(".", r"\.")
    return re.compile(f"^{pattern}$")


def fill(template: str, values: dict) -> str:
    return re.sub(r":(\w+)", lambda match: values.get(match.group(1)) or match.group(0), template)


def rewritten(rewrites: list[dict], path: str, markdown: bool = False) -> str | None:
    for rule in rewrites:
        if ("has" in rule and not markdown) or rule["source"] == CATCH_ALL:
            continue
        match = source_pattern(rule["source"]).match(path)
        if match:
            return fill(rule["destination"], match.groupdict())
    return None


def coverage_path(url: str) -> str:
    parts = urlsplit(url)
    path = parts.path or "/"
    path = re.sub(r"/index\.(?:md|mdx|html?)$", "/", path, flags=re.IGNORECASE)
    path = re.sub(r"\.(?:md|mdx|html?)$", "", path, flags=re.IGNORECASE)
    if len(path) > 1 and path.endswith("/"):
        path = path[:-1]
    query = urlencode(sorted(parse_qsl(parts.query, keep_blank_values=True)))
    return path.lower() + (f"?{query}" if query else "")


def assert_markdown_accept() -> None:
    pattern = re.compile(ACCEPT_MARKDOWN[0]["value"])
    for header in ("text/markdown", "Text/Markdown; charset=utf-8", "text/html, text/markdown;q=0.5", "text/markdown;q=1.0"):
        assert pattern.search(header), header
    for header in ("text/html, text/markdown;q=0", "text/markdown;q=0.0", "text/markdown;q=0, text/plain", "text/html", "*/*", "text/x-markdown"):
        assert not pattern.search(header), header


def site_links(text: str) -> list[str]:
    return [url for url in re.findall(r"\]\(([^)\s]+)\)", text) if url.startswith(ORIGIN)]


def assert_markdown_urls(config: dict, markdown_pages: list[dict], suffix_pages: list[dict]) -> None:
    rewrites = config["rewrites"]
    negotiated = [index for index, rule in enumerate(rewrites) if "has" in rule and rule["source"] != CATCH_ALL]
    for rule in rewrites:
        if not rule["source"].endswith(".md") or rule["source"].startswith("/.well-known/"):
            continue
        assert "has" not in rule, f"{rule['source']} must answer without an Accept header"
        assert rewrites.index(rule) > max(negotiated), f"{rule['source']} must follow every negotiated rewrite"
    for rule in suffix_pages:
        target = re.sub(r":[a-z]+", "*", rule["destination"].lstrip("/"))
        assert list(SITE.glob(target)), f"build did not publish {rule['destination']}"
    for rule in markdown_pages:
        template = re.sub(r":(\w+)", r"(?P<\1>[^/]+)", re.escape(rule["destination"].lstrip("/")).replace(r"\:", ":"))
        named = PARAMETER.sub(lambda match: f":{match.group(1)}", rule["source"])
        candidates = (
            re.match(f"^{template}$", published.relative_to(SITE).as_posix()).groupdict()
            for published in sorted(SITE.glob(re.sub(r":[a-z]+", "*", rule["destination"].lstrip("/"))))
        )
        values = next((found for found in candidates if source_pattern(rule["source"]).match(fill(named, found))), None)
        assert values is not None, f"build did not publish a page for {rule['source']}"
        page = fill(named, values)
        twin = rewritten(rewrites, f"{page}.md")
        assert twin == fill(rule["destination"], values) or (SITE / f"{page.lstrip('/')}.md").is_file(), (
            f"{page}.md does not serve the Markdown of {page}"
        )
    for route in config["routes"]:
        if "has" not in route:
            continue
        assert route["has"] == ACCEPT_MARKDOWN, route["src"]
        if route["src"] == "/":
            assert route["dest"] == "/api/markdown?path=/", "the homepage negotiates quality values in a function"
            continue
        assert route["headers"] == {"Vary": "Accept, Accept-Encoding"}, f"{route['src']} Markdown must vary on Accept"
        assert (SITE / route["dest"].lstrip("/")).is_file(), f"build did not publish {route['dest']}"
        assert rewritten(rewrites, f"{route['src']}.md") == route["dest"], f"{route['src']}.md does not serve {route['dest']}"
    assert rewritten(rewrites, "/index.md") == "/agent-pages/index.md"
    assert (SITE / "agent-pages/index.md").is_file()
    catch_all = [rule for rule in rewrites if rule["source"] == CATCH_ALL]
    assert catch_all == rewrites[-2:], "unknown-path negotiation must run after every other rewrite"
    assert [rule["has"] for rule in catch_all] == [ACCEPT_MARKDOWN, ACCEPT_JSON]
    assert all(rule["destination"] == "/api/page-not-found" for rule in catch_all)
    assert config["functions"]["api/page-not-found.js"]["includeFiles"] == "site/404.html"
    assert "includeFiles" not in config["functions"]["api/not-found.js"], "the API 404 never reads the HTML page"
    assert next(r for r in rewrites if r["source"] == "/api/:missing*")["destination"] == "/api/not-found"
    for path in ("/lesson.md", "/certification.md", "/blogs.md", "/learn/phase/lesson.md"):
        assert (rewritten(rewrites, path) or "").startswith("/api/"), path
        assert "format=md" in rewritten(rewrites, path), path
    for name in ("developer.md", "skills.md"):
        assert (SITE / name).is_file(), f"{name} must stay a static file"
    suffix_headers = next(h for h in config["headers"] if h["source"] == "/(.*)\\.md")
    assert {"key": "X-Robots-Tag", "value": "noindex"} in suffix_headers["headers"]
    linked = [h for h in config["headers"] if h["source"].endswith(".md") and any(x["key"] == "Link" for x in h["headers"])]
    assert len(linked) >= 4, "Markdown URLs name their HTML page in a Link header"
    for rule in linked:
        value = next(x["value"] for x in rule["headers"] if x["key"] == "Link")
        assert value.startswith(f"<{ORIGIN}/") and value.endswith('>; rel="alternate"; type="text/html"'), rule["source"]
        assert "canonical" not in value


def negotiates(config: dict, path: str) -> bool:
    page = re.sub(r"\.html$", "", path)
    if FUNCTION_PAGES.match(page):
        return True
    if any("has" in route and re.fullmatch(route["src"], page) for route in config["routes"]):
        return True
    return any("has" in rule and rule["source"] != CATCH_ALL and source_pattern(rule["source"]).match(page) for rule in config["rewrites"])


def assert_llms_index(config: dict) -> None:
    llms = (SITE / "llms.txt").read_text(encoding="utf-8")
    full_file = SITE / "llms-full.txt"
    full = full_file.read_text(encoding="utf-8") if full_file.is_file() else ""
    links = sorted(set(site_links(llms)))
    assert not [url for url in links if urlsplit(url).path.endswith(".xml")], "sitemaps are written as code, not links"
    assert not [url for url in links if "/.well-known/search" in url], "the search endpoint is written as code"
    assert not [url for url in links if "/agent-pages/" in url], "llms.txt links the clean page URL"
    assert "with .md appended" in llms.split("\n## ")[0], "llms.txt states the Markdown form near the top"
    markdown = [
        url
        for url in links
        if urlsplit(url).path.endswith((".md", ".txt")) or negotiates(config, urlsplit(url).path or "/")
    ]
    other = sorted(set(links) - set(markdown))
    assert {urlsplit(url).path for url in other} <= DATA_FILES, f"llms.txt links pages without Markdown: {other}"
    assert len(markdown) / len(links) >= MARKDOWN_LINKS_PASS, f"{len(markdown)} of {len(links)} llms.txt links have Markdown"

    assert coverage_path(f"{ORIGIN}/certification?id=a") != coverage_path(f"{ORIGIN}/certification?id=b")
    assert coverage_path(f"{ORIGIN}/lesson.md?path=a%2Fb") == coverage_path(f"{ORIGIN}/lesson?path=a/b")
    listed = {coverage_path(url) for url in site_links(llms + full)}
    pages = set()
    for sitemap in SITE.glob("sitemap*.xml"):
        for loc in re.findall(r"<loc>([^<]+)</loc>", sitemap.read_text(encoding="utf-8")):
            path = coverage_path(loc.replace("&amp;", "&"))
            if not loc.endswith(".xml") and not COVERAGE_EXCLUSIONS.match(path):
                pages.add(path)
    missing = sorted(pages - listed)
    coverage = (len(pages) - len(missing)) / len(pages)
    assert coverage >= COVERAGE_PASS, (
        f"llms.txt and llms-full.txt list {len(pages) - len(missing)} of {len(pages)} sitemap pages "
        f"({coverage:.1%}); missing: {missing[:40]}"
    )


def assert_site_skill(config: dict) -> None:
    source = SITE / "agent-skills" / SITE_SKILL / "SKILL.md"
    data = source.read_bytes()
    text = data.decode("utf-8")
    front = re.match(r"^---\n(.*?)\n---\n", text, flags=re.DOTALL)
    assert front, "the site skill needs YAML front matter"
    fields = dict(re.findall(r"^([a-z-]+):\s*(.*)$", front.group(1), flags=re.MULTILINE))
    assert re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", fields["name"]) and len(fields["name"]) <= 64
    assert fields["name"] == source.parent.name == SITE_SKILL
    assert 1 <= len(fields["description"]) <= 1024
    assert fields["license"] == "MIT" and "MIT License" in (ROOT / "LICENSE").read_text(encoding="utf-8")
    assert len(fields.get("compatibility", "")) <= 500
    assert (SITE / "skill.md").read_bytes() == data, "skill.md is a copy of the site skill"
    index = json.loads((SITE / "agent-skills" / "index.json").read_text(encoding="utf-8"))
    assert index["$schema"] == "https://schemas.agentskills.io/discovery/0.2.0/schema.json"
    assert index["skills"] == [
        {
            "name": SITE_SKILL,
            "type": "skill-md",
            "description": fields["description"],
            "url": f"/.well-known/agent-skills/{SITE_SKILL}/SKILL.md",
            "digest": "sha256:" + hashlib.sha256(data).hexdigest(),
        }
    ]
    legacy = json.loads((SITE / "agent-skills" / "legacy-index.json").read_text(encoding="utf-8"))
    assert legacy == {"skills": [{"name": SITE_SKILL, "description": fields["description"], "files": ["SKILL.md"]}]}
    rewrites = config["rewrites"]
    expected = {
        "/.well-known/agent-skills/index.json": "/agent-skills/index.json",
        f"/.well-known/agent-skills/{SITE_SKILL}/SKILL.md": f"/agent-skills/{SITE_SKILL}/SKILL.md",
        "/.well-known/skills/index.json": "/agent-skills/legacy-index.json",
        f"/.well-known/skills/{SITE_SKILL}/SKILL.md": f"/agent-skills/{SITE_SKILL}/SKILL.md",
        "/.well-known/skills/default/skill.md": f"/agent-skills/{SITE_SKILL}/SKILL.md",
    }
    for path, destination in expected.items():
        assert rewritten(rewrites, path) == destination, path
        assert (SITE / destination.lstrip("/")).is_file(), destination
    assert ".html" not in text, "the build must not rewrite the skill, or its digest changes"
    for url in sorted(set(re.findall(rf"{re.escape(ORIGIN)}[^\s`)'\"]*", text))):
        path = urlsplit(url.rstrip(".,")).path or "/"
        served = (
            path == "/"
            or (SITE / path.lstrip("/")).is_file()
            or (SITE / f"{path.lstrip('/')}.html").is_file()
            or rewritten(rewrites, path, markdown=True)
            or any(re.fullmatch(route["src"], path) for route in config["routes"])
        )
        assert served, f"the site skill names {url}, which the site does not serve"
    tools = set(re.findall(r"name: '([a-z_]+)'", (ROOT / "api" / "mcp.js").read_text(encoding="utf-8")))
    for tool in re.findall(r"`((?:search|read)_[a-z_]+)`", text):
        assert tool in tools, f"the site skill names the MCP tool {tool}, which api/mcp.js does not define"


def load_json_ld(path: Path) -> list[dict]:
    blocks = re.findall(
        r'<script\s+type="application/ld\+json"\s*>(.*?)</script>',
        path.read_text(encoding="utf-8"),
        flags=re.IGNORECASE | re.DOTALL,
    )
    return [json.loads(block) for block in blocks]


def assert_public_html_route(
    paths: dict, route: str, parameter_name: str, operation_suffix: str
) -> None:
    path_item = paths[route]
    expected_statuses = {"200", "308", "404", "405", "500"}
    for method in ("get", "head"):
        operation = path_item[method]
        parameters = {(parameter["in"], parameter["name"]): parameter for parameter in operation["parameters"]}
        query_parameter = parameters[("query", parameter_name)]
        assert query_parameter["required"] is True
        assert query_parameter["schema"]["type"] == "string"
        assert operation.get("deprecated") is not True
        assert operation["operationId"].lower().endswith(operation_suffix)
        assert expected_statuses <= set(operation["responses"])
        assert operation["responses"]["308"] == {
            "$ref": "#/components/responses/PermanentRedirect"
        }

    get_responses = path_item["get"]["responses"]
    assert "text/html" in get_responses["200"]["content"]
    for status in ("404", "405", "500"):
        assert {"text/html", "text/markdown", "application/problem+json"} <= set(get_responses[status]["content"])


def assert_legacy_redirect(paths: dict, route: str, parameter_name: str) -> None:
    path_item = paths[route]
    for method in ("get", "head"):
        operation = path_item[method]
        parameter = operation["parameters"][0]
        assert parameter["name"] == parameter_name
        assert parameter["in"] == "query"
        assert parameter["required"] is True
        assert operation["deprecated"] is True
        assert set(operation["responses"]) == {"308"}
        assert "Location" in operation["responses"]["308"]["headers"]


def assert_ard_and_webmcp(config: dict) -> None:
    rewrites = {r["source"]: r["destination"] for r in config["rewrites"] if "has" not in r}
    assert rewrites["/.well-known/ard.json"] == "/ard.json"
    manifest = json.loads((SITE / "ard.json").read_text(encoding="utf-8"))
    urn = re.compile(r"^urn:air:aiengineeringfromscratch\.com:[a-z]+:[a-z0-9-]+$")
    types = set()
    for entry in manifest["entries"]:
        assert urn.match(entry["identifier"]), entry["identifier"]
        assert entry["displayName"] and ("url" in entry) != ("data" in entry)
        assert entry["url"].startswith(ORIGIN + "/"), entry["url"]
        assert 2 <= len(entry["representativeQueries"]) <= 5, entry["identifier"]
        types.add(entry["type"])
    assert {"application/mcp-server-card+json", "application/agent-skills+md"} <= types
    for name in ("index.html", "lesson.html", "about.html"):
        text = (SITE / name).read_text(encoding="utf-8")
        head = text[: text.lower().index("</head>")]
        assert head.count('<link rel="ard" href="/.well-known/ard.json">') == 1, name
        assert len(re.findall(r'<script src="/webmcp\.js(?:\?v=[a-f0-9]+)?" defer></script>', head)) == 1, name
    script = (SITE / "webmcp.js").read_text(encoding="utf-8")
    for name in ("document.modelContext", "navigator.modelContext", ".registerTool("):
        assert name in script, f"webmcp.js must name {name} so scanners find the registration"
    assert not re.search(r"https?://", script), "WebMCP tools must call same-origin paths only"


def assert_mcp_icons() -> None:
    server = json.loads((SITE / "server.json").read_text(encoding="utf-8"))
    mime = {".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp"}
    assert server["icons"], "mcp.json needs registry branding icons"
    for icon in server["icons"]:
        src = icon["src"]
        assert src.startswith(ORIGIN + "/") and len(src) <= 255, src
        local = SITE / urlsplit(src).path.lstrip("/")
        assert local.is_file(), f"{src} is not published"
        assert icon["mimeType"] == mime[local.suffix], src
        for size in icon["sizes"]:
            assert re.fullmatch(r"\d+x\d+|any", size), size
        if local.suffix == ".png":
            data = local.read_bytes()
            width, height = int.from_bytes(data[16:20], "big"), int.from_bytes(data[20:24], "big")
            assert icon["sizes"] == [f"{width}x{height}"], src
        else:
            assert icon["sizes"] == ["any"], src


def main() -> None:
    config = json.loads((ROOT / "vercel.json").read_text(encoding="utf-8"))
    rewrites = config["rewrites"]
    markdown_rewrites = [r for r in rewrites if "has" in r and r["destination"] == "/llms.txt"]
    agent_rewrites = [r for r in rewrites if r.get("destination", "").startswith("/agent-pages/")]
    suffix_pages = [r for r in agent_rewrites if r["source"].endswith(".md")]
    markdown_pages = [r for r in agent_rewrites if r not in suffix_pages]
    assert markdown_pages, "markdown page rewrites are missing"
    assert suffix_pages, "Markdown URL rewrites are missing"
    assert not [r for r in rewrites if r.get("destination", "").startswith("/api/markdown")], "pages must stay static"
    html_pages = {r["source"]: r["destination"] for r in rewrites if "has" not in r}
    for rule in markdown_pages:
        assert rule.get("has") == ACCEPT_MARKDOWN, rule["source"]
        assert html_pages[rule["source"]].endswith(".html"), f"{rule['source']} must default to HTML"
        for published in (rule["destination"], html_pages[rule["source"]]):
            target = published.lstrip("/")
            if ":" in target:
                assert list(SITE.glob(re.sub(r":[a-z]+", "*", target))), f"build did not publish {published}"
            else:
                assert (SITE / target).is_file(), f"build did not publish {published}"
    functions = config["functions"]
    assert all(value["maxDuration"] <= 10 for value in functions.values())
    assert "api/**/*.js" not in functions, "functions bundle only the files they read"
    shadowed = [
        r["source"]
        for r in markdown_pages
        if any(
            candidate.is_file()
            for candidate in (SITE / r["source"].strip("/") / "index.html", SITE / r["source"].strip("/"))
        )
    ]
    assert not shadowed, f"a static file wins over these negotiation rewrites: {shadowed}"
    assert_markdown_accept()
    assert_markdown_urls(config, markdown_pages, suffix_pages)
    assert_llms_index(config)
    assert_site_skill(config)
    assert_ard_and_webmcp(config)
    assert_mcp_icons()

    route_rewrites = {rewrite["source"]: rewrite["destination"] for rewrite in rewrites}
    assert route_rewrites["/lesson"] == "/api/lesson"
    assert route_rewrites["/certification"] == "/api/certification"
    assert "/lesson.html" not in route_rewrites
    assert "/certification.html" not in route_rewrites

    legacy_routes = {route["src"]: route for route in config["routes"]}
    assert legacy_routes[r"/lesson\.html"] == {
        "src": r"/lesson\.html",
        "methods": ["GET", "HEAD"],
        "dest": "/api/lesson?legacy=1",
    }
    assert legacy_routes[r"/certification\.html"] == {
        "src": r"/certification\.html",
        "methods": ["GET", "HEAD"],
        "dest": "/api/certification?legacy=1",
    }
    root_route = legacy_routes["/"]
    assert root_route["dest"] == "/api/markdown?path=/"
    assert root_route["has"] == markdown_pages[0]["has"], "only Markdown requests leave the static homepage"
    api_json = next(r for r in rewrites if r["source"] == "/api" and r["has"] == ACCEPT_JSON)
    assert api_json["destination"] == "/api/v1"
    assert rewrites.index(api_json) < next(i for i, r in enumerate(rewrites) if r["source"] == "/api" and "has" not in r)

    headers = config["headers"]
    llms_header = next(h for h in headers if h["source"] == "/llms.txt")
    values = {h["key"].lower(): h["value"] for h in llms_header["headers"]}
    assert values["content-type"].startswith("text/markdown")
    assert values["vary"] == "Accept, Accept-Encoding"

    for name in ("404.html", "developer.html", "contact.html", "privacy.html", "openapi.json"):
        assert (SITE / name).is_file(), f"missing {name}"

    for name in ("developer.html", "contact.html", "privacy.html"):
        text = (SITE / name).read_text(encoding="utf-8")
        assert "AI Engineering from Scratch" in text
        assert len(" ".join(text.split())) > 500, f"{name} is too thin to be a trust page"

    openapi = json.loads((SITE / "openapi.json").read_text(encoding="utf-8"))
    assert openapi["openapi"].startswith("3.")
    assert "https://aiengineeringfromscratch.com" in openapi["servers"][0]["url"]
    paths = openapi["paths"]
    assert {
        "/llms.txt",
        "/sitemap.xml",
        "/lesson",
        "/certification",
        "/lesson.html",
        "/certification.html",
    } <= set(paths)
    assert_public_html_route(paths, "/lesson", "path", "lesson")
    assert_public_html_route(paths, "/certification", "id", "certification")
    assert_legacy_redirect(paths, "/lesson.html", "path")
    assert_legacy_redirect(paths, "/certification.html", "id")
    representation = paths["/api/v1/markdown"]
    for method in ("get", "head"):
        assert representation[method]["parameters"][0]["name"] == "path"
    for path, item in paths.items():
        assert "parameters" not in item, f"{path} must declare parameters on each operation"
        for method, operation in item.items():
            if method not in HTTP_METHODS:
                continue
            for status, response in operation["responses"].items():
                content = response.get("content", {})
                if status.startswith(("4", "5")) and "$ref" not in response and path not in ("/llms.txt", "/sitemap.xml"):
                    assert "application/problem+json" in content or method == "head", f"{method} {path} {status} needs problem details"
                if "application/problem+json" in content:
                    assert content["application/problem+json"]["schema"] == {"$ref": "#/components/schemas/Problem"}
    json_gets = [
        operation for item in paths.values() for method, operation in item.items()
        if method == "get" and operation["responses"].get("200", {}).get("content", {}).get("application/json", {}).get("schema", {}).get("type") == "object"
    ]
    assert len(json_gets) / sum(1 for item in paths.values() if "get" in item) > 0.6, "most operations need a typed JSON response"
    for item in paths.values():
        for operation in (item[method] for method in HTTP_METHODS if method in item):
            headers = {name: value for response in operation["responses"].values() for name, value in response.get("headers", {}).items()}
            for name, ref in (("RateLimit-Policy", "RateLimitPolicy"), ("RateLimit", "RateLimit"), ("Retry-After", "RetryAfter")):
                if name in headers:
                    assert headers[name] == {"$ref": f"#/components/headers/{ref}"}, name
    for path in ("/api/v1/catalog", "/.well-known/search", "/api/v1/resource", "/api/v1"):
        success = paths[path]["get"]["responses"]["200"]["headers"]
        assert {"RateLimit-Policy", "RateLimit"} <= set(success), f"{path} documents live quota headers"
        assert paths[path]["get"]["responses"]["429"]["headers"]["Retry-After"] == {"$ref": "#/components/headers/RetryAfter"}
    assert {"200", "400", "404", "405", "406", "503"} == set(representation["get"]["responses"])
    for response in representation["head"]["responses"].values():
        assert "content" not in response, "HEAD must not advertise a response body"
    for status in ("200", "404"):
        assert {"text/html", "text/markdown"} <= set(
            representation["get"]["responses"][status]["content"]
        )
    problem = openapi["components"]["schemas"]["Problem"]
    assert problem["properties"]["type"]["const"] == "about:blank"
    assert set(problem["required"]) == {"type", "title", "status", "code", "detail", "hint"}
    assert (ROOT / "api/v1/markdown.js").is_file()
    assert "/api/v1/markdown" in (SITE / "developer.html").read_text(encoding="utf-8")

    def check_refs(value):
        if isinstance(value, dict):
            if "$ref" in value:
                target = openapi
                assert value["$ref"].startswith("#/"), "unexpected external schema ref"
                for key in value["$ref"][2:].split("/"):
                    target = target[key]
            for child in value.values():
                check_refs(child)
        elif isinstance(value, list):
            for child in value:
                check_refs(child)

    check_refs(openapi)
    redirect_response = openapi["components"]["responses"]["PermanentRedirect"]
    assert redirect_response["headers"]["Location"]["schema"]["type"] == "string"

    lesson_manifest = json.loads((SITE / "lesson-seo.json").read_text(encoding="utf-8"))
    lessons = lesson_manifest["lessons"]
    assert len(lessons) >= 500, "lesson SEO manifest regressed to a generic shell"
    assert all(entry["path"] == lesson_path for lesson_path, entry in lessons.items())
    assert all(
        entry["canonicalUrl"].startswith(
            "https://aiengineeringfromscratch.com/learn/"
            if entry["context"]["kind"] == "course"
            else "https://aiengineeringfromscratch.com/lesson?path=certifications"
        )
        and "/lesson.html?" not in entry["canonicalUrl"]
        for entry in lessons.values()
    )
    course_urls = [entry["canonicalUrl"] for entry in lessons.values() if entry["context"]["kind"] == "course"]
    assert len(set(course_urls)) == len(course_urls), "two course lessons share one clean URL"

    certification_manifest = json.loads((SITE / "certification-seo.json").read_text(encoding="utf-8"))
    tracks = certification_manifest["tracks"]
    assert len(tracks) >= 4, "certification SEO manifest regressed to a generic shell"
    assert all(entry["id"] == track_id for track_id, entry in tracks.items())
    assert all(
        entry["canonicalUrl"].startswith(
            "https://aiengineeringfromscratch.com/certification?id="
        )
        and "/certification.html?" not in entry["canonicalUrl"]
        for entry in tracks.values()
    )

    sitemap = (SITE / "sitemap.xml").read_text(encoding="utf-8")
    sitemap_locs = set(re.findall(r"<loc>([^<]+)</loc>", sitemap))
    assert all(entry["canonicalUrl"] in sitemap_locs for entry in lessons.values())
    assert len(re.findall(r"<loc>https://aiengineeringfromscratch\.com/learn/[a-z0-9-]+/[a-z0-9-]+</loc>", sitemap)) == len(course_urls)
    sitemap_certification_lessons = {
        unquote(value)
        for value in re.findall(r"/lesson\?path=([^<&]+)", sitemap)
    }
    assert sitemap_certification_lessons == {
        lesson_path for lesson_path, entry in lessons.items() if entry["context"]["kind"] != "course"
    }
    assert sitemap.count("/certification?id=") == len(tracks)
    assert "/lesson.html?" not in sitemap
    assert "/certification.html?" not in sitemap

    templates_and_markers = (
        ("lesson.html", "AIFS:LESSON-SEO:START", "AIFS:LESSON-FALLBACK:START"),
        (
            "certification.html",
            "AIFS:CERTIFICATION-SEO:START",
            "AIFS:CERTIFICATION-FALLBACK:START",
        ),
    )
    for template_name, seo_marker, fallback_marker in templates_and_markers:
        template = (SITE / template_name).read_text(encoding="utf-8")
        assert template.count(seo_marker) == 1
        assert template.count(fallback_marker) == 1

    for name in ("lesson.js", "certification.js"):
        assert (ROOT / "api" / name).is_file(), f"missing api/{name}"
    assert (ROOT / "scripts" / "test_seo_routes.js").is_file()

    home_schema = load_json_ld(SITE / "index.html")[0]
    home_graph = {node["@type"]: node for node in home_schema["@graph"]}
    assert set(home_graph) == {"WebSite", "Course", "Person"}
    assert home_graph["WebSite"]["@id"] == WEBSITE_ID
    assert home_graph["Course"]["@id"] == COURSE_ID
    maintainer = home_graph["Person"]
    assert maintainer["@id"] == MAINTAINER_ID
    assert maintainer["name"] == "Rohit Ghumare"
    assert home_graph["WebSite"]["author"] == {"@id": MAINTAINER_ID}
    assert home_graph["Course"]["author"] == {"@id": MAINTAINER_ID}
    on_site_pages = "".join(
        (SITE / name).read_text(encoding="utf-8")
        for name in ("index.html", "about.html", "contact.html")
    )
    assert maintainer["sameAs"]
    for profile in maintainer["sameAs"]:
        assert f'href="{profile}"' in on_site_pages, f"{profile} is not linked from the site"
    assert home_graph["Course"]["hasCourseInstance"] == {
        "@type": "CourseInstance",
        "courseMode": "online",
    }

    about_schema = load_json_ld(SITE / "about.html")[0]
    assert about_schema["@type"] == "AboutPage"
    assert about_schema["isPartOf"] == {"@id": WEBSITE_ID}
    assert about_schema["about"] == {"@id": COURSE_ID}

    identity_json = json.dumps([home_schema, about_schema])
    assert identity_json.count('"Person"') == 1
    for false_field in (
        "Organization",
        "alternateName",
        "contactPoint",
        "founder",
        "publisher",
        "provider",
        "instructor",
        "rohitghumare.com",
    ):
        assert false_field not in identity_json

    not_found = (SITE / "404.html").read_text(encoding="utf-8")
    assert "/llms.txt" in not_found and "/sitemap.xml" in not_found
    assert (ROOT / "api" / "markdown.js").is_file()
    assert "Vary" in (ROOT / "api" / "markdown.js").read_text(encoding="utf-8")
    print("agent readiness contracts: ok")


if __name__ == "__main__":
    main()
