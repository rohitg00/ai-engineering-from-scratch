---
id: a2a-version-header-missing
title: Two errors from a client that forgot the version
card: protocols
kind: debug
level: 2
roles: [agentic-ai-engineer, forward-deployed-ai-engineer, ai-developer-relations-engineer]
rounds: [debugging, coding]
tags: [a2a, versioning, json-rpc, migration, headers]
minutes: 8
lessons: []
manuals: [a2a-101#s-version-and-extension-headers, a2a-101#s-from-0-3-to-1-0]
practice: []
cheatsheet: [a2a, a2a-and-agent-messaging]
related: [protocols/a2a-card-before-the-call, protocols/a2a-rejected-task-loop]
updated: 2026-11-03
---

کلاینتی که برای نسخه‌ای قدیمی‌تر از A2A نوشته شده، یک ایجنت فعلی را فراخوانی می‌کند. اولین `SendMessage` فقط هدرهای `Host` و `Content-Type` را دارد و با پاسخ HTTP 200 حاوی خطای JSON-RPC و کد `-32009` مواجه می‌شود. فراخوانی دوم `A2A-Version: 1.0` را می‌فرستد، نام متد را `message/send` می‌گذارد و کد `-32601` می‌گیرد. هر دو پاسخ را توضیح دهید و دو تغییری را که کلاینت نیاز دارد نام ببرید.

## Short answer

هر دو پاسخ نتیجهٔ خواندن کلاینت قدیمی توسط سرور فعلی هستند. اگر `A2A-Version` خالی باشد، باید آن را نسخهٔ 0.3 در نظر گرفت؛ رابطی که فقط 1.0 را ارائه می‌دهد با `VersionNotSupportedError` پاسخ می‌دهد. اجرای ثبت‌شده، درخواست را به‌عنوان `0.3 (no header)` در برابر `supported: 1.0` گزارش کرد. `message/send` نام متد قدیمی است و در 1.0 از نام‌های rpc به‌شکل PascalCase، مثل `SendMessage`، استفاده می‌شود؛ بنابراین فراخوانی دوم با خطای method-not-found روبه‌رو می‌شود. کلاینت باید در هر درخواست `A2A-Version: 1.0` را بفرستد و به نام‌های 1.0 تغییر دهد.

## Full answer

### هدر نسخه

`A2A-Version` و `A2A-Extensions` پارامترهای سرویس هستند. در bindingهای JSON-RPC و HTTP+JSON به‌صورت هدرهای درخواست HTTP و در gRPC به‌صورت کلیدهای metadata با حروف کوچک منتقل می‌شوند. نسخه `Major.Minor` است و درخواست‌ها، پاسخ‌ها و کارت‌ها نباید شمارهٔ patch داشته باشند. سرور دو وظیفه دارد: درخواست را با معنای همان نسخه پردازش کند و اگر رابط از آن پشتیبانی نمی‌کند، `VersionNotSupportedError` را برگرداند. این خطا در JSON-RPC برابر `-32009`، در HTTP+JSON برابر `400` و در gRPC برابر `FAILED_PRECONDITION` است.

هیچ‌وقت روی این حساب نکنید که سرور هدرِ جاافتاده را رد می‌کند. در مقایسهٔ SDKهای ثبت‌شده، یک سرور اصلاً هدر را نمی‌خواند و سرور دیگری نبودنش را به‌عنوان 1.0 می‌پذیرد. سه نمونه در خود مشخصات هنوز مقدار قدیمی را می‌فرستند؛ پس مقدار را از `protocolVersion` کارت بردارید، نه از یک نمونه.

### چه چیزهای دیگری تغییر کردند

| حوزه | قدیمی | 1.0 |
|---|---|---|
| نام متدها | `message/send`, `tasks/get`, `tasks/resubscribe` | `SendMessage`, `GetTask`, `SubscribeToTask` |
| وضعیت‌های کار و نقش‌ها | `"working"`, `"user"` | `TASK_STATE_WORKING`, `ROLE_USER` |
| قسمت‌ها | `TextPart`، `FilePart`، `DataPart` همراه با `kind` | یک `Part` که نام عضو `text`، `raw`، `url` یا `data` آن نوع را مشخص می‌کند |
| پایان یک stream | `final: true` در آخرین به‌روزرسانی وضعیت | binding، stream را می‌بندد |
| endpoint کارت | `url`, `preferredTransport`, `additionalInterfaces` | `supportedInterfaces[]` همراه با `url`، `protocolBinding`، `protocolVersion` |
| خطاها | جزئیات مشکل | یک شیء `Status` با جزئیات `ErrorInfo`، به‌علاوهٔ `-32008` و `-32009` |

### تغییری که راهنمای مهاجرت از قلم انداخته است

پرچم قدیمی `blocking` به‌طور پیش‌فرض false بود، بنابراین send فوراً برمی‌گشت. جایگزین آن، `returnImmediately`، هم به‌طور پیش‌فرض false است؛ اما حالا این یعنی send تا رسیدن به وضعیت نهایی یا وقفه‌خورده منتظر می‌ماند. کلاینت مهاجرت‌یافته‌ای که بعد از send، poll می‌کند باید `returnImmediately: true` را تنظیم کند؛ وگرنه یک درخواست را در تمام مدت کار باز نگه می‌دارد.

### ارائهٔ هم‌زمان به کلاینت‌های قدیمی در دورهٔ گذار

هر SDK یک لایهٔ 0.3 دارد. SDK مرجع، روی سازنده‌های route خودش یک پرچم می‌گیرد و همچنین یک `AgentInterface` دوم با `protocolVersion` `0.3` روی کارت می‌خواهد؛ سپس پیش از بررسی نسخه، بر اساس نام متد مسیریابی می‌کند. بقیه بر اساس هدر یا URL دوم مسیریابی می‌کنند. وقتی راهنمای مهاجرت فیلدی را نام می‌برد که در proto نیست، proto مرجع نهایی است.

## Follow-ups

- **Level 2:** چرا `1.0` را می‌فرستیم، نه `1.0.1` انتشار را؟ Expected: نسخه `Major.Minor` است؛ شمارهٔ patch در درخواست‌ها، پاسخ‌ها یا کارت‌ها منتقل نمی‌شود.
- **Level 3:** بعد از اصلاح، ارسال‌های کلاینت به‌اندازهٔ مدت هر کار معطل می‌مانند. چرا؟ Expected: مقدار پیش‌فرض `blocking` قدیمی false بود و مقدار پیش‌فرض `returnImmediately` جدید هم false است؛ اما حالا یعنی منتظر بماند. آن را true کنید و poll یا subscribe کنید.
- **Level 3:** آیا همهٔ سرورها درخواستی را که اصلاً نسخه ندارد رد می‌کنند؟ Expected: نه؛ یک SDK هدر را اصلاً نمی‌خواند و یکی دیگر نبودنش را می‌پذیرد؛ پس کلاینت باید آن را در هر فراخوانی بفرستد.
- **Level 4:** باید به‌مدت یک فصل از کلاینت‌های قدیمی و جدید پشتیبانی کنید. در سرور چه تغییری می‌دهید؟ Expected: لایهٔ 0.3 در SDK را فعال کنید، رابط دومی با `protocolVersion` `0.3` به کارت اضافه کنید و مطابق رفتار همان SDK، بر اساس هدر، نام متد یا URL مسیریابی کنید.

## Wrong answers

- "HTTP 200 یعنی فراخوانی موفق بوده است." خطاهای JSON-RPC درون پاسخ 200 می‌آیند؛ عضو `error` را پیش از `result` بخوانید.
- "نسخه را به‌جایش به‌صورت query parameter بفرستید." هر دو binding در JSON به این header نیاز دارند و SDK مرجع فقط header را می‌خواند.
- "نام متد به بزرگی و کوچکی حروف حساس نیست." نام‌ها دقیقاً نام‌های RPC به‌صورت PascalCase هستند و سرور 1.0 قالب قدیمیِ دارای اسلش را نمی‌شناسد.

## Taught in

بخش [headerهای نسخه](/manual-a2a-101/version-and-extension-headers) مورد ثبت‌شدهٔ `-32009` و رفتار هر SDK را نشان می‌دهد و بخش [مهاجرت](/manual-a2a-101/from-0-3-to-1-0) نگاشت همهٔ فیلدهای تغییرنام‌یافته را ارائه می‌کند.
