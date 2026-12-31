---
id: ray-oom-unified-memory
title: Ray stops the trainer on unified memory
card: scenarios
kind: incident
level: 3
roles: [inference-engineer, ai-evaluation-reliability-engineer]
rounds: [debugging, ml-depth]
tags: [rl, ray, unified-memory, gb10, oom, miles]
minutes: 20
lessons: []
manuals: [miles-101#s-stop-ray-killing-the-job, miles-101#s-memory-on-unified-memory, miles-101#s-pick-a-model-size, vllm-101#s-size-memory-on-a-dgx-spark]
practice: []
cheatsheet: []
related: [scenarios/dead-engine-and-watchdog]
updated: 2026-11-03
system:
  version: Miles main 08752a12 with its own SGLang 0.5.22 build
  model: Qwen/Qwen3-4B
  hardware: one GB10 with 128 GB of unified memory
source:
  - manuals/miles-101/capture/gpu/out-gb10/ray-oom-4b-timing.txt
  - manuals/miles-101/capture/gpu/out-gb10/ray-oom-4b.log
  - manuals/miles-101/capture/gpu/out-gb10/ray-oom-4b-lowmem.log
  - manuals/miles-101/capture/gpu/out-gb10/frac-low-kv.txt
  - manuals/miles-101/sections/2-1-pick-a-model-size.md
  - manuals/miles-101/sections/2-3-stop-ray-killing-the-job.md
---

## Situation

تیمی با GRPO روی یک GB10 آموزش می‌دهد. اجراهایشان با مدل 0.6B کار می‌کند، پس برای گرفتن پاداش‌های بهتر سراغ `Qwen/Qwen3-4B` می‌روند. اجرا شروع می‌شود، trainer بارگذاری می‌شود، engine بارگذاری می‌شود و نخستین rollout کامل می‌شود. بعد، در مرحلهٔ آموزشِ همان گام، حدود 15 دقیقه پس از شروع، متوقف می‌شود. در لاگ خطای CUDA out-of-memory وجود ندارد.

مهندس آن‌کال پیامی از Ray پیدا می‌کند که نام node را می‌آورد، نه GPU را، و سه پردازه را فهرست می‌کند. برنامهٔ روی تیکت دو مرحله دارد: بالا بردن آستانهٔ حافظهٔ Ray و پایین‌آوردن سهم حافظهٔ engine تا فضای بیشتری به trainer برسد. اجرای دوم با سهم 0.2 هم به همان شکل متوقف می‌شود.

## Evidence

- [سه timestamp از لاگ اجرای ناموفق](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/ray-oom-unified-memory/evidence/run-timeline.txt)
- [پیام Ray که باعث توقف trainer شد](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/ray-oom-unified-memory/evidence/ray-kill.txt)
- [همان اجرا با کاهش سهم حافظهٔ engine از 0.4 به 0.2](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/ray-oom-unified-memory/evidence/smaller-engine-share.txt)
- [برآورد وضعیت trainer به‌ازای اندازهٔ مدل و آنچه روی GB10 رخ داد](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/ray-oom-unified-memory/evidence/estimate-table.txt)
- [تأثیر سهم بسیار کوچک engine بر مخزن و زمان rollout](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/ray-oom-unified-memory/evidence/engine-share-cost.txt)

## Questions

1. در لاگ خطای CUDA out-of-memory وجود ندارد. خط توقف را بخوانید: کدام مؤلفه trainer را متوقف کرد، چه چیزی را اندازه گرفت و روی چه چیزی؟
2. سه پردازهٔ فهرست‌شده بسیار کمتر از کل حافظهٔ node را مصرف می‌کنند. بقیهٔ حافظه کجاست و چرا فهرست پردازه‌ها نمی‌تواند آن را نشان دهد؟
3. در اجرای دوم، سهم engine از 0.4 به 0.2 کاهش یافت، اما اجرا در مقدار کل حافظهٔ بالاتری متوقف شد. این چه چیزی دربارهٔ محل مصرف حافظه به شما می‌گوید؟
4. بالابردن آستانهٔ Ray راهکار رایجی در ماشینی با GPU مجزا است. چرا اینجا راهکار اشتباهی است؟
5. وضعیت trainer را برای مدل 4B با دقت ترکیبی و بهینه‌ساز Adam تخمین بزنید و بزرگ‌ترین مدلی را که روی این ماشین جا می‌شود انتخاب کنید.
6. سهم بسیار کوچک engine چه هزینه‌ای دارد و کدام خط در لاگ engine پیش از شروع اجرا آن را نشان می‌دهد؟

## Walkthrough

خط زمانی، روند را نشان می‌دهد. لانچر در 05:58 شروع شد، حدود شش دقیقه بعد trainer رویداد `rollout 0` را ثبت کرد و خط fault-tolerance پس از 629.7 s مقدار `phase=fail` را برای تابع train گزارش داد. پس engine یک گام کامل پاسخ تولید کرد و trainer هنگام آموزش روی آن پاسخ‌ها از کار افتاد. این مرحله بیشترین حافظه را مصرف می‌کند.

فهرست دوم نشان می‌دهد این یک توقف به‌دلیل پایش حافظهٔ Ray است، نه خطای CUDA. پایشگر حافظهٔ Ray کل node را اندازه گرفت و دید از 121.69 GB، مقدار 115.86 GB در حال استفاده است؛ پیام خودش این مقدار را 0.952127 اعلام می‌کند. جدول زیر آن، 36.77 GB را برای trainer، مقدار 2.73 GB را برای زمان‌بند engine و 1.33 GB را برای اجراکنندهٔ rollout ثبت کرده است. باقی حافظهٔ در حال استفاده در فهرست پردازه‌ها نیست. در GB10، CPU و GPU از یک مخزن حافظه استفاده می‌کنند؛ بنابراین، تخصیص‌های GPU، وزن‌های مدل، وضعیت optimizer و KV cache هم در عددی محاسبه می‌شوند که Ray پایش می‌کند. فهرست پردازه‌ها فقط بخش سمت میزبان هر پردازه را نشان می‌دهد و نمی‌تواند آن بخش را نمایش دهد.

فهرست سوم اجرای دوم است. با سهم 0.2 برای engine، پیش از توقف، حافظهٔ node به 119.18 GB رسید؛ این مقدار از دفعهٔ قبل بیشتر بود و پردازهٔ trainer هم 36.75 GB مصرف می‌کرد، تقریباً برابر با 36.77 GB در اجرای اول. سهم کمتر engine فضایی ایجاد نکرد، چون آنچه جا نمی‌شود بخش trainer است.

جدول برآوردها دلیلش را نشان می‌دهد. در fine-tuning کامل با Adam و دقت ترکیبی، برای هر پارامتر حدود 16 بایت حافظه نگه داشته می‌شود. این یعنی مدل 0.6B حدود 10 GB، مدل 1.7B حدود 27 GB و مدل 4B حدود 64 GB حافظه نیاز دارد. برآورد مدل 4B به‌تنهایی نیمی از حافظهٔ ماشین است و activationها، engine و سربار پردازه هم به آن اضافه می‌شوند. روی این GB10، مدل 1.7B با پاسخ‌های حداکثر 256 توکنی، طی 4 گام جا شد؛ مدل 4B هم در گام اول، دو بار به‌دست Ray متوقف شد.

فهرست آخر هزینهٔ رفتن به سمت دیگر را نشان می‌دهد. با سهم 0.02 برای engine، مخزن 3,082 توکن جا می‌داد، درحالی‌که با سهم 0.25 این مقدار 211,813 توکن بود؛ rollout یک گام هم حدود شش برابر بیشتر طول کشید. سهم بسیار کوچک engine، rollout را از منابع محروم می‌کند و برای trainerای که همچنان جا نمی‌شود هیچ سودی ندارد.

## Resolution

توقف به‌دلیل فشار واقعی حافظه بود، نه هشدار اشتباه. در حافظهٔ یکپارچه، عددی که Ray می‌خواند تخصیص‌های GPU را هم شامل می‌شود؛ پس توقف در 95.2 درصد یعنی حافظهٔ ماشین برای همهٔ پردازه‌هایش تقریباً پر شده است.

اجرا را تغییر دهید، نه پایشگر را. از مدل کوچک‌تری استفاده کنید: روی این ماشین، این روش حداکثر مدل 1.7B را جا می‌دهد؛ تیم باید آن را با طول واقعی پاسخ‌هایشان برای 4 گام آزمایش کند و هم‌زمان حافظهٔ node را با `free -g` بخواند. اگر حتماً باید مدل 4B را آموزش دهند، به GPUهای بیشتری یا روشی نیاز دارند که وضعیت optimizer کمتری نگه دارد؛ مثلاً LoRA روی Megatron trainer که آزمایش نکردیم. `RAY_memory_usage_threshold` را روی مقدار پیش‌فرضش بگذارید. سهم engine را روی مقدار پیش‌فرض لانچر یا نزدیک 0.25 نگه دارید، چون 0.2 مانع توقف نشد و سهم بسیار کوچک، rollout را چند برابر کندتر کرد.

## Wrong turns

- "آستانهٔ Ray را بالا ببرید." آستانه باعث می‌شود میزان استفادهٔ node پیش از هشدار به پرشدن نزدیک‌تر شود. اگر حافظه واقعاً تمام شود، سیستم‌عامل هر پردازه‌ای را روی ماشین متوقف می‌کند و از آن توقف، پیامی از Ray برای بررسی باقی نمی‌ماند.
- "سهم engine را پایین بیاورید تا برای trainer جا باز شود." اجرای دوم همین کار را کرد و در 119.18 GB، وقتی trainer از 36.75 GB استفاده می‌کرد، متوقف شد. مشکل از جا نشدن engine نبود.
- "این خطای CUDA out of memory است؛ پس batch مربوط به engine را کوچک‌تر کنید." در لاگ خطای CUDA نیست و زمان‌بند engine فقط 2.73 GB مصرف می‌کرد. توقف به‌دلیل حافظهٔ node بود.
- "مقدار Ray refresh را صفر کنید تا پایشگر دیگر باعث توقف نشود." لاگ نام این متغیر را می‌آورد و صفرکردنش فقط هشدار را حذف می‌کند. بعد از آن، سیستم‌عامل هر پردازه‌ای را که انتخاب کند متوقف می‌کند و پیامی ثبت نمی‌شود.

## Generalize

در ماشینی که CPU و GPU حافظهٔ مشترک دارند، هر ابزاری که حافظهٔ میزبان را می‌خواند، تخصیص‌های GPU را هم می‌خواند و هر ابزاری که حافظهٔ GPU را می‌خواند، عددی بدون سقف سخت‌گیرانه می‌بیند. پیام توقف به‌دلیل کمبود حافظه را از چنین ابزاری نشانهٔ کمبود واقعی بدانید؛ پیش از شروع، با محاسبهٔ اصولی بزرگ‌ترین مصرف‌کننده را تخمین بزنید و به‌جای ساکت‌کردن مانیتور، اجرای برنامه را کوچک‌تر کنید.

## Taught in

راهنمای Miles این توقف را در [صفحهٔ Ray](/manual-miles-101/stop-ray-killing-the-job) می‌خواند، در [صفحهٔ حافظهٔ یکپارچه](/manual-miles-101/memory-on-unified-memory) یک استخر واحد را توضیح می‌دهد و در [صفحهٔ اندازهٔ مدل](/manual-miles-101/pick-a-model-size) اندازهٔ مدل را تعیین می‌کند. راهنمای vLLM هم همین قاعدهٔ حافظه برای سروینگ را در [صفحهٔ DGX Spark](/manual-vllm-101/size-memory-on-a-dgx-spark) نشان می‌دهد.
