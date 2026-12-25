---
id: readonly-database-inside-the-sandbox
title: A read-only database on a read-write mount
card: scenarios
kind: incident
level: 3
roles: [agentic-ai-engineer, forward-deployed-ai-engineer]
rounds: [debugging, system-design]
tags: [sandbox, microvm, virtiofs, sqlite, docker-agent, mounts]
minutes: 25
lessons: []
manuals: [docker-sandboxes-101#s-docker-agent-run-sandbox-end-to-end, docker-sandboxes-101#s-docker-agent-run-new-and-doctor, docker-sandboxes-101#s-from-docker-sandbox-and-cagent-to-sbx-and-docker-agent, docker-sandboxes-101#s-ref-sources-and-the-conflicts-register]
practice: []
cheatsheet: []
related: []
updated: 2026-11-03
system:
  version: sbx v0.47.0 and docker-agent v1.149.0 on the host, with the main build of docker-agent inside the template
  model: none; the run stopped before its first model call
  hardware: one Mac with the microVM runtime
source:
  - manuals/docker-sandboxes-101/capture/out/27-sandbox-run.txt
  - manuals/docker-sandboxes-101/capture/out/27-data-dir-outside.txt
  - manuals/docker-sandboxes-101/capture/out/27-sqlite-probe.txt
  - manuals/docker-sandboxes-101/capture/out/27-inside.txt
  - manuals/docker-sandboxes-101/capture/out/27-inside-run.txt
  - manuals/docker-sandboxes-101/capture/out/27-kit-cache.txt
  - manuals/docker-sandboxes-101/sections/1-2-docker-agent-run-sandbox-end-to-end.md
  - manuals/docker-sandboxes-101/sections/5-1-docker-agent-run-new-and-doctor.md
  - manuals/docker-sandboxes-101/sections/7-3-from-docker-sandbox-and-cagent-to-sbx-and-docker-agent.md
  - manuals/docker-sandboxes-101/sections/r-7-sources-and-the-conflicts-register.md
---

## Situation

تیمی ایجنت کدنویسی‌اش را با `--sandbox` اجرا می‌کند تا ابزارهای `shell` و `filesystem` آن داخل یک microVM کار کنند و مدل روی میزبان بماند. نخستین اجرای sandboxشده روی Mac یکی از توسعه‌دهنده‌ها، خلاصهٔ راه‌اندازی را چاپ می‌کند، ایمیج قالب را دریافت می‌کند، sandbox را می‌سازد و پیش از پاسخ‌دادن ایجنت با کد خروج 1 تمام می‌شود. خطا به session store اشاره می‌کند: migration نتوانسته جدولی بسازد، چون پایگاه داده فقط‌خواندنی بوده است. sandbox همچنان در وضعیت اجرا فهرست شده است.

تیم در کانال سه دسته می‌شود. یکی از مهندسان می‌گوید ایمیج قالب خراب است و می‌خواهد یک tag قدیمی‌تر را ثابت کند. یکی می‌گوید احتمالاً workspace اشتباهی فقط‌خواندنی mount شده است. دیگری می‌گوید SQLite در guest نصب نیست. پیش از تلاش دوم، توسعه‌دهنده خروجی راه‌اندازی، اجرای دومی با دایرکتوری‌های state در حالت پیش‌فرض و یک shell داخل VM در حال اجرا را در اختیارتان می‌گذارد.

## Evidence

- [اجرای sandboxشده، فلگ‌های state آن و خلاصهٔ راه‌اندازی](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/readonly-database-inside-the-sandbox/evidence/the-command-and-its-mounts.txt)
- [پنج خط آخر اجرای sandboxشده](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/readonly-database-inside-the-sandbox/evidence/the-error-that-ended-the-run.txt)
- [همان اجرا با دایرکتوری‌های state در حالت پیش‌فرض](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/readonly-database-inside-the-sandbox/evidence/a-data-directory-outside-the-workspace.txt)
- [یک نوشتن سادهٔ SQLite داخل VM و سپس mountهای workspace](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/readonly-database-inside-the-sandbox/evidence/a-sqlite-write-and-the-mounts.txt)
- [auto-kitای که docker-agent زیر workspace قرار داده](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/readonly-database-inside-the-sandbox/evidence/what-the-staged-kit-holds.txt)
- [نسخهٔ باینری agent داخل VM](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/readonly-database-inside-the-sandbox/evidence/the-agent-binary-inside.txt)
- [همان فایل agent که دستی داخل VM اجرا شده](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/readonly-database-inside-the-sandbox/evidence/the-run-that-worked-inside.txt)

## Questions

1. دایرکتوری داده کجا بود و کدام mount آن را دربر می‌گرفت؟
2. خلاصه سه mount را فقط‌خواندنی نشان می‌دهد. آیا هیچ‌کدام خطا را توضیح می‌دهد؟
3. آزمایش SQLite چه چیزی به پیام خطا اضافه می‌کند؟
4. چرا اجرای دوم پیش از ساخت هر چیزی شکست خورد؟
5. فهرست آخر مربوط به اجرایی است که کامل شده. چه چیزی را ثابت می‌کند و چه چیزی را ثابت نمی‌کند؟
6. امروز این ایجنت را چطور در sandbox روی این میزبان اجرا می‌کنید و چه موردی را گزارش می‌کنید؟

## Walkthrough

1. **اول فلگ‌های state را بخوانید.** یادداشت بعد از دستور می‌گوید دایرکتوری‌های config، data و cache زیر `.m101/` و داخل workspace قرار دارند. خطا از session store می‌آید که در دایرکتوری data است؛ بنابراین فایل پایگاه داده روی mount مربوط به workspace قرار دارد.
2. **چهار خط workspace را بخوانید.** workspace روی `(rw)` است. دایرکتوری فایل agent، کیت stageشده زیر `.m101/cache/sandbox-kits/<hash>` و `.m101/cfg` روی `(ro)` هستند. دایرکتوری data هیچ‌یک از این سه مسیر نیست؛ پس حالت mountها شکست را توضیح نمی‌دهد.
3. **با آزمایش، فلگ‌های mount را رد کنید.** داخل VM، نوشتن سادهٔ `sqlite3` با Python زیر `.m101/probe/` با همان پیام `attempt to write a readonly database` شکست می‌خورد. جدول mount در خط‌های بعدی workspace را mountای از نوع `virtiofs` با `rw` نشان می‌دهد. کرنل mount را قابل‌نوشتن گزارش می‌کند، اما SQLite همچنان نمی‌تواند از طریق آن پایگاه داده بنویسد. ایراد بین SQLite و این mount است، نه در تنظیمات sandbox و نه به‌دلیل نبودن یک بسته: آزمایش `sqlite3` را import کرد و بدون خطا وصل شد.
4. **بخوانید چرا حالت پیش‌فرض راه فراری نیست.** اجرا با دایرکتوری‌های state پیش‌فرض پیش از ساخت sandbox رد شد: `--data-dir` باید داخل workspace قابل‌نوشتن باشد. بنابراین launcher پایگاه داده را روی تنها mountی قرار می‌دهد که SQLite روی این میزبان نمی‌تواند در آن بنویسد.
5. **کیت را از store جدا کنید.** auto-kit مرحله‌بندی‌شده یک `manifest.json` شامل `agent_ref` و `built_at`، به‌علاوهٔ `prompt_files` و `skills` دارد. هیچ‌چیز در آن پایگاه داده‌ای را پیکربندی نمی‌کند. قالب `docker-agent version main` را اجرا می‌کند، نه نسخه‌ای را که میزبان اجرا می‌کند؛ بنابراین tag ایمیج هم مورد دومی است که باید ثبت شود. بااین‌حال، آزمایش برای هر برنامه‌ای شکست می‌خورد و ساخت متفاوتی از agent نتیجه را تغییر نمی‌دهد.
6. **مسیر مدل را با اجرای دستی ثابت کنید.** وقتی همان فایل agent را داخل VM و با سه دایرکتوری state زیر `/tmp/m101` اجرا کردند ــ یعنی روی فایل‌سیستم خود guest، نه روی یک mount ــ پاسخ داد و با کد خروج 0 تمام شد: README یک خط دارد. از طریق proxy به provider در `host.docker.internal:12434` دسترسی پیدا شد. پس مسیر مدل، allowlist و فایل agent سالم‌اند. فقط محل session store مشکل دارد.

## Resolution

session store نتوانست بنویسد، چون SQLite نمی‌تواند از طریق mount مربوط به workspace از نوع `virtiofs` روی این میزبان در پایگاه داده بنویسد، هرچند `mount` آن را `rw` نشان می‌دهد. launcher دایرکتوری data را داخل آن workspace می‌خواهد؛ بنابراین روی این ماشین، اجرای `--sandbox` جایی پشتیبانی‌شده برای store ندارد. خود sandbox کار کرد: اجرایی که دستی داخل VM و با state زیر `/tmp/m101` شروع شد، با پاسخ درست کامل شد و همان فایل agent از طریق proxy به مدل رسید.

اقدام‌ها:

1. در هر میزبان جدید، پیش از استفاده از launcher با `--sandbox`، طبق چک‌لیست راهنما، از shell داخل VM نوشتن SQLite در workspace را آزمایش کنید.
2. تا وقتی قاعدهٔ دایرکتوری data تغییر نکرده، agent را با `sbx exec` و با قرارگرفتن `--data-dir` روی فایل‌سیستم guest، دستی داخل VM اجرا کنید و launcher میزبان را برای ماشین‌هایی نگه دارید که آزمایش روی آن‌ها موفق است.
3. وقتی کارتان تمام شد، sandbox را با `sbx rm` حذف کنید؛ چون launcher بعد از خطا آن را در حال اجرا باقی می‌گذارد.
4. دو مورد باز را ثبت کنید: قالب، buildِ `main` را اجرا می‌کند، نه نسخهٔ pinشده؛ و اجرا هیچ safety modeای چاپ نکرده است، پس mode مورد استفاده در اجرای sandboxشده نامعلوم می‌ماند؛ این همان تعارض C62 در راهنماست.

## Wrong turns

- "workspace فقط‌خواندنی mount شده بود." خلاصه آن را rw نشان می‌دهد و جدول mount داخل VM هم همین را تأیید می‌کند. سه mount فقط‌خواندنی، دایرکتوری فایل agent، کیت مرحله‌بندی‌شده و دایرکتوری config هستند و پایگاه داده زیر هیچ‌یک از آن‌ها نیست.
- "یک tag قدیمی‌تر برای قالب pin کنید." آزمایش برای یک اسکریپت سادهٔ Python که اصلاً agent ندارد هم شکست می‌خورد؛ پس ساخت agent علت نیست. ساخت اصلی ارزش ثبت تیکت را دارد، نه اینکه راه‌حل باشد.
- "دایرکتوری data را به مسیر پیش‌فرض میزبان منتقل کنید." launcher دایرکتوری data بیرون از workspace قابل‌نوشتن را پیش از ساخت هر چیزی رد می‌کند.
- "SQLite در guest نصب نیست." آزمایش ماژول را import کرد و پایگاه داده را باز کرد. نوشتن اول بود که شکست خورد.

## Generalize

وقتی برنامه‌ای روی مسیری خطای دسترسی می‌دهد که سیستم آن را قابل‌نوشتن نشان می‌دهد، همان عملیات را با کوچک‌ترین برنامه‌ای که انجامش می‌دهد، روی همان مسیر و بیرون از محصول تکرار کنید. اگر آنجا هم شکست خورد، منشأ ایراد از تنظیمات محصول به لایهٔ زیرین آن منتقل می‌شود؛ اگر موفق شد، دامنهٔ مشکل به خود محصول محدود می‌شود. بعد بررسی کنید آیا محصول راهی برای عبور از آن لایه دارد و اگر ندارد، قاعدهٔ دقیقی را که مانع شماست ثبت کنید.

## Taught in

[اجرای سرتاسری](/manual-docker-sandboxes-101/docker-agent-run-sandbox-end-to-end) در راهنما این شکست و آزمایش را ثبت می‌کند، [صفحهٔ اجرا](/manual-docker-sandboxes-101/docker-agent-run-new-and-doctor) فلگ‌های state را توضیح می‌دهد و [فهرست تعارض‌ها](/manual-docker-sandboxes-101/ref-sources-and-the-conflicts-register) تعارض C62 را باز نگه می‌دارد.
