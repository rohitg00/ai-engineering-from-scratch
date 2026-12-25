---
id: conformance-score-of-32-percent
title: A conformance score of 32.3 percent
card: scenarios
kind: incident
level: 4
roles: [agentic-ai-engineer, ai-evaluation-reliability-engineer, forward-deployed-ai-engineer]
rounds: [design-review, debugging]
tags: [a2a, conformance, tck, test-defects, binding-equivalence, release-gate]
minutes: 30
lessons: [phases/14-agent-engineering/26-failure-modes-agentic]
manuals: []
practice: []
cheatsheet: [a2a]
related: [scenarios/task-not-found-in-two-bindings]
updated: 2026-11-03
system:
  version: A2A 1.0.1 with the manual's capture kit (the test-runner, code-reviewer and deployer agents)
  model: no model; the agents are deterministic fixtures
  hardware: one machine, localhost, no network
source:
  - manuals/a2a-101/research/tck-run.md
  - manuals/a2a-101/research/tck-summary.txt
  - manuals/a2a-101/sections/7-3-conformance-testing.md
  - manuals/a2a-101/sections/5-5-errors.md
  - manuals/a2a-101/sections/4-6-push-notification-configs.md
---

## Situation

سرور A2A یک تیم برای اولین انتشار آماده است. مرحلهٔ تأیید انتشار، کیت رسمی conformance، یعنی `a2a-tck` در tag `1.0.0.alpha2`، را روی سرور اجرا می‌کند و قبولی می‌خواهد. داشبورد سازگاری کلی را 32.3 percent نشان می‌دهد و مرحلهٔ تأیید قرمز است. مدیر مهندسی با عنوان «رفع 63 بررسی ناموفق JSON-RPC» یک ticket باز می‌کند و از شما برآورد می‌خواهد.

عامل `test-runner` کیت، سروری است که آزمایش می‌شود. کارت آن رابط JSON-RPC و HTTP+JSON، پخش جریانی و اعلان‌های push، و نبود gRPC را اعلام می‌کند. گزارش دو اجرای همان روز روی این سرور را دارید: اجرای اول با TCK منتشرشده و اجرای دوم پس از تغییری دوخطی در کلاینت JSON-RPC خود TCK که بعد از یک اصلاح، دوباره روی سرور اجرا شد. وظیفه‌تان این است که بگویید کدام شکست‌ها متعلق به سرورند، کدام متعلق به کیت آزمون، و مرحلهٔ تأیید باید چه چیزی را نشان دهد.

## Evidence

- [عددهای دو اجرا، از compatibility.json و pytest](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/conformance-score-of-32-percent/evidence/two-runs.txt)
- [دلیل اجرای دوم: TCK درخواست‌های JSON-RPC خود را به کجا فرستاد](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/conformance-score-of-32-percent/evidence/why-run-2.txt)
- [دو قاعدهٔ شمارش TCK که نحوهٔ خواندن اعداد را تغییر می‌دهند](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/conformance-score-of-32-percent/evidence/two-accounting-facts.txt)
- [ده الزام که در یک assertion واقعی شکست می‌خورند، دسته‌بندی‌شده بر اساس نوع](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/conformance-score-of-32-percent/evidence/the-ten-real-failures.txt)
- [الزام‌های push بعد از اصلاح، نتیجه برای هر binding](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/conformance-score-of-32-percent/evidence/push-rows.txt)
- [یک نقصی که اجرا در سرور پیدا کرد و اصلاح آن](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/conformance-score-of-32-percent/evidence/the-kit-defect.txt)
- [مواردی که TCK از مشخصات فاصله می‌گیرد، به‌ترتیب میزان اثر](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/conformance-score-of-32-percent/evidence/departures-in-order.txt)

## Questions

