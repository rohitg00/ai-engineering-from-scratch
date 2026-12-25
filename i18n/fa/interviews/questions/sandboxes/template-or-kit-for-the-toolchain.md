---
id: template-or-kit-for-the-toolchain
title: Share an hour of installs as a template or as a kit
card: sandboxes
kind: tradeoff
level: 2
roles: [agentic-ai-engineer, forward-deployed-ai-engineer]
rounds: [system-design, design-review]
tags: [sandbox, template, kit, snapshot, secrets]
minutes: 8
lessons: []
manuals: [docker-sandboxes-101#s-sbx-template-save-and-load, docker-sandboxes-101#s-sbx-cloud-run-move-and-ttl]
practice: []
cheatsheet: [docker-sandboxes]
related: [sandboxes/sentinel-is-not-the-key]
updated: 2026-11-03
---

یکی از هم‌تیمی‌ها یک ساعت برای نصب toolchain داخل sandbox وقت گذاشته و می‌خواهد همه از فردا کار را با همان شروع کنند. یک گزینه `sbx template save` و یک فایل tar است؛ گزینهٔ دیگر kitای است که مراحل نصب را تعریف می‌کند. این دو را مقایسه کنید و بگویید template چه چیزی دارد که kit هیچ‌وقت ندارد.

## Short answer

template تصویری از فایل‌سیستم کانتینر است که به‌شکل image ذخیره می‌شود، با `sbx run --pull never -t TAG AGENT` دوباره استفاده می‌شود و ازطریق `sbx template load` در قالب OCI tar به میزبان دیگری منتقل می‌شود؛ سریع و دقیق است، اما مجموعه‌ای از بایت‌هاست که کسی بازبینی‌شان نمی‌کند. kit دستورهای نصب، فایل‌ها، میزبان‌ها و اعتبارنامه‌ها را تعریف می‌کند؛ بنابراین خوانا، امضاشدنی و هنگام ساخت دوباره resolve می‌شود، درحالی‌که template هیچ‌کدام از این تنظیمات زمان اجرا را ندارد. template هر فایلی را که ایجنت داخل محیط نوشته هم در خود نگه می‌دارد، ازجمله هر کلیدی که روی دیسک نوشته شده باشد؛ به همین دلیل اعتبارنامه‌ها باید در `sbx secret` باشند، نه در sandbox ذخیره‌شده.

## Full answer

### template چه چیزهایی را در خود نگه می‌دارد و چه چیزهایی را نه

فایل‌سیستم‌های mountشده در آن نیستند: workspace میزبان و مخزن engine حذف می‌شوند؛ پس template ذخیره‌شده نسخهٔ پشتیبان کل sandbox نیست. هر چیز دیگری در فایل‌سیستم کانتینر در آن قرار می‌گیرد. فایل‌های پیکربندی ایجنت، مثل فایل تنظیمات خود ایجنت، هر بار که sandbox ساخته می‌شود بازنویسی می‌شوند؛ بنابراین تغییرات آن فایل‌ها هم باقی نمی‌ماند. kit همچنان تنظیمات زمان اجرا، اعتبارنامه‌ها و قوانین شبکه را فراهم می‌کند؛ template فقط محتوای image را فراهم می‌کند.

### جزئیاتی که دردسرساز می‌شوند

`sbx template save SANDBOX TAG` به sandbox متوقف‌شده نیاز دارد؛ تلاش ثبت‌شده روی sandbox در حال اجرا، `cannot save a running sandbox` را چاپ کرد. image به مخزن اختصاصی runtime مربوط به sandbox می‌رود که از مخزن daemon میزبان جداست؛ بنابراین `docker image inspect` روی میزبان چیزی پیدا نمی‌کند و دستور درست `sbx template ls` است. tar خروجی 24 ورودی در قالب OCI داشت و `sbx template load FILE` آن را روی میزبان دیگری بدون نیاز به registry وارد می‌کند. هنگام استفادهٔ دوباره، نام ایجنتی را که template برایش ساخته شده مشخص کنید؛ اگر template برای یک ایجنت ساخته شده باشد و با ایجنت دیگری اجرا شود، هشداری چاپ می‌شود که ممکن است sandbox از کار بیفتد.

### همین بده‌بستان در `sbx move`

انتقال sandbox به cloud، فایل‌سیستم را به‌صورت template image ثبت و بارگذاری می‌کند. قوانین شبکهٔ kit و محیط محلی داخل image منتقل می‌شوند. اتصال bind میزبان، secretهای موجود در مخزن، قوانین سیاست محلی، اتصال‌های درگاه میزبان و فرایندهای در حال اجرا منتقل نمی‌شوند. فایل‌های اعتبارنامه‌ای که هنگام ورود تعاملی ایجاد شده‌اند، فایل‌های معمولی‌اند؛ بنابراین منتقل می‌شوند، مگر اینکه از قبل حذفشان کنید. انتقال دوباره به محیط محلی می‌تواند تا 32 GiB را در پوشهٔ موقت میزبان stage کند.

### تصمیم‌گیری

| نیاز | انتخاب |
|---|---|
| بایت‌های دقیق، همین امروز، یک تیم | template، به‌شرط اینکه secretها را از فایل‌ها دور نگه دارید |
| بازبینی، امضا، resolve دوباره، سیاست | kit |
| یک سیاست یا اعتبارنامه | kit، چون template نمی‌تواند آن را تعریف کند |

## Follow-ups

- **Level 2:** `sbx template save` روی sandbox در حال اجرا شکست خورد. ترتیب کار چیست؟ Expected: `sbx stop`، سپس با `--output` برای ساخت tar ذخیره کنید و بعد با همان ایجنت `sbx run --pull never -t TAG AGENT` را اجرا کنید.
- **Level 2:** `docker image ls` میزبان template را فهرست نمی‌کند. کجاست؟ Expected: در مخزن image مربوط به runtime sandbox که با daemon میزبان مشترک نیست؛ از `sbx template ls` استفاده کنید.
- **Level 3:** ایجنتی به‌صورت تعاملی و داخل sandbox وارد یک سرویس شد. آن اعتبارنامه هنگام `sbx move` یا `template save` چه می‌شود؟ Expected: یک فایل در فایل‌سیستم کانتینر است و همراه image منتقل می‌شود، مگر اینکه پیش از آن حذفش کنید.
- **Level 3:** همکارتان همان میزبان‌های مجاز نویسندهٔ template را می‌خواهد. آیا template آن‌ها را در اختیارش می‌گذارد؟ Expected: خیر؛ قوانین شبکه از kit یا سیاست می‌آیند و template فقط محتوای image را در خود نگه می‌دارد.

## Wrong answers

- "template یک نسخهٔ پشتیبان از sandbox است." workspaceهای mountشده و مخزن engine حذف می‌شوند.
- "template میزبان‌های مجاز را در خود دارد." kit تنظیمات زمان اجرا را دارد؛ template بایت‌ها را در خود دارد.
- "کلیدهای داخل محیط امن‌اند، چون محیط `proxy-managed` را نشان می‌دهد." sentinel امن است؛ اما مقداری که ایجنت در فایل نوشته، همراه فایل کپی می‌شود.

## Taught in

بخش [template](/manual-docker-sandboxes-101/sbx-template-save-and-load) تلاش ردشده برای ذخیره‌سازی، مخزن جداگانه و tar را ثبت می‌کند و بخش [cloud](/manual-docker-sandboxes-101/sbx-cloud-run-move-and-ttl) فهرست می‌کند که `sbx move` چه چیزهایی را منتقل می‌کند.
