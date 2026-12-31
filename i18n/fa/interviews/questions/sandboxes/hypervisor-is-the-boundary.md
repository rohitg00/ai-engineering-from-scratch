---
id: hypervisor-is-the-boundary
title: The agent has sudo and a Docker Engine, so where is the wall
card: sandboxes
kind: concept
level: 1
roles: [agentic-ai-engineer, applied-ai-engineer, forward-deployed-ai-engineer]
rounds: [screen, system-design]
tags: [sandbox, microvm, isolation, docker-engine, boundary]
minutes: 6
lessons: []
manuals: [docker-sandboxes-101#s-sbx-diagnose-and-the-microvm-boundary, docker-sandboxes-101#s-sbx-mcp-add-load-and-static-mcp]
practice: []
cheatsheet: [docker-sandboxes]
related: [protocols/roots-are-not-a-sandbox]
updated: 2026-11-03
---

داخل یک Docker sandbox، ایجنت با uid 1000 در گروه‌های `sudo` و `docker` اجرا می‌شود و `docker version` با یک سرور پاسخ می‌دهد. یکی از هم‌تیمی‌ها نتیجه می‌گیرد که sandbox از کانتینری که با root اجرا می‌شود امن‌تر نیست. مرز ایزوله‌سازی کجاست و ایجنت درون آن چه چیزهایی را در اختیار دارد؟

## Short answer

مرز ایزوله‌سازی خط hypervisor در زیر guest kernel است، نه کاربری که داخل آن اجرا می‌شود. مستندات روشن می‌گویند: ایجنت درون VM کاربری غیرریشه‌ای با دسترسی sudo است؛ مرز hypervisor ایجنت را ایزوله می‌کند، اما جداسازی سطح دسترسی درون VM چنین کاری نمی‌کند. هر چیزی در آن سوی این مرز در اختیار ایجنت است؛ از جمله Docker Engine خصوصی‌ای که imageهایش هرگز در `docker ps` روی میزبان ظاهر نمی‌شوند. میزبان هم اصلاً Docker APIای در اختیار sandbox نمی‌گذارد.

## Full answer

### پنج لایه، از داخل به بیرون

`sbx diagnose` نام پلتفرم را مشخص می‌کند: `kern.hv_support is 1` مجازی‌سازی سخت‌افزاری است و guest روی hypervisor میزبان اجرا می‌شود. از داخل، `uname`، `id`، `docker version` و `mount` یک guest kernel روی `aarch64` با صفحه‌های 16 KiB (`getconf PAGESIZE` مقدار 16384 را چاپ می‌کند)، کاربر `agent` با uid 1000، یک سرور Docker Engine با containerd مستقل خودش و workspace را به‌صورت mount از نوع `virtiofs` در همان مسیر مطلق روی میزبان نشان می‌دهند.

مستندات پنج لایهٔ ایزوله‌سازی را نام می‌برند: hypervisor، شبکه، Docker Engine، workspace و اعتبارنامه. موتور داخل VM متعلق به ایجنت است. imageهایی که می‌سازد داخل VM می‌مانند و ایجنت نمی‌تواند به daemon روی میزبان شما دسترسی پیدا کند. از میزبان هم هیچ Moby APIای در کار نیست؛ بنابراین کلاینت‌های REST که انتظار چنین APIای را دارند کار نمی‌کنند و راه ورود، `sbx exec` است.

### درهایی که از مرز عبور می‌کنند

در محیط guest، مسیرهایی را بشمارید که از این مرز عبور می‌کنند:

| درگاه | مسیر عبور در guest |
|---|---|
| mount | `host on <workspace> type virtiofs (rw,...)`، به‌علاوهٔ یک bind فقط‌خواندنی از `/etc/resolv.conf` |
| شبکه | `HTTPS_PROXY` که به `gateway.docker.internal:3128` اشاره می‌کند |
| secret | متغیر کلید ارائه‌دهنده که روی مقدار sentinelِ `proxy-managed` تنظیم شده است |
| MCP | `MCP_GATEWAY_URL` که به `mcp-gateway.docker.internal/mcp` اشاره می‌کند |
| SSH agent | `SSH_AUTH_SOCK=/run/ssh-agent.sock` که از طریق `gateway.docker.internal:3129` فوروارد شده است |

هر درگاه جایی است که policy میزبان اعمال می‌شود. کاری که ایجنت با sudo انجام می‌دهد، درگاه‌های موجود را تغییر نمی‌دهد.

### نکته‌ای که هم‌تیمی درست می‌گوید

داخل VM، فایل‌سیستم، موتور و همهٔ فرایندها در اختیار ایجنت هستند. ساختی که فرض می‌کند صفحه‌ها 4 KiB هستند، در این guest شکست می‌خورد. VM محدودیت‌های خودش را هم دارد: حافظه به‌طور پیش‌فرض نصف حافظهٔ میزبان است و بین 512 MiB و 32 GiB محدود می‌شود؛ `--cpus 0` یعنی همهٔ CPUهای میزبان، حداکثر 16 تا در Linux arm64. هیچ‌کدام از این‌ها کنترل امنیتی نیستند؛ فقط محدودیت منابع‌اند.

### چیزی که داخل آن نیست

یک سرور MCP که روی میزبان با `--command` ثبت شده باشد، با مجوزهای کاربر میزبان شما روی همان میزبان اجرا می‌شود و بیرون از مرز Docker Engine و policy شبکه قرار دارد. فقط سروری که ایجنت داخل VM راه‌اندازی می‌کند مشمول قواعد sandbox است.

## Follow-ups

- **Level 1:** ایجنت `docker build` را اجرا می‌کند و `docker ps` میزبان چیزی نشان نمی‌دهد. چرا؟ Expected: موتور و محل نگه‌داری imageهایش داخل VM هستند؛ daemon میزبان موتور دیگری است.
- **Level 2:** یک ابزار کامپایل‌شده داخل guest با خطای اندازهٔ صفحه از کار می‌افتد. guest چه تفاوتی دارد؟ Expected: guest kernel از صفحه‌های 16 KiB استفاده می‌کند که `getconf PAGESIZE` آن را 16384 گزارش می‌کند؛ `sbx diagnose` اندازهٔ بلوک `mkfs.erofs` را با آن مقایسه می‌کند.
- **Level 2:** هر مسیری را نام ببرید که چیزی از میزبان از آن وارد VM می‌شود. Expected: mount مربوط به workspace، پروکسی شبکه، sentinelهای secret، نشانی URL درگاه MCP و SSH agent فورواردشده.
- **Level 3:** کدام سرور MCP ثبت‌شده تحت پوشش این مرز نیست؟ Expected: سروری که با `--command` اضافه شده باشد؛ این سرور روی میزبان و با حساب کاربری شما اجرا می‌شود و مشمول policy شبکه نیست.

## Wrong answers

- "sudo در داخل یعنی روی لپ‌تاپ من root هستم." کاربر داخل، کاربر guest است؛ کنترل در دست hypervisor است و مستندات می‌گویند جداسازی سطح دسترسی درون VM چنین کنترلی ایجاد نمی‌کند.
- "sandbox از Docker daemon من استفاده می‌کند." هر sandbox، Docker Engine خودش را اجرا می‌کند و میزبان هیچ APIای در اختیار VM نمی‌گذارد.
- "چون بدون Docker Desktop اجرا می‌شود، به حساب کاربری نیازی ندارد." `sbx` بدون Desktop اجرا می‌شود، اما باز هم بدون ورود به حساب کاربری از ایجاد sandbox خودداری می‌کند؛ FAQ دلیل‌هایش را توضیح می‌دهد.

## Taught in

بخش [مرز microVM](/manual-docker-sandboxes-101/sbx-diagnose-and-the-microvm-boundary) محیط guest را از داخل بررسی می‌کند و پنج درگاه را نام می‌برد؛ بخش [MCP](/manual-docker-sandboxes-101/sbx-mcp-add-load-and-static-mcp) نشان می‌دهد کدام سرور روی میزبان اجرا می‌شود.
