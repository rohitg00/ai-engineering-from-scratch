---
id: blocked-host-reads-as-timeout
title: The host that timed out in 90 bytes
card: sandboxes
kind: debug
level: 2
roles: [agentic-ai-engineer, forward-deployed-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [debugging, coding]
tags: [sandbox, network-policy, proxy, policy-log, tls]
minutes: 8
lessons: []
manuals: [docker-sandboxes-101#s-sbx-policy-log-and-the-proxy, docker-sandboxes-101#s-sbx-policy-init-allow-deny-and-check-network]
practice: []
cheatsheet: [docker-sandboxes, sandbox-policy]
related: [sandboxes/deny-wins-and-the-two-scopes]
updated: 2026-11-03
---

ایجنت شما گزارش می‌دهد که `example.com` روی HTTPS داخل sandbox با timeout روبه‌رو شد و `npm install` با خطای اتصال شکست می‌خورد. sandbox تاریخچهٔ shell را نگه نمی‌دارد. نشان دهید چطور مشخص می‌کنید کدام قانون تصمیم گرفته و ثابت کنید که علت، تصمیم سیاستی بوده نه اختلال شبکه.

## Short answer

در واقع timeout رخ نداد: پراکسی `CONNECT` را پذیرفت، سپس داخل نشست TLS با `403 Forbidden` و بدنه‌ای 90 بایتی پاسخ داد که در آن `Approval required for example.com:443` آمده است. `sbx policy log SANDBOX --json` را اجرا کنید و ردیف `blocked_hosts` را بخوانید: `proxy_type`، متن `rule` و `reason`. سپس `sbx policy check network --sandbox NAME example.com:443 --json` را اجرا کنید و `deny_kind` را بخوانید؛ `implicit` یعنی هیچ قانونی تطبیق نکرده و سیاست پیش‌فرض دسترسی را رد کرده است و `explicit` نام قانون ردکننده را مشخص می‌کند. در محدودهٔ درست یک قانون allow اضافه کنید یا اول قانون ردکننده را بردارید.

## Full answer

### آنچه curl نشان می‌دهد

با `-I`، درخواست دو خط وضعیت چاپ می‌کند. `HTTP/1.1 200 OK` یعنی پراکسی تونل را پذیرفته است. `HTTP/1.1 403 Forbidden` همراه با `Content-Length: 90` داخل TLS می‌رسد و زیر نظر مرجع صدور گواهی خود پراکسی است؛ guest به آن اعتماد می‌کند چون `PROXY_CA_CERT_B64` با `/etc/ssl/certs/ca-certificates.crt` ادغام شده است. ایجنت بدنه را شکست در نظر گرفت و آن را timeout نامید.

پس از `sbx policy allow network --sandbox NAME example.com`، همان درخواست `HTTP/1.0 200 Connection established` می‌گیرد و بعد `HTTP/2 200` را از مبدأ دریافت می‌کند. گزارش این مورد را `forward-bypass` دسته‌بندی می‌کند: تونلی بدون بازرسی و بدون تزریق اطلاعات کاربری. پراکسی فقط وقتی TLS را خاتمه می‌دهد که ناچار باشد با میزبان مسدودشده یا میزبانی که اطلاعات کاربری به آن متصل است صحبت کند.

### خواندن گزارش

هر ردیف `blocked_hosts` شامل `host`، `vm_name`، `proxy_type`، `rule`، `reason`، `last_seen`، `since` و `count_since` است. متن `rule` عملیات، `op(action=net:connect:tcp, resource=net:domain:example.com:443)` و یا `no applicable policies` یا قانونِ تطبیق‌کرده را نام می‌برد. ممکن است مقدار `rule` در ردیف مجاز خالی باشد؛ بنابراین گزارش می‌گوید میزبانی اجازهٔ عبور گرفته و `check network` دلیلش را مشخص می‌کند. `PROXY` پنج مقدار می‌گیرد: `forward`، `forward-bypass`، `transparent`، `network` و `browser-open`.

### وقتی npm نمی‌تواند نام میزبان را resolve کند

قانون رد، بیش از TCP را پوشش می‌دهد. از v0.33.0 به بعد، پردازهٔ sandboxشده نمی‌تواند دامنه‌ای را که سیاست رد کرده resolve کند؛ نام‌های loopback استثنا هستند. از v0.45.0 به بعد هم DNS متوقف می‌شود، مگر اینکه قانونی به میزبان اجازه داده باشد. ICMP خروجی همچنان مسدود است و نمی‌توان به آن اجازه داد. تا اینجا کارت فقط برای `example.com` ردشدن را نشان می‌دهد و `registry.npmjs.org:443` در فهرست مجاز پیش‌فرض `balanced` است؛ پس اول میزبان npm را در `blocked_hosts` پیدا کنید. اگر ردیفی آن را نام برده باشد، خطای اتصال npm ناشی از شکست lookup است؛ چیزی که شبیه اختلال شبکه به نظر می‌رسد، اما در واقع تصمیم سیاستی است. اگر هیچ ردیفی نامش را نبرد، دنبال علت دیگری بگردید.

### دورزدنی که دورزدن نیست

درخواستی به نامی که در `NO_PROXY` فهرست شده باشد، پراکسی forward را رد می‌کند و یک اتصال TCP معمولی باز می‌کند. مسیر شفاف آن را می‌گیرد و مسدود می‌کند و گزارش `transparent` را ثبت می‌کند. هر دو مسیر همان سیاست را اعمال می‌کنند.

## Follow-ups

- **Level 2:** یک ردیف مجاز، فیلد `rule` خالی را نشان می‌دهد. کدام دستور مشخص می‌کند کدام قانون اجازهٔ عبور داده است؟ Expected: `sbx policy check network` با همان context؛ گزارش ثبت می‌کند که میزبان اجازهٔ عبور گرفته و فرمان check نام قانون را نشان می‌دهد.
- **Level 2:** آیا name resolution خارج از policy است؟ Expected: نه؛ دامنهٔ ردشده resolve نمی‌شود و از v0.45.0 به بعد، وقتی هیچ قانونی اجازه نمی‌دهد، خود lookup متوقف می‌شود.
- **Level 3:** `deny_kind` برابر است با `explicit`. چه چیزی دربارهٔ راه‌حل تغییر می‌کند؟ Expected: برای آن میزبان در همان scope یک deny وجود دارد و CLI اجازه‌ای را که با آن تعارض دارد رد می‌کند؛ پس اول deny را حذف کنید یا scope را تغییر دهید.
- **Level 3:** چرا `curl -I` قبل از 403، کد 200 را چاپ می‌کند؟ Expected: کد 200 یعنی تونل پذیرفته شده و کد 403 پاسخ خود پراکسی درون نشست TLSای است که پراکسی خاتمه داده است.

## Wrong answers

- "شبکه ناپایدار است؛ با timeout طولانی‌تر دوباره تلاش کن." پراکسی فوراً با بدنه‌ای پاسخ داد که دستور تأیید را نام می‌برد؛ چیزی منتظر نماند.
- "میزبان را در `NO_PROXY` بگذار تا درخواست از مسیر پراکسی عبور نکند." مسیر شفاف اتصال مستقیم را می‌گیرد و مسدود می‌کند؛ لاگ آن را به‌شکل `transparent` نشان می‌دهد.
- "کتابخانهٔ TLS ایجنت خراب است، چون گواهی را نمی‌شناسد." میزبان مهمان عمداً به CA پراکسی اعتماد دارد؛ به همین دلیل 403 درون TLS می‌رسد.

## Taught in

بخش [پراکسی](/manual-docker-sandboxes-101/sbx-policy-log-and-the-proxy) درخواست‌های مسدودشده و مجاز و ردیف‌های لاگ را ثبت می‌کند و [بخش policy](/manual-docker-sandboxes-101/sbx-policy-init-allow-deny-and-check-network) دو نوع ردشدن از `check network` را نشان می‌دهد.
