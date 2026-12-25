---
id: resume-that-started-fresh
title: A resumed run that started from step 0 in silence
card: scenarios
kind: incident
level: 2
roles: [inference-engineer, ai-evaluation-reliability-engineer]
rounds: [debugging, design-review]
tags: [rl, checkpoints, resume, runbook, miles]
minutes: 20
lessons: []
manuals: [miles-101#s-survive-failures]
practice: []
cheatsheet: []
related: [scenarios/dead-engine-and-watchdog]
updated: 2026-11-03
system:
  version: Miles main 08752a12 with its own SGLang 0.5.22 build
  model: Qwen/Qwen3-0.6B
  hardware: one GB10 with 128 GB of unified memory
source:
  - manuals/miles-101/capture/gpu/out-gb10/resume-check.txt
  - manuals/miles-101/capture/gpu/out-gb10/live-check-summary.txt
  - manuals/miles-101/sections/6-3-survive-failures.md
---

## Situation

یک اجرای طولانی GRPO هر 20 گام یک checkpoint را در پوشه‌ای روی میزبان ذخیره می‌کند که به container mount شده است. شبی run از کار می‌افتد. مهندس on-call بلافاصله همان دستور را دوباره اجرا می‌کند. برای اطمینان، `--load` را به جدیدترین پوشهٔ `iter_` درون پوشهٔ checkpoint اشاره می‌دهد و همان redirect `> runs/plain.log` را نگه می‌دارد، چون dashboard آن فایل را می‌خواند.

صبح، منحنی reward اجرای جدید از همان‌جایی شروع می‌شود که اجرای اول چند روز پیش شروع شده بود. خط گام اول در لاگ جدید `step 0` است. تیم دو دسته می‌شود: یک طرف می‌گوید checkpointها خراب‌اند؛ طرف دیگر می‌گوید قابلیت resume در این trainer کار نمی‌کند. هیچ‌کس نمی‌تواند بگوید اجرای اول چرا از کار افتاد، چون لاگ قبلی پاک شده است.

## Evidence

- [دو اجرای آزمون restart](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/resume-that-started-fresh/evidence/check-setup.txt)
- [اجرای اول: خط ذخیره‌سازی‌اش و سکوتش دربارهٔ پوشهٔ خالی](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/resume-that-started-fresh/evidence/first-run-saved.txt)
- [اجرای دوم: چیزی که یک resume واقعی چاپ می‌کند](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/resume-that-started-fresh/evidence/resume-lines.txt)
- [محتویات پوشهٔ checkpoint پس از هر دو اجرا](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/resume-that-started-fresh/evidence/folder.txt)
- [قاعدهٔ راهنما برای پرچم بارگذاری و فایل لاگ](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/resume-that-started-fresh/evidence/load-rule.txt)
- [خط‌هایی که یک اجرای resume‌شده باید نشان دهد و آزمایشی که پیش از اجرای طولانی باید انجام شود](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/resume-that-started-fresh/evidence/resume-checklist.txt)
- [فایل‌هایی که مبدل checkpoint نوشت](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/resume-that-started-fresh/evidence/converter.txt)

## Questions

1. لاگ جدید از `step 0` شروع می‌شود. وقتی resume درست کار می‌کند، کدام خط‌ها باید بالاتر از آن دیده شوند و نبودنشان چه چیزی را ثابت می‌کند؟
2. مایلز وقتی پوشه‌ای که از آن بارگذاری می‌کند هیچ checkpointای ندارد، چقدر اعتراض می‌کند؟ این برای runbook چه معنایی دارد؟
3. پرچم به جدیدترین پوشهٔ `iter_` اشاره می‌کرد. چرا این مسیر اشتباه است و مایلز برای پیدا کردن آخرین گام، کدام فایل را می‌خواند؟
4. این restart چیز دیگری را هم از بین برد که حالا تیم جایش را خالی می‌بیند. چه چیزی، و چطور restart کنید تا آن باقی بماند؟
5. آزمایشی را بنویسید که هر اجرای طولانی پیش از شروع باید بگذراند؛ همراه با شمارهٔ گام‌هایی که انتظار دارید ببینید.
6. تیم می‌خواهد مدل را از یک گام ذخیره‌شده سرو کند. کدام ابزار این کار را انجام می‌دهد و علاوه بر checkpoint به چه چیزی نیاز دارد؟

## Walkthrough

1. **ساختار آزمون را بررسی کنید.** راهنما دو اجرای کوتاه با همان پرچم‌ها انجام داد: `--save /ckpt/run-a --save-interval 20 --load /ckpt/run-a`. اجرای اول 2 گام را روی یک پوشهٔ خالی انجام داد. اجرای دوم 4 گام را روی پوشه‌ای انجام داد که اجرای اول باقی گذاشته بود. این کوچک‌ترین آزمون برای resume است و همان چیزی است که تیم باید پیش از اجرای طولانی انجام می‌داد.
2. **اجرای اول را بررسی کنید.** این اجرا `[FSDP] Saved checkpoint to /ckpt/run-a/iter_0000002` را نوشت، چون مایلز همیشه پس از آخرین گام ذخیره می‌کند. تعداد خط‌هایی که به tracker یا پوشهٔ گم‌شده اشاره می‌کنند 0 است. پوشهٔ بارگذاری خالی بود و مایلز چیزی نگفت. همین سکوت، تمام ماجراست: اجرایی که چیزی برای بارگذاری پیدا نمی‌کند، دقیقاً شبیه اجرایی است که اصلاً از آن نخواسته‌اند چیزی بارگذاری کند.
3. **اجرای دوم را بررسی کنید.** این اجرا سه خط `Loaded` چاپ کرد: یکی برای مدل، یکی برای optimizer و یکی برای LR scheduler؛ هرکدام با پوشهٔ گام مربوطه. خط گام اولش `step 2` است، نه `step 0`، و در پایان `iter_0000004` را ذخیره کرد. این سه خط و شمارهٔ گام اول، مدرک resume هستند. لاگ تیم هیچ‌کدام را ندارد، پس اجرای جدید از ابتدا شروع شده است.
4. **پوشه را بررسی کنید.** این پوشه شامل `iter_0000002`، `iter_0000004`، یک پوشهٔ `rollout` و یک فایل به نام `latest_checkpointed_iteration.txt` است. آن فایل tracker است. این فایل در پوشهٔ والد قرار دارد، نه داخل پوشهٔ `iter_`.
5. **قاعدهٔ پرچم را به کار ببرید.** `--load` باید پوشهٔ والد را مشخص کند، نه یکی از پوشه‌های `iter_` داخل آن را؛ چون مایلز فایل tracker را در همان‌جا می‌خواند تا آخرین گام ذخیره‌شده را پیدا کند. مهندس پرچم را به پوشه‌ای بدون tracker اشاره داده بود؛ بنابراین مایلز گامی برای ادامه‌دادن نداشت. این همان حالت پوشهٔ خالی است و آزمون راهنما نشان می‌دهد که در این حالت چیزی چاپ نمی‌شود.
6. **قاعدهٔ لاگ را به کار ببرید.** راهنما هنگام restart یک فایل لاگ جدید، مثل `> runs/plain-resume.log`، می‌خواهد؛ چون redirect لاگ قبلی را خالی می‌کند و لاگ قبلی تنها جایی است که علت خرابی در آن ثبت شده است. تیم با همان فشردن یک کلید که resume را از بین برد، علت crash شبانه را هم از دست داد.
7. **خروجی مبدل را بررسی کنید.** trainer مبتنی بر FSDP، checkpointهای توزیع‌شده‌ای می‌نویسد که ابزارهای دیگر نمی‌توانند بارگذاری‌شان کنند. مبدل، checkpoint گام 2 را به پوشه‌ای برای مدل تبدیل کرد که شامل weightها، configuration و فایل‌های tokenizer است؛ برای configuration و tokenizer هم پوشهٔ مدل پایه را گرفت.

## Resolution

checkpointها سالم بودند. resume انجام نشد، چون `--load` یک پوشهٔ `iter_` را مشخص می‌کرد که فایل tracker ندارد و مایلز وقتی گامی برای بارگذاری پیدا نمی‌کند، بی‌هیچ پیامی اجرای تازه‌ای را شروع می‌کند. `--load` را به پوشهٔ والد، `/ckpt/run-a`، اشاره دهید، با یک فایل لاگ جدید دوباره شروع کنید و پیش از ترک کار، سه خط `Loaded` و شمارهٔ گام اول را بخوانید. آن‌وقت اجرا از آخرین گام ذخیره‌شده ادامه پیدا می‌کند؛ همان‌طور که اجرای آزمون از `step 2` ادامه پیدا کرد.

آزمون را بخشی از runbook کنید. پیش از یک اجرای طولانی، دستور را با `MILES_NUM_ROLLOUT=2` اجرا کنید، سپس بار دیگر با `MILES_NUM_ROLLOUT=4` اجرا کنید و `step 2` را به‌عنوان خط گام اول اجرای دوم الزامی بدانید. `--save-interval` را بر اساس زمان هر گام انتخاب کنید تا هزینهٔ crash کمتر از میزانی باشد که می‌پذیرید: اگر هر گام پنج دقیقه طول بکشد، فاصلهٔ 12 باعث می‌شود حداکثر یک ساعت از دست برود. برای سروکردن یک گام ذخیره‌شده، مبدل را داخل container و با مسیر پوشهٔ گام، یک پوشهٔ خروجی و مسیر پوشهٔ مدل پایه اجرا کنید.

## Wrong turns

- "checkpointها خراب‌اند." پوشه شامل پوشه‌های گام و فایل tracker است و اجرای دومِ آزمون راهنما، مدل، optimizer و LR scheduler را از پوشه‌ای از همین نوع بارگذاری کرد. در لاگ جدید چیزی دربارهٔ شکست بارگذاری نیست، چون اصلاً تلاشی برای بارگذاری انجام نشد.
- "قابلیت resume در trainer مبتنی بر FSDP کار نمی‌کند." اجرای آزمون روی trainer مبتنی بر FSDP در `step 2` ادامه پیدا کرد و `iter_0000004` را ذخیره کرد. این قابلیت به پوشهٔ والد نیاز دارد، اما به‌جای آن پوشهٔ یک گام را به آن داده بودند.
- "برای اطمینان از بارگذاری گام درست، پرچم را به پوشهٔ گام اشاره بده." فایل tracker در پوشهٔ والد، آخرین گام را مشخص می‌کند. پوشهٔ یک گام tracker ندارد، پس پرچم چیزی بارگذاری نمی‌کند.
- "همان فایل لاگ را نگه دارید تا dashboard از کار نیفتد." redirect لاگ قبلی را خالی می‌کند و تنها سابقهٔ crash را از بین می‌برد. برای هر restart از یک فایل جدید استفاده کنید و dashboard را به یک پوشه وصل کنید.

## Generalize

قابلیتی که بی‌سروصدا شکست می‌خورد باید با نشانهٔ مثبتِ موفقیتش راستی‌آزمایی شود، نه با نبودن خطا. برای هر resume، هر بارگذاری cache و هر بازیابی state، بدانید کدام خط‌های لاگ ثابت می‌کنند که کار انجام شده و کدام مقدار اول باید با اجرای سرد فرق داشته باشد؛ پیش از اتکا به آن، کل مسیر restart را در یک اجرای کوتاه آزمایش کنید. نگذارید restart شواهدِ علت خرابی را که آن را ضروری کرده بود، بازنویسی کند.

## Taught in

راهنمای مایلز، پرچم‌های checkpoint، خط‌های resume، آزمون دوگامی و مبدل را در [صفحهٔ مدیریت خرابی‌ها](/manual-miles-101/survive-failures) توضیح می‌دهد.
