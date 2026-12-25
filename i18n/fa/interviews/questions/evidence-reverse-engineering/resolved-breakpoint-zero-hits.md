---
id: resolved-breakpoint-zero-hits
title: Every breakpoint resolved and none was hit
card: evidence-reverse-engineering
kind: debug
level: 3
roles: [agentic-ai-engineer, ai-evaluation-reliability-engineer, applied-ai-engineer]
rounds: [debugging, coding]
tags: [reverse-engineering, dynamic-analysis, debugger, inlining, verdicts]
minutes: 10
lessons: [phases/13-tools-and-protocols/42-dynamic-analysis-of-your-own-program, phases/13-tools-and-protocols/35-evidence-confidence-and-unknowns]
manuals: []
practice: []
cheatsheet: [reverse-engineering]
related: [evidence-reverse-engineering/observed-derived-inferred, evidence-reverse-engineering/empty-list-is-not-absence]
updated: 2026-11-03
---

یک agent گزارش می‌دهد: «main، `bump`، `classify` و `sum_balances` را فراخوانی می‌کند». برنامه را در `-O2` می‌سازی، روی هر نام breakpoint می‌گذاری و آن را زیر debugger اجرا می‌کنی. برنامه چهار خط چاپ می‌کند و با status 0 خارج می‌شود؛ `breakpoint list` نشان می‌دهد که هر breakpoint `resolved` با `hit count = 0`. ادعای agent و هفت ادعای ایستای دیگر در برنامه را ارزیابی کن و بگو چه اشتباهی در harness باعث transcript بدون توقف می‌شد، با آن‌که فراخوانی‌ها در build انجام می‌شوند.

## Short answer

همهٔ breakpointها resolve شدند؛ پس symbol وجود دارد و trap در آدرس آن ثبت شد. اگر پس از اجرای کامل با exit status برابر 0، hit count صفر باشد، یعنی هیچ instruction fetchای به آن نرسیده است؛ بنابراین برای این build، ادعای call edge رد می‌شود و فقط همان ادعا، چون compiler هر سه فراخوانی را inline کرده و حاصل جمع را به constant 315 تبدیل کرده است. ادعای خروجی با چهار خط و exit status تأیید می‌شود، اما ادعاهای مربوط به argument register، field offset، store و stride مشاهده‌نشده‌اند، چون هیچ stopای نتوانست آن‌ها را آزمایش کند؛ hit countها دلیل این حکم‌اند. اشتباه harness این است: `--auto-continue`؛ چنین breakpointای هیچ stopای گزارش نمی‌کند و stop hook هم اجرا نمی‌شود، بنابراین نسخهٔ اول harness حتی در build بهینه‌نشده‌ای که هر فراخوانی در آن انجام می‌شود، چیزی ثبت نکرد. breakpointهای معمولی، یک stop hook و بودجهٔ ثابتی برابر با `continue` فرمان این مشکل را حل می‌کنند.

## Full answer

### سه حکم، نه چهار تا

اگر یک stop ادعایی را آزمایش کرده و با آن موافق بوده، حکم آن `confirmed` است؛ اگر آن را آزمایش کرده و با آن مخالف بوده، حکم آن `refuted` است؛ و اگر هیچ stopای نتوانسته ادعا را آزمایش کند، حکم آن `not-observed` است، همراه با دلیل. ledger دو مورد اول را به‌عنوان رکوردهای مشاهده‌شده با authority برابر با `controlled-replay` می‌پذیرد و مورد سوم را به‌صورت یک مجهولِ باز نگه می‌دارد. breakpointای که resolve شده، هرگز جای اجرای برنامه را نمی‌گیرد.

### رد ادعا چه می‌گوید و چه نمی‌گوید

ادعا این بود که `main` در این برنامه آن سه تابع را فراخوانی می‌کند. در این build و این اجرا، چنین اتفاقی نمی‌افتد؛ harness هم بررسی کرد که اجرا کامل شده باشد، چون hit count صفر پیش از خروج فقط می‌توانست به این معنی باشد که اجرا هنوز به فراخوانی نرسیده است. ادعا نمی‌گفت که توابع dead code هستند و این اجرا هم چنین چیزی را نشان نمی‌دهد: `nm` هنوز آن‌ها را فهرست می‌کند، چون external هستند و ممکن است object دیگری آن‌ها را فراخوانی کند. همچنین اطلاعات debug مربوط به build بهینه‌شده چهار subprogram و صفر ورودی inlined-subroutine دارد، پس حتی آن هم inline شدن را ثبت نمی‌کند. struct در این build همچنان `balance` را در offset 4 دارد؛ هیچ stopای حافظه را نخواند تا این موضوع را نشان دهد و `not-observed` این تمایز را حفظ می‌کند.

