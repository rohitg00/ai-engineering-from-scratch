---
id: pip-install-four-failed-starts
title: Four failed starts after a pip install
card: scenarios
kind: incident
level: 2
roles: [inference-engineer, forward-deployed-ai-engineer, applied-ai-engineer]
rounds: [debugging, screen]
tags: [startup, cuda-toolkit, jit-kernels, flashinfer, pip-install, image]
minutes: 20
lessons: []
manuals: [sglang-101#s-operating-sglang, vllm-101#s-troubleshoot-by-symptom]
practice: []
cheatsheet: []
related: [scenarios/startup-oom-shared-gpu]
updated: 2026-11-03
system:
  version: SGLang 0.5.22 from pip, and vLLM 0.31.0 from a uv install
  model: Qwen/Qwen3-8B
  hardware: a node with two L4 GPUs, an NVIDIA driver and no CUDA toolkit
source:
  - manuals/sglang-101/capture/gpu/incidents/l4-toolchain-failures.txt
  - manuals/vllm-101/capture/gpu/incidents/l4-vllm-flashinfer-jit.txt
  - manuals/sglang-101/sections/7-1-operating-sglang.md
  - manuals/vllm-101/sections/7-1-troubleshoot-by-symptom.md
---

## Situation

تیم پلتفرم یک node جدید با دو کارت L4 می‌گیرد. میزبان Ubuntu 24.04 و یک درایور دارد، اما هیچ جزء دیگری از CUDA روی آن نصب نیست. تیم SGLang را با pip نصب می‌کند و نصب بدون خطا تمام می‌شود. اولین `sglang serve` با پیام کامپایلر C دربارهٔ header گم‌شده از کار می‌افتد. مشکل را برطرف می‌کنند و دوباره شروع می‌کنند؛ خطای تازه‌ای ظاهر می‌شود. آن را هم رفع می‌کنند. تا پایان یک بعدازظهر، چهار بار راه‌اندازی ناموفق داشته‌اند و با چهار خطای متفاوت از چهار مؤلفهٔ جداگانه روبه‌رو شده‌اند.

تیم دیگری روی همان node، vLLM را با نصب uv امتحان می‌کند. سرورشان درست پس از ساخت kernel با `Engine core initialization failed` از کار می‌افتد. حالا هر دو تیم فکر می‌کنند درایور node معیوب است و درخواست reimage ثبت می‌کنند. از شما خواسته‌اند پیش از خاموش‌کردن node، لاگ‌ها را بازبینی کنید.

## Evidence

- [دو راه‌اندازی اول: header پایتون پیدا نمی‌شود و بعد کامپایلر CUDA موجود نیست](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/pip-install-four-failed-starts/evidence/attempts-1-and-2.txt)
- [راه‌اندازی سوم: کامپایلر و headerها با هم سازگار نیستند](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/pip-install-four-failed-starts/evidence/attempt-3-header-mismatch.txt)
- [راه‌اندازی چهارم: linker نمی‌تواند کتابخانهٔ CUDA runtime را پیدا کند](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/pip-install-four-failed-starts/evidence/attempt-4-no-libcudart.txt)
- [موتور دیگر روی همان میزبان: انتخاب sampler و ساخت JIT](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/pip-install-four-failed-starts/evidence/other-engine-jit-build.txt)
- [موتور دیگر: هستهٔ موتور از کار می‌افتد و سه package پشت آن](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/pip-install-four-failed-starts/evidence/other-engine-core-failed.txt)
- [یک واقعیت مشترک بین چهار خرابی و راه‌حل هرکدام](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/pip-install-four-failed-starts/evidence/the-four-repairs.txt)
- [مدخل عیب‌یابی برای ساخت sampler در موتور دیگر](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/pip-install-four-failed-starts/evidence/the-sampler-entry.txt)

## Questions

1. چهار خطا به چهار مؤلفه اشاره می‌کنند. یک واقعیت مشترک بین هر چهار خطا چیست؟
2. اصلاً چرا یک موتور serving به headerهای پایتون نیاز دارد و کدام بخش از stack آن‌ها را خواسته است؟
3. خرابی سوم فقط بعد از رفع دومی رخ داد. آن رفع مشکل باعث چه چیزی شد؟
4. موتور دوم روی همان میزبان و با همان بررسی preprocessor از کار افتاد. آیا علت یکی است و برای benchmark حریصانه چه راه‌حل تک‌متغیره‌ای وجود دارد؟
5. دربارهٔ درخواست reimage به تیم چه می‌گویید و راه‌حل production چیست؟

## Walkthrough

1. **خطای اول هر راه‌اندازی را بخوانید، نه traceback را.** تلاش اول در `triton/backends/nvidia/driver.c` به‌خاطر `Python.h: No such file or directory` متوقف می‌شود. Triton هنگام راه‌اندازی سرور، یک C helper کوچک را با headerهای پایتون کامپایل می‌کند، اما Python سیستمی هیچ headerی ندارد. راهنما به نسخه‌ای از Python تغییر داد که headerهایش همراه آن ارائه می‌شوند: `uv`. تلاش دوم با `Could not find nvcc and default cuda_home='/usr/local/cuda' doesn't exist` متوقف می‌شود. wheelهای pip نسخهٔ 13.4 از `nvcc` را در مسیر `nvidia/cu13` داخل site-packages دارند، اما هیچ‌چیزی به آن اشاره نمی‌کند؛ برای همین راهنما `CUDA_HOME` را روی آن مسیر تنظیم کرد.
2. **ببینید چطور با رفع یک مشکل، خرابی بعدی آشکار شد.** وقتی کامپایلر در دسترس قرار گرفت، FlashInfer با همان `nvcc`، kernelهای attention خود را در برابر headerهای همراه خودش ساخت و نسخه‌ها با هم سازگار نبودند. ساخت Ninja روی یک خط preprocessor متوقف می‌شود: `CUDA compiler and CUDA toolkit headers are incompatible`. راهنما `flashinfer-jit-cache` را نصب کرد که kernelهای ازپیش‌کامپایل‌شده برای SM 8.9 را دارد؛ بنابراین نیازی نیست آن‌ها روی میزبان کامپایل شوند.
3. **خطای چهارم را مشکل linker در نظر بگیرید.** kernelهای JIT در SGLang با `-lcudart` از `$CUDA_HOME/lib64` لینک می‌شوند. wheel فقط `lib/libcudart.so.13` را دارد، بنابراین `ld` نمی‌تواند `libcudart.so` را پیدا کند. راهنما یک `CUDA_HOME` با دایرکتوری `lib64` ساخت که کتابخانه را در خود دارد. راه‌اندازی پنجم درخواست‌ها را پاسخ داد.
4. **موتور دوم را با خرابی سوم مقایسه کنید.** vLLM، FlashInfer را برای sampling از نوع top-p و top-k انتخاب کرد و ساخت ماژول JIT مربوط به `sampling` را شروع کرد. ساخت روی همان بررسی header متوقف شد و هستهٔ موتور اصلاً بالا نیامد. فهرست packageها زیر خطا، علت را در سه خط مشخص می‌کند: کتابخانهٔ kernel یعنی `flashinfer_python-0.7.0.post1`، headerها یعنی `nvidia_cuda_cccl-13.3.4.3.1` و کامپایلر یعنی `nvidia_cuda_nvcc-13.4.92` از سه package با سه نسخهٔ متفاوت می‌آیند. راهنمای vLLM دو راه‌حل دارد: toolkitای که با buildِ PyTorch سازگار باشد، یا `VLLM_USE_FLASHINFER_SAMPLER=0` که از ساخت sampler صرف‌نظر می‌کند و برای یک benchmark حریصانه کافی است.
5. **واقعیت مشترک را مشخص کنید.** SGLang، Triton و FlashInfer هنگام راه‌اندازی روی دستگاه هدف kernel کامپایل می‌کنند و کامپایلر به یک toolchain کامل نیاز دارد. هیچ‌کدام از خطاها به درایور مربوط نبودند. راهنمای GB10 با چنین مشکلی روبه‌رو نشد، چون سیستم‌عامل DGX آن یک toolkit کامل در مسیر `/usr/local/cuda` دارد.

## Resolution

درخواست reimage را لغو کنید. هیچ‌کدام از لاگ‌ها نام درایور را نمی‌برند. هر خطا به کامپایلر، مجموعهٔ headerها یا linker اشاره دارد و همهٔ آن‌ها به ساخت kernel مربوط می‌شوند که با اولین راه‌اندازی اجرا می‌شود.

برای production، SGLang را از image پین‌شده اجرا کنید یا از میزبانی استفاده کنید که toolkit کامل CUDA دارد. روش pip روی میزبانی که فقط درایور دارد، پس از چهار اصلاح بالا کار می‌کند؛ اما راهنما هشدار می‌دهد که هر ارتقای SGLang ممکن است دوباره به همین اصلاح‌ها نیاز داشته باشد. برای vLLM، از image یا toolkit سازگار با buildِ PyTorch استفاده کنید؛ `VLLM_USE_FLASHINFER_SAMPLER=0` را فقط وقتی تنظیم کنید که روی میزبانی بدون toolkit به یک benchmark حریصانهٔ سریع نیاز دارید. راه‌اندازی پنجم که درخواست‌ها را پاسخ داد، اثبات رفع مشکل است؛ و موضعی که راهنما بر اساس آن گرفت این است: بیرون از image فقط روی میزبانی اجرا کنید که toolkit کامل دارد.

## Wrong turns

- "درایور خراب است؛ node را reimage کنید." هیچ خطایی به درایور اشاره نمی‌کند. این چهار پیام به کامپایلر C، پیدا نشدن کامپایلر CUDA، بررسی headerها و linker مربوط‌اند.
- "نصب pip بدون خطا تمام شد، پس نصب کامل است." نصب، kernelها را کامپایل نمی‌کند. این کار با اولین راه‌اندازی انجام می‌شود و همان‌جا toolchain بررسی می‌شود.
- "toolkit مربوط به CUDA را از توزیع نصب کنید و wheelها را نگه دارید." toolkit باید با buildِ CUDA در PyTorch سازگار باشد. toolkit میزبان با nvcc 13.4 در این node باعث ناسازگاری headerها شد.
- "یک خطا را برطرف کنید و node را آماده اعلام کنید." هر اصلاح، خرابی بعدی را آشکار کرد. پیش از بستن ticket، یک راه‌اندازی کامل و یک درخواست را آزمایش کنید.

## Generalize

موتوری که هنگام راه‌اندازی kernel کامپایل می‌کند، مرحلهٔ دومی برای نصب دارد که در اولین راه‌اندازی و روی همان دستگاهی اجرا می‌شود که از آن سرویس می‌دهید. وقتی این مرحله شکست خورد، خط اول خطا را بخوانید و بپرسید کدام ابزار از کار افتاده است: کامپایلر، headerهایی که می‌خواند یا linker. toolchain را اصلاح کنید یا از imageای استفاده کنید که آن را دارد. باگ درایور با پیام‌های خود درایور مشخص می‌شود، نه در لاگ ساخت.

## Taught in

راهنمای SGLang چهار راه‌اندازی و اصلاح‌هایشان را در [بخش نصب pip از راهنمای عملیاتی](/manual-sglang-101/operating-sglang#s-operating-sglang-what-pip-install-leaves-out) ثبت می‌کند و راهنمای vLLM هم مدخل‌های متناظر برای [کامپایلر گم‌شده](/manual-vllm-101/troubleshoot-by-symptom#s-troubleshoot-by-symptom-the-first-start-stops-with-a-message-that-nvcc-is-missing) و [ساخت sampler](/manual-vllm-101/troubleshoot-by-symptom#s-troubleshoot-by-symptom-the-sampler-fails-to-compile-after-you-set-cudahome) را ارائه می‌دهد.
