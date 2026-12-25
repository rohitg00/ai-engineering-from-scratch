---
id: empty-cursor-stops-early
title: The pagination loop that ends two pages short
card: protocols
kind: code-reading
level: 2
roles: [agentic-ai-engineer, ai-developer-relations-engineer]
rounds: [coding, debugging]
tags: [mcp, pagination, cursor, tools-list, code-reading]
minutes: 7
lessons: [phases/13-tools-and-protocols/28-mcp-tool-contracts-and-content]
manuals: []
practice: []
cheatsheet: [mcp-client-transports]
related: [protocols/two-error-layers]
updated: 2026-11-03
---

یک کلاینت با این حلقه، فهرست ابزارهای یک سرور MCP را جمع‌آوری می‌کند:

```python
tools = []
cursor = None
while True:
    result = call("tools/list", cursor=cursor)
    tools.extend(result["tools"])
    if not result.get("nextCursor"):
        break
    cursor = result["nextCursor"]
```

کلاینت در برابر یک سرور فقط صفحهٔ اول را می‌بیند و trace فقط یک درخواست را نشان می‌دهد. کد را بخوانید و باگ را پیدا کنید. سپس دو کار دیگر را نام ببرید که کلاینت هرگز نباید با cursor انجام دهد.

## Short answer

حلقه cursor را از نظر truthiness بررسی می‌کند، درحالی‌که رشتهٔ خالی یک cursor معتبر است. سرور پس از صفحهٔ اول `""` را برگرداند، شرط آن را false ارزیابی کرد و حلقه پیش از درخواست دوم متوقف شد. فقط وقتی `nextCursor` وجود ندارد یا `null` است متوقف شوید و مقدار را دقیقاً همان‌طور که دریافت شده برگردانید. کلاینت همچنین هرگز نباید cursor را decode کند یا دو cursor را از نظر ترتیب با هم مقایسه کند.

## Full answer

### تنها تصمیمی که کلاینت می‌گیرد

```python
if result.get("nextCursor") is None:
    break
cursor = result["nextCursor"]
```

سرور اندازهٔ صفحه و قالب cursor را انتخاب می‌کند. سرور نمونه در درس، عمداً پس از صفحهٔ اول `""` را برمی‌گرداند و trace درست شامل یک درخواست بدون cursor و سپس یک درخواست با cursor `""` است.

### Cursorها opaque هستند

Cursor را decode نکنید، افزایش ندهید، با cursor قبلی مقایسه نکنید و از روی آن شمارهٔ صفحه را حدس نزنید. سرور ممکن است cursor را امضا کند، به نسخهٔ کاتالوگ متصل کند یا آن را به وضعیت خصوصی نگاشت کند. این جزئیات متعلق به سرورند و ممکن است بی‌خبر تغییر کنند. cursor نامعتبر، JSON-RPC invalid params برمی‌گرداند: `-32602`.

### چرا این باگ مهم است

فهرست ابزارها نخستین مرحله از زنجیرهٔ قرارداد است: کشف، پذیرش، فراخوانی، اجرا، مصرف. کلاینتی که صفحه‌های پایانی را حذف می‌کند، کاتالوگی ناقص در اختیار مدل می‌گذارد و ممکن است descriptorی را که قرار بوده بپذیرد یا رد کند از دست بدهد. پیش از شروع پذیرش، کشف باید قطعی و کامل باشد.

## Follow-ups

- **Level 2:** صفحه‌ای می‌رسد که `nextCursor` در آن وجود دارد و آرایهٔ `tools` آن خالی است. ادامه می‌دهید؟ Expected: بله؛ هر وقت `nextCursor` وجود داشته باشد و `null` نباشد، ادامه دهید.
- **Level 2:** یک cursor شبیه base64 است. آیا کلاینت می‌تواند آن را decode کند تا جلوتر برود؟ Expected: نه؛ مقدار opaque است و سرور ممکن است آن را امضا کند یا به نسخهٔ کاتالوگ متصل کند.
- **Level 3:** سرور باید چه چیزی در cursor قرار دهد تا کلاینت نتواند از آن سوءاستفاده کند؟ Expected: یک token امضاشده یا نگاشت‌شده در سرور که در صورت نیاز به نسخهٔ کاتالوگ متصل باشد؛ مقدار نامعتبر یا منقضی باید به‌عنوان `-32602` رد شود.
- **Level 4:** چه مدرکی، کشف کامل صفحه‌بندی‌شده را برای یک gateway ثابت می‌کند؟ Expected: trace صفحه‌ها، مجموعهٔ descriptorهای پذیرفته و ردشده و بررسی اینکه فراخوانی‌های تکراری همان ترتیب منطقی را می‌دهند.

## Wrong answers

- "رشتهٔ خالی یعنی صفحهٔ دیگری وجود ندارد." این یک cursor معتبر است. فقط نبودن یا `null` حلقه را پایان می‌دهد.
- "cursor را parse کنید تا شمارهٔ صفحه را محاسبه کنید." قالب متعلق به سرور است و ممکن است امضاشده یا وضعیت خصوصی باشد.
- "cursor جدید را با قبلی مقایسه کنید تا حلقه را تشخیص دهید." کلاینت‌ها نباید cursorها را برای تعیین ترتیب با هم مقایسه کنند.

## Taught in

[درس قراردادهای ابزار](/learn/tools-and-protocols/mcp-tool-contracts-and-content) trace دو درخواستی cursor و قانون opaque بودن cursor را نشان می‌دهد.
