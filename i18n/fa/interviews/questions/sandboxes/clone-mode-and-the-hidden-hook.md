---
id: clone-mode-and-the-hidden-hook
title: A clean diff and a new pre-commit hook
card: sandboxes
kind: debug
level: 2
roles: [agentic-ai-engineer, applied-ai-engineer, forward-deployed-ai-engineer]
rounds: [debugging, system-design]
tags: [sandbox, workspace, clone-mode, git, supply-chain]
minutes: 8
lessons: []
manuals: [docker-sandboxes-101#s-clone-and-run-sandbox-source]
practice: []
cheatsheet: [docker-sandboxes, coding-agents]
related: [sandboxes/hypervisor-is-the-boundary]
updated: 2026-11-03
---

اجازه می‌دهید یک ایجنت شبانه در مخزن و داخل sandbox کار کند، با mount پیش‌فرض workspace. صبح `git diff` پاک است و فایل تازه‌ای در `.git/hooks/pre-commit` قرار دارد. توضیح دهید ایجنت چطور فایلی نوشته که هیچ diffای نشانش نمی‌دهد، کدام حالت workspace جلوی این کار را می‌گیرد و در آن حالت commitهای ایجنت چطور همچنان به دست شما می‌رسند.

## Short answer

در mount پیش‌فرض، مسیر میزبان به‌صورت read-write و در همان مسیر مطلق داخل VM mount می‌شود؛ بنابراین ایجنت می‌تواند هر چیزی در درخت را ویرایش کند، از جمله Git hookها، پیکربندی CI، اسکریپت‌های `package.json` و تنظیمات ایجنت؛ و hookی در `.git/hooks` هرگز در `git diff` دیده نمی‌شود. `--clone` هنگام ساخت، ایجنت را روی یک clone خصوصی اجرا می‌کند و مخزن میزبان را در `/run/sandbox/source` به‌صورت read-only وارد VM می‌کند؛ بنابراین push به میزبان رد می‌شود. commitها از طریق git daemon داخل VM برمی‌گردند؛ `sbx` آن را روی یک پورت loopback منتشر می‌کند و آن را با نام remote `sandbox-<name>` در مخزن میزبان ثبت می‌کند. پس پیش از حذف sandbox، آن remote را fetch کنید.

## Full answer

### سه حالت workspace

| حالت | آنچه ایجنت می‌بیند | آنچه می‌تواند در میزبان تغییر دهد |
|---|---|---|
| mount مستقیم | دایرکتوری میزبان در همان مسیر، `virtiofs`، به‌صورت read-write | همه‌چیز در درخت، از جمله hookها |
| بدون mount | دایرکتوری کاری template، `/home/agent/workspace` | هیچ‌چیز |
| `--clone` | یک clone خصوصی در همان مسیر روی volume مستقل ext4، `origin` در `/run/sandbox/source` | هیچ‌چیز؛ mount منبع read-only است |

مسیرهای اضافی پس از مسیر اول می‌آیند و `:ro` یکی از آن‌ها را read-only می‌کند، حتی اگر یک فایل تکی باشد. `sbx run` بدون مسیر، دایرکتوری جاری را mount می‌کند و همین دام سؤال است.

### آنچه اجرای ثبت‌شدهٔ clone نشان داد

درون محیط، `touch /run/sandbox/source/x` با `Read-only file system` شکست خورد و یک `git push` به `origin` با `remote unpack failed` تمام شد. git daemon درون محیط روی 9418 گوش می‌دهد و CLI دو fetch refspec را در `.git/config` میزبان می‌نویسد؛ درنتیجه یک fetch، `refs/remotes/sandbox-<name>/<branch>` و `refs/sandboxes/<name>/<branch>` را به‌روز می‌کند. `sbx rm` remote و daemon را حذف می‌کند و دستور بازیابی را چاپ می‌کند؛ و کپی `refs/sandboxes` از fetch قبلی پس از حذف باقی ماند. `sbx stop` daemon را متوقف می‌کند و با راه‌اندازی مجدد، پورت جدیدی اختصاص می‌دهد و URL مربوط به remote را بازنویسی می‌کند.

### حالت clone چه کاری نمی‌کند

این حالت جلوی نوشتن را می‌گیرد، نه خواندن را. فایل `.env` بدون رهگیری درون مخزن، از داخل clone قابل‌خواندن است؛ پس فایل‌های محرمانه را از مخزنی که در sandbox clone می‌کنید بیرون نگه دارید. این flag در v0.31.0 جایگزین `--branch` شد و هنگام اتصال مجدد کاری نمی‌کند؛ بنابراین تصمیم هنگام `sbx create` گرفته می‌شود.

## Follow-ups

- **Level 2:** می‌توانید sandbox موجودی را به حالت clone تغییر دهید؟ Expected: نه؛ حالت هنگام ساخت ثابت می‌شود و flag هنگام اتصال مجدد اثری ندارد؛ پس sandbox را حذف و دوباره ایجاد کنید.
- **Level 3:** ایجنت داخل محیط روی `main` commit کرد. پس از fetch، آن commit در کجای میزبان است؟ Expected: روی `refs/remotes/sandbox-<name>/main` و `refs/sandboxes/<name>/main`، نه روی `main` خود میزبان.
- **Level 3:** یک بار fetch کردید و بعد sandbox را حذف کردید. چه چیزی را می‌توانید بازیابی کنید؟ Expected: commitهای fetch‌شده؛ `refs/sandboxes/<name>/<branch>` باقی می‌ماند و `git branch <local> refs/sandboxes/<name>/<branch>` آن را بازیابی می‌کند. commitهایی که پس از آخرین fetch ایجاد شده‌اند همراه clone از بین می‌روند، پس پیش از `sbx rm`، fetch کنید.
- **Level 4:** حالت clone چه خطری را باز می‌گذارد و چطور آن را می‌بندید؟ Expected: خواندن؛ فایل‌های بدون رهگیری مثل `.env` از طریق mount فقط‌خواندنی قابل‌مشاهده‌اند، پس آن‌ها را بیرون مخزن نگه دارید یا مسیر محدودتری را mount کنید.

## Wrong answers

- "`git status` می‌توانست hook را نشان دهد." فایل‌های زیر `.git/` جزو درخت کاری نیستند؛ نه `status` و نه `diff` آن‌ها را فهرست می‌کنند.
- "مخزن را `:ro` mount کنید و بگذارید ایجنت commit کند." mount فقط‌خواندنی، commitهای خود ایجنت را هم مسدود می‌کند؛ حالت clone یک clone قابل‌نوشتن به ایجنت می‌دهد و میزبان را فقط‌خواندنی نگه می‌دارد.
- "از `--branch` استفاده کنید تا ایجنت روی یک branch کار کند." آن flag حذف شده و حالا با راهنمای استفاده از `--clone` خطا می‌دهد.

## Taught in

[بخش حالت clone](/manual-docker-sandboxes-101/clone-and-run-sandbox-source) push ردشده، دو refspec و refهای باقی‌مانده را ثبت می‌کند.
