---
id: team-sandbox-policy-take-home
title: Six engineers, one repository, one reviewable sandbox setup
card: sandboxes
kind: take-home
level: 4
roles: [agentic-ai-engineer, forward-deployed-ai-engineer]
rounds: [take-home, system-design]
tags: [sandbox, network-policy, kit, environment-file, secrets, take-home]
minutes: 60
lessons: []
manuals: [docker-sandboxes-101#s-sbx-policy-init-allow-deny-and-check-network, docker-sandboxes-101#s-sbx-policy-log-and-the-proxy, docker-sandboxes-101#s-com-docker-sandbox-capabilities, docker-sandboxes-101#s-sbxenv-yaml-and-sbx-env-plan, docker-sandboxes-101#s-clone-and-run-sandbox-source, docker-sandboxes-101#s-sbx-secret-set-import-and-set-custom]
practice: []
cheatsheet: [docker-sandboxes, sandbox-policy]
related: [sandboxes/deny-wins-and-the-two-scopes, sandboxes/kit-grants-union-and-widen, sandboxes/clone-mode-and-the-hidden-hook]
updated: 2026-11-03
---

تمرین پایانی. شش مهندس agentهای کدنویسی را روی یک مخزن اجرا می‌کنند. نیازمندی‌ها: ایجنت‌ها به package registry و یک API داخلی دسترسی داشته باشند و روی آن API فقط `GET` و `POST` مجاز باشند، نه `DELETE`؛ ایجنت هرگز نتواند hookها یا scriptهای مخزن میزبان را تغییر دهد؛ یک کلید ارائه‌دهندهٔ مشترک وجود داشته باشد که هرگز وارد VM نشود؛ مشارکت‌کنندهٔ جدید همان تنظیمات را از فایلی که در مخزن ثبت شده دریافت کند و پیش از اجرای هر چیزی، یک plan ببیند؛ و بتوان بعداً توضیح داد ایجنت به هر میزبانی که دسترسی داشته چطور رسیده است. انتخاب سیاست، مجموعهٔ ابزار، فایل محیط، نحوهٔ مدیریت secret، آزمون‌هایی که منتشر می‌کنید و شواهدی را که بازبین باید انتظار داشته باشد، ارائه کنید.

## Short answer

یک preset سراسری را مقداردهی اولیه کنید و پیش از اعتماد به آن، `sbx policy ls --wide --json` را ثبت کنید. میزبان‌های مشترک را در `network-policy@2` یک kit، به‌شکل ورودی‌های محدودشده با `hosts` و `methods`، به‌علاوهٔ یک قانون منع `DELETE` قرار دهید تا مجوز همراه ارجاع به kit منتقل شود و به‌صورت `created_via: provisioned` اعمال شود، نه اینکه مجوزهای محلی شش لپ‌تاپ باشد. از حالت clone ازطریق شیء workspace در فایل محیط استفاده کنید تا مخزن میزبان فقط‌خواندنی باشد؛ کلید را با `sbx secret set` ذخیره کنید و بگذارید `credential@1` آن را متصل کند تا VM مقدار `proxy-managed` را ببیند؛ و `sbxenv.yaml` را با `sbx env plan` به‌عنوان دروازه بررسی در مخزن ثبت کنید. با `check network --json` یک میزبان مجاز، یک میزبان مسدودشده و یک میزبانِ بدون تطبیق را آزمایش کنید؛ برای قانون متد، از داخل یک درخواست واقعی بفرستید؛ و plan، فهرست سیاست‌ها، نتایج بررسی و ردیف‌های `policy log` را تحویل دهید.

## Full answer

### preset سیاست

`policy init` نخستین سیاست سراسری را یک‌بار تنظیم می‌کند. `deny-all` هر میزبانِ بدون تطبیق را به درخواست تأیید تبدیل می‌کند؛ `balanced` یک فهرست مجاز پیش‌فرضِ طولانی ارائه می‌دهد که بدون ثبت تغییرات بین نسخه‌ها عوض می‌شود. در هر صورت، فهرست ثبت‌شده به‌همراه نسخه و تاریخ، بخشی از خروجی تحویلی است. قوانین تیم را در kit بگذارید، نه در قوانین سراسری؛ چون قانون kit همراه ارجاع به آن منتقل می‌شود و مالک sandbox نمی‌تواند ویرایشش کند. در حاکمیت سازمانی، قوانین مجاز محلی و kit هر دو غیرفعال‌اند؛ بنابراین میزبان‌های registry و API هم به قوانین مجاز سازمانی نیاز دارند.

### Kit

یک قابلیت `network-policy@2`، با رشتهٔ میزبان برای registry و شیء محدودشده برای API: `hosts`، `methods: [GET, POST]` و ورودی منع برای `DELETE`. ورودی محدودشده فقط همان درخواست‌ها را برای آن میزبان مجاز می‌کند و هیچ چیز دیگری را؛ قانون منع در مجموعهٔ ادغام‌شده اولویت دارد و runtime به درخواست ردشده با `403` پاسخ می‌دهد. `credential@1` را برای ارائه‌دهنده با `apiKey.proxyManaged` اضافه کنید و یادتان باشد هر دامنهٔ inject باید در فهرست مجاز همان مرحله باشد. با builder از نوع `docker-container` بسازید و digest را pin کنید.

### فایل محیط

`sbxenv.yaml`، `name`، `agent`، kit را به‌شکل یک `source` یا reference، workspace را در قالب شیء برای حالت clone، `secrets` و `bindings` و نیز `ports` اختیاری را تعریف می‌کند. فایل درون sandbox به‌صورت فقط‌خواندنی متصل می‌شود، چون ایجنتی که بتواند آن را ویرایش کند تعیین می‌کند plan بعدی چه چیزی را بررسی کند. از دستورهای میزبانِ `lifecycle` دوری کنید، مگر اینکه هزینه‌اش را بپذیرید: این دستورها روی میزبان و با مجوزهای کاربر اجرا می‌شوند و محیطی که هرکدام از آن‌ها را تعریف کند، در هر بار اجرا درخواست تأیید می‌دهد.

### Secretها

کلید با `sbx secret set`، به‌صورت سراسری یا برای هر sandbox، اضافه می‌شود و ایجنت یک sentinel می‌بیند. هرگز `-e` و هرگز `env:` را در فایل قرار ندهید. plan مقدار literal یک secret را به‌صورت digest ‏SHA-256 نشان می‌دهد؛ این نشانه‌ای است که secret را در جای اشتباهی گذاشته‌اید.

### آزمون‌هایی که باید ارائه کنید

1. `sbx policy check network --sandbox NAME <registry>:443 --json` مقدار `allowed: true` را برمی‌گرداند؛ میزبان API هم همین‌طور؛ یک میزبان نامرتبط مقدار `deny_kind: implicit` را برمی‌گرداند و میزبانِ مسدودشده `explicit` را همراه شناسهٔ قانونش برمی‌گرداند.
2. یک درخواست واقعی `DELETE` از داخل sandbox، `403` را همراه بدنهٔ پراکسی دریافت می‌کند، چون نه `check network` و نه `policy log` متد یا مسیر را ارزیابی نمی‌کند.
3. `sbx env plan` روی یک clone تازه فقط ردیف‌های `+` را چاپ می‌کند و هشدار فرمان میزبان را تنها وقتی نشان می‌دهد که یک بلوک `lifecycle` نگه داشته باشید؛ plan دومی که پس از تغییر یک آرگومان اجرا شود، یک ردیف `~` چاپ می‌کند.
4. `git push` به `origin` از داخل شکست می‌خورد و `git fetch sandbox-<name>` روی میزبان commit را می‌آورد.
5. `env | grep -c proxy-managed` درون محیط غیرصفر است و گیرنده‌ای که کنترلش می‌کنید فقط روی میزبانِ متصل‌شده مقدار واقعی را ثبت می‌کند.

### شواهد

خروجی plan، فهرست سیاست‌ها همراه نسخه و تاریخ، توصیف‌گر kit و digest آن، سه نتیجهٔ JSON از `check network`، transcriptِ `403` و ردیف‌های `policy log --json` همراه `proxy_type` و `rule` برای هر میزبانِ قابل‌دسترسی.

## Follow-ups

- **Level 3:** چرا نگذاریم هر مهندس دو میزبان را با `sbx policy allow network` اضافه کند؟ Expected: شش نسخه از هم واگرا می‌شوند و قابل‌ویرایش‌اند؛ قانون kit همراه ارجاع به آن منتقل و provision می‌شود. تحت حاکمیت سازمانی، هر دو دیگر مجوز نمی‌دهند و فقط قوانین مجاز سازمانی اعمال می‌شوند.
- **Level 4:** وقتی دستور بررسی به متدها دسترسی ندارد، چطور ثابت می‌کنید قانون متد برقرار است؟ Expected: از داخل یک درخواست واقعی بفرستید و انتظار `403` پراکسی را داشته باشید؛ گزارش فقط میزبان‌ها و تعدادها را ثبت می‌کند.
- **Level 4:** plan یک مشارکت‌کننده ردیف `!` را نشان می‌دهد. یعنی چه؟ Expected: منبعی که محیط پیش‌تر اعمال کرده اما دیگر تعریفش نمی‌کند؛ پیش از اعمال، آن را بازبینی کنید.
- **Level 4:** فایل یک بلوک `lifecycle` دارد. به تیم چه می‌گویید؟ Expected: روی میزبان و با مجوزهای آن‌ها اجرا می‌شود، در هر بار اجرا درخواست تأیید می‌دهد، تأیید آن یعنی اعتماد به script و `--skip-host-commands` برای اجرای آزمایشی وجود دارد.

## Wrong answers

- "`**` را مجاز کنید و به mount حالت clone تکیه کنید." `**` همهٔ میزبان‌ها را مجاز می‌کند؛ دیگر فهرست مجاز معنایی ندارد.
- "کلید را زیر `env:` بگذارید تا همه به آن دسترسی داشته باشند." درون VM و هر template ذخیره‌شده از آن، یک متغیر ساده است؛ از `secrets` و پراکسی استفاده کنید.
- "مخزن را به‌صورت `:ro` mount کنید تا از hookها محافظت شود." ایجنت دیگر نمی‌تواند commit کند؛ حالت clone یک clone قابل‌نوشتن در اختیارش می‌گذارد و میزبان را فقط‌خواندنی نگه می‌دارد.

## Taught in

بخش [سیاست](/manual-docker-sandboxes-101/sbx-policy-init-allow-deny-and-check-network) و بخش [پراکسی](/manual-docker-sandboxes-101/sbx-policy-log-and-the-proxy) قوانین و گزارش را شرح می‌دهند؛ بخش [قابلیت‌ها](/manual-docker-sandboxes-101/com-docker-sandbox-capabilities) ورودی‌های محدودشده را توضیح می‌دهد؛ بخش [فایل محیط](/manual-docker-sandboxes-101/sbxenv-yaml-and-sbx-env-plan) نحوهٔ استفاده از plan را نشان می‌دهد؛ و بخش‌های [clone](/manual-docker-sandboxes-101/clone-and-run-sandbox-source) و [secrets](/manual-docker-sandboxes-101/sbx-secret-set-import-and-set-custom) دو نیازمندی دیگر را پوشش می‌دهند.
