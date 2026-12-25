---
id: an-empty-list-is-not-none
title: An empty list that an agent read as none
card: scenarios
kind: incident
level: 3
roles: [agentic-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [debugging, design-review]
tags: [evidence, coverage, unknowns, reverse-engineering, agents]
minutes: 25
lessons: [phases/14-agent-engineering/26-failure-modes-agentic]
manuals: []
practice: []
cheatsheet: []
related: [scenarios/plausible-is-not-equal, scenarios/exit-zero-was-not-a-pass]
updated: 2026-11-03
system:
  version: rea 6.7.0 at 27dc42d with the Ghidra provider
  model: no model; the fixtures are the ledger binaries built at -O1 and -O2
  hardware: one aarch64 Mac
source:
  - manuals/reverse-engineering-101/capture/out/10-mcp-09-analyze-function-percent-change-O1.json
  - manuals/reverse-engineering-101/capture/out/11-inspect-evidence-bundle-O1.json
  - manuals/reverse-engineering-101/sections/5-2-residual-unknowns-and-coverage.md
  - manuals/reverse-engineering-101/sections/4-6-analyze-function-and-pseudocode.md
---

## Situation

یک ایجنت کدنویسی با استفاده از سرور MCP به نام rea، و با Ghidra provider در پشت آن، فایل اجرایی arm64 با شناسهٔ `ledger-arm64-O1` را بررسی می‌کند. وظیفه‌اش بازبینی امنیتی عمل تقسیم در `_percent_change` است. ایجنت یک بار `analyze_function` را فراخوانی می‌کند و در گزارشش می‌نویسد: «این تابع leaf است. چیزی را فراخوانی نمی‌کند؛ پس تقسیم نمی‌تواند به callback یا handler برسد.» بازبین می‌پرسد این جمله بر چه اساسی است. ایجنت به یک خط از dossier، یعنی آرایهٔ `callees`، اشاره می‌کند که خالی است.

بازبین آن خط را مدرک نمی‌پذیرد و از شما می‌خواهد توضیح دهید dossier چه چیزی را ثابت می‌کند و چه چیزی را ثابت نمی‌کند. dossier، ردیف همان رکورد در خلاصهٔ bundle و صفحه‌های راهنما را دارید که هر دو را شرح می‌دهند. گزارش تا یک ساعت دیگر باید تحویل داده شود و بقیهٔ بازبینی به جملهٔ مربوط به leaf بودن تابع تکیه دارد.

## Evidence

- [آرایهٔ callees در dossier](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/an-empty-list-is-not-none/evidence/the-callees-line.txt)
- [آرایهٔ unresolved_calls در همان dossier](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/an-empty-list-is-not-none/evidence/unresolved-calls.txt)
- [بلوک relationship_coverage رکورد](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/an-empty-list-is-not-none/evidence/the-coverage-block.txt)
- [ده محدودیت رکورد](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/an-empty-list-is-not-none/evidence/the-limitations.txt)
- [شمارنده‌های value_flow همان رکورد در خلاصهٔ bundle](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/an-empty-list-is-not-none/evidence/value-flow-counts.txt)
- [ابتدای خلاصهٔ bundle](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/an-empty-list-is-not-none/evidence/bundle-summary-head.txt)
- [facet مربوط به assembly در همان dossier](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/an-empty-list-is-not-none/evidence/the-assembly-facet.txt)

## Questions

1. آرایهٔ callees خالی است. دو وضعیت متفاوت در دنیای واقعی را نام ببرید که هر دو همین خط را ایجاد می‌کنند.
2. کدام فیلد رکورد نشان می‌دهد مجموعهٔ callees تا چه حد کامل است و مقدارش چه چیزی را پوشش می‌دهد؟
3. فهرست limitations طولانی است. کدام مورد آرایهٔ callees را مقید می‌کند و چه تغییری در جملهٔ گزارش ایجاد می‌کند؟
4. خلاصهٔ bundle برای value flow شمارنده‌هایی گزارش می‌کند. چرا rea مقدار صفر را تأیید می‌کند، اما خالی‌بودن آرایه در dossier را نه؟
5. کدام مدرک در همان رکورد مشخص می‌کند که تابع فراخوانی انجام می‌دهد یا نه؟ جمله‌ای را بنویسید که گزارش باید به‌جایش بیاورد.
6. اگر هیچ facetی پاسخ را روشن نمی‌کرد، چه چیزی را ثبت می‌کردید و چه چیزی آن را قطعی می‌کرد؟

## Walkthrough

1. **آرایه را از ادعا جدا کنید.** خالی‌بودن آرایهٔ `callees` می‌گوید provider هیچ ارجاع فراخوانیِ resolveشده‌ای برنگردانده است؛ نمی‌گوید هیچ فراخوانی‌ای وجود ندارد. دو وضعیتی که به یک نتیجه می‌رسند این‌ها هستند: تابعی که هیچ فراخوانی‌ای ندارد و تابعی که Ghidra نتوانسته فراخوانی‌هایش را به مقصدی وصل کند. ایجنت بدون بررسی بیشتر، یکی از این دو وضعیت را انتخاب کرد.
2. **فهرست خالی دوم را بخوانید.** `unresolved_calls` هم خالی است. این یک حالت را کنار می‌زند: Ghidra هیچ call siteای با مقصد ناشناخته ندیده است. اما جریان‌های محاسبه‌شده یا غیرمستقیمی را که اصلاً به ارجاع تبدیل نشده‌اند، کنار نمی‌زند.
3. **بلوک coverage را بخوانید.** مقدار `relationship_coverage.status` برابر `complete` است و پیام تشخیصی‌اش می‌گوید فقط ارجاع‌های فراخوانیِ resolveشدهٔ Ghidra برگردانده می‌شوند و فراخوانی‌های محاسبه‌شده یا غیرمستقیمِ resolveنشده همچنان نامشخص‌اند. کامل‌بودن یعنی rea کل مجموعهٔ resolveشده را بدون محدودیت خواندن برگردانده است. این گزاره دربارهٔ خواندن provider است، نه دربارهٔ برنامه هنگام اجرا.
4. **محدودیت مرتبط را پیدا کنید.** رشتهٔ هفتم از میان ده رشته می‌گوید فرادادهٔ ارجاع‌های resolveشده، یال‌هایی را مشخص می‌کند که Ghidra پیدا کرده است و جریان‌های حل‌نشده‌ای که مقصد ندارند همچنان نامشخص می‌مانند. خود رکورد می‌گوید آرایه‌های خالی‌اش را چطور باید تفسیر کرد. قاعدهٔ راهنما هم همین است: نبود coverage یعنی نامشخص، نه غایب.
5. **با شمارنده‌ای مقایسه کنید که همراهش گزاره‌ای آمده است.** خلاصهٔ bundle شیء `value_flow` همان رکورد را نشان می‌دهد: `truncated` برابر false است و تعداد operationها، inputها و edgeهای حذف‌شده همگی 0 هستند. این صفرها همراه با پرچمی آمده‌اند که می‌گوید چیزی بریده نشده است. آرایهٔ `callees` چنین پرچمی ندارد. صفر همراه با گزاره‌ای دربارهٔ truncation یک شمارش است؛ فهرست خالی بدون چنین گزاره‌ای فقط می‌گوید چیزی دیده نشده است.
6. **شمارنده‌های unknown را بخوانید.** ابتدای خلاصه می‌گوید `unknown_revisions` برابر 0 است. این عدد یعنی هنگام export شدن bundle هیچ unknownی ثبت نشده بود؛ نه اینکه در بررسی هیچ پرسش بازی وجود ندارد.
7. **از facet مشاهده‌شده استفاده کنید.** facet مربوط به assembly شش دستور دارد: مقایسه و پرش در صورت صفر، تفریق، جابه‌جایی مقدار ثابت، ضرب، تقسیم علامت‌دار و بازگشت. هیچ‌کدام از آن‌ها کنترل را به تابع دیگری منتقل نمی‌کنند. assembly همان متن Listingی است که Ghidra مشاهده کرده و مدرکی است که ادعای leaf بودن تابع به آن نیاز دارد. آرایهٔ callees خط مناسبی برای استناد به یک جملهٔ درست نبود.

## Resolution

ادعای گزارش درست بود، اما مدرکی که پشتوانه‌اش بود اشتباه بود. جملهٔ اصلاح‌شده این است: «assembly مربوط به `_percent_change` شش دستور و هیچ دستور فراخوانی‌ای ندارد؛ dossier گزارش می‌کند که با coverage کامل در ارجاع‌های resolveشده، هیچ calleeای resolve نشده است و رکورد می‌گوید جریان‌های حل‌نشدهٔ بدون مقصد همچنان نامشخص‌اند.» گزارش به facet مربوط به assembly، بلوک coverage و limitation استناد می‌کند و آرایهٔ `callees` را فقط به‌عنوان مشاهده‌ای فرعی نقل می‌کند.

تیم روش نوشتن ایجنت را هم تغییر می‌دهد. حالا در دستورالعمل‌هایش قاعده‌ای آمده است که فهرست خالی را همراه با وضعیت coverage به‌صورت «موردی مشاهده نشد» گزارش کند، نه «هیچ موردی وجود ندارد». اگر هیچ facet مشاهده‌شده‌ای پاسخ پرسشی را روشن نکند، ایجنت `record_unknown` را همراه با پرسش، مرجعی که می‌تواند موضوع را قطعی کند و probe پیشنهادی ثبت می‌کند. برای پرسش دربارهٔ فراخوانی، این یعنی مرجع `shipped-artifact` و سطح اطمینان `observed`؛ این همان unknownهایی است که `compare_functions` از ابتدا می‌خواهد ثبت شوند.

## Wrong turns

- "آرایهٔ callees خالی است و coverage کامل است؛ پس قطعاً هیچ فراخوانی‌ای در تابع انجام نمی‌شود." coverage کامل، ارجاع‌های resolveشده‌ای را پوشش می‌دهد که Ghidra برگردانده است. limitation خود رکورد می‌گوید جریان‌های حل‌نشدهٔ بدون مقصد همچنان نامشخص می‌مانند.
- "یک unknown باقی‌مانده ثبت کنید و گزارش را با پرسش باز تحویل دهید." در همان رکورد facet مشاهده‌شده‌ای وجود دارد که به پرسش پاسخ می‌دهد. پیش از ثبت unknown، همهٔ facetها را بخوانید.
- "خلاصهٔ bundle می‌گوید تعداد unknownها صفر است؛ پس هیچ پرسشی بازی وجود ندارد." این شمارنده unknownهایی را گزارش می‌کند که ثبت شده‌اند. نمی‌تواند پرسش‌هایی را بشمارد که هیچ‌کس ننوشته است.
- "به pseudocode اعتماد کنید؛ آن هم هیچ فراخوانی تابعی نشان نمی‌دهد." pseudocode حاصل decompiler و دارای typeهای کم‌اطمینان است؛ راهنمای همین تابع هم همین را نشان می‌دهد. به دستورها استناد کنید، نه به تفسیر آن‌ها.

## Generalize

فهرستی که ابزار برمی‌گرداند، ادعایی دربارهٔ چیزی است که ابزار دیده، نه چیزی که وجود دارد. پیش از اینکه فهرست خالی را به «هیچ موردی نیست» تعبیر کنید، فیلدی را پیدا کنید که coverage آن فهرست را مشخص می‌کند و limitation مرتبط را بخوانید؛ شمارشی را که همراه با flag مربوط به truncation است، به آرایه‌ای که هیچ توضیحی همراهش نیست ترجیح دهید. وقتی یک facet تفسیر محسوب می‌شود، facetی را پیدا کنید که مشاهدهٔ همان چیز است و به آن استناد کنید. اگر هیچ مشاهده‌ای پاسخ را قطعی نمی‌کند، پرسش و شواهدی را که می‌توانند آن را حل کنند ثبت کنید.

## Taught in

[صفحهٔ coverage در Reverse Engineering 101](/manual-reverse-engineering-101/residual-unknowns-and-coverage#s-residual-unknowns-and-coverage-what-an-empty-list-proves) همین خط‌ها را بررسی می‌کند؛ [صفحهٔ dossier](/manual-reverse-engineering-101/analyze-function-and-pseudocode) شانزده facet را فهرست می‌کند و شش دستور را نشان می‌دهد؛ [درس failure modeها](/learn/agent-engineering/failure-modes-agentic) ادعایی را که از شواهدش فراتر می‌رود توهم ایجنت می‌نامد؛ و [درس 35](/learn/tools-and-protocols/evidence-confidence-and-unknowns) دفتر ثبت unknownها را در Python پیاده می‌کند.