### اجرای بهینه‌نشده برای مقایسه

همین برنامهٔ آزمایش روی build `-O0` یازده stop تولید کرد: hit countهای 1، 3، 1 برای سه نام و 2، 1، 1، 1 برای چهار edge breakpoint که در مقصد و مسیر fall-through دو شاخهٔ شرطی قرار گرفته بودند. watchpoint روی `a->balance` یک بار با مقدار قبلی 250 و مقدار جدید 255 فعال شد؛ یعنی یک بار `by` برابر با 5 نوشته شد. اولین سطر حافظه‌ای که در stop ورودی خوانده شد، واژه‌به‌واژه و بر اساس offsetهای DWARF رمزگشایی شد. هر هشت ادعا در آن اجرا حکم `confirmed` گرفتند.

### دو دام دیگر در transcript

breakpoint آدرسی که بدون نام ماژول تنظیم شده باشد، در تمام اجرا `unresolved` با `hit count = 0` می‌ماند، چون یک عددِ تنها پیش از ساخته‌شدن process، بخشی ندارد که به آن اشاره کند؛ شکلی که آدرس listing را به آدرس load وصل می‌کند، نام ماژول را مشخص می‌کند. همچنین اولین `continue` پس از خروج process، کل فایل فرمان را متوقف می‌کند؛ مگر اینکه `interpreter.stop-command-source-on-error` false باشد. بنابراین `breakpoint list` هرگز اجرا نمی‌شود و transcript هم hit countی برای خواندن ندارد.

## Follow-ups

- **Level 3:** چرا اجرا call edgeها را رد می‌کند، اما توابع را dead code نمی‌داند؟ Expected: ادعا دربارهٔ `main` همین برنامه بود؛ توابع export شده‌اند و ممکن است object دیگری آن‌ها را فراخوانی کند.
- **Level 3:** watchpoint روی `a->balance` در اجرای بهینه‌شده کجا قرار می‌گیرد؟ Expected: هیچ‌جا؛ در stop مربوط به `bump` تنظیم می‌شود که هرگز رخ نمی‌دهد، پس ادعای store مشاهده‌نشده است. یک local که در register نگه‌داری می‌شود هم هرگز watchpoint را فعال نمی‌کند.
- **Level 4:** transcript پیش از `breakpoint list` متوقف می‌شود. چه اتفاقی افتاد و چه چیزی را باید تغییر داد؟ Expected: یک `continue` پس از خروج، فایل فرمان را متوقف کرد؛ تنظیم کنید که interpreter هنگام بروز خطا، sourcing را متوقف نکند تا جدول چاپ شود.
- **Level 4:** چرا transcript را نگه داریم و فقط حکم‌ها را ذخیره نکنیم؟ Expected: حکم‌ها از روی آن استخراج می‌شوند و هر کسی می‌تواند دوباره آن‌ها را استخراج کند؛ header آن هم command line و نسخهٔ debugger را ثبت می‌کند.

## Wrong answers

- "hit count صفر یعنی توابع dead code هستند." یعنی در اجرای این build هیچ fetchای به آن‌ها نرسیده است؛ آن‌ها export شده‌اند و ممکن است فراخواننده‌های دیگری داشته باشند.
- "`nm` آن‌ها را فهرست می‌کند، پس فراخوانی می‌شوند." symbol table توابع exportشده را فهرست می‌کند؛ اطلاعات debug چهار subprogram و هیچ ورودی inlineشده‌ای نشان نمی‌دهد.
- "از auto-continue استفاده کن تا transcript مرتب بماند." breakpoint با auto-continue هیچ stopای گزارش نمی‌کند و hook هم اجرا نمی‌شود؛ transcript مرتب، مدرک خالی است.

## Taught in

[درس تحلیل پویا](/learn/tools-and-protocols/dynamic-analysis-of-your-own-program) هر دو build را اجرا می‌کند و همهٔ ادعاها را ارزیابی می‌کند؛ [درس شواهد](/learn/tools-and-protocols/evidence-confidence-and-unknowns) هم حکم‌ها را به‌عنوان رکوردهای مشاهده‌شده و بقیه را به‌صورت مجهول ذخیره می‌کند.
