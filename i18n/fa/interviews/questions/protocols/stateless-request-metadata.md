---
id: stateless-request-metadata
title: Why every MCP request repeats its metadata
card: protocols
kind: concept
level: 2
roles: [agentic-ai-engineer, forward-deployed-ai-engineer]
rounds: [ml-breadth, system-design]
tags: [mcp, stateless, json-rpc, discovery, protocol-version]
minutes: 8
lessons: [phases/13-tools-and-protocols/06-mcp-fundamentals, phases/13-tools-and-protocols/07-building-an-mcp-server]
manuals: []
practice: []
cheatsheet: [mcp, mcp-server-build]
related: [protocols/two-error-layers, protocols/post-only-streamable-http]
updated: 2026-11-03
---

یکی از همکارانتان یک MCP server را از نسخهٔ 2025 پورت می‌کند. این پورت handshake مربوط به `initialize` را نگه می‌دارد و قابلیت‌های اعلام‌شده از سوی کلاینت را برای درخواست‌های بعدی روی شیء connection ذخیره می‌کند. همهٔ تست‌های قدیمی پاس می‌شوند. در نسخهٔ فعلی چه چیزی خراب می‌شود و metadata باید به‌جای آن کجا قرار بگیرد؟

## Short answer

نسخهٔ فعلی handshake و protocol session ندارد. سروری که قابلیت‌ها را از پیام قبلی به خاطر می‌سپارد ممکن است مجوزهای اشتباه یا قالب wire اشتباه را برای درخواست بعدی اعمال کند؛ درخواست بعدی شاید از کلاینت دیگری در همان فرایند آمده باشد یا به worker دیگری برسد. هر درخواست `io.modelcontextprotocol/protocolVersion` و `io.modelcontextprotocol/clientCapabilities` را در `params._meta` دارد و سرور آن‌ها را در هر درخواست اعتبارسنجی می‌کند و پس از پاسخ‌دادن فراموششان می‌کند.

## Full answer

### درخواست واحد تفسیر است

```json
{
  "jsonrpc": "2.0",
  "id": 7,
  "method": "tools/list",
  "params": {
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientCapabilities": {},
      "io.modelcontextprotocol/clientInfo": {"name": "course-client", "version": "1.0.0"}
    }
  }
}
```

نسخه و قابلیت‌ها الزامی‌اند. `clientInfo` توصیه می‌شود، خوداظهاری‌شده است و هیچ‌وقت اعتبارنامه محسوب نمی‌شود. سرور نباید هیچ‌کدام از این موارد را از درخواست قبلی، فرایند stdio، اتصال HTTP یا صرفاً یک transport header استنباط کند.

### سرور چه چیزی برمی‌گرداند

هر نتیجهٔ موفق شامل `resultType: "complete"` است و باید `io.modelcontextprotocol/serverInfo` را در `_meta` خود داشته باشد. نتایج فهرست، `resources/read` و `server/discover` نیز `ttlMs` و `cacheScope` را دارند و ترتیبشان قطعی است تا نتایج یکسان، cache keyهای پایداری تولید کنند.

### کشف یک متد است، نه دروازه

هر سروری باید `server/discover` را پیاده‌سازی کند. این متد `supportedVersions`، قابلیت‌ها، دستورالعمل‌های اختیاری و هویت سرور را برمی‌گرداند. کلاینت می‌تواند ابتدا آن را فراخوانی کند، اما می‌تواند بی‌درنگ `tools/list` را هم بفرستد، چون آن درخواست از قبل metadata خود را دارد.

### کدهای خطایی که جای مذاکره را می‌گیرند

| مورد | کد |
|---|---|
| metadata وجود ندارد یا قالبش نامعتبر است | `-32602` |
| header در مرز HTTP با body مغایرت دارد | `-32020` |
| نسخه مطابقت دارد اما پشتیبانی نمی‌شود | `-32022`، همراه با `requested` و `supported` |

کلاینت نسخه‌ای را که هر دو طرف پشتیبانی می‌کنند از `supported` انتخاب می‌کند و با request id جدید دوباره درخواست می‌فرستد.

### نسخه‌ها را با هم قاطی نکنید

نسخه‌های تا `2025-11-25` از `initialize`، `notifications/initialized` و قابلیت‌های وابسته به connection استفاده می‌کنند. یک سرور پشتیبان هر دو دوره می‌تواند آن مسیر را به‌عنوان آداپتر legacy ایزوله نگه دارد و فقط وقتی آن را انتخاب کند که `initialize` را دریافت می‌کند. درخواست فعلی را هرگز از مسیر handshake عبور نمی‌دهد و `resultType` را هم روی نتایج legacy نمی‌گذارد.

### حالت برنامه همچنان مجاز است

یک workflow یا پیش‌نویس می‌تواند پشت یک handle مبهم در یک store مشترک نگه‌داری شود. کلاینت handle را به‌عنوان یک آرگومان معمولی می‌فرستد و هر replica استفاده از آن را احراز هویت و مجاز می‌کند. context پروتکل نباید به‌عنوان جایگزینی برای session حذف‌شده، به آن store نشت کند.

## Follow-ups

- **Level 2:** آیا `clientInfo` الزامی است و می‌توان بر اساس آن مجوز داد؟ Expected: توصیه می‌شود اما الزامی نیست؛ داده‌ای برای نمایش و اشکال‌زدایی است و هرگز اعتبارنامه نیست.
- **Level 2:** کلاینت `tools/list` را بدون فراخوانی `server/discover` می‌فرستد. آیا سرور آن را رد می‌کند؟ Expected: خیر؛ درخواست نسخه و قابلیت‌هایش را دارد، بنابراین discovery دروازه نیست.
- **Level 3:** بستن stdin یا پایان‌دادن به پاسخ HTTP چه چیزی را خاتمه می‌دهد؟ Expected: فقط فعالیت transport را؛ protocol sessionای برای پایان‌دادن وجود ندارد و درخواست بعدی همچنان باید خودش را توصیف کند.
- **Level 4:** حالت یک workflow چندمرحله‌ای حالا کجا نگه‌داری می‌شود؟ Expected: پشت یک handle مبهم که سرور ساخته و در یک store مشترک و پایدار نگه‌داری شده است؛ handle به‌عنوان نتیجه‌ای معمولی برگردانده می‌شود، به principal احراز هویت‌شده متصل است، منقضی می‌شود و در هر بار استفاده مجوزدهی می‌شود.

## Wrong answers

- "Stateless یعنی سرور اصلاً نمی‌تواند هیچ حالتی نگه دارد." حالت پایدار برنامه پشت یک handle صریح مجاز است. فقط context پنهان پروتکل حذف شده است.
- "برای احتیاط، ابتدا `initialize` را بفرستید تا با همهٔ سرورها سازگار باشید." به‌طور پیش‌فرض نباید `initialize` را به یک سرور فعلی فرستاد. Legacy فقط راهکار جایگزینی مستند برای یک peer ثابت‌شده است.
- "اتصال کلاینت را مشخص می‌کند، پس یک بار بررسی قابلیت‌ها برای هر اتصال کافی است." ممکن است دو کلاینت به‌ترتیب از یک فرایند یا HTTP worker مشترک استفاده کنند و یک درخواست راه‌دور هم ممکن است به هر replicaای برسد.

## Taught in

درس [مبانی](/learn/tools-and-protocols/mcp-fundamentals) مسیر یک درخواست را از اعتبارسنجی تا نتیجهٔ کامل دنبال می‌کند و درس [سرور](/learn/tools-and-protocols/building-an-mcp-server) حلقهٔ dispatch را می‌سازد.
