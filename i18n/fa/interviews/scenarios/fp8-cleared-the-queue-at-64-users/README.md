---
id: fp8-cleared-the-queue-at-64-users
title: FP8 cleared the queue at 64 users
card: scenarios
kind: incident
level: 2
roles: [inference-engineer, ai-evaluation-reliability-engineer]
rounds: [debugging, system-design]
tags: [fp8, kv-pool, queue, capacity, quantization, goodput]
minutes: 20
lessons: [phases/17-infrastructure-and-production/08-inference-metrics-goodput]
manuals: [sglang-101#s-quantization, sglang-101#s-kv-bytes-per-token-and-the-kv-pool, vllm-101#s-fit-a-bigger-model-with-fp8-weights]
practice: []
cheatsheet: [quantization]
related: [scenarios/fp8-kv-scale-silently-one, scenarios/load-knee-and-admission-cap]
updated: 2026-11-03
system:
  version: SGLang 0.5.22
  model: Qwen/Qwen3-8B in BF16, against Qwen/Qwen3-8B-FP8 with an FP8 KV cache
  hardware: one L4 with 24 GB of memory
source:
  - manuals/sglang-101/capture/gpu/out-l4/server-load-c64-scheduler.log
  - manuals/sglang-101/capture/gpu/out-l4/server-load-default.log
  - manuals/sglang-101/capture/gpu/out-l4/server-load-fp8.log
  - manuals/sglang-101/capture/gpu/out-l4/server-fp8.log
  - manuals/sglang-101/capture/gpu/out-l4/gsm8k-fp8-accuracy.txt
  - manuals/sglang-101/sections/4-3-quantization.md
  - manuals/sglang-101/sections/3-1-kv-bytes-per-token-and-the-kv-pool.md
  - manuals/vllm-101/sections/2-5-fit-a-bigger-model-with-fp8-weights.md
---

## Situation

تیمی `Qwen/Qwen3-8B` را با BF16 روی یک L4 برای یک دستیار داخلی ارائه می‌کند. با 64 کاربر هم‌زمان، میانهٔ زمان رسیدن نخستین توکن حدود هجده ثانیه است و GPU استفادهٔ کامل را گزارش می‌دهد. مهندس آن‌کال یک خط decode از لاگ scheduler می‌خواند: 38 درخواست در حال اجرا، استفاده از توکن 0.99 و 26 درخواست در صف انتظار. برنامهٔ اولیهٔ تیم، اضافه‌کردن یک L4 دیگر و قرار دادن یک load balancer جلوی این دو کارت است.

یکی از همکاران پیشنهاد می‌دهد checkpoint این مدل را با FP8 و KV cache از نوع FP8 روی همان کارت اجرا کنند. تیم نگران دقت و تغییر هم‌زمان دو چیز است. لاگ‌های شروع به کار هر دو سرور را از یک sweep، یک خط decode از هرکدام با 64 کاربر، اجرای ارزیابی دقت و جدول راهنما در اختیار دارید.

## Evidence

- [یک خط decode از هر سرور با 64 کاربر](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/fp8-cleared-the-queue-at-64-users/evidence/two-decode-lines-at-64-users.txt)
- [سرور BF16 هنگام شروع به کار: وزن‌ها و pool](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/fp8-cleared-the-queue-at-64-users/evidence/bf16-pool.txt)
- [سرور FP8 هنگام شروع به کار: وزن‌ها و pool](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/fp8-cleared-the-queue-at-64-users/evidence/fp8-pool.txt)
- [شروع FP8: تشخیص checkpoint و هشدار مربوط به scaleها](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/fp8-cleared-the-queue-at-64-users/evidence/the-scale-warning.txt)
- [throughput و زمان رسیدن نخستین توکن از 1 تا 64 کاربر، برای هر دو سرور](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/fp8-cleared-the-queue-at-64-users/evidence/the-sweep-table.txt)
- [آنچه لاگ scheduler دربارهٔ 64 کاربر می‌گوید و نتیجهٔ goodput](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/fp8-cleared-the-queue-at-64-users/evidence/goodput-and-the-cause.txt)
- [دقت GSM8K روی 500 پرسش برای چهار پیکربندی SGLang](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/fp8-cleared-the-queue-at-64-users/evidence/accuracy-check.txt)

## Questions

1. دو خط decode را بخوانید. چرا سرور BF16 به‌جای 64 درخواست، 38 درخواست را اجرا می‌کند و ستون usage چه چیزی به شما می‌گوید؟
2. با توجه به دو فهرست شروع به کار، کدام دو عدد تغییر کردند و کدام‌یک pool را بزرگ‌تر کرد؟
3. لاگ FP8 هشداری دربارهٔ scale factorها چاپ می‌کند. معنی‌اش چیست و پیش از اعتماد به نتیجه چه چیزی را باید بررسی کنید؟
4. جدول نشان می‌دهد FP8 با یک کاربر هم سریع‌تر است. چرا pool نمی‌تواند این ردیف را توضیح دهد؟
5. دو چیز هم‌زمان تغییر کردند. بر پایهٔ این sweep چه ادعایی می‌توانید بکنید و پیش از انتشار چه چیز دیگری را اندازه‌گیری می‌کنید؟
6. راهنما از کدام هدف goodput استفاده کرد و هر سرور با 64 کاربر به چه نتیجه‌ای رسید؟

## Walkthrough

1. **ظرفیت pool را در خط decode بخوانید.** خط BF16 تعداد 23240 توکن را با usage برابر 0.96 در خود جا می‌دهد؛ پس pool تقریباً پر است. هر درخواست در این sweep شامل 512 توکن ورودی و 128 توکن خروجی است و طبق محاسبهٔ راهنما، pool مربوط به BF16 حدود 37 درخواست از این نوع را جا می‌دهد. سرور 38 درخواست را اجرا کرد و 26 درخواست دیگر را در صف نگه داشت؛ انتظار هر درخواستِ در صف به زمان رسیدن نخستین توکن همان درخواست اضافه شد. خط FP8 هر 64 درخواست را با 40635 توکن و usage برابر 0.29 اجرا می‌کند و صف خالی می‌ماند. GPU در هر دو سرور مشغول بود، بنابراین میزان استفاده تفاوت را نشان نمی‌داد؛ pool نشانش داد.
2. **ببینید هنگام شروع به کار چه چیزی تغییر کرد.** دو عدد جابه‌جا شدند. وزن‌ها در BF16، 15.28 GB و در FP8، 8.81 GB فضا گرفتند و حافظهٔ آزادشده به pool اختصاص یافت. نوع دادهٔ cache از bfloat16 به float8_e4m3fn تغییر کرد و بایت‌های لازم برای هر توکن نصف شدند. در مجموع، pool از 24094 توکن به 142369 رسید؛ یعنی طبق راهنما 5.91 برابر شد. تغییر نوع داده به‌تنهایی pool را دو برابر می‌کرد و وزن‌های کوچک‌تر باقیِ افزایش را فراهم کردند. هر دو سرور از یک memory fraction برابر با 0.85 استفاده کردند، پس مقایسه از نظر حافظه منصفانه است.
3. **هشدار را بخوانید.** در شروع FP8، checkpoint شناسایی می‌شود و سپس پیامی چاپ می‌شود که scale factorی ارائه نشده و مقدار پیش‌فرض همهٔ scaleها 1.0 است. checkpoint شامل weight scale است اما KV scale ندارد، پس هر key و value با scale برابر 1.0 ذخیره می‌شود. فایل ارزیابی دقت هم همین را در خط اول می‌گوید. پیش از اعتماد به نتیجه، در weight index دنبال نام tensorهایی بگردید که به `k_scale` یا `v_scale` ختم می‌شوند و در load log بررسی کنید آیا loader از scaleهایی صرف‌نظر کرده است یا نه. سناریوی موتور دیگر نشان می‌دهد وقتی loader، scaleهای موجود را نادیده می‌گیرد، چه اتفاقی می‌افتد.
4. **جدول مربوط به یک کاربر را بخوانید.** FP8 به 24.62 توکن خروجی در ثانیه رسید، در برابر 13.62؛ زمان رسیدن نخستین توکن هم 140.99 ms بود، در برابر 188.24 ms. با یک کاربر، pool اهمیتی ندارد؛ پس این ردیف به وزن‌ها مربوط است. هنگام decode روی L4، برای هر توکن همهٔ وزن‌ها خوانده می‌شوند و وزن‌های FP8 نصف بایت‌ها را دارند؛ طبق راهنما زمان هر توکن 39.65 ms است، در برابر 60.16 ms. با 32 کاربر، زمان نخستین توکن در BF16 از قبل 2,931.30 ms بود، در برابر 201.08 ms؛ و با 64 کاربر به 18,328.23 ms رسید، در برابر 307.02 ms. throughput مربوط به BF16 بین 32 و 64 کاربر از 271.17 به 255.40 توکن در ثانیه افت کرد، چون درخواست‌های بیشتری منتظر ماندند.
5. **goodput را بخوانید.** هدف راهنما، زمان رسیدن نخستین توکن کمتر از 1 s و زمان هر توکن کمتر از 100 ms بود. با 32 و 64 کاربر، BF16 هیچ درخواستی را در محدودهٔ هدف و با نرخ درخواست بر ثانیه سرویس نداد. FP8 با 64 کاربر، 2.88 درخواست در ثانیه را در محدودهٔ هدف سرویس داد. کاربر همین عدد را حس می‌کند و همین عدد باید در پیشنهاد شما بیاید.
6. **بررسی دقت را بخوانید.** روی 500 پرسش اول GSM8K، با 8-shot و greedy، چهار پیکربندی SGLang به‌ترتیب 458، 456، 458 و 460 پاسخ درست دادند و بازهٔ اطمینان هرکدام با بقیه هم‌پوشانی دارد. این اجرا تفاوتی نشان نداد. اما نمی‌تواند احتمال افت چند امتیازی را در این حجم نمونه رد کند و فقط یک مدل و یک benchmark را پوشش می‌دهد.

## Resolution

صف به‌خاطر pool بود. pool مربوط به BF16 با ظرفیت 24094 توکن حدود 37 درخواست از این نوع را جا می‌داد؛ بنابراین 26 نفر از 64 کاربر منتظر ماندند و زمان انتظارشان به زمان رسیدن نخستین توکن اضافه شد. وزن‌های FP8 و KV cache از نوع FP8، pool را روی همان کارت 5.91 برابر بزرگ‌تر کردند. با 64 کاربر، صف خالی بود، میانهٔ زمان رسیدن نخستین توکن 307.02 ms شد و سرور 2.88 درخواست در ثانیه را در محدودهٔ هدف goodput سرویس داد؛ اما BF16 هیچ درخواستی را در محدودهٔ هدف سرویس نداد.

تیم دو پیکربندی FP8 را با سه شرط مکتوب در کنار نتیجه منتشر می‌کند. چون در sweep وزن‌ها و cache با هم تغییر کردند، دستاورد را به هر دو در کنار هم نسبت می‌دهند، نه به هرکدام به‌تنهایی. KV scale در این checkpoint برابر 1.0 بود و بررسی پیشنهادی راهنما برای scaleها در index و load log همراه با مستندات deployment ثبت می‌شود. بررسی دقت روی 500 پرسش، افت را در یک benchmark تا چند امتیاز محدود کرد؛ بنابراین تیم پیش از تغییر، آن را روی promptهای خودشان تکرار می‌کند. L4 دوم تا زمانی که pool مربوط به FP8 پر شود، منتظر می‌ماند.

## Wrong turns

- "یک L4 دیگر بخرید و ترافیک را بین هر دو متعادل کنید." صف به‌خاطر poolی با ظرفیت 24094 توکن بود که حدود 37 درخواست را جا می‌داد. کارت دوم pool را دو برابر می‌کند، اما هزینه را هم دو برابر می‌کند؛ درحالی‌که pool مربوط به FP8 روی یک کارت 5.91 برابر بزرگ‌تر بود.
- "فقط یک چیز را عوض کنید: وزن‌ها را در BF16 نگه دارید و فقط KV cache را به FP8 تغییر دهید." آزمایش منصفانه‌ای است، اما این sweep آن را اجرا نکرد. شواهد راهنما برای FP8 cache به‌تنهایی، گزارش میدانی است و آن cache به فایل scale نیاز دارد.
- "دقت یکسان بود، پس FP8 برای همهٔ مدل‌ها امن است." این بررسی فقط یک مدل، یک benchmark و 500 پرسش را پوشش داد. افت را تا چند امتیاز محدود می‌کند، اما ممکن است مدل دیگری افت بیشتری داشته باشد.
- "FP8 در هر توکن سریع‌تر است، پس برای افزایش سرعت به آن تغییر دهید." توصیهٔ راهنما این است که نوع دادهٔ KV cache را بر اساس حافظه انتخاب کنید، نه سرعت. اینجا صف نشانهٔ مشکل بود و pool علت آن؛ افزایش سرعت با یک کاربر، اثر دومی است.

## Generalize

وقتی درخواست‌ها در صف می‌مانند و GPU مشغول است، پیش از kernelها ظرفیت pool را بررسی کنید. پر بودن pool مسئلهٔ ظرفیت است و ارزان‌ترین راه افزایش ظرفیت روی یک کارت، کم‌کردن بایت به‌ازای هر توکن است: وزن‌های کوچک‌تر برای cache حافظه آزاد می‌کنند و نوع دادهٔ کوچک‌تر برای cache، ظرفیت را دو برابر می‌کند. هزینه‌اش را با بررسی دقت روی تسک خودتان بسنجید و ثبت کنید cache از کدام scale استفاده کرده است.

## Taught in

راهنمای SGLang این پیکربندی دوتایی را روی L4 در [صفحهٔ quantization](/manual-sglang-101/quantization#s-quantization-the-same-test-on-a-24-gb-l4) اجرا می‌کند و ظرفیت pool را در [صفحهٔ بایت‌های KV](/manual-sglang-101/kv-bytes-per-token-and-the-kv-pool) محاسبه می‌کند؛ راهنمای vLLM وزن‌های FP8 را با pool ثابت در [صفحهٔ وزن‌های FP8](/manual-vllm-101/fit-a-bigger-model-with-fp8-weights) اندازه‌گیری می‌کند و [درس معیارهای inference](/learn/infrastructure-and-production/inference-metrics-goodput) تعریف goodput را ارائه می‌دهد که تکلیف تصمیم را روشن می‌کند.
