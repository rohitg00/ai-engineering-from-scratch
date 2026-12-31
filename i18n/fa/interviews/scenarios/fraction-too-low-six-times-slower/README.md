---
id: fraction-too-low-six-times-slower
title: An engine share of 0.02 and a rollout six times slower
card: scenarios
kind: incident
level: 2
roles: [inference-engineer, ai-evaluation-reliability-engineer]
rounds: [debugging, ml-depth]
tags: [rl, kv-pool, mem-fraction-static, rollout-time, miles]
minutes: 20
lessons: []
manuals: [miles-101#s-troubleshoot-by-symptom, miles-101#s-stop-ray-killing-the-job, miles-101#s-read-your-first-ten-steps, miles-101#s-ref-lab-notes, sglang-101#s-mem-fraction-static-and-startup-sizing]
practice: []
cheatsheet: []
related: [scenarios/ray-oom-unified-memory]
updated: 2026-11-03
system:
  version: Miles main 08752a12 with its own SGLang 0.5.22 build
  model: Qwen/Qwen3-0.6B
  hardware: one GB10 with 128 GB of unified memory
source:
  - manuals/miles-101/capture/gpu/out-gb10/frac-low-kv.txt
  - manuals/miles-101/sections/7-1-troubleshoot-by-symptom.md
  - manuals/miles-101/sections/2-3-stop-ray-killing-the-job.md
  - manuals/miles-101/sections/r-3-lab-notes.md
  - manuals/sglang-101/sections/3-2-mem-fraction-static-and-startup-sizing.md
---

## Situation

تیمی با GRPO روی یک GB10 آموزش می‌دهد. هفتهٔ قبل، اجرای یک مدل بزرگ‌تر با خطای کمبود حافظه متوقف شد و تیم یاد گرفت از مجموع حافظهٔ node بترسد. برای اجراهای بعدی، یکی از اعضا سهم حافظهٔ engine، یعنی `--sglang-mem-fraction-static`، را روی 0.02 می‌گذارد تا بیشترین فضای ممکن برای trainer باقی بماند. مقدار پیش‌فرض launcher برابر 0.4 است.

صبح روز بعد، اجرای بررسی یک‌مرحله‌ای تمام شده و پاداشش در بازهٔ معمول است. اما آن مرحله خیلی بیشتر از روز قبل طول کشیده است. کسی خطایی ندیده. یکی از مهندسان، محدودکنندهٔ حرارتی را مقصر می‌داند؛ یکی دیگر می‌گوید دیسک کند است؛ و نفر سوم فکر می‌کند engine به kernel کندی برگشته است. لاگ اجرای بررسی، لاگ همان بررسی با مقدار 0.25 و لاگ اجرای عادی با مقدار 0.4 را در اختیار دارید.

## Evidence

- [اندازهٔ pool، زمان rollout و پاداش سه اجرا](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/fraction-too-low-six-times-slower/evidence/three-runs.txt)
- [خط cache مربوط به KV در زمان راه‌اندازی اجرای کند](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/fraction-too-low-six-times-slower/evidence/engine-pool-line.txt)
- [تنها flag متفاوت بین اجراها](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/fraction-too-low-six-times-slower/evidence/what-each-run-set.txt)
- [تنظیمات پیش‌فرض اجرای راهنما](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/fraction-too-low-six-times-slower/evidence/default-run-settings.txt)
- [اینکه engine چطور کسر حافظه را به pool تبدیل می‌کند](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/fraction-too-low-six-times-slower/evidence/how-the-split-works.txt)
- [بخش عیب‌یابی مربوط به کسر حافظهٔ engine](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/fraction-too-low-six-times-slower/evidence/manual-entry.txt)

## Questions

1. سه زمان rollout و سه اندازهٔ pool. کدام عدد با زمان تغییر کرد و کدام تغییر نکرد؟
2. پاداش اجرای کند عادی است. چرا این موضوع اجرای کند را بی‌اشکال نمی‌کند؟
3. خط cache مربوط به KV پیش از اولین مرحله چاپ می‌شود. چه چیزی در آن نشان می‌دهد مرحله کند خواهد بود و GPU چقدر کند کار می‌کند؟
4. تعداد sequenceهایی را که یک مرحله باید تولید کند و طولانی‌ترین پاسخ را بشمارید. یک pool با این اندازه هم‌زمان چند مورد را جا می‌دهد؟
5. سهم حافظه را در کدام جهت و به چه میزان در هر تلاش تغییر می‌دهید، و بعد از هر تلاش چه چیزی را می‌خوانید؟
6. engine با کمبود حافظه روبه‌رو نشد و کرش هم نکرد. چرا تشخیص جهتِ پایین این flag از جهتِ بالا دشوارتر است؟

## Walkthrough

1. **سه اجرا را کنار هم بگذارید.** در هر خط `perf/rollout_time` را بخوانید. اجرای با سهم کم، یک rollout را در 386 s انجام داد. اجرای 0.25، 61 s طول کشید و اجرای عادی با 0.4 هم حدود یک دقیقه زمان برد. پاداش‌ها 0.61328125، 0.66015625 و 0.625 بودند. پاداش از تنظیم پیروی نکرد، اما زمان تقریباً شش برابر تغییر کرد.
2. **اندازهٔ pool را در همان خط‌ها بخوانید.** اجرای کند `max_total_num_tokens=3082` داشت. دو اجرای دیگر به‌ترتیب 211,813 و 347,841 داشتند. pool تعداد توکن‌هایی است که engine می‌تواند هم‌زمان در cache مربوط به KV نگه دارد. زمان rollout همراه با pool تغییر کرد و در این سه خط، چیز دیگری فرق نداشت.
3. **خط engine را که زودتر چاپ شده بخوانید.** هنگام راه‌اندازی، engine کند `KV Cache is allocated` را با 3082 توکن چاپ کرد و اندازهٔ K و V هرکدام 0.16 GB بود. این خط پیش از اجرای هر مرحله ظاهر می‌شود. کسی که مقدار معمول این دستگاه را می‌داند، مشکل را همین‌جا می‌بیند؛ چند دقیقه پیش از پایان اولین مرحلهٔ کند.
4. **حجم کار یک مرحله را بشمارید.** مقدارهای پیش‌فرض راهنما 32 پرامپت در هر مرحله، 8 پاسخ برای هر پرامپت و حداکثر 1,024 توکن برای هر پاسخ است. هر مرحله 256 پاسخ تولید می‌کند. یک pool با 3082 توکن، در طول حداکثر فقط سه پاسخ را هم‌زمان جا می‌دهد و با احتساب پرامپت‌ها، تعداد کمتری را. engine ناچار است مرحله را در رشته‌ای طولانی از batchهای کوچک اجرا کند. چیزی خراب نشده؛ GPU تقریباً بیکار می‌ماند تا فضا خالی شود.
5. **مسیر flag تا pool را دنبال کنید.** این سهم، حافظهٔ وزن‌های مدل و pool مربوط به KV را با هم مشخص می‌کند. بعد از بارگذاری وزن‌ها، engine حافظهٔ آزاد را دوباره اندازه می‌گیرد و باقی‌ماندهٔ سهم را به pool می‌دهد. وقتی سهم 0.02 حافظه باشد، وزن‌های حتی یک مدل کوچک هم بیشتر سهم را می‌گیرند و pool فقط باقی‌مانده را دریافت می‌کند.
6. **به بخش راهنمای عیب‌یابی مراجعه کنید.** این صفحه دو حالت خرابی مربوط به این flag را فهرست می‌کند. سهم بیش‌ازحد بالا برای activationها و CUDA graphها فضایی باقی نمی‌گذارد، بنابراین CUDA خطای کمبود حافظه می‌دهد. سهم بیش‌ازحد پایین همیشه engine را متوقف نمی‌کند؛ برای تشخیصش باید `#tokens` را در خط cache مربوط به KV بخوانید. برای حالت سهم پایین، آن را هر بار 0.05 یا 0.1 افزایش دهید.

## Resolution

سهم 0.02 برای engine، pool را به 3082 توکن رساند و اجرای یک مرحلهٔ rollout را به 386 s کشاند؛ درحالی‌که زمان اجرا با سهم 0.25، برابر 61 s بود و با مقدار پیش‌فرض 0.4 حدود یک دقیقه طول کشید. پاداش در بازهٔ معمول ماند، چون پاسخ‌ها همان کار را انجام دادند، فقط در دورهای بسیار بیشتری. راه‌حل این است که سهم را به 0.4 برگردانید، یا اگر trainer به فضای بیشتری نیاز دارد به 0.25 برسانید؛ و هرگز آن را پایین‌تر از مقداری نبرید که pool دیگر نتواند یک مرحلهٔ کامل را جا دهد.

اندازه‌گیری اثبات‌کننده، جفت عددهای زمان راه‌اندازی و پس از اولین مرحله است: `#tokens` در خط cache مربوط به KV و `perf/rollout_time`. با سهم 0.25، pool ظرفیت 211,813 توکن داشت و rollout، 61 s طول کشید. برای هر تنظیم جدید flag، هر دو را ثبت کنید و سهم را هر بار 0.05 یا 0.1 تغییر دهید. خطای کمبود حافظهٔ هفتهٔ قبل مربوط به trainer بود و کاهش سهم engine جلوی آن را نگرفت؛ همان‌طور که رخداد Ray نشان می‌دهد.

## Wrong turns

- "پاداش خوب است، پس اجرا هم خوب است." پاداش چیزی را می‌سنجد که مدل یاد گرفته، نه هزینهٔ اجرای مرحله را. وقتی زمان rollout شش برابر شود، همان آموزش شش برابر ساعت GPU مصرف می‌کند.
- "محدودکنندهٔ حرارتی اجرا را متوقف کرد." توقف، زمان دیواری یک مرحله را بیشتر می‌کند؛ اما خط pool با ظرفیت 3082 توکن، بدون هیچ توقفی هم زمان اجرا را توضیح می‌دهد. اجرای همان روز با سهم 0.25، فقط 61 s طول کشید.
- "تعداد درخواست‌های در حال اجرا را بالا ببر." engine فقط تا جایی درخواست می‌پذیرد که pool برای توکن‌هایشان ظرفیت داشته باشد. با poolای به‌اندازهٔ 3082 توکن، این pool است که اندازهٔ batch را تعیین می‌کند، نه سقف درخواست‌ها.
- "سهم را باز هم کمتر کن؛ trainer مهم است." trainer هفتهٔ قبل یک بار با سهم 0.4 و بار دیگر با 0.2 متوقف شد، پس آن سهم علت مشکل نبود. پایین‌تر از 0.25، trainer سود چندانی نمی‌برد، اما rollout بهای زیادی می‌دهد.

## Generalize

یک تنظیم می‌تواند در هر دو جهت اشتباه باشد، اما دو نوع خرابی متفاوت به‌دنبال دارد. حافظهٔ بیش‌ازحد برای یک مؤلفه باعث کرش می‌شود و همه متوجهش می‌شوند. حافظهٔ ناکافی باعث کندی می‌شود و کسی تا رسیدن صورت‌حساب متوجه نمی‌شود. مقدار معمول خط اندازه‌گیری حافظه‌ای را که هر مؤلفه هنگام راه‌اندازی چاپ می‌کند بدانید؛ پیش از اولین مرحله آن را بخوانید و هنگام تغییر سهم، آن را در گام‌های کوچک تغییر دهید و اندازه و زمان را با هم ثبت کنید.

## Taught in

راهنمای Miles دو حالت خطای سهم engine را در [جدول نشانه‌ها](/manual-miles-101/troubleshoot-by-symptom) مشخص می‌کند، در [صفحهٔ Ray](/manual-miles-101/stop-ray-killing-the-job) نشان می‌دهد که کاهش سهم نتوانست trainer را نجات دهد، مقدارهای پیش‌فرض اجرا را در [یادداشت‌های آزمایشگاه](/manual-miles-101/ref-lab-notes) می‌آورد و راهنمای SGLang توضیح می‌دهد سهم چطور در [صفحهٔ اندازه‌گذاری حافظه](/manual-sglang-101/mem-fraction-static-and-startup-sizing) به pool تبدیل می‌شود.
