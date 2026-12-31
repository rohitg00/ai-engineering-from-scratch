---
id: fp8-kv-scale-silently-one
title: FP8 KV scales silently at 1.0
card: scenarios
kind: incident
level: 3
roles: [inference-engineer, ai-evaluation-reliability-engineer]
rounds: [debugging, ml-depth]
tags: [fp8, kv-cache, quantization, attention-backend, accuracy, scales]
minutes: 20
lessons: []
manuals: [vllm-101#s-fit-more-users-with-an-fp8-kv-cache, vllm-101#s-change-the-attention-backend-only-for-a-reason, vllm-101#s-ref-incident-index, sglang-101#s-quantization]
practice: []
cheatsheet: [quantization]
related: []
updated: 2026-11-03
system:
  version: vLLM 0.31.0
  model: Qwen/Qwen3-8B
  hardware: one L4 with 24 GB of memory
source:
  - manuals/vllm-101/capture/gpu/incidents/l4-vllm-kv-fp8-flashinfer-attention-jit.txt
  - manuals/vllm-101/capture/gpu/out-l4/gsm8k-fp8-accuracy.txt
  - manuals/vllm-101/sections/2-4-fit-more-users-with-an-fp8-kv-cache.md
  - manuals/vllm-101/sections/r-3-incident-index.md
---

## Situation

تیمی `Qwen/Qwen3-8B` را روی یک L4 ارائه می‌کند. درخواست‌ها به‌دلیل پرشدن KV pool در صف می‌مانند؛ پس `--kv-cache-dtype fp8` را اضافه می‌کنند تا هر مقدار cache‌شده به‌جای دو بایت، با یک بایت ذخیره شود. نخستین اجرا با خطای compiler از یک kernel library شکست می‌خورد. همکاری یک backend flag اضافه می‌کند، سرور بالا می‌آید و یک benchmark سریع نشان می‌دهد زمان هر توکن کمی کمتر از قبل است.

پیش از انتشار، تیم GSM8K را روی 500 پرسش اول در BF16 و FP8 اجرا می‌کند و می‌بیند دقت در محدودهٔ error barها یکسان است. آن‌ها منتشر می‌کنند. در بازبینی، یک مهندس ارشد فقط یک پرسش می‌پرسد: «cache از کدام scale استفاده کرد؟» کسی نمی‌داند. مدل محیط production این مدل نیست؛ خانوادهٔ جدیدتری است که checkpoint آن scaleهای کالیبره‌شده دارد.

## Evidence

- [نخستین اجرای KV cache از نوع FP8 روی L4](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/fp8-kv-scale-silently-one/evidence/first-start-fails.txt)
- [KV cache از نوع FP8 با backend مربوط به Triton در مقایسه با پیش‌فرض BF16، با pool ثابت](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/fp8-kv-scale-silently-one/evidence/speed-at-a-fixed-pool.txt)
- [دقت GSM8K برای چهار پیکربندی در هر دو engine](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/fp8-kv-scale-silently-one/evidence/accuracy-check.txt)
- [سه ردیف از فهرست رخدادها در نسخهٔ 0.31.0](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/fp8-kv-scale-silently-one/evidence/known-loader-bugs.txt)
- [بررسی راهنما برای scaleها در checkpoint و startup log](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/fp8-kv-scale-silently-one/evidence/the-check.txt)

## Questions

1. با تغییر نوع دادهٔ KV، سرور backend متفاوتی برای attention انتخاب کرد. چرا نوع داده backend را تعیین می‌کند و چرا آن backend روی این host شکست خورد؟
2. در جدول سرعت، بین اجرای BF16 و FP8 دو چیز تغییر کرد. از آن چه نتیجه‌ای می‌توانید بگیرید، در کدام تعداد کاربر، و چه چیزی را نمی‌توانید ادعا کنید؟
3. KV scale چیست، scale برابر 1.0 با مقدار FP8 چه می‌کند و برای کدام checkpointها تنها گزینه همین 1.0 است؟
4. همهٔ بازه‌های جدول دقت با هم هم‌پوشانی دارند. این چه چیزی را ثابت می‌کند و 500 پرسش چه چیزی را نمی‌تواند رد کند؟
5. checkpoint محیط production، scaleهای کالیبره‌شده دارد. سه بررسی را به‌ترتیب بگویید که ثابت می‌کنند سرور در حال اجرا از آن‌ها استفاده می‌کند.

## Walkthrough

از اجرای ناموفق شروع کنید. خط دوم انتخاب backend را نشان می‌دهد: `FLASHINFER` از میان دو گزینهٔ `FLASHINFER` و `TRITON_ATTN`. FlashAttention در آن فهرست نیست. روی L4، ‏vLLM ابتدا FlashAttention را امتحان می‌کند؛ اما در نسخهٔ 0.31.0، ‏FlashAttention فقط روی GPUهای دیتاسنتری Hopper و Blackwell می‌تواند KV cache از نوع FP8 را بخواند و L4 یک GPU از نسل Ada با SM 8.9 است. بنابراین vLLM به backend بعدی در فهرستش رفت. FlashInfer در نخستین اجرا kernelهایش را می‌سازد و خط چهارم نشان می‌دهد ساخت آن‌ها شکست خورد، چون CUDA compiler و CUDA headerها از نسخه‌های متفاوتی بودند. راه‌حل `--attention-backend TRITON_ATTN` است که KV cache از نوع FP8 را بدون آن build می‌خواند، به‌علاوهٔ `VLLM_USE_FLASHINFER_SAMPLER=0`، چون ساخت sampler هم به همین شکل شکست می‌خورد.

در جدول سرعت، pool در هر دو اجرا روی 24,096 توکن ثابت است؛ پس بزرگ‌ترشدن pool را اصلاً نشان نمی‌دهد و فقط تغییر سرعت را نشان می‌دهد. با یک کاربر، FP8 در هر توکن 2.3 percent سریع‌تر بود: 101.8 در برابر 104.1 ms، با clock یکسانِ 210 MHz و بازه‌های seed بدون هم‌پوشانی. با 32 کاربر، بازه‌های seed هم‌پوشانی داشتند و clock اجرای FP8 بالاتر بود: 480 در برابر 450 MHz؛ بنابراین نمی‌توان آنجا ادعایی کرد. دو چیز هم‌زمان تغییر کردند، نوع دادهٔ KV و backend؛ پس حتی افزایش سرعت با یک کاربر را هم نمی‌توان فقط به نوع داده نسبت داد.

جدول دقت با جمله‌ای شروع می‌شود که به پرسش مهندس ارشد پاسخ می‌دهد. هیچ‌یک از checkpointها KV scale ندارد؛ بنابراین اجراهای KV از نوع FP8 با scale برابر 1.0 انجام شدند. مقدار FP8 بیت‌های کمی دارد و scale، بازهٔ keyها و valueهای واقعی را به آن بازه نگاشت می‌کند. بدون scale کالیبره‌شده، سرور مقدارها را همان‌طور که هستند ذخیره می‌کند. برای این مدل، نتیجه 454 پاسخ درست از 500 بود، در برابر 459 در BF16؛ یعنی 90.8 percent در برابر 91.8، با بازه‌های 87.9 تا 93.0 و 89.1 تا 93.9. هر بازه‌ای با همهٔ بازه‌های دیگر هم‌پوشانی دارد. یعنی اجرا تفاوتی نشان نداد؛ نه اینکه تفاوتی وجود ندارد. با 500 پرسش، آزمون نمی‌تواند افت چندامتیازی را رد کند و فقط یک مدل و یک benchmark را پوشش می‌دهد.

فهرست رخدادها نکته‌ای را اضافه می‌کند که این پرسش را مهم می‌کند. Issue 54623 گزارش می‌دهد که خانوادهٔ مدل Qwen3.5 هیچ‌وقت KV scaleهای checkpoint خود را بارگذاری نمی‌کند؛ بنابراین KV cache از نوع FP8 حتی وقتی checkpoint scaleهای کالیبره‌شده دارد با scale برابر 1.0 اجرا می‌شود. Issue 60333 همین مشکل را برای یک MTP draft loader گزارش می‌دهد. هر دو در نسخهٔ 0.31.0 باز هستند. بنابراین داشتن scale در checkpoint ثابت نمی‌کند که سرور از آن استفاده می‌کند.

فهرست آخر بررسی را مشخص می‌کند. در نمایهٔ وزن، دنبال نام تانسورهایی بگردید که به `k_scale` یا `v_scale` ختم می‌شوند. اگر چیزی نمایش داده نشد، یعنی checkpoint اسکیل ندارد. بعد، در لاگ راه‌اندازی دنبال هشدار `Using KV cache scaling factor 1.0` بگردید. اگر checkpoint اسکیل دارد و هشدار همچنان دیده می‌شود، loader آن‌ها را کنار گذاشته است. در آخر، پرامپت‌های خودتان را با FP8 و بدون آن اجرا کنید و پاسخ‌ها را مقایسه کنید.

## Resolution

این رخداد به پرسشی بی‌پاسخ مربوط است، نه به کرش. برای `Qwen/Qwen3-8B`، اسکیل 1.0 تنها گزینه بود و بررسی دقت روی 500 پرسش نتوانست تفاوت دو پیکربندی را تشخیص دهد. برای مدل production، تیم پیش از rollout باید سه مورد را ثابت می‌کرد: checkpoint شامل تانسورهای `k_scale` و `v_scale` است؛ لاگ راه‌اندازی هشدار اسکیل 1.0 را چاپ نمی‌کند؛ و نمونه‌ای از پرامپت‌های خودشان با FP8 و بدون آن پاسخ‌های یکسانی می‌دهد.

همچنین باید بعد از هر تغییری در نوع دادهٔ KV، خط backend را می‌خواندند. در این L4، تغییر باعث شد سرور از FlashAttention به Triton جابه‌جا شود و جدول سرعت، اثر این جابه‌جایی را هم به‌اندازهٔ اثر نوع داده اندازه می‌گرفت. کنار نتیجه، backend، اسکیل و بازهٔ دقت را یادداشت کنید و آزمون دقت را روی وظیفهٔ خودتان انجام دهید؛ چون مدلی با چیدمان attention متفاوت ممکن است افت بیشتری داشته باشد.

## Wrong turns

- "دقت یکسان بود، پس FP8 برای همهٔ مدل‌ها امن است." این بررسی یک مدل بدون اسکیل، یک benchmark و 500 پرسش را پوشش می‌داد. نمی‌توانست افت چندامتیازی را رد کند و یک مدل دیگر ممکن است افت بیشتری داشته باشد.
- "checkpoint اسکیل دارد، پس سرور از آن‌ها استفاده می‌کند." در نسخهٔ 0.31.0، دو issue باز، loaderهایی را گزارش می‌کنند که اسکیل‌ها را کنار می‌گذارند و با مقدار 1.0 اجرا می‌شوند. فقط لاگ راه‌اندازی ثابت می‌کند سرور از چه مقداری استفاده کرده است.
- "FP8 هر توکن را 2.3 درصد سریع‌تر کرد، پس این نوع داده ارزشش را داشت." در همان اجرا backend هم عوض شد و بهبود فقط در یک کاربر باقی ماند. جدول نمی‌تواند مشخص کند کدام تغییر باعث آن شده است.
- "خطای compiler را برطرف کن تا FlashInfer build شود." این کار تعمیر محیط میزبان است، نه تصمیمی دربارهٔ serving. backend مربوط به Triton، cache از نوع FP8 را بدون آن build می‌خواند و خط backend در لاگ نشان می‌دهد کدام‌یک اجرا می‌شود.

## Generalize

ذخیره‌سازی quantized به اسکیل نیاز دارد و اسکیل پیش‌فرض 1.0 انتخابی خاموش است که سرور به‌جای شما انجام می‌دهد. هر وقت نوع داده‌ای را عوض می‌کنید، سه پیامدش را بررسی کنید: حالا کدام kernel اجرا می‌شود، از چه اسکیلی استفاده می‌کند و بررسی کیفیت با اندازهٔ نمونهٔ فعلی‌اش چه چیزی را می‌تواند و چه چیزی را نمی‌تواند تشخیص دهد. آزمونی که تفاوتی نشان نمی‌دهد، افت را محدود می‌کند؛ آن را از بین نمی‌برد.

## Taught in

راهنمای vLLM، cache مربوط به KV از نوع FP8 را فعال می‌کند و اسکیل‌ها را در [صفحهٔ cache مربوط به KV از نوع FP8](/manual-vllm-101/fit-more-users-with-an-fp8-kv-cache) بررسی می‌کند، انتخاب backend را در [صفحهٔ backend مربوط به attention](/manual-vllm-101/change-the-attention-backend-only-for-a-reason) توضیح می‌دهد و issueهای باز loader را در [نمایهٔ رخدادها](/manual-vllm-101/ref-incident-index) فهرست می‌کند؛ راهنمای SGLang هم همین بررسی دقت را در [صفحهٔ quantization](/manual-sglang-101/quantization) انجام می‌دهد.
