---
id: port-published-on-ipv4-only
title: A published port that answered on one loopback
card: scenarios
kind: incident
level: 1
roles: [agentic-ai-engineer, forward-deployed-ai-engineer]
rounds: [screen, debugging]
tags: [sandbox, ports, ipv6, loopback]
minutes: 15
lessons: []
manuals: [docker-sandboxes-101#s-sbx-exec-cp-and-ports, docker-sandboxes-101#s-ref-sources-and-the-conflicts-register]
practice: []
cheatsheet: []
related: []
updated: 2026-11-03
system:
  version: sbx v0.47.0
  model: none; shell commands inside the sandbox
  hardware: one Mac with the microVM runtime
source:
  - manuals/docker-sandboxes-101/capture/out/05-ports.txt
  - manuals/docker-sandboxes-101/capture/out/05-ports-curl.txt
  - manuals/docker-sandboxes-101/capture/out/05-ports-ls.txt
  - manuals/docker-sandboxes-101/capture/out/05-ports-tcp.txt
  - manuals/docker-sandboxes-101/capture/out/05-ports-unpublish.txt
  - manuals/docker-sandboxes-101/sections/2-2-sbx-exec-cp-and-ports.md
  - manuals/docker-sandboxes-101/sections/r-7-sources-and-the-conflicts-register.md
---

## Situation

یک توسعه‌دهنده سایتی ایستا را از داخل sandbox روی پورت 8080 اجرا می‌کند و با `sbx ports m101-demo --publish 18081:8080` آن را روی host منتشر می‌کند. مرورگری روی host صفحه را باز می‌کند. یک test harness روی همان host می‌گوید نتوانسته وصل شود و در لاگش آمده که تلاش کرده به `::1` وصل شود. توسعه‌دهنده گمان می‌کند سرور داخل sandbox فقط روی یک interface گوش می‌دهد و شروع به ویرایش تنظیماتش می‌کند.

دستور publish و listing آن، همان URL که روی هر دو آدرس loopback دریافت شده، listing در `sbx ls`، یک publish دیگر با پروتکل مشخص‌شده و فراخوانی‌های unpublish را در اختیار دارید.

## Evidence

- [پورتی که بدون مشخص‌کردن پروتکل publish شده و listing آن](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/port-published-on-ipv4-only/evidence/publish-and-list.txt)
- [همان URL روی دو آدرس loopback](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/port-published-on-ipv4-only/evidence/two-loopbacks.txt)
- [binding در ستون PORTSِ sbx ls](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/port-published-on-ipv4-only/evidence/the-ports-column.txt)
- [یک publish با پروتکل مشخص‌شده و listing به‌شکل JSON](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/port-published-on-ipv4-only/evidence/a-dual-stack-publish.txt)
- [دو فراخوانی unpublish و listing خالی](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/port-published-on-ipv4-only/evidence/unpublish.txt)

## Questions

1. کدام سمت اتصال را رد کرد: سرور داخل sandbox یا binding روی host؟ در listing چه چیزی این را نشان می‌دهد؟
2. publish بدون مشخص‌کردن پروتکل به چه چیزی bind می‌شود و این رفتار از کدام release شروع شده است؟
3. چطور publish کنید تا هر دو loopback پاسخ بدهند؟
4. چرا فلگ ‎-p‎ در sbx run هنگام re-attach کمکی نکرد؟
5. چطور binding را حذف می‌کنید و چطور مطمئن می‌شوید که حذف شده است؟

## Walkthrough

1. **ستون پروتکل را بخوانید.** انتشار پورت به `Published 127.0.0.1:18081 -> 8080/tcp4` پاسخ داد و فهرست یک ردیف با نشانی میزبان `127.0.0.1` و پروتکل `tcp4` نشان می‌دهد. اتصال میزبان فقط IPv4 است. اصلاً از سرور داخل چیزی پرسیده نشد.
2. **با دو درخواست بررسی کنید.** `127.0.0.1:18081` کد 200 برمی‌گرداند. اتصال `[::1]:18081` برقرار نمی‌شود و curl با کد 7 خارج می‌شود. سمت مشکل‌دار loopback میزبان است که چیزی روی آن گوش نمی‌دهد.
3. **قاعده را مشخص کنید.** اگر پروتکلی تعیین نکنید، انتشار از `tcp4` استفاده می‌کند؛ پس سمت میزبان فقط `127.0.0.1` است. طبق مستندات، این تغییر در v0.42.0 اعمال شده: پورت منتشرشده دیگر روی `::1` گوش نمی‌دهد، مگر اینکه پروتکل را مشخص کنید. افزونهٔ 2025 هر دو loopback را bind می‌کرد و همین باعث تداخل C39 می‌شود. `sbx ls` همین اتصال را در ستون `PORTS` نشان می‌دهد.
4. **برای هر دو خانواده منتشر کنید.** `--publish 8080/tcp`، `127.0.0.1` و `[::1]` را روی پورت‌های موقت میزبان bind می‌کند و `sbx ports --json` سه رکورد نشان می‌دهد: یک اتصال `tcp4` و دو اتصال `tcp`، یکی برای هر نشانی. اگر harness به پورت ثابتی نیاز دارد، در مشخصات پورت میزبان را تعیین کنید.
5. **مواردی را که دیگر لازم ندارید حذف کنید.** `--unpublish 18081:8080` و `--unpublish <port>:8080/tcp` هرکدام نگاشت خود را حذف می‌کنند و فهرست JSON خالی می‌ماند. `-p` روی `sbx run` فقط هنگام ساخت اعمال می‌شود؛ پس تغییرات بعدی را باید از طریق `sbx ports` انجام دهید.

## Resolution

سرور مشکلی نداشت. اتصال میزبان `tcp4` بود، بنابراین فقط `127.0.0.1` گوش می‌داد و اتصال harness به `::1` هیچ شنونده‌ای پیدا نکرد. انتشار `8080/tcp` با یک پورت ثابت، هر دو loopback را bind می‌کند و harness متصل می‌شود. تغییرات داخل sandbox برگردانده می‌شوند.

## Wrong turns

- "سرور را داخل sandbox به همهٔ رابط‌ها bind کنید." سمت guest از قبل از طریق نگاشت IPv4 پاسخ می‌داد. شنوندهٔ غایب روی loopback میزبان بود.
- "در اجرای بعدی sbx، ‎-p 18081:8080/tcp را پاس بدهید." برای sandbox موجود، این پرچم نادیده گرفته می‌شود. از sbx ports استفاده کنید.
- "IPv6 را در test harness خاموش کنید." این کار جواب می‌دهد، اما قاعدهٔ اتصال را پنهان می‌کند؛ قاعده‌ای که harness بعدی دوباره به آن برمی‌خورد.

## Generalize

وقتی یک کلاینت به سرویس می‌رسد و کلاینت دیگری نه، پیش از دست‌کاری سرویس، نشانی‌هایی را که هرکدام استفاده کرده‌اند مقایسه کنید. نگاشت پورت خانوادهٔ نشانی خودش را دارد و فهرستی که آن را چاپ کند، جلوی یک ساعت تغییر در جای اشتباه را می‌گیرد.

## Taught in

[صفحهٔ پورت‌ها](/manual-docker-sandboxes-101/sbx-exec-cp-and-ports) قاعدهٔ `tcp4` و جدول پروتکل را توضیح می‌دهد و [دفتر ثبت تداخل‌ها](/manual-docker-sandboxes-101/ref-sources-and-the-conflicts-register) این تغییر را با عنوان C39 ثبت کرده است.