1. کدام علت واحد بیشترِ شکست‌های اجرای اول را توضیح می‌دهد و نقص متعلق به کیست؟
2. بعد از اجرای دوم، چرا بیشتر الزام‌های ناموفق باقی‌مانده هنوز چیزی دربارهٔ سرور نمی‌گویند؟
3. از الزام‌هایی که در یک assertion واقعی شکست می‌خورند، چند مورد متعلق به سرورند و در چه سطحی؟
4. بررسی‌های push در یک binding قبول و در دیگری رد می‌شوند. TCK برای هرکدام چه چیزی ثبت می‌کند و چرا؟
5. نقص واقعی چه بود، کدام قاعده را نقض می‌کند و اصلاح چگونه راستی‌آزمایی شد؟
6. قاعدهٔ انتشار را بنویسید: مرحلهٔ تأیید چه چیزی را می‌خواند و با شکستی که مسئولیتش با کیت آزمون است چه می‌کند؟

## Walkthrough

1. **دو اجرا را بخوانید.** اجرای 1 امتیاز 32.3 percent گرفت: از مجموع 129 الزام، 30 مورد قبول، 63 مورد ناموفق، 11 مورد ردشده و 25 مورد آزمون‌نشده بودند. در انتقال JSON-RPC، از 85 رکورد، 12 مورد قبول، 63 مورد ناموفق و 10 مورد ردشده بودند. اجرای 2 امتیاز 66.7 percent گرفت: 62 مورد قبول، 31 مورد ناموفق، 11 مورد ردشده و 25 مورد آزمون‌نشده؛ در انتقال JSON-RPC هم از 102 رکورد، اعداد به‌ترتیب 66، 29 و 7 بود. هر 72 رکورد gRPC در هر دو اجرا رد شدند، چون کارت رابط gRPC اعلام نمی‌کند. بین دو امتیاز، سرور تغییری نکرد؛ به‌جز اصلاح push که هیچ نتیجه‌ای را تغییر نداد.
2. **بخوانید که چرا اجرای 2 انجام شد.** کلاینت JSON-RPC در TCK درخواست‌ها را به `/` می‌فرستد؛ کلاینت HTTPای که base آن URL رابط است. کتابخانه به base یک slash اضافه می‌کند؛ بنابراین همهٔ درخواست‌ها به URL کارت به‌علاوهٔ یک slash انتهایی فرستاده شدند. سرور JSON-RPC را دقیقاً روی URL اصلی route می‌کند و با «No such path» پاسخ 404 می‌دهد. در اجرای 1، 63 مورد از 85 رکورد JSON-RPC به همین دلیل ناموفق یا رد شدند. سرور مرجع خود TCK رابطش را در ریشهٔ میزبان اعلام می‌کند؛ جایی که دو URL یکی هستند، بنابراین کیت هیچ‌وقت با نقص خودش مواجه نمی‌شود. مشخصات می‌گوید رابط باید URL خود را اعلام کند و هیچ‌جا سرور را ملزم نمی‌کند در URL دارای slash هم پاسخ بدهد. تغییر دوخطی `/` را با base URL جایگزین می‌کند و همهٔ آن رکوردها قبول می‌شوند.
3. **قواعد شمارش را بخوانید.** در tag، یک ردشدن که داخل بدنهٔ آزمون ایجاد شود به‌عنوان شکست ثبت می‌شود. شاخهٔ اصلی TCK این مشکل را برطرف کرد و توضیح داد چرا: ثبت آن به‌عنوان شکست، نتیجه را نادرست نشان می‌داد. در اجرای 2، از 31 الزام ناموفق، 21 مورد از این نوع ردشدن‌ها هستند؛ بیشترشان ناشی از پیش‌نیازی‌اند که عاملی را انتظار دارد که task را در وضعیت input-required نگه دارد؛ کاری که `test-runner` هرگز انجام نمی‌دهد. طبق قاعدهٔ شاخهٔ اصلی، نتیجه 62 مورد قبول، 10 مورد ناموفق، 32 مورد ردشده و 25 مورد آزمون‌نشده است: 86.1 percent در کل و 89.4 percent برای الزام‌های MUST. قاعدهٔ دوم: مدخل هر انتقال، آخرین رکورد نوشته‌شده است؛ بنابراین ممکن است برای یک الزام، در کنار نتیجهٔ ناموفق، قبولی در یک انتقال هم نمایش داده شود.
4. **آن ده مورد را بخوانید.** هیچ‌کدام از دید الزام MUST به‌خاطر سرور شکست نمی‌خورند. هفت مورد به TCK مربوط‌اند: خطای content-typeای که باید رد می‌شد اما به‌عنوان شکست شمرده شده؛ دو بررسی زیررشتهٔ content-type که `application/json` را می‌خواهند، درحالی‌که مشخصات `application/a2a+json` را ترجیح می‌دهد؛ آزمونی که بدنه‌ای غیر از JSON می‌فرستد و انتظار -32005 دارد، درحالی‌که مشخصات -32700 را تعیین می‌کند؛ `task_id` با snake_case هنگام ایجاد push؛ و یک الزام MAY که آزمون آن را assertion می‌کند. دو مورد از داستان نمونهٔ عامل در TCK می‌آیند که خروجی‌های ثابتی را انتظار دارد که این عامل تولید نمی‌کند. دو مورد هم قابلیت‌های SHOULDای هستند که سرور مستند کرده و ندارد: `Cache-Control` و `ETag` روی کارت.
5. **ردیف‌های push را بخوانید.** شش الزام push `http_json=PASS` و `jsonrpc=FAIL` را نشان می‌دهند و نتیجه‌شان FAIL است، چون اگر یک انتقال هم شکست بخورد، الزام ناموفق محسوب می‌شود. بخش JSON-RPC شکست می‌خورد چون TCK `task_id` را می‌فرستد، درحالی‌که قاعدهٔ camelCase در مشخصات `taskId` را تعیین می‌کند. سرور `taskId` را می‌خواند، taskای پیدا نمی‌کند و با -32001 پاسخ می‌دهد. کلاینت HTTP+JSON از camelCase استفاده می‌کند و قبول می‌شود. `PUSH-GET-002` هم به‌همان دلیل نادرست در JSON-RPC قبول شد: سرور برای همهٔ شناسه‌های config پاسخ not found داد، پس آزمون هیچ شناسهٔ واقعی‌ای را بررسی نکرد.
6. **نقص را بخوانید.** پیش از اصلاح، binding مربوط به HTTP+JSON هیچ routeای زیر `tasks/{id}/pushNotificationConfigs` نداشت، درحالی‌که کارت هر دو binding را با push notifications روشن اعلام کرده بود. بخش 5.1 مشخصات می‌گوید همهٔ پروتکل‌های پشتیبانی‌شده باید مجموعهٔ یکسانی از عملیات را ارائه کنند. اجرا، این مورد را به‌عنوان `PUSH-CREATE-001` ثبت کرد که در HTTP+JSON شکست خورد: «404 Method not found» به‌همراه پنج ردشدن وابسته. اصلاح، چهار route مربوط به REST را پشت همان capability guard افزود. تکرار اجرای 2 شش رکورد HTTP+JSON را به قبولی تغییر داد و شمارش pytest را از 113 به 119 رساند؛ همچنین هشت بررسی دستی، create، get، list، شناسهٔ ناموجود، delete، get پس از delete، تکرار delete و task ناشناخته را پوشش دادند.
7. **موارد فاصله‌گرفتن از مشخصات را بخوانید.** هشت مورد، به‌ترتیب میزان اثر: slash انتهایی، پارامترهای snake_case، زیررشتهٔ content-type، خطای موردانتظاری که در یک الزام وجود ندارد، بدنهٔ غیر JSON، assertionهای سخت‌گیرانه در آزمون‌های SHOULD و MAY، ثبت ردشدن به‌عنوان شکست، و کدهای وضعیت نهفتهٔ 409، 415 و 502 که مشخصات به‌ترتیب 400، 400 و 500 را می‌گوید. دو مورد از این هشت مورد در شاخهٔ اصلی TCK اصلاح شده‌اند.

