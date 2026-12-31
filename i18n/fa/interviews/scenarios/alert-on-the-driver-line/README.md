---
id: alert-on-the-driver-line
title: An alert on a driver line that paged nine times
card: scenarios
kind: incident
level: 3
roles: [inference-engineer, ai-evaluation-reliability-engineer]
rounds: [debugging, design-review]
tags: [alerting, kernel-log, unified-memory, health, on-call, sre]
minutes: 25
lessons: [phases/17-infrastructure-and-production/23-sre-for-ai]
manuals: [sglang-101#s-mem-fraction-static-and-startup-sizing, sglang-101#s-ref-incident-index, sglang-101#s-operating-sglang]
practice: []
cheatsheet: [sre-for-ai]
related: [scenarios/health-probes-add-load, scenarios/cold-start-on-gb10]
updated: 2026-11-03
system:
  version: SGLang 0.5.22
  model: Qwen/Qwen3-30B-A3B-Instruct-2507
  hardware: one GB10 with 121.7 GiB of unified memory, shared with other users
source:
  - manuals/sglang-101/capture/gpu/incidents/gb10-driver-no-memory.txt
  - manuals/sglang-101/capture/gpu/out-gb10/server-default.log
  - manuals/sglang-101/sections/3-2-mem-fraction-static-and-startup-sizing.md
  - manuals/sglang-101/sections/r-3-incident-index.md
  - manuals/sglang-101/sections/7-1-operating-sglang.md
---

## Situation

یک تیم پلتفرم، SGLang را روی رایانه‌های رومیزی با حافظهٔ یکپارچه اجرا می‌کند که چند تیم از آن‌ها استفاده می‌کنند. پس از رخداد حافظه‌ای در جای دیگری، قاعدهٔ هشداری به لاگ کرنل اضافه می‌کنند: هر وقت درایور GPU `NV_ERR_NO_MEMORY` را ثبت کرد، برای مسئول آن‌کال هشدار ارسال شود. نخستین بعدازظهر، این قاعده بین 13:52 و 16:46 نه بار هشدار می‌دهد. هر هشدار شامل یک دستهٔ 3 تا 13 خط یکسان در یک دقیقه است و بعد از آن سکوت برقرار می‌شود.

مسئول آن‌کال هیچ شکایتی از کاربر، درخواست ناموفق یا سرور ناسالمی پیدا نمی‌کند. تیم پیشنهاد می‌کند قاعده را نگه دارند و آستانه‌اش را بالاتر ببرند تا فقط دستهٔ طولانی باعث هشدار شود. پیش از هفتهٔ بعدی آن‌کال، با توجه به جدول دسته‌ها، لاگ سرور از یک راه‌اندازی روی همان دستگاه و راهنمای فنی، طراحی هشدار را بازبینی می‌کنید.

## Evidence

- [دسته‌های لاگ کرنل که با قاعدهٔ هشدار مطابقت داشتند، به تفکیک دقیقه](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/alert-on-the-driver-line/evidence/the-alert-feed.txt)
- [راه‌اندازی سرور روی همان دستگاه: probe پیش و پس از خط آماده‌بودن](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/alert-on-the-driver-line/evidence/a-server-that-became-healthy.txt)
- [وزن‌ها و pool مربوط به یک راه‌اندازی روی حافظهٔ یکپارچه](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/alert-on-the-driver-line/evidence/the-startup-memory-moves.txt)
- [آنچه راهنما دربارهٔ خط درایور می‌گوید و چیزی که نتوانسته تطبیق دهد](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/alert-on-the-driver-line/evidence/what-the-manual-could-match.txt)
- [ردیف این خط در فهرست رخدادها](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/alert-on-the-driver-line/evidence/the-incident-index-row.txt)

## Questions

1. جدول burstها را بخوانید. الگوی timestampها و تعدادها چیست و سرور در آن لحظه‌ها چه می‌کند؟
2. لاگ سرور ابتدا 503 و بعد 200 را در مسیر health نشان می‌دهد. on-call به چه سیگنالی نیاز داشت و آیا rule آن را منتقل می‌کرد؟
3. راهنما نتوانسته هر burst را به یک start مشخص وصل کند. چرا و این دربارهٔ شواهدی که نگه می‌دارید چه می‌گوید؟
4. هشدار را طراحی کنید: کدام سیگنال برای فردی page می‌فرستد، کدام سیگنال جنبهٔ تشخیصی دارد و خط درایور کجا قرار می‌گیرد؟
5. کدام runbook این page را به یک بررسی پنج‌دقیقه‌ای تبدیل می‌کند، نه یک تحقیق؟

## Walkthrough

1. **شکل burstها را بخوانید.** در بازه‌ای حدوداً سه‌ساعته در 2026-10-16، طی نه دقیقه خط‌هایی ثبت شده و هر burst درون یک دقیقهٔ واحد جا می‌گیرد. راهنما تاریخشان را مشخص می‌کند: همان روزی بود که تست اولیه و شروع‌های sweep روی آن ماشین انجام شدند. شروع سرور با حافظهٔ یکپارچه، burstی از تخصیص حافظه ایجاد می‌کند. در فهرست startup، وزن‌ها روی 57.75 GB تثبیت می‌شوند و سه ثانیه بعد، pool برای keyها 10.40 GB و برای valueها 10.40 GB می‌گیرد. موضع راهنما این است که همهٔ برنامه‌های دیگر روی ماشین، آن حافظه را از دسترس خارج‌شده می‌بینند. خط درایور چیزی است که ماشین هنگام start چاپ می‌کند و rule روی startها page می‌فرستاد.
2. **سیگنالی را بخوانید که اهمیت دارد.** در لاگ سرور، نخستین health probe در 14:19:12 مقدار 503 برمی‌گرداند، چون سرور هنوز در حال start شدن است. دو ثانیه بعد، خط ready چاپ می‌شود و probe در 14:19:15 مقدار 200 برمی‌گرداند. این تغییر به پرسش on-call پاسخ می‌دهد: آیا سرور بالا آمد و درخواست‌ها را پاسخ داد؟ خط درایور چیزی دربارهٔ این موضوع نمی‌گوید. این خط با هر تخصیص حافظه‌ای ثبت می‌شود، چه start موفق شود و چه شکست بخورد؛ پس هیچ اطلاعاتی دربارهٔ سلامت سرور منتقل نمی‌کند.
3. **چیزی را بخوانید که نتوانسته تطبیق دهد.** راهنما می‌گوید لاگ‌های سرور مربوط به آن روز نگه‌داری نشده‌اند؛ بنابراین هیچ burstی را نمی‌توان به یک start مشخص وصل کرد. همچنین می‌گوید در captureهای بعدی، همهٔ سرورها سالم شدند و benchmarkهایشان را کامل کردند. فهرست رخدادها همین وضعیت و همین rule را ثبت می‌کند: بر اساس سلامت هشدار بدهید، نه بر اساس این خط. نکتهٔ مربوط به شواهد در دل همین جمله است: خطی از kernel بدون لاگ سرور در همان دقیقه، سرنخی است که مظنونی ندارد. هر دو لاگ را همراه timestampها نگه دارید؛ وگرنه نمی‌توانید بگویید کدام process باعث کدام خط شده است.
4. **هشدار را طراحی کنید.** اگر سرور در مهلت تعیین‌شده برای start به خط ready نرسد، یا پس از آماده‌شدن دیگر به readiness probe پاسخ ندهد، page بفرستید. اگر queue بیشتر از مدتی که کاربران می‌پذیرند رشد کند، page بفرستید. خط درایور را به counterی روی dashboard تبدیل کنید؛ آن را به‌عنوان اطلاعات زمینه‌ای کنار page بیاورید، اما هرگز به‌تنهایی مبنای page قرار ندهید. راهنما برای چنین ماشینی که منابعش را به‌اشتراک می‌گذارد، دو سنجهٔ دیگر هم اضافه می‌کند: سرور را در containerی با memory limit اجرا کنید و هنگام startup، حافظهٔ آزاد ماشین را هر ثانیه log کنید تا burst بعدی همراه با عددی باشد که آن را توضیح می‌دهد.
5. **Runbook را بنویسید.** درس SRE این ساختار را پیشنهاد می‌دهد: نشانه، فرضیه، راستی‌آزمایی، اقدام. نشانه: burstی از خط درایور. فرضیه: سروری در همان دقیقه pool خود را تخصیص داده است. راستی‌آزمایی: در لاگ سرور، startی را در همان دقیقه پیدا کنید و تغییر وضعیت سلامت را پس از خط ready بخوانید. اقدام: اگر سرور سالم شده، کاری لازم نیست؛ اگر start شکست خورده، بخش startup راهنما مسیر را مشخص می‌کند. با نگه‌داشتن لاگ‌ها، این بررسی پنج دقیقه طول می‌کشد.

## Resolution

این rule تخصیص حافظه را می‌سنجید، نه شکست را. در یک بعدازظهر، با هر start سرور سالم page می‌فرستاد؛ نه بار، و بدون اینکه چیزی برای اقدام در اختیار on-call بگذارد. این rule دیگر برای page فرستادن استفاده نمی‌شود، اما به‌عنوان counter تشخیصی حفظ می‌شود. pageهای جایگزین بر اساس تغییر وضعیت سلامت هستند: startی که در مهلت تعیین‌شده به خط ready نمی‌رسد و سرور آماده‌ای که probe آن شکست می‌خورد. در روزهایی که لاگ سرور موجود است، همهٔ startهای آن ماشین به خط ready رسیده‌اند؛ بنابراین rule سلامت صفر بار page می‌فرستد، درحالی‌که rule درایور با هر start page می‌فرستاد.

همراه با آن، شواهد را هم به دو شکل تغییر می‌دهند. لاگ kernel و لاگ سرور هر ماشین کنار هم نگه داشته می‌شوند تا بتوان burst بعدی را به یک process وصل کرد. هنگام startup، حافظهٔ آزاد ماشین هر ثانیه log می‌شود تا تخصیصی که خط درایور گزارش می‌کند، کنار اندازهٔ poolی قرار بگیرد که سرور چاپ می‌کند. پیشنهاد تعیین threshold کنار گذاشته می‌شود، چون threshold بالاتر، ruleی را بی‌صدا می‌کند که از اول هم سیگنال مناسبی نبوده است.

## Wrong turns

- "threshold را بالا ببرید تا فقط burst طولانی page بفرستد." burstها 3 تا 13 خط داشتند. thresholdی بالاتر از آن‌ها، در روزی مثل این rule را بی‌صدا می‌کند و در روزی بدتر هم باز چیزی دربارهٔ پاسخ‌گویی سرور نمی‌گوید.
- "کسر حافظه را آن‌قدر پایین بیاورید تا درایور دیگر شکایتی نکند." هیچ‌کس burstی را به startی وصل نکرده است؛ پس معلوم نیست کوچک‌تر کردن pool خط را حذف می‌کند یا نه، و pool کوچک‌تر در هر باری برای کاربران هزینه دارد. کسر را با توجه به نیاز ماشین مشترک، آگاهانه تنظیم کنید.
- "page را نگه دارید؛ خطای درایور همیشه جدی است." در captureهای بعدی، همهٔ سرورها سالم شدند. pageای که اقدامی در پی ندارد، به on-call یاد می‌دهد pageها را نادیده بگیرد.
- "خط را از pipeline لاگ حذف کنید." آن را در کنار سیگنال سلامت، به‌عنوان موردی تشخیصی نگه دارید. این خط زمان یک تخصیص حافظه را مشخص می‌کند و اگر لاگ‌های سرور حفظ شوند، process مربوط را هم معلوم می‌کند.

## Generalize

بر اساس نشانه‌ای هشدار بدهید که کاربر متوجهش می‌شود و خط‌های مربوط به سازوکار را برای تشخیص نگه دارید. خطی که هنگام کار عادی ثبت می‌شود، با هر موفقیت برایتان page می‌فرستد. پیش از اینکه یک rule برای کسی page بفرستد، آن را با یک روزی که می‌دانید همه‌چیز درست کار می‌کرد بازپخش کنید و لاگ‌هایی را نگه دارید که کمک می‌کنند هر بار فعال‌شدن rule را به علتی وصل کنید.

## Taught in

راهنمای SGLang burstها را ثبت می‌کند و rule را در [بخش shared pool از صفحهٔ حافظه](/manual-sglang-101/mem-fraction-static-and-startup-sizing#s-mem-fraction-static-and-startup-sizing-a-pool-that-other-programs-see) تعیین می‌کند، وضعیت را در [فهرست رخدادها](/manual-sglang-101/ref-incident-index) می‌آورد، endpointهای سلامت را در [صفحهٔ عملیات](/manual-sglang-101/operating-sglang) معرفی می‌کند و [درس SRE برای AI](/learn/infrastructure-and-production/sre-for-ai#runbooks-as-code) ساختار runbook را توضیح می‌دهد.
