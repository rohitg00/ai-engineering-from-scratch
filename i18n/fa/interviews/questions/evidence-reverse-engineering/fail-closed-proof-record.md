---
id: fail-closed-proof-record
title: A proof record that stays unknown without a compiler
card: evidence-reverse-engineering
kind: design
level: 4
roles: [agentic-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [system-design, design-review]
tags: [reverse-engineering, proof, verification, evidence, fail-closed]
minutes: 15
lessons: [phases/13-tools-and-protocols/36-rebuild-and-prove-equal, phases/13-tools-and-protocols/35-evidence-confidence-and-unknowns]
manuals: [reverse-engineering-101#s-verify-reconstruction, reverse-engineering-101#s-a-proof-harness-outside-rea]
practice: []
cheatsheet: [reverse-engineering]
related: [evidence-reverse-engineering/byte-match-is-not-source, evidence-reverse-engineering/hazard-grid-estimate]
updated: 2026-11-03
---

رکورد اثباتی برای تابع بازسازی‌شده طراحی کنید که یک obligation ledger آن را بپذیرد. verifier ابزار تحلیل، ادعاهای اعلام‌شده را با رکوردهای مقایسه می‌سنجد و محدودیت ثابتش این است: "Pass یعنی هر ادعای اعلام‌شده قبول شده است؛ این نتیجه هم‌ارزی سراسری پیاده‌سازی را ثابت نمی‌کند"؛ قاعدهٔ آمادگی‌اش هم می‌گوید هیچ‌چیزی ضعیف‌تر از pass در مجموع pass محسوب نمی‌شود. میزبان CI شما کامپایلر C ندارد. بگویید رکوردتان شامل چیست، شناسه‌اش چطور ساخته می‌شود، کدام ادعاهای ابزار را می‌تواند و نمی‌تواند در خود داشته باشد و روی آن میزبان چه وضعیتی می‌گیرد.

## Short answer

خودتان یک رکورد شواهد بسازید، چون هیچ ابزار عمومی‌ای آن را تولید نمی‌کند؛ در آن `predicate_type: rea.reconstruction-proof`، `operation: verify_reconstruction_obligations`، `confidence: observed`، `authority: controlled-replay` و یک `normalized_result` با `passed`، `status` و فهرستی از ادعاها قرار دهید که هرکدام `behavioral` یا `structural-function` باشند، همراه با وضعیتشان و شناسه‌های `ev_` پرونده‌های تابعی که بر آن‌ها تکیه دارند؛ این ساختار در `evidence_links` تکرار می‌شود. شناسه برابر است با `ev_` به‌علاوهٔ SHA-256 رکوردِ بدون شناسه، در قالب JSON فشرده با کلیدهای مرتب‌شده. تجمیع fail-closed است: ابتدا `fail` اولویت دارد، بعد `unknown`، و فهرست خالی ادعاها برابر با `unknown` است. verifier ابزار فقط می‌تواند ادعای `structural-function` را به‌عنوان یکسان‌بودن متن decompiler در یک بُعد ارزیابی کند؛ پس رفتار و بایت‌ها را دو مسیر مستقل خودتان بررسی می‌کنند. روی میزبانی که کامپایلر ندارد، ادعاهای رفتاری `unknown` هستند و رکورد `unknown` را نشان می‌دهد، حتی اگر هر دو ادعای بایتی قبول شوند.

## Full answer

### چرا pass ابزار کافی نیست

ادعای `structural-function` یکی از نه بُعدِ رکورد `compare_functions` را مشخص می‌کند و verifier وضعیتش را با ترتیب ثابتی محاسبه می‌کند: وجود هر محدودیتی آن را `unknown` می‌کند؛ مشاهدهٔ `changed` آن را `fail` می‌کند؛ مشاهدهٔ `unknown` یا یک مجهولِ باقی‌ماندهٔ باز آن را `unknown` می‌کند؛ در غیر این صورت `pass` است. اجرای ثبت‌شده چهار ادعا فرستاد و دو pass و دو fail گرفت. ادعاهای `total` رد شدند، با اینکه هر دو build از یک خط منبع آمده بودند؛ چون `-O2` حلقه را به 62 دستور باز کرد، درحالی‌که `-O1` فقط 13 دستور داشت؛ تفاوت متن به معنی تفاوت رفتار نیست. برعکسش هم ممکن است: بازسازی‌ای که در جدول lookup مقدار ثابتی اشتباه دارد، همان متن اسمبلی را چاپ می‌کند؛ پس ادعای متنی می‌تواند برای تابعی نادرست pass شود. ابزار هیچ تابعی را اجرا یا کامپایل نمی‌کند.

### دو مسیری که خودتان اجرا می‌کنید

مسیر اول، نسخهٔ اصلی و نامزد را با نام‌های متفاوت در یک برنامه کامپایل می‌کند، شبکه‌ای از ورودی‌ها را اجرا می‌کند که برای هر خطر یک کلاس دارد و همهٔ خانه‌ها، ازجمله trapها، را ثبت می‌کند. مسیر دوم، نامزد را با همان flagهای نسخهٔ اصلی دوباره کامپایل می‌کند، فیلدهای relocation را ماسک می‌کند، رکوردهای relocation را از نظر شکل مقایسه می‌کند و مقادیری را که به آن‌ها اشاره دارند می‌خواند. هر مسیر برای هر تابع یک ادعا تولید می‌کند و هر ادعا به رکوردهای پروندهٔ توابعی که پوشش می‌دهد پیوند می‌خورد. ادعای رفتاری بدون کامپایلر `unknown` است؛ نه نادیده گرفته می‌شود و نه pass می‌شود.

### مرجعیت و شناسه

`authority` برابر با `controlled-replay` است، چون اثبات از harnessی می‌آید که خودتان اجرا کرده‌اید، نه فقط از فایل object؛ `shipped-artifact` ادعا می‌کرد که خود فایل به‌تنهایی برابری را پشتیبانی می‌کند، درحالی‌که چنین نیست. شناسه فقط خودِ شناسه را کنار می‌گذارد: افزودن ادعا یا اجرا، محتوا و شناسه را تغییر می‌دهد؛ بنابراین اثباتی که بعداً روی میزبانی دارای کامپایلر تولید شود رکورد تازه‌ای است و هر دو رکورد نگه داشته می‌شوند. هیچ ابزار عمومی‌ای این رکورد را تولید نمی‌کند؛ obligation ledger آن را لازم دارد و شما خودتان می‌سازیدش.

### اجرای verifier

verifier ابزار یکی از 65 ابزار MCP است که فرمان CLI ندارد؛ بنابراین یک کلاینت stdio، `initialize`، اعلان initialized و `tools/call` را می‌فرستد. هر دو پرونده و رکورد مقایسه باید در همان اتصال باشند، چون verifier باندل اتصال را می‌خواند و بستن اتصال رکوردهای نگه‌داری‌شده را پاک می‌کند؛ پیش از بستن، باندل را export کنید.

### قاعدهٔ آمادگی، عیناً

نتیجهٔ stage با وضعیت fail، unknown، unsupported، truncated یا skipped هیچ‌وقت در مجموع pass نمی‌شود. تابع تجمیع همین جمله است.

## Follow-ups

- **Level 3:** چرا مرجعیت `controlled-replay` است، نه `shipped-artifact`؟ Expected: این واقعیت از اجرایی و کامپایل مجددی به‌دست آمده که شما کنترل کرده‌اید؛ خود فایل نمی‌تواند نشان دهد دو تابع با هم برابرند.
- **Level 4:** verifier هر دو ادعای `percent_change` را pass کرد، درحالی‌که وضعیت کلی مقایسه `unknown` بود. چطور؟ Expected: هر ادعا بُعد خودش را می‌خواند؛ بُعد نامعلوم `references` بود و مجهول باقی‌مانده‌ای که باز کرد فقط `overall` و `references` را نام می‌برد.
- **Level 4:** هفتهٔ آینده یک کامپایلر روی میزبان CI پیدا می‌شود. برای رکورد چه اتفاقی می‌افتد؟ Expected: ادعاهای رفتاری دوباره اجرا و pass می‌شوند؛ محتوا تغییر می‌کند، پس شناسهٔ جدیدی ساخته می‌شود و رکورد `unknown` قبلی به‌عنوان تاریخچه نگه داشته می‌شود.

## Wrong answers

- "pass شدن verifier ثابت می‌کند بازسازی با نسخهٔ اصلی برابر است." محدودیت خود ابزار خلاف این را می‌گوید؛ ابزار متن decompiler را در یک بُعد مقایسه کرده است.
- "چون بایت‌ها در CI مطابقت داشتند، ادعاهای رفتاری را pass علامت بزنید." هیچ‌چیزی ضعیف‌تر از pass در مجموع pass نمی‌شود؛ اجرایِ انجام‌نشده `unknown` است.
- "بعد از افزودن نتایج اجرا، همان شناسه را نگه دارید." شناسه هش محتواست؛ رکورد تغییرکرده، رکورد تازه‌ای است.

## Taught in

[درس بازسازی](/learn/tools-and-protocols/rebuild-and-prove-equal) رکورد و تجمیع fail-closed آن را می‌سازد؛ [بخش راستی‌آزمایی](/manual-reverse-engineering-101/verify-reconstruction) چهار ادعای ارزیابی‌شده و قاعدهٔ آمادگی را نشان می‌دهد؛ و [بخش harness اثبات](/manual-reverse-engineering-101/a-proof-harness-outside-rea) هر دو مسیر را اجرا می‌کند.
