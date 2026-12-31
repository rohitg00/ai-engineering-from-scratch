---
id: auto-fraction-oom-at-concurrency-32
title: A pool at 5 percent, and the server still died
card: scenarios
kind: incident
level: 1
roles: [applied-ai-engineer, inference-engineer, ai-developer-relations-engineer]
rounds: [screen, debugging]
tags: [mem-fraction-static, oom, kv-pool, unified-memory, mlx, startup]
minutes: 15
lessons: []
manuals: [sglang-101#s-mem-fraction-static-and-startup-sizing]
practice: []
cheatsheet: []
related: [scenarios/startup-oom-shared-gpu]
updated: 2026-11-03
system:
  version: SGLang 0.5.22 with the MLX backend
  model: mlx-community/Qwen3-0.6B-4bit
  hardware: a laptop with unified memory, shared with the other programs of a desktop session
source:
  - manuals/sglang-101/capture/out/oom-exploratory.log
  - manuals/sglang-101/capture/out/server-default.log
  - manuals/sglang-101/capture/out/bench-random-c32.txt
  - manuals/sglang-101/sections/3-2-mem-fraction-static-and-startup-sizing.md
---

## Situation

یک developer advocate روی لپ‌تاپش برای کارگاه demo آماده می‌کند. سرور با backend مربوط به MLX، یک مدل quantized کوچک را اجرا می‌کند و فقط با مسیر مدل راه‌اندازی شده؛ هیچ تنظیمی برای حافظه مشخص نشده است. درخواست‌های تکی به‌خوبی کار می‌کنند و چند درخواست هم‌زمان هم مشکلی ندارند. برای نشان‌دادن توانایی‌های لپ‌تاپ، advocate کلاینت benchmark را با 32 درخواست هم‌زمان در حال اجرا راه می‌اندازد.

کل سرور از کار می‌افتد. انتهای لاگ یک خطای Metal با متن `Insufficient Memory` است و دیگر processی در درخت processها باقی نمی‌ماند. خط‌های decode درست پیش از crash نشان می‌دهند 32 درخواست در حال اجرا بوده‌اند و مصرف token برابر 0.05 بوده است. advocate نتیجه می‌گیرد لپ‌تاپ نمی‌تواند به 32 کاربر سرویس بدهد و تصمیم می‌گیرد demo را با چهار کاربر نشان دهد.

## Evidence

- [خط pool در start اول](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/auto-fraction-oom-at-concurrency-32/evidence/run-1-startup.txt)
- [خط‌های pool در start دوم، چند دقیقه بعد](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/auto-fraction-oom-at-concurrency-32/evidence/run-2-startup.txt)
- [benchmark با concurrency برابر 32 و crash](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/auto-fraction-oom-at-concurrency-32/evidence/the-crash.txt)
- [چرا اندازهٔ pool در دو start متفاوت بود](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/auto-fraction-oom-at-concurrency-32/evidence/why-the-two-starts-differ.txt)
- [راهنما crash را چطور تفسیر می‌کند](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/auto-fraction-oom-at-concurrency-32/evidence/how-to-read-the-crash.txt)
- [خط pool سرور kit، با fraction مشخص](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/auto-fraction-oom-at-concurrency-32/evidence/the-kit-start.txt)
- [همان benchmark روی سرور kit](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/auto-fraction-oom-at-concurrency-32/evidence/the-benchmark-that-finished.txt)

## Questions

1. وقتی سرور از کار افتاد pool تقریباً خالی بود. اگر حافظه در pool نبود، کجا بود؟
2. در دو start با همان command، اندازهٔ pool متفاوت بود. چه چیزی تغییر کرده بود؟
3. fraction با چه قاعده‌ای تعیین شد و آن قاعده دربارهٔ ماشین چه فرضی دارد؟
4. کدام flag این مشکل را برطرف می‌کند، capture kit از چه مقداری استفاده کرد و pool بعد از آن چه وضعی داشت؟
5. چه چیزی رفع مشکل را ثابت می‌کند: خط startup یا نتیجهٔ benchmark؟

## Walkthrough

1. **قبل از خطای decode را بخوانید.** سی‌ودو درخواست، 16,095 توکن را در خود داشتند؛ یعنی 5 درصد از استخری با 312,581 توکن. این استخر 33 GB رزرو کرده بود، اما کمتر از 2 GB آن را مصرف می‌کرد. prefill بعدی به حافظهٔ activation خارج از استخر نیاز داشت، اما سیستم‌عامل دیگر چیزی برای اختصاص‌دادن نداشت. یک بافر فرمان ناموفق، scheduler را از کار انداخت؛ فرایند والد SIGQUIT دریافت کرد و کل درخت فرایند را کشت. سرور کمبود KV cache نداشت؛ همه‌چیزِ دیگری کم آورده بود.
2. **دو خط شروع را با هم مقایسه کنید.** در شروع اول، 27.81 GB حافظهٔ سیستمی در دسترس بود و بودجهٔ استخر 24.25 GB، معادل 227,022 توکن، تعیین شد. شروع دوم، چند دقیقه بعد، 38.29 GB حافظهٔ در دسترس دید و بودجهٔ 33.39 GB، معادل 312,581 توکن، تعیین کرد. در SGLang چیزی تغییر نکرده بود. برنامه‌های دیگر لپ‌تاپ هنگام شروع دوم حافظهٔ کمتری مصرف می‌کردند؛ بنابراین snapshot حافظهٔ آزاد بزرگ‌تر بود و استخر هم همراه آن رشد کرد.
3. **قاعده را بخوانید.** هر دو بودجه 87.2 درصد حافظهٔ آزاد هستند، چون نسبت خودکار به 0.872 رسیده است. در این backend، قاعده مقدار کوچک‌ترِ دو عدد را انتخاب می‌کند: نسبتی از working set مربوط به Metal و نسبتی از حافظهٔ سیستمیِ همین لحظه. عدد دوم همان snapshotی است که تغییر کرد. این قاعده فرض می‌کند تا وقتی سرور روشن است، دستگاه در اختیار SGLang قرار دارد. لپ‌تاپی که مرورگر و ویرایشگرش باز است، چنین دستگاهی نیست.
4. **راه‌حل را در دستور شروع کیت بخوانید.** کیت ثبت اجرا `--mem-fraction-static 0.4` را می‌فرستد. در خط شروع، snapshot برابر با 48.49 GB و بودجه برابر با 19.39 GB دیده می‌شود؛ یعنی 0.4 از snapshot، برای استخری با 181,574 توکن. این استخر همچنان بسیار بیشتر از نیاز 32 درخواستِ 640 توکنی ظرفیت دارد؛ پس در این بار کاری، کوچک‌ترکردن استخر هیچ هزینه‌ای نداشت.
5. **با همان بار کاری ثابتش کنید.** در سرور کیت، بنچمارک با هم‌زمانی 32، هر 128 درخواست را در 64.83 ثانیه کامل کرد. خط شروع تقسیم‌بندی حافظه را نشان می‌دهد و نتیجهٔ بنچمارک ثابت می‌کند سرور از باری جان سالم به‌در برد که پیش‌تر از کار انداخته بودش.

## Resolution

محدودیت هیچ‌وقت خود لپ‌تاپ نبود. نسبت خودکار، برای استخری که بار کاری فقط 5 درصدش را مصرف می‌کرد، 87 درصد حافظهٔ آزاد را برداشت و برای activationهای prefill بعدی چیزی باقی نگذاشت. با `--mem-fraction-static 0.4`، استخر به 181,574 توکن کاهش یافت و همان بنچمارک، هر 128 درخواست از 128 درخواست را با هم‌زمانی 32 کامل کرد.

حالا دمو با نسبت تنظیم‌شده شروع می‌شود و فرد مدافع بعد از هر تغییر، دو خط را می‌خواند: `kv_budget` در خط استخر و `max_total_num_tokens` در خط تنظیمات. در این backend، معیار حافظهٔ cache مقدار 0.0 را نشان می‌دهد، چون استخر MLX بیرون از محدودهٔ حسابداری‌ای اختصاص می‌یابد که آن معیار می‌خواند؛ پس عدد قابل‌اتکا همان خط ثبت استخر است.

## Wrong turns

- "لپ‌تاپ نمی‌تواند به 32 کاربر سرویس بدهد." استخر 312,581 توکن داشت و 32 درخواست فقط 5 درصد آن را مصرف کردند. حافظه بیرون از استخر تمام شد؛ نسبتی که انتخاب شده بود، فضای کافی باقی نگذاشت.
- "نسبت را بالا ببرید تا استخر بزرگ‌تر شود." علت، خود استخر بود. 87 درصد حافظهٔ آزاد را گرفت و activationها را بی‌نصیب گذاشت. آن را پایین بیاورید.
- "سرور را دوباره راه‌اندازی کنید؛ شروع دوم حافظهٔ بیشتری داشت." snapshot با تغییر برنامه‌های دیگر دستگاه عوض می‌شود و ممکن است شروع بعدی حافظهٔ کمتری پیدا کند. نسبت را طوری تنظیم کنید که اندازهٔ استخر به snapshot وابسته نباشد.
- "برای اطمینان، نسبت را روی 0.95 بگذارید." نسبت 0.95 فقط 5 درصد را برای activationها باقی می‌گذارد؛ گزارش issue #39675 در راهنما دقیقاً همین شکست را در نخستین prefill ثبت کرده است.

## Generalize

اگر هنگام ازکارافتادن فرایند، استخر تقریباً خالی باشد، حافظه جایی مصرف شده که استخر آن را حساب نمی‌کند. در دستگاهی که کارهای دیگری هم اجرا می‌کند، نسبتی که از snapshot حافظهٔ آزاد محاسبه شده، شرط‌بندی روی رفتار باقیِ دستگاه در تمام مدت اجرای سرور است. سهم حافظه را خودتان تعیین کنید، دو خط شروعی را که نتیجه را نشان می‌دهند بخوانید و اصلاح حافظه را با همان باری ثابت کنید که مشکل را ایجاد کرد، نه صرفاً با شروعی که موفق شد.

## Taught in

صفحهٔ حافظهٔ SGLang 101، crash و راه‌حل را در [crash ثبت‌شدهٔ ما](/manual-sglang-101/mem-fraction-static-and-startup-sizing#s-mem-fraction-static-and-startup-sizing-the-crash-we-recorded) و [موضع ما: در هر دستگاه مشترکی، نسبت را خودتان تعیین کنید](/manual-sglang-101/mem-fraction-static-and-startup-sizing#s-mem-fraction-static-and-startup-sizing-our-position-set-the-fraction-yourself-on-any-shared-machine) ثبت کرده است.
