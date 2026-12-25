---
id: readonly-database-in-the-sandbox
title: Three failures in one sandboxed agent run
card: sandboxes
kind: debug
level: 3
roles: [agentic-ai-engineer, forward-deployed-ai-engineer]
rounds: [debugging, coding]
tags: [sandbox, agent-runtime, virtiofs, sqlite, allowlist]
minutes: 10
lessons: []
manuals: [docker-sandboxes-101#s-docker-agent-run-sandbox-end-to-end, docker-sandboxes-101#s-sbx-and-docker-agent]
practice: []
cheatsheet: [docker-sandboxes, agent-harness]
related: [sandboxes/blocked-host-reads-as-timeout, sandboxes/sentinel-is-not-the-key]
updated: 2026-11-03
---

`docker-agent run --sandbox agent.yaml` خلاصه‌ای از اجرا چاپ می‌کند، VM را می‌سازد و با `Error: creating session store: migration failed even after database reset: failed to create migrations table: attempt to write a readonly database (1032)` خارج می‌شود. تلاش قبلی به‌دلیل اشارهٔ `--data-dir` به دایرکتوری home رد شد و اولین فراخوانی مدل در آن روز `403 Blocked by network policy` را برگرداند. هر سه مورد را توضیح دهید و بگویید خلاصهٔ اجرا پیش از شروع باید چه چیزی را به شما نشان می‌داد.

## Short answer

سه علت وجود دارد و هیچ‌کدام به فایل ایجنت مربوط نیست. وقتی `--sandbox` فعال است، دایرکتوری داده‌ای بیرون از workspace پذیرفته نمی‌شود، چون فقط workspace از داخل VM قابل‌نوشتن است. خطای 403 یعنی میزبان مدل در فهرست مجاز دائمی نبود: `docker-agent sandbox allow localhost:12434` این مشکل را رفع می‌کند و درگاه `localhost` است، چون پراکسی پیش از بررسی قانون، `host.docker.internal` را به `localhost` بازنویسی می‌کند. مشکل پایگاه دادهٔ فقط‌خواندنی از آن‌جا بود که SQLite روی این میزبان نمی‌توانست از طریق mount مربوط به workspace با نوع `virtiofs` بنویسد، هرچند `mount` آن را با وضعیت `rw` نشان می‌دهد؛ یک نوشتن سادهٔ `sqlite3` روی همان mount هم به همان شکل شکست می‌خورد و پس از خطا VM همچنان فعال می‌ماند، پس باید خودتان آن را حذف کنید.

## Full answer

### اول خلاصهٔ اجرا را بخوانید

خلاصه همه‌چیزهایی را که اجرا به آن‌ها اعتماد می‌کند نام می‌برد: `Models gateway: none configured`، میزبان کاتالوگی که برای پراکسی مجاز شده، فهرست مجاز کاربر با میزبان‌هایی که اضافه کرده‌اید، سپس نام sandbox، mountها و حالت‌هایشان، image و منابع. در اجرای ثبت‌شده، workspace برابر `rw` بود و دایرکتوری فایل ایجنت، کیت stageشده در `.m101/cache/sandbox-kits/<hash>` و دایرکتوری پیکربندی همگی `ro` بودند. image برابر `docker/docker-agent-sbx-templates:latest` بود و `cpu 10` و `memory 32 GiB` را داشت. هر خطای بعدی با یکی از همین ردیف‌ها توضیح داده می‌شود.

### دایرکتوری داده

کیت جمع‌آوری، runtime را با `--data-dir`، `--cache-dir` و `--config-dir` از `~/.cagent` دور نگه می‌دارد. با `--sandbox`، پیام رد شدن `--data-dir must be inside the sandbox's writable workspace` است؛ بنابراین هر سه مورد را زیر `.m101/` در workspace قرار دادند. این کار پایگاه دادهٔ جلسه را روی mount گذاشت و باعث شکست سوم شد.

### میزبان مدل و پراکسی

داخل VM، `127.0.0.1` همان VM است؛ بنابراین provider فایل ایجنت به `host.docker.internal:12434` اشاره می‌کند. درخواست از `HTTP_PROXY` در `gateway.docker.internal:3128` خارج می‌شود، چون آن میزبان در `NO_PROXY` نیست و پراکسی sandbox نام را به `localhost` تبدیل می‌کند. بنابراین قانون باید `localhost:12434` را مشخص کند. فهرست مجاز داخل VM خالی به‌نظر می‌رسد، چون میزبان‌های مجاز به‌صورت قوانین پراکسی روی میزبان وارد می‌شوند، نه به‌شکل فهرستی داخل VM. کلیدهای provider داخل VM مقدار `proxy-managed` دارند.

### پایگاه دادهٔ فقط‌خواندنی

دایرکتوری داده روی mount مربوط به workspace قرار دارد که با وضعیت `rw` فهرست شده است. SQLite نتوانست جدول migrations را آن‌جا بسازد و یک بررسی `sqlite3` در Python روی همان mount هم دقیقاً به همان شکل شکست خورد؛ پس مشکل از مسیر نوشتن روی `virtiofs` در این میزبان است، نه از ایجنت. این بررسی با اجرای دستی همان فایل ایجنت داخل VM و قراردادن داده‌های وضعیت زیر `/tmp/m101` ثابت کرد باقی مسیر درست است: فراخوانی مدل از طریق پراکسی انجام شد و پاسخ درست بود. runtime هنگام خطا خارج می‌شود، اما VM را متوقف یا حذف نمی‌کند؛ `sbx ls` همچنان آن را با وضعیت `running` نشان می‌دهد و `sbx rm --force` آن را متوقف می‌کند. اجرای بعدی از همان workspace، VM را دوباره استفاده می‌کند؛ مگر اینکه مجموعهٔ mountها تغییر کرده باشد.

## Follow-ups

- **Level 3:** چرا `127.0.0.1:12434` در فایل ایجنت داخل VM شکست می‌خورد، اما روی میزبان کار می‌کند؟ Expected: loopback داخل VM به خود VM اشاره می‌کند؛ از `host.docker.internal` استفاده کنید و `localhost:12434` را مجاز کنید، چون پراکسی نام را بازنویسی می‌کند.
- **Level 3:** میزبانی را مجاز کردید، اما ایجنت داخل VM فهرست مجاز خالی نشان می‌دهد. آیا قانون اعمال نشده؟ Expected: نه؛ قانون در پراکسی میزبان قرار دارد و فهرست داخل VM محل اعمال محدودیت نیست.
- **Level 4:** چطور ثابت می‌کنید خطای SQLite از mount است؟ Expected: یک نوشتن `sqlite3` در Python روی همان mount دقیقاً به همان شکل شکست می‌خورد، `mount` همچنان `rw` را نشان می‌دهد و همان ایجنت با قراردادن وضعیت زیر `/tmp` داخل VM اجرا می‌شود.
- **Level 4:** اجرای ناموفق چه چیزی به‌جا می‌گذارد و چه چیزی آن را پاک می‌کند؟ Expected: یک VM در حال اجرا که runtime نه متوقفش می‌کند و نه حذفش؛ با `sbx rm`، sandbox را متوقف کنید یا انتظار داشته باشید اجرای بعدی دوباره از آن استفاده کند.

## Wrong answers

- "workspace فقط‌خواندنی است؛ پس مجوزهایش را تغییر دهید." mount از نوع `rw` است؛ مشکل از مسیر نوشتن SQLite روی mount است و یک بررسی مستقیم هم آن را بازتولید می‌کند.
- "همان‌طور که راهنما پیشنهاد می‌کند، `--data-dir` را به دایرکتوری home اشاره دهید." با `--sandbox`، این کار رد می‌شود؛ فقط workspace قابل‌نوشتن است.
- "`host.docker.internal:12434` را مجاز کنید." پراکسی پیش از بررسی، نام را به `localhost` تبدیل می‌کند؛ پس قانون باید `localhost` را مشخص کند.

## Taught in

[بخش اجرای سرتاسری](/manual-docker-sandboxes-101/docker-agent-run-sandbox-end-to-end) هر سه خطا و خلاصهٔ اجرا را ثبت کرده و [بخش اول](/manual-docker-sandboxes-101/sbx-and-docker-agent) دو مسیر راه‌اندازی را نام می‌برد.