## Resolution

32.3 percent نشان می‌داد TCK چطور URL را می‌ساخت و 66.7 percent نشان می‌داد چطور یک ردشدن را می‌شمرد. در سطح الزام، سرور هیچ MUSTای را نقض نمی‌کند. تنها نقص واقعی آن که اجرای دوم پیدا کرد، routeهای push موجودنبودند در HTTP+JSON؛ اصلاح با شش رکورد و هشت بررسی دستی تأیید شده است. دو قابلیت SHOULD همچنان وجود ندارند و مستند شده‌اند. قاعدهٔ انتشار `compatibility.json` را برای هر الزام می‌خواند، نه درصد را. هر مورد غیرقبول را به یکی از این دسته‌ها نسبت می‌دهد: سرور، TCK، عامل نمونه، پشتیبانی‌نشده بر اساس طراحی یا آزمون‌نشده. فقط وقتی جلوی انتشار را می‌گیرد که یک الزام MUST به‌دلیل خود سرور شکست بخورد؛ نبود قابلیت‌های SHOULD را پیگیری می‌کند و برای هر نقص TCK، همراه با بررسی wire که آن را ثابت می‌کند، گزارشی upstream ثبت می‌کند. همچنین فهرستی از چیزهایی نگه می‌دارد که TCK در این tag نمی‌آزماید؛ ازجمله هم‌ارزی bindingها، امضای کارت‌ها و محدودسازی بر اساس مالک. تیم این موارد را خودش آزمایش می‌کند.

