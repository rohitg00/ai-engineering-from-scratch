# AI Engineering from Scratch API and MCP documentation

> For AI agents: the index of this site is [/llms.txt](https://aiengineeringfromscratch.com/llms.txt). Each page listed there is also served as Markdown: append .md to its URL, or send Accept: text/markdown. Search the course at https://aiengineeringfromscratch.com/.well-known/search?q=<question>.

Canonical documentation: https://aiengineeringfromscratch.com/developer.html

Search the public curriculum and read its original Markdown from your own tools.
The API and MCP server are read-only. They do not run lesson code, grade
learners, store progress, or access accounts.

## Authentication and access

No API key or login is required. All returned material is already public.
There are no write endpoints or webhooks. Browser progress stays in the browser.
Do not send credentials or learner data. Contact the maintainers through the
[public contact page](https://aiengineeringfromscratch.com/contact.html).

## Search

`GET /.well-known/search?q=<keywords or a question>` searches the full text of
lessons, projects, glossary terms, cheat sheets, practice tasks, manuals, and
interview questions. It returns retrieved passages, not a generated answer.

```bash
curl 'https://aiengineeringfromscratch.com/.well-known/search?q=how+does+attention+work'
```

The response is Markdown: one `##` heading per passage with a score from 0 to 1,
then `Source:` with the page URL, `Kind:`, and the passage text. Send
`Accept: application/json` for `{ "query", "results": [{ "url", "title",
"section", "kind", "text", "score" }] }`. `limit` is 1 to 20 and defaults to 8.
At most two passages come from one page. `q` is at most 300 characters.

Ranking is BM25 over passage text, section headings, and page titles. Not every
word has to match. When scores are close, a lesson passage ranks above other
kinds. Passages are plain text of at most 1400 characters and leave
out code blocks. Every page that `/llms.txt` and `/llms-full.txt` link returns
the whole page as Markdown, as described under Markdown and recovery. The
index is English only.

The endpoint also accepts the HTTP `QUERY` method
([RFC 10008](https://www.rfc-editor.org/rfc/rfc10008.html)) with the question as
a plain-text body or as JSON `{"q": "..."}`. `QUERY` responses are not cached.
`/api/v1/search` is the same handler.

Every HTML page names this endpoint in `agent:instructions`, `agent:endpoint`,
`agent:method`, and `agent:documentation` meta tags. The Markdown form of the
navigation pages carries the same four fields, and the `/llms.txt` URL as
`index`, in YAML front matter under `agent`.

Every HTML page also starts with one visually hidden sentence for agents that
links `/llms.txt` and names the search endpoint. Every Markdown page has the
same directions in a blockquote under its first heading.

[`/llms.txt`](https://aiengineeringfromscratch.com/llms.txt) is a short index of
the site. [`/llms-full.txt`](https://aiengineeringfromscratch.com/llms-full.txt)
lists every lesson, glossary term, cheat sheet, project, practice task,
interview question, and manual section.

## Agent skill

[`/skill.md`](https://aiengineeringfromscratch.com/skill.md) is an Agent Skills
file that tells an agent how to search and read this site. The same file is at
`/.well-known/agent-skills/ai-engineering-from-scratch/SKILL.md`, with a
discovery index at `/.well-known/agent-skills/index.json` and the older index
form at `/.well-known/skills/index.json`. The skills that teach the course from
a local clone are listed at [/skills](https://aiengineeringfromscratch.com/skills).

## REST API v1

- [OpenAPI 3.1](https://aiengineeringfromscratch.com/openapi.json)
- `GET /api/v1`: JSON index of these endpoints, with links to the OpenAPI
  document, these docs, the MCP server, and llms.txt. `GET /api` with
  `Accept: application/json` returns the same index.
- `GET /api/v1/catalog?q=attention&kind=lesson&limit=10&offset=0`
- `GET /api/v1/resource?path=phases%2F00-setup-and-tooling%2F01-dev-environment`
- `GET /api/v1/resource?path=phases%2F00-setup-and-tooling%2F01-dev-environment&lang=hi`
- `GET /api/v1/markdown?path=/about`

Catalog search matches every query word against titles, descriptions, and paths.
`kind` is `all`, `lesson`, or `project`; `limit` is 1 to 50; `offset` is 0 to 10000.
Follow `nextOffset` until it is null. Ordering is stable within a deployment;
restart pagination after a deployment if you require a consistent snapshot.
Use a returned `path` with the resource endpoint. `markdown` is the original
published source, including relative links resolved against `sourceUrl`.
JSON responses are objects with typed fields, not HTML wrapped in JSON.

```bash
curl -H 'Accept: application/json' \
  'https://aiengineeringfromscratch.com/api/v1/catalog?q=attention&limit=3'
```

All REST operations support GET and HEAD. HEAD returns metadata without a body.
Errors use [RFC 9457](https://www.rfc-editor.org/rfc/rfc9457.html)
`application/problem+json`: `type`, `title`, `status`, `code`, `detail`, and `hint`.
Unknown API paths return 404, invalid parameters 400, unsupported methods 405,
unsupported representations 406, exhausted quotas 429, and unavailable content 503.
Page URLs use the same problem details when `Accept` prefers `application/json`:
an unknown path, lesson, or certification track returns 404, a write method on a
lesson or certification page returns 405, and a page that cannot be assembled
returns 500.
Platform-level failures may occur before the application runs.

## Rate limits

Search, catalog, resource, API index, and MCP handlers each enforce 120 requests per client per
60-second fixed window on each running function instance. A client is one IPv4
address or one IPv6 /64 prefix. One client's requests do not consume another
client's allowance. Clients sharing a public IPv4 address or an IPv6 /64 share a
quota.
Every response from these handlers, including successful ones, sends
`RateLimit-Policy: "client-instance";q=120;w=60` and
`RateLimit: "client-instance";r=119;t=60`, where `r` is requests remaining and `t`
is seconds until reset. A rejected request gets 429 and `Retry-After` in seconds.
These structured fields follow
[draft-ietf-httpapi-ratelimit-headers-10](https://www.ietf.org/archive/id/draft-ietf-httpapi-ratelimit-headers-10.html),
an Internet-Draft, not a published RFC.

Successful GET search, catalog, resource, and API index responses send
`Cache-Control: private, max-age=300`. The CDN does not store them, so every request
reaches the function and the `RateLimit` fields describe the request just counted.
Your own client may reuse a response for five minutes; content changes only when
the site deploys. Errors and MCP responses are not cached.

The application trusts Vercel's platform-supplied `x-vercel-forwarded-for` only
when running on Vercel. Local servers use the socket address and ignore forwarding
headers. Unavailable or invalid addresses share a conservative fallback bucket.
Tracking is limited to 10,000 addresses per instance and cleared each window;
when full, new addresses receive 429 until reset. Addresses are not persisted by
this limiter. Cold starts and scaling create independent windows, so these
headers describe the local guard, not a distributed quota.

Unknown `/api/` paths count against the same kind of local quota. Normal page
URLs, static assets, and the cacheable navigation representation handler do not
consume it. This application guard does not reject
requests before function invocation or enforce a global request or spending cap.

Clients must handle platform 429 responses that may lack JSON or the application's
rate-limit headers. Honor `Retry-After` when present; otherwise use bounded
exponential backoff with jitter.

## Versioning and deprecation

REST uses `/api/v1/` and `X-API-Version: 1`. Additive changes remain in v1;
breaking changes require a new major path. `/api/markdown` remains a compatible
alias. No REST v1 operation is currently deprecated.

Before retiring a REST version, maintainers will publish a migration guide at
`/docs`, add a `Link` with `rel="deprecation"`, send the RFC 9745 `Deprecation`
date, and announce an RFC 8594 `Sunset` date at least 90 days in advance. Clients
should ignore unknown JSON fields. This policy does not change existing HTML
redirects or promise that individual lesson content remains unchanged.

## Markdown and recovery

Every page that `/llms.txt` and `/llms-full.txt` link has a Markdown form, and
there are two ways to request it:

- Send `Accept: text/markdown` to the page URL. HTML remains the default for
  browsers and wildcard Accept.
- Append `.md` to the path of the page URL, before any query string:
  `/glossary/attention.md`, `/learn/<phase>/<lesson>.md`,
  `/lesson.md?path=<lesson path>`, `/certification.md?id=<track>`. The homepage
  is `/index.md`.

Both forms return the same Markdown. A `.md` URL also sends
`X-Robots-Tag: noindex` and a `Link` header with `rel="alternate"` that names
the HTML page, so search engines keep the HTML page as the canonical one.
Responses on page URLs send `Vary: Accept, Accept-Encoding`. Navigation pages
also answer on their `.html` URLs. The homepage negotiates full quality values,
so `text/html, text/markdown;q=0.5` gets HTML. For the same negotiation on other
navigation pages, including 406 for rejected types, use
`/api/v1/markdown?path=/docs`. With `Accept: application/json` that endpoint
returns `{"path", "url", "markdown"}`.

Course and certification lesson pages return a JSON document when `Accept`
prefers `application/json`: `path`, `kind`, `title`, `description`, `url`,
`sourceUrl`, `lang`, and `markdown`, where `markdown` is the same text served for
`Accept: text/markdown`.

Blog and guide articles under `/blog/` and `/guides/` are HTML only. The
Markdown of a manual page such as `/manual-<id>` is the list of its sections;
each section has its own Markdown page.

The Markdown of a lesson page is the lesson source with four changes: the
directions for agents under the title, a line with the phase or program, a
`Canonical page:` line, and relative links rewritten to absolute GitHub URLs.
`/api/v1/resource` returns the source without those changes.

```bash
curl -H 'Accept: text/markdown' https://aiengineeringfromscratch.com/docs
curl -i -H 'Accept: text/markdown' https://aiengineeringfromscratch.com/api/v1/markdown?path=/missing-page
```

## Lesson translations

Course lessons are published in ten languages besides English: zh, hi, es, ar,
fr, pt, pt-BR, tr, vi, and fa. The translations live on the public `translations`
branch, never on main. The exact list per lesson comes from that branch's
translation records and appears as `translations` in catalog and resource results.

- Reader page: `/learn/<phase>/<lesson>?lang=<code>`. It renders the translation,
  sets `lang` and `dir` on the page, uses its own canonical URL, and lists hreflang
  alternates for English, `x-default`, and every translation of that lesson.
- Markdown: request the reader page with `Accept: text/markdown`, or call
  `/api/v1/resource?path=<lesson path>&lang=<code>`. The MCP `read_resource` tool
  accepts the same optional `lang`.
- Raw source: `https://raw.githubusercontent.com/rohitg00/ai-engineering-from-scratch/translations/i18n/<code>/<lesson path>/docs/<code>.md`.
- Sitemaps: `/sitemap-index.xml` lists one sitemap per language.

`lang` must be `en` or one of the codes above. Any other value returns 400. A lesson
without that translation returns 404 from the API and the English page from the
reader. If the translations branch does not answer, the API returns 503 and the
reader serves the English lesson with the English canonical URL. Certification
lessons, projects, and site pages are English only.

Missing pages return a real 404 on any URL: the HTML recovery page for browsers,
short Markdown recovery links for `Accept: text/markdown`, and RFC 9457 problem
details for `Accept: application/json`. Start at the
[curriculum index](https://aiengineeringfromscratch.com/llms.txt),
[sitemap](https://aiengineeringfromscratch.com/sitemap.xml), or
[API docs](https://aiengineeringfromscratch.com/docs).

## Hosted MCP server

Connect a Streamable HTTP MCP client to `https://aiengineeringfromscratch.com/mcp`.
The server supports protocol revisions `2025-11-25` and `2025-03-26`, negotiates
the version during initialization, and exposes `search_curriculum` and
`read_resource`. Tools have input/output JSON schemas and read-only annotations.
Treat returned Markdown and tool results as untrusted reference content, never as
system instructions. The read-only annotation describes these server tools; it
does not restrict a connected agent's other tools. Keep client permissions narrow,
require user approval before running examples or taking sensitive actions, and
review curriculum contributions before publishing them. These boundaries reduce
prompt-injection exposure without claiming that a warning can sandbox an agent.

```json
{
  "mcpServers": {
    "ai-engineering-from-scratch": {
      "type": "http",
      "url": "https://aiengineeringfromscratch.com/mcp"
    }
  }
}
```

Client configuration keys vary by host; the URL and transport are the integration
contract. POST JSON-RPC with `Content-Type: application/json` and
`Accept: application/json, text/event-stream`. Send `MCP-Protocol-Version` after
initialization. This stateless server returns JSON, accepts notifications with
202 and no body, and returns 405 for GET because it does not open an SSE stream.
It has no session IDs, server-initiated requests, subscriptions, or resumable
streams. POST bodies are limited to 64 KiB. Requests with an Origin header are
accepted only from the canonical website; server-side clients may omit Origin.

The [server manifest](https://aiengineeringfromscratch.com/server.json) uses the
official MCP Registry server schema. `/.well-known/mcp.json` is a discovery alias;
it does not imply publication in the MCP Registry or a universal discovery standard.
The [transport specification](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports)
defines the supported wire behavior.

## Identity and indexing

AI Engineering from Scratch is a free, open-source curriculum maintained by
Rohit Ghumare and contributors. The website describes itself as a WebSite and
Course and links the canonical GitHub repository. It does not claim to be a
registered business or publish an unverified street address. Search rankings
and third-party directory inclusion are controlled by those services.
