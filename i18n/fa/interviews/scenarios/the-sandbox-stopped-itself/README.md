---
id: the-sandbox-stopped-itself
title: The sandbox stopped itself
card: scenarios
kind: incident
level: 1
roles: [agentic-ai-engineer, forward-deployed-ai-engineer]
rounds: [screen, debugging]
tags: [sandbox, lifecycle, auto-stop, daemon-log]
minutes: 15
lessons: []
manuals: [docker-sandboxes-101#s-sbx-run-create-stop-and-rm, docker-sandboxes-101#s-kit-tck-diagnose-and-the-claims-this-manual-checked]
practice: []
cheatsheet: []
related: []
updated: 2026-11-03
system:
  version: sbx v0.47.0
  model: none; shell commands inside the sandbox
  hardware: one Mac with the microVM runtime
source:
  - manuals/docker-sandboxes-101/capture/out/04-auto-stop.txt
  - manuals/docker-sandboxes-101/capture/out/04-prune.txt
  - manuals/docker-sandboxes-101/sections/2-1-sbx-run-create-stop-and-rm.md
  - manuals/docker-sandboxes-101/sections/7-4-kit-tck-diagnose-and-the-claims-this-manual-checked.md
---

## Situation

توسعه‌دهنده‌ای روی یک repository یک shell sandbox باز می‌کند، نصب طولانی dependencyها را شروع می‌کند و برای رفتن به جلسه، terminal را می‌بندد. یک ساعت بعد `sbx ls`، sandbox را با وضعیت `stopped` نشان می‌دهد. نصب تمام نشده بود و هیچ خطایی در جاهایی که توسعه‌دهنده بررسی کرد چاپ نشده بود. او نتیجه می‌گیرد که daemon از کار افتاده یا کسی sandbox را حذف کرده و می‌خواهد آن را از ابتدا بسازد.

دو فهرست، خط‌های log مربوط به daemon برای آن sandbox و خروجی یک stop صریح و یک prune از روزی دیگر را در اختیار دارید.

## Evidence

- [sbx ls پیش و پس از بسته‌شدن آخرین session](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/the-sandbox-stopped-itself/evidence/running-then-stopped.txt)
- [دو خط auto-stop در log مربوط به daemon برای m101-demo](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/the-sandbox-stopped-itself/evidence/the-daemon-log.txt)
- [یک stop صریح، یک prune و فهرست پس از آن](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/the-sandbox-stopped-itself/evidence/stop-prune-and-the-empty-list.txt)

## Questions

1. آیا sandbox از کار افتاد، حذف شد یا متوقف شد؟ کدام فهرست موضوع را روشن می‌کند؟
2. دو خط log مربوط به daemon چه چیزی را نشان می‌دهند و در چه سطحی ثبت شده‌اند؟
3. پس از stop چه چیزی باقی می‌ماند و چه چیزی از بین می‌رود؟
4. چطور دوباره وارد این sandbox می‌شوید و prune چه کاری می‌کرد؟
5. چطور کاری می‌کنید که job پس از قطع اتصال همچنان اجرا شود؟

## Walkthrough

1. **وضعیت را بخوانید.** فهرست اول `running` را نشان می‌دهد و فهرست دوم `stopped` را. sandbox حذف‌شده در فهرست نمی‌آید. daemon ازکارافتاده نمی‌توانست به `sbx ls` پاسخ دهد. sandbox متوقف شده است.
2. **log مربوط به daemon را بخوانید.** هر دو خط `INFO` هستند، نه خطا. خط اول می‌گوید مهلت grace برای auto-stop به پایان رسیده و runtime در حال توقف است. خط دوم می‌گوید پس از قطع اتصال آخرین session، runtime به‌طور خودکار متوقف شده است. عامل توقف، بسته‌شدن terminal بود: آن terminal آخرین session بود. هر خط نسخهٔ daemon را هم دارد؛ بنابراین می‌دانید کدام release این کار را انجام داده است.
3. **بدانید stop چه چیزهایی را نگه می‌دارد.** دستور stop صریح `state preserved` و دستور restart را چاپ می‌کند. راهنما مواردی را فهرست می‌کند که با stop و restart باقی می‌مانند: packageهای نصب‌شده، Docker imageها، تغییرات پیکربندی، تاریخچهٔ commandها و فایل‌های workspace که روی mount نیستند. فرایند در حال اجرا در این فهرست نیست؛ بنابراین نصب با microVM از بین رفت.
4. **درست برگردید.** `sbx run --name m101-demo` دوباره وصل می‌شود و sandbox متوقف‌شده را راه می‌اندازد. `sbx prune` آن را حذف می‌کرد: در capture، هر دو sandbox متوقف‌شده را پاک کرد و فهرست را خالی گذاشت؛ `rm` و `prune` هم secretهای وابسته به sandbox را حذف می‌کنند.
5. **عمداً آن را در حال اجرا نگه دارید.** اجرای `sbx run -d` روی یک sandbox موجود باعث می‌شود پس از قطع اتصال sessionها همچنان اجرا بماند، تا وقتی که آن را متوقف یا حذف کنید. یک kit هم می‌تواند capability مربوط به `long-running@1` را برای همین کار اعلام کند. دفتر ثبت راهنما auto-stop را مشاهده‌شده اما مستندنشد‌ه علامت زده است؛ بنابراین انتظار نداشته باشید صفحه‌ای درباره‌اش هشدار دهد.

## Resolution

daemon پس از بسته‌شدن آخرین session و سپری‌شدن مهلت grace، عمداً sandbox را متوقف کرد و log آن این موضوع را در سطح INFO نشان می‌دهد. چیزی از کار نیفتاد و چیزی حذف نشد. توسعه‌دهنده با `sbx run --name` دوباره وصل می‌شود، می‌بیند packageهایی که نصبشان تمام شده بود همچنان هستند و نصب را از سر می‌گیرد. برای job طولانی بعدی، sandbox را در حالت detached راه می‌اندازد تا هیچ sessionای آخرین session نباشد. تا وقتی واقعاً نخواهند sandboxی حذف شود، prune را وارد runbook نمی‌کنند.

## Wrong turns

- "برای پاک‌سازی sbx prune را اجرا کنید و بعد sandbox را دوباره بسازید." prune همهٔ sandboxهای متوقف‌شده را همراه با state و secretهایشان حذف می‌کند. sandboxی که می‌خواهید دوباره به آن دسترسی پیدا کنید، دقیقاً همان sandbox متوقف‌شده است.
- "daemon از کار افتاده است." دو خط INFO ثبت کرده و به فهرست پاسخ داده است. اگر daemon از کار افتاده بود، فهرست دوم در دسترس نبود.
- "یک sandbox جدید با همان نام بسازید." این نام متعلق به sandbox متوقف‌شده است و sandbox جدید state نصب‌شده را از دست می‌دهد. به‌جایش دوباره وصل شوید.

## Generalize

وقتی چیزی که راه انداخته‌اید ناپدید می‌شود، بپرسید متوقف شده، از کار افتاده یا حذف شده است و پیش از بازسازی هر چیزی، log مؤلفه‌ای را بخوانید که چرخهٔ عمر آن را مدیریت می‌کند. پلتفرمی که کار بیکار را خودکار متوقف می‌کند، دوباره هم همین کار را خواهد کرد. فلگ یا capabilityای را پیدا کنید که کار را طولانی‌مدت نگه می‌دارد و عمداً از آن استفاده کنید.

## Taught in

[صفحهٔ چرخهٔ عمر](/manual-docker-sandboxes-101/sbx-run-create-stop-and-rm) auto-stop و مواردی را که با stop باقی می‌مانند ثبت می‌کند؛ [دفتر ثبت ادعاها](/manual-docker-sandboxes-101/kit-tck-diagnose-and-the-claims-this-manual-checked) هم رفتار را مشاهده‌شده ارزیابی می‌کند، بدون آن‌که صفحه‌ای از vendor پشتوانه‌اش باشد.
