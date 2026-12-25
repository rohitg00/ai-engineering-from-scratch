---
id: sentinel-is-not-the-key
title: The key reads proxy-managed and the agent still works
card: sandboxes
kind: concept
level: 1
roles: [agentic-ai-engineer, applied-ai-engineer, forward-deployed-ai-engineer]
rounds: [screen, debugging]
tags: [sandbox, secrets, proxy, sentinel, credentials]
minutes: 6
lessons: []
manuals: [docker-sandboxes-101#s-sbx-secret-set-import-and-set-custom, docker-sandboxes-101#s-sbx-and-docker-agent]
practice: []
cheatsheet: [docker-sandboxes]
related: [sandboxes/hypervisor-is-the-boundary]
updated: 2026-11-03
---

ایجنتی درون یک sandbox محیطش را چاپ می‌کند. مقدار متغیر کلید ارائه‌دهنده `proxy-managed` است و `GH_TOKEN` شبیه توکن واقعی‌ای به نظر می‌رسد که با `gho_sbxproxymanaged` شروع می‌شود. توسعه‌دهنده کلید واقعی را در `~/.zshrc` export کرده بود و وقتی این کار جواب نداد، `-e KEY=value` را پاس داد. توضیح دهید ایجنت چه چیزی در اختیار دارد، مقدار واقعی کجا نگهداری می‌شود و درخواست چطور همچنان با یک کلید معتبر به ارائه‌دهنده می‌رسد.

## Short answer

ایجنت یک placeholder در اختیار دارد، نه خود مقدار را. سه قالب sentinel وجود دارد: `proxy-managed` برای کلیدهای ارائه‌دهنده، یک `gho_sbxproxymanaged000000000000000000000` شبیه توکن برای `GH_TOKEN` و `sbx-cs-<rand>` برای secretهای سفارشی. مقدار در مخزن میزبان، macOS Keychain، Windows Credential Manager یا Linux Secret Service نگهداری می‌شود و پراکسی میزبان پس از خروج درخواست از VM، فقط برای درخواستی که به میزبانی می‌رود که secret به آن متصل شده، placeholder را با مقدار واقعی جایگزین می‌کند. از v0.35.0 به بعد، محیط میزبان خوانده نمی‌شود و `-e` یک متغیر ساده را پاس می‌دهد، نه یک secret را.

## Full answer

### سه راه برای واردکردن مقدار و یکی که راه secret نیست

`sbx secret set` مقداری را با یکی از 13 نام سرویس ذخیره می‌کند؛ از `-t`، stdin، `--command` یا `--ref`. `--refresh` زمان cache را با مقدار پیش‌فرض 55 دقیقه تعیین می‌کند. `sbx secret import` محیط میزبان را یک‌بار می‌خواند، هر گزینه را با پیش‌نمایش 4 نویسهٔ آخر نشان می‌دهد و مواردی را که می‌پذیرید ذخیره می‌کند. `sbx secret set-custom` یک مقدار را به مقصدهای `--host` و یک نام دلخواه `--env` متصل می‌کند.

`-e KEY=VALUE` مسیر چهارم است و مسیر secret نیست. متغیر به‌شکل متن ساده وارد نشست ایجنت می‌شود و بعداً یک `sbx template save` آن را همراه همهٔ فایل‌های دیگر در فایل‌سیستم کانتینر کپی می‌کند.

### گیرنده روی میزبان چه چیزی دید

اجرای ثبت‌شده یک secret سفارشی را به `host.docker.internal` و `localhost` متصل کرد، گیرنده‌ای را روی میزبان در `127.0.0.1:18080` اجرا کرد و از داخل، درخواست‌هایی فرستاد که در سه جا placeholder داشتند. گیرنده مقدار واقعی را درون `Bearer`، در یک هدر `X-Demo` و به‌عنوان کل مقدار `Authorization` ثبت کرد. پس جایگزینی روی HTTP ساده انجام می‌شود و در هر جای درخواستی که به یک میزبانِ متصل‌شده می‌رود، زیررشته جایگزین می‌شود.

درخواست چهارم به نامی رفت که در `NO_PROXY` فهرست شده بود؛ بنابراین curl پراکسی فوروارد را نادیده گرفت. مسیر شفاف جلوی آن را گرفت و چیزی را جایگزین نکرد. sandbox موجود متغیر سفارشی جدید را دریافت نکرد؛ secret سفارشی فقط به sandboxهای جدید می‌رسد. حذف آن برای sandboxهای در حال اجرا فوری است.

### تنها مسیر اعتبارنامه‌ای که واقعاً عبور می‌کند

SSH agent forwarding به‌طور پیش‌فرض روشن است. محیط مهمان `SSH_AUTH_SOCK=/run/ssh-agent.sock` را می‌بیند که درگاه 3129 آن به یک gateway متصل است. کلید خصوصی روی میزبان می‌ماند و هر فرایندی درون محیط می‌تواند از آن agent بخواهد امضا کند. `ssh.agentForwardingEnabled` آن را خاموش می‌کند؛ سپس باید daemon را دوباره راه‌اندازی کرد.

## Follow-ups

- **Level 1:** چرا export در shell profile چیزی را داخل محیط تغییر نداد؟ Expected: از v0.35.0 به بعد محیط میزبان خوانده نمی‌شود؛ مقدار را با `sbx secret set` یا `sbx secret import` ذخیره کنید.
- **Level 2:** `-e API_KEY=...` فراتر از راحتی چه هزینه‌ای دارد؟ Expected: مقدار برای ایجنت و همهٔ templateهایی که از آن sandbox ذخیره می‌شوند قابل‌مشاهده است و هیچ جایگزینی‌ای در پراکسی از آن محافظت نمی‌کند.
- **Level 2:** placeholder در query string درخواستی به میزبانِ متصل‌شده هم ظاهر می‌شود. چه چیزی می‌رسد؟ Expected: مقدار واقعی، چون جایگزینی در هر جای درخواست به‌صورت جایگزینی زیررشته‌ای انجام می‌شود.
- **Level 3:** چرا secret سفارشی را به میزبان‌های مشخص متصل کنیم، نه به یک الگوی گسترده؟ Expected: پراکسی placeholder را در هر درخواستی به یک میزبانِ متصل‌شده جایگزین می‌کند؛ بنابراین اتصال گسترده به ایجنت اجازه می‌دهد مقدار را به مقصدی بفرستد که مدنظرتان نبوده است.

## Wrong answers

- "ایجنت باید کلید واقعی را داشته باشد وگرنه فراخوانی ارائه‌دهنده شکست می‌خورد." پراکسی کلید را پس از خروج درخواست از VM اضافه می‌کند؛ اجرای ثبت‌شده با `proxy-managed` داخل پاسخ درست داد.
- "`GH_TOKEN` داخل یک توکن واقعیِ افشاشده است." این یک sentinel با قالبی شبیه توکن است تا ابزارها آن را بپذیرند؛ مقدار واقعی روی میزبان می‌ماند.
- "کلید را روی میزبان export کنید تا sandbox آن را به ارث ببرد." این مسیر در v0.35.0 بسته شد؛ آموزشی که چنین چیزی می‌گوید قدیمی است.

## Taught in

بخش [secrets](/manual-docker-sandboxes-101/sbx-secret-set-import-and-set-custom) sentinelها و گزارش گیرنده را ثبت می‌کند و [بخش نخست](/manual-docker-sandboxes-101/sbx-and-docker-agent) مشخص می‌کند مالک مخزن و پراکسی کیست.