## Wrong turns

- "63 شکست را رفع کنید." 63 رکورد به یک دلیل ناموفق‌اند که در کلاینت آزمون قرار دارد، و هیچ قاعده‌ای سرور را ملزم نمی‌کند در URL دارای slash پاسخ بدهد. یک تغییر دوخطی در TCK همهٔ آن‌ها را رفع می‌کند.
- "پارامترهای JSON-RPC را به snake_case تغییر نام دهید تا بررسی‌های push قبول شوند." مشخصات camelCase را لازم می‌داند و کلاینت HTTP+JSON خود TCK از camelCase استفاده می‌کند و قبول می‌شود. سرور برای راضی‌کردن کیت، مشخصات را نقض می‌کند.
- "application/json بفرستید تا بررسی‌های content-type قبول شوند." مشخصات `application/a2a+json` را ترجیح می‌دهد و پیاده‌سازی‌ها متفاوت‌اند. هنگام خواندن هر دو را بپذیرید و هنگام ارسال، همان قالب ترجیحی مشخصات را به‌کار ببرید.
- "وقتی درصد به یک آستانه رسید، منتشر کنید." درصد فقط PASS و FAIL را می‌شمارد. صرفاً قاعدهٔ ردشدن، بدون هیچ تغییری در سرور، آن را از 66.7 به 86.1 می‌برد؛ پس آستانه درواقع نسخهٔ TCK را می‌سنجد.
- "بررسی‌های push در HTTP+JSON قبول می‌شوند، پس هم‌ارزی bindingها پوشش داده شده است." در این tag، چهار الزام هم‌ارزی آزمون نشده‌اند. نقص را تصادفاً یک آزمون push پیدا کرد؛ شکاف بعدی از دید کیت پنهان خواهد ماند.

## Generalize

امتیاز conformance یک سنجش است و ابزار سنجش هم نقص‌های خودش را دارد. پیش از اقدام بر اساس عدد، نتایج هر الزام را بخوانید، شکست‌های ابزار را از شکست‌های موضوع آزمون جدا کنید، پس از اصلاح ابزار دوباره اجرا کنید و بپرسید ابزار چه چیزهایی را اصلاً نمی‌سنجد. تنها نقص واقعی اینجا در شکاف بین دو binding بود؛ جایی که کیت آزمایش نکرده بود.

## Taught in

[صفحهٔ آزمون conformance در A2A 101](/manual-a2a-101/conformance-testing) این دو اجرا و جدول موارد فاصله از مشخصات را ثبت می‌کند؛ [صفحهٔ خطاها](/manual-a2a-101/errors) و [صفحهٔ اعلان‌های push](/manual-a2a-101/push-notification-configs) قواعد پشت ردیف‌های content-type و push را توضیح می‌دهند؛ و [درس حالت‌های شکست](/learn/agent-engineering/failure-modes-agentic) هشدار می‌دهد که پایشی که فقط برچسب کلی را ثبت می‌کند، شکست‌های مهم را از دست می‌دهد.
