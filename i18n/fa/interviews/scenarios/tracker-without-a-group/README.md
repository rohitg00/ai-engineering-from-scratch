---
id: tracker-without-a-group
title: A tracker flag that stopped the run at start
card: scenarios
kind: incident
level: 1
roles: [inference-engineer, ai-evaluation-reliability-engineer, applied-ai-engineer]
rounds: [screen, debugging]
tags: [rl, tracking, dashboard, secrets, miles]
minutes: 15
lessons: []
manuals: [miles-101#s-read-the-run]
practice: []
cheatsheet: []
related: []
updated: 2026-11-03
system:
  version: Miles main 08752a12 with its own SGLang 0.5.22 build
  model: Qwen/Qwen3-0.6B
  hardware: one GB10 with 128 GB of unified memory
source:
  - manuals/miles-101/capture/gpu/out-gb10/tracker-eval-checks.txt
  - manuals/miles-101/sections/5-1-read-the-run.md
---

## Situation

تیمی نخستین اجراهایش را با `grep` از روی لاگ خوانده است. برای اولین اجرای طولانی، داشبورد می‌خواهند؛ پس `--use-wandb --wandb-mode offline --wandb-project miles-lab` را به آرگومان‌های اضافی اجرا اضافه می‌کنند. اجرا هنگام شروع، با `TypeError` دربارهٔ `NoneType` و `str` متوقف می‌شود. هیچ خطی از step ثبت نشده است.

یکی از اعضای تیم image را مقصر می‌داند و می‌خواهد tracker را برای همیشه حذف کند. نفر دیگری می‌خواهد API key تیم را در آرگومان‌های اضافی قرار دهد تا اجرای online را به‌زور فعال کند، چون «حالت offline باعث خرابی شده است».

## Evidence

- [اجرا با tracker فعال و بدون نام گروه](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/tracker-without-a-group/evidence/the-crash.txt)
- [همان اجرا با نام گروه](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/tracker-without-a-group/evidence/with-the-group.txt)
- [همان اجرا با tracker دیگر](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/tracker-without-a-group/evidence/tensorboard.txt)
- [flagهای tracker که راهنما استفاده می‌کند و قاعدهٔ مربوط به گروه](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/tracker-without-a-group/evidence/the-command-and-the-rule.txt)
- [محل قرارگرفتن کلید برای اجرای online](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/tracker-without-a-group/evidence/the-key-rule.txt)
- [flagهای tracker دیگر](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/tracker-without-a-group/evidence/tensorboard-command.txt)

## Questions

1. چه نوع باگی باعث `TypeError` می‌شود و این خطا دربارهٔ GPU، engine و image چه چیزی می‌گوید؟
2. کدام flag جا افتاده بود و کدام دو نشانهٔ لاگ نشان می‌دهند که tracker بعد از آن درست کار کرد؟
3. عضو تیم می‌خواهد API key را در آرگومان‌های اجرا بگذارد. دو جایی را نام ببرید که آن کلید در آن‌ها ظاهر می‌شود.
4. کدام tracker به حساب کاربری و شبکه نیاز ندارد و در عوض به چه چیزی نیاز دارد؟
5. تیم حالا داشبورد دارد. چه چیزی را همچنان نگه می‌دارند و چرا؟

## Walkthrough

1. **خطا را بخوانید.** `TypeError: unsupported operand type(s) for +: 'NoneType' and 'str'` یعنی Python دارد یک رشته را با مقداری از نوع `None` جمع می‌کند. تنظیمی که کسی وارد نکرده، قرار است به نامی وصل شود. این خط هیچ ارتباطی با GPU، engine یا وزن‌ها ندارد. اجرا به اولین step نرسید؛ بنابراین فقط کد راه‌اندازی tracker اجرا شد.
2. **اجرای موفق را بخوانید.** همان دستورالعمل با `--wandb-group plain`، `step 0` و `step 1` را ثبت کرد. لاگ `W&B offline mode enabled. Data will be saved locally.` را چاپ کرد و پوشهٔ tracker کنار لاگ‌های اشکال‌زدایی، پوشه‌های `offline-run-` را دارد. راهنما قاعده را مشخص کرده است: `--wandb-group` را نگه دارید؛ چون بدون آن، اجرا هنگام شروع با دقیقاً همین خطا متوقف می‌شود.
3. **tracker دیگر را بخوانید.** همان دستورالعمل با `-e TENSORBOARD_DIR=/root/lab/runs/plain/tb` و `--use-tensorboard`، `Saving tensorboard log to /root/lab/runs/plain/tb.` را ثبت کرد و دو فایل event نوشت. این tracker به یک پوشه و یک flag نیاز دارد، اما نه به حساب کاربری و نه به شبکه؛ برای مشاهدهٔ آن روی میزبان از `tensorboard --logdir` استفاده کنید.
4. **قاعدهٔ کلید را بخوانید.** برای اجرای online، `--wandb-mode offline` را حذف کنید. کلید را از خط فرمان دور نگه دارید، چون فرمان‌ها در history شِل و فهرست پردازه‌ها ثبت می‌شوند و launcher فرمان کامل را در لاگ چاپ می‌کند. `WANDB_API_KEY=<your key>` را در فایلی با مجوز 600 بگذارید و آن را با `--env-file` ارسال کنید. آرگومان‌های اضافی تنها جایی هستند که کلید نباید هرگز در آن‌ها قرار بگیرد.

## Resolution

علت خرابی، یک flag جاافتاده بود: `--wandb-group`. آن را اضافه کنید، تا وقتی حساب کاربری و شبکه لازم نشده‌اند حالت offline را نگه دارید و دو نشانه را بررسی کنید: خط `W&B offline mode enabled` و پوشهٔ `offline-run-`. سپس اجرا به `step 0` و `step 1` می‌رسد، همان‌طور که در بررسی انجام شد. برای تیمی که حساب tracker ندارد، از TensorBoard با یک پوشه و یک flag استفاده کنید و پوشه را روی میزبان باز کنید.

در هر صورت لاگ را نگه دارید. راهنما همهٔ اعداد را از روی لاگ خوانده و نخستین exception اجرای خراب هم در همان‌جاست.

## Wrong turns

- "image خراب است؛ tracker را حذف کنید." همین image با همان دستورالعمل و فقط یک flag اضافه، به `step 1` رسید. خطا از نبودن یک مقدار می‌گوید، نه از نبودن یک library.
- "API key را در آرگومان‌های اضافی بگذارید تا حالت online به‌زور فعال شود." حالت offline علت مشکل نبود و launcher فرمان کامل را در لاگ چاپ می‌کند؛ بنابراین کلید در لاگ، history شِل و فهرست پردازه‌ها قرار می‌گرفت.
- "داشبورد جای لاگ را می‌گیرد." داشبورد معیارها را نشان می‌دهد. لاگ شامل خط‌های شروع، خط‌های engine و نخستین exception در صورت خرابی اجراست.

## Generalize

خطای نوع داده روی `None` هنگام شروع، نشانهٔ تنظیمی است که تعیین نشده؛ سریع‌ترین راه بررسی، مقایسه با دستور مستندشده است. رازها را در فایلی بگذارید که فقط خودتان بتوانید بخوانید و آن‌ها را از طریق محیط به پردازه برسانید، نه از راه آرگومان‌هایی که launcher چاپشان می‌کند. داشبورد نمایی اضافه می‌کند و لاگ همچنان سابقهٔ اصلی می‌ماند.

## Taught in

راهنمای Miles فرمان‌های tracker، قاعدهٔ گروه و قاعدهٔ کلید را در [صفحهٔ خواندن اجرای مدل](/manual-miles-101/read-the-run) آورده است.
