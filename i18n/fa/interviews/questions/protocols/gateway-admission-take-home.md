---
id: gateway-admission-take-home
title: Build the admission gate of an MCP gateway
card: protocols
kind: take-home
level: 4
roles: [agentic-ai-engineer, forward-deployed-ai-engineer]
rounds: [take-home, coding]
tags: [mcp, gateway, admission, pagination, x-mcp-header, take-home]
minutes: 60
lessons: [phases/13-tools-and-protocols/15-mcp-security-tool-poisoning, phases/13-tools-and-protocols/28-mcp-tool-contracts-and-content, phases/19-capstone-projects/13-mcp-server-with-registry]
manuals: []
practice: [tool-call-parser]
cheatsheet: [mcp-gateways-operations, mcp-security-auth]
related: [protocols/descriptor-pin-rug-pull, protocols/empty-cursor-stops-early, protocols/header-body-mismatch-order]
updated: 2026-11-03
---

تکلیف پایانی. ماژول پذیرش یک MCP gateway را بسازید. این ماژول نتایج `tools/list` چند سرور را می‌گیرد و مجموعهٔ پذیرفته‌شده، مجموعهٔ ردشده و ردپای ممیزی تولید می‌کند. باید فهرست هر سرور را کامل صفحه‌بندی کند، هر descriptor را pin کند، پیش از ادغام نام‌ها را کامل کند، descriptorی را که یک پارامتر حساس را در header منعکس می‌کند یا `x-mcp-header` را جایی به‌جز یک ویژگی مستقیم در سطح بالا قرار می‌دهد رد کند، نتایج ساختاریافته را در مسیر invoke با schemaهای خروجی اعتبارسنجی کند و رویدادهای ممیزی header را طوری ثبت کند که نام‌ها را دربر بگیرند و هرگز مقدارها را نه. طراحی، آزمون‌هایی که تحویل می‌دهید و شواهد مورد انتظار بازبین را شرح دهید.

## Short answer

پنج مرحلهٔ پذیرش را به‌ترتیب اجرا کنید و جدا نگه دارید. با حلقهٔ cursor opaque کشف کنید که فقط وقتی `nextCursor` وجود ندارد یا `null` است متوقف شود؛ هر descriptor را با digest کل descriptor به‌شکل canonical، پیمایش کامل درخت schema برای `x-mcp-header` و policy نام‌های حساس بپذیرید؛ پیش از ادغام، نام هر ابزار را به `<server>.<tool>` تبدیل کنید؛ و پیش از رسیدن هر چیزی به مدل، `structuredContent` را با schema خروجی منتشرشده اعتبارسنجی کنید. آزمون‌ها ثابت می‌کنند که رد یک descriptor جلوی ابزارهای معتبر را نمی‌گیرد، cursor رشتهٔ خالی باعث ادامه می‌شود، annotation زیر `oneOf`، `items` یا `$ref` رد می‌شود و تغییر `inputSchema` باعث شکست pin می‌شود. شواهد شامل trace صفحه‌ها، مجموعه‌های پذیرفته و ردشده، دفتر ثبت digestها و رویدادهای ممیزی redactشده است.

## Full answer

### ماژول‌ها

| ماژول | مسئولیت |
|---|---|
| `discover` | حلقهٔ cursor opaque برای هر سرور؛ ثبت هر درخواست به‌عنوان trace صفحه |
| `admit` | digest canonical، پیمایش schema، policy مربوط به header، اسکنر هشداردهنده |
| `namespace` | نام‌های کامل، نگاشت backend، policy برخورد نام‌ها |
| `consume` | اعتبارسنجی آرگومان پیش از invoke و اعتبارسنجی نتیجه پیش از استفادهٔ مدل |
| `audit` | نام‌های header، دسته‌بندی‌های رد، digestها؛ بدون مقدارها |

### قواعد پذیرش

