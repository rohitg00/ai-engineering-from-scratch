---
id: prefix-cache-order
title: Why one ID at the top of a prompt kills the cache
card: inference-serving
kind: debug
level: 2
roles: [inference-engineer, applied-ai-engineer, agentic-ai-engineer]
rounds: [debugging, ml-depth]
tags: [prefix-cache, kv-cache, ttft, prompt-layout]
minutes: 8
lessons: [phases/17-infrastructure-and-production/06-sglang-radixattention]
manuals: [sglang-101#s-prefix-friendly-prompts, vllm-101#s-make-repeated-prompts-hit-the-prefix-cache]
practice: []
cheatsheet: [sglang-serving, serving-engines-compared]
related: [scenarios/prefix-cache-inflated-benchmark]
updated: 2026-11-03
---

همهٔ درخواست‌های سرویس شما با یک system prompt طولانی و یکسان شروع می‌شوند و prefix cache روشن است. سرور تقریباً هیچ توکن کش‌شده‌ای گزارش نمی‌کند و اولین توکن دیر می‌رسد. هفتهٔ پیش یکی از هم‌تیمی‌ها برای tracing یک request ID به ابتدای system prompt اضافه کرد. چه اتفاقی افتاده و چه چیزی را تغییر می‌دهید؟

## Short answer

Prefix cache از اولین توکن prompt را تطبیق می‌دهد و با رسیدن به اولین توکن متفاوت متوقف می‌شود. قرار دادن یک ID تازه در ابتدا باعث می‌شود همهٔ توکن‌های بعدی cache miss شوند و سرور در هر درخواست کل prompt را دوباره محاسبه کند. بخش‌هایی را که هیچ‌وقت تغییر نمی‌کنند به ابتدا منتقل کنید و ID را بعد از آن‌ها بگذارید. سپس با شمارنده‌های توکن‌های کش‌شده، درست شدن تغییر را ثابت کنید.

## Full answer

### چرا جایگاه اهمیت دارد

مقادیر attention هر توکن به تمام توکن‌های پیش از آن وابسته‌اند. پس cache فقط وقتی می‌تواند یک توکن را دوباره استفاده کند که کل prefix پیش از آن یکسان باشد. در درخت radix مربوط به SGLang، توکن‌ها از اولین توکن مقایسه می‌شوند و مقایسه با اولین تفاوت متوقف می‌شود. vLLM هم همین کار را با بلوک‌های 16 توکنی انجام می‌دهد. فقط بلوک‌های کامل را cache می‌کند و با اولین بلوک متفاوت متوقف می‌شود.

### هزینه آن

راهنمای SGLang یک system prompt با 2,999 توکن را در سه چیدمان اندازه‌گیری کرد:

| ساختار | میانهٔ TTFT | میانهٔ توکن‌های کش‌شده |
|---|---|---|
| هر بار همان prompt | 45.1 ms | 2998.0 |
| یک ID تصادفی در ابتدا | 1255.3 ms | 5 |
| همان ID در انتها | 88.2 ms | 2985 |

وقتی ID در ابتدا بود، فقط 5 توکن پیش از رقم‌های تصادفی تطبیق داشت. تولید اولین توکن 28 برابر بیشتر طول کشید. با قرار دادن ID در انتها، هزینه 43 ms بود.

### اصلاح

1. بخش‌هایی را که هیچ‌وقت تغییر نمی‌کنند در ابتدا بگذارید: system prompt، تعریف ابزارها و دستورالعمل‌های ثابت.
2. بخش‌هایی را که به‌ندرت تغییر می‌کنند بعد از آن‌ها بگذارید؛ مثلاً اسناد مربوط به یک نشست.
3. بخش‌هایی را که در هر درخواست تغییر می‌کنند در انتها بگذارید: پرسش کاربر، زمان و request ID.
4. trace ID را در header یا فیلد درخواست بفرستید، نه در متن prompt.

قالب چت را هم بررسی کنید. بعضی قالب‌ها تاریخ را در system prompt می‌گذارند.

### اثبات درست بودن تغییر

در vLLM، `vllm:prefix_cache_hits` و `vllm:prefix_cache_queries` را از `/metrics` بخوانید. تعداد hitها تقسیم بر تعداد queryها، نرخ hit است. در SGLang، سرور را با `--enable-cache-report` اجرا کنید و `usage.prompt_tokens_details.cached_tokens` را در هر پاسخ بخوانید. بعد از اولین درخواست، در چیدمان مناسب تقریباً همهٔ توکن‌های prompt به‌عنوان کش‌شده نمایش داده می‌شوند.

## Follow-ups

- **Level 2:** بعد از این اصلاح هم نرخ hit پایین است. علت بعدی که باید بررسی کنید چیست؟ Expected: پر بودن pool؛ چون cache فقط تا زمانی بلوک‌های قدیمی را نگه می‌دارد که یک درخواستِ در حال اجرا به حافظه نیاز پیدا کند.
- **Level 2:** در کجای درخواست چت، ایجاد تغییر کمترین هزینه را دارد؟ Expected: در جدیدترین پیام، چون قالب آن را در انتها می‌گذارد؛ در نتیجه فقط همان پیام دوباره محاسبه می‌شود.
- **Level 3:** دو tenant یک system prompt یکسان می‌فرستند. خطر چیست و در vLLM چه کنترلی وجود دارد؟ Expected: یک tenant می‌تواند از روی زمان‌بندی بفهمد tenant دیگر چه چیزی فرستاده است. برای هر tenant یک `cache_salt` متفاوت بفرستید تا درخواست‌هایشان هیچ بلوکی را با هم به‌اشتراک نگذارند.
- **Level 3:** یک تیم tierهای cache و سیاست eviction را تنظیم می‌کند، اما نرخ hit تغییر نمی‌کند. اول چه چیزی را بررسی می‌کنید؟ Expected: متن prompt را برای یافتن مقداری که در هر درخواست عوض می‌شود و نزدیک ابتدای prompt قرار دارد بررسی کنید؛ مثلاً hash تصادفی یا timestamp.

## Wrong answers

- "حافظهٔ بیشتری به cache بدهید." pool بزرگ‌تر بلوک‌های بیشتری نگه می‌دارد، اما اگر prompt از همان توکن‌های اول متفاوت باشد، بلوکی برای استفادهٔ مجدد وجود ندارد.
- "Cache طولانی‌ترین بخش مشترک را در هر جای prompt پیدا می‌کند." Cache فقط از اولین توکن تطبیق می‌دهد؛ بنابراین اگر پیش از یک بخش مشترک تفاوتی باشد، آن بخش hit نمی‌شود.
- "Caching سلسله‌مراتبی را فعال کنید." یک tier دوم prefixهای بیشتری ذخیره می‌کند، اما نمی‌تواند prefixای را تطبیق دهد که در هر درخواست متفاوت است.

## Taught in

[بخش promptهای مناسب prefix](/manual-sglang-101/prefix-friendly-prompts) سه چیدمان را اندازه‌گیری می‌کند، [بخش prefix cache در vLLM](/manual-vllm-101/make-repeated-prompts-hit-the-prefix-cache) شمارنده‌ها را توضیح می‌دهد و [درس RadixAttention](/learn/infrastructure-and-production/sglang-radixattention) نحوهٔ ساخت درخت radix را شرح می‌دهد.