1. descriptor را با کلیدهای مرتب و جداکننده‌های فشرده canonicalize کنید، hash آن را بگیرید و digest را زیر نام کامل همراه با مدرک ناشر و زمان تأیید ذخیره کنید. کلید ناشناخته قرنطینه می‌شود. تغییر digest به معنی rug pull است و descriptor تا زمان تأیید دوباره قرنطینه می‌ماند.
2. کل درخت `inputSchema` را پیمایش کنید. `x-mcp-header` فقط روی عضو مستقیم `inputSchema.properties` مجاز است؛ نوع آن باید string، integer یا boolean باشد، نام header از نوع token و غیرخالی باشد و بدون توجه به بزرگی و کوچکی حروف یکتا باشد، و مقدارهای integer در محدودهٔ امن JavaScript باشند. آن را در شیء تو‌در‌تو، شاخهٔ `oneOf`، `items`، مقصد `$ref` یا هر schema خروجی رد کنید.
3. descriptorی را رد کنید که ویژگی منعکس‌شده‌اش یکی از نام‌های `password`، `secret`، `token`، `api_key` یا `authorization` باشد.
4. اسکنر ایستا را برای برچسب‌های نقش، override دستورالعمل‌ها، پنهان‌کاری، دسترسی به secretها و مقصدهای مبهم اجرا کنید. یافته را مدرکی برای بازبینی بدانید، نه حکم نهایی.
5. descriptor بدون شیء schema ورودی رد می‌شود؛ ابزاری که آرگومانی ندارد، `{"type": "object", "additionalProperties": false}` را تعریف می‌کند.
6. namespace تأییدشدهٔ ناشر و هویت زندهٔ `server/discover` را همراه رکورد تأییدشده ذخیره کنید. هنگام تازه‌سازی بعدی، سروری را که namespace یا هویت زنده‌اش فرق می‌کند قرنطینه کنید، حتی اگر digest همهٔ descriptorها همچنان منطبق باشد.

### Namespaceگذاری و ادغام

نام‌های کامل، نام‌های عمومی gateway هستند. نگاشت backend را جداگانه ثبت کنید. پیش از ادغام مرتب‌سازی کنید تا ترتیب محلی به زمان‌بندی فرایند وابسته نباشد. هرگز نگذارید ترتیب کشف تعیین‌کنندهٔ برخورد نام‌ها باشد.

### مسیر invoke

آرگومان‌ها را پیش از فراخوانی اعتبارسنجی کنید. مقدارهای header منعکس‌شده را به‌صورت ASCII ساده و قابل‌نمایش یا sentinel دقیق base64 UTF-8 رمزگذاری کنید. `structuredContent` را به‌عنوان هر مقدار JSON، بر اساس schema خروجی اعتبارسنجی کنید؛ از جمله نتیجه‌هایی که `isError: true` دارند. نام header و تصمیم رمزگذاری را در ممیزی ثبت کنید، نه مقدار را.

### آزمون‌هایی که باید ارائه کنید

- فهرست دوصفحه‌ای که صفحهٔ اولش `""` را به‌عنوان cursor برمی‌گرداند، دو درخواست تولید می‌کند.
- یک descriptor ناامن رد می‌شود و هر descriptor معتبر دیگری روی همان سرور پذیرفته می‌شود.
- Annotation زیر `oneOf`، `items`، یک `properties` تو‌در‌تو یا تعریف `$ref` رد می‌شود، حتی اگر آن شاخه هرگز استفاده نشود.
- تغییر `inputSchema` بدون تغییر توضیحات باعث شکست pin می‌شود.
- descriptor بدون تغییر که پشت هویت تغییریافتهٔ `server/discover` قرار دارد، قرنطینه می‌شود.
- دو سروری که هر دو `search` را ارائه می‌کنند، به دو نام کامل و دو digest تبدیل می‌شوند.
- نتیجهٔ آرایه‌ای از schema خروجی آرایه‌ای عبور می‌کند و نتیجهٔ شیء از آن رد می‌شود.
- رویدادهای ممیزی header شامل نام‌ها هستند و هیچ مقداری ندارند؛ این موضوع با آزمونی بررسی می‌شود که به‌دنبال مقدار می‌گردد.

### شواهد برای بازبین

پروژهٔ پایانی، شواهد پذیرش را ارزیابی می‌کند: namespace تأییدشدهٔ ناشر و هویت زندهٔ `server/discover`، کشف صفحه‌بندی‌شدهٔ قطعی و کامل، اعتبارسنجی descriptor پیش از نمایش به مدل، خروجی ساختاریافتهٔ اعتبارسنجی‌شده و فرادادهٔ مسیریابی که مرزهای مجوزدهی را حفظ می‌کند. descriptor، trace صفحه‌ها، مجموعهٔ پذیرفته‌شده، مجموعهٔ ردشده به‌همراه دلیل هر descriptor، دفتر ثبت digestها و یک نتیجهٔ اعتبارسنجی‌شده را ثبت کنید. سازگاری gateway را صرفاً بر اساس موفقیت یک `tools/call` ادعا نکنید.

## Follow-ups

- **Level 3:** چرا وقتی آرایهٔ `tools` یک صفحه خالی است، صفحه‌بندی را متوقف نکنیم؟ Expected: خالی‌بودن به انتخاب سرور است؛ تا وقتی `nextCursor` وجود دارد و `null` نیست، ادامه دهید.
- **Level 4:** دو سرور descriptorهای کاملاً یکسانی را با نام‌های متفاوت برمی‌گردانند. دفتر ثبت چه چیزی نگه می‌دارد؟ Expected: دو کلید کامل با دو digest؛ یکسان‌بودن digest زیر کلیدهای متفاوت مشکلی ندارد و متفاوت‌بودن digest زیر یک کلید به معنی rug pull است.
- **Level 4:** اسکنر یک جملهٔ هشداردهندهٔ بی‌خطر را در توضیحات علامت‌گذاری می‌کند. چه اتفاقی می‌افتد؟ Expected: بازبینی، نه رد خودکار؛ اسکنر هشداردهنده است و انسان کل descriptor را تأیید می‌کند.
- **Level 4:** یک descriptor از همهٔ بررسی‌ها می‌گذرد، اما از روز اول آلوده بوده است. چه چیزی آن را تشخیص می‌دهد؟ Expected: هیچ‌چیز خودکاری؛ طراحی پیش از نخستین pin به صف بازبینی نیاز دارد، چون برابری hash پایداری را ثابت می‌کند، نه ایمنی را.

## Wrong answers

- "توضیحات را hash کنید؛ schemaها به‌ندرت تغییر می‌کنند." تغییر schema و annotation همان rug pull است؛ کل descriptor canonical را pin کنید.
- "به ترتیب قطعی سرور اعتماد کنید و مرتب‌سازی را نادیده بگیرید." ترتیب محلی رجیستری نباید به زمان‌بندی آغاز فرایند وابسته باشد؛ پیش از ادغام مرتب‌سازی کنید.
- "برای آسان‌ترشدن عیب‌یابی، مقدارهای header را log کنید." مقدار منعکس‌شده ممکن است دادهٔ مسیریابی باشد یا در یک descriptor بد، secret؛ فقط نام‌ها و دسته‌بندی‌های رد را در ممیزی ثبت کنید.

## Taught in

درس [مسموم‌سازی ابزار](/learn/tools-and-protocols/mcp-security-tool-poisoning) پین و اسکنر را می‌دهد، درس [قراردادهای ابزار](/learn/tools-and-protocols/mcp-tool-contracts-and-content) قواعد هدر و کرسر را مشخص می‌کند و [پروژه نهایی](/learn/capstone-projects/mcp-server-with-registry) شواهد پذیرش را نام می‌برد.
