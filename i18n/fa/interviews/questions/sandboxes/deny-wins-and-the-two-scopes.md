---
id: deny-wins-and-the-two-scopes
title: Why the deny for example.com was refused
card: sandboxes
kind: concept
level: 2
roles: [agentic-ai-engineer, forward-deployed-ai-engineer]
rounds: [screen, system-design]
tags: [sandbox, network-policy, allow, deny, scope]
minutes: 8
lessons: []
manuals: [docker-sandboxes-101#s-sbx-policy-init-allow-deny-and-check-network, docker-sandboxes-101#s-org-policies-profiles-and-the-audit-log]
practice: []
cheatsheet: [sandbox-policy]
related: [sandboxes/blocked-host-reads-as-timeout]
updated: 2026-11-03
---

`sbx policy init balanced` یک policy سراسری با 194 ورودی allow ایجاد کرد. توسعه‌دهنده‌ای با `--sandbox m101-policy`، `example.com` را اضافه می‌کند و بعد برای همان میزبان در همان سطح تلاش می‌کند deny بگذارد، اما درخواستش رد می‌شود. دستور زبان ruleها، دو scope و ترتیب تصمیم‌گیری authorizer برای هر اتصال را توضیح دهید.

## Short answer

قانون allow فهرستی جداشده با ویرگول از hostnameها، domainها، آدرس‌های IP یا پیشوندهای CIDR است و globهایی مانند `*.example.com`، `**.example.com`، `api?.example.com`، `example.com:443` و `**` برای همهٔ میزبان‌ها را می‌پذیرد؛ allow برای TCP است مگر اینکه `--protocol` خلاف آن را مشخص کند و deny هم TCP و هم UDP را پوشش می‌دهد. قانون‌ها در دو scope قرار می‌گیرند: به‌طور پیش‌فرض سراسری و با `--sandbox` محلی. برای hostname یا CIDR یکسان، deny بر allow مقدم است؛ بنابراین CLI، denyای را که در همان scope با allow تعارض دارد رد می‌کند و باید اول allow را حذف کنید. authorizer با رسیدن به deny منطبق، تصمیم را متوقف می‌کند؛ با allow از هر scope فعال، اتصال را می‌پذیرد و در غیر این صورت آن را به‌صورت `implicit` رد می‌کند.

## Full answer

### `init` چه چیزی را تنظیم می‌کند؟

`policy init` نخستین policy سراسری را تنظیم می‌کند، نه پیش‌فرضی جداگانه برای هر sandbox. این دستور یک بار با `allow-all`، `balanced` یا `deny-all` اجرا می‌شود و `sbx policy reset` یا `sbx daemon start --policy` کار را از نو آغاز می‌کند. preset متعادل در میزبان ثبت‌شده شش گروه شبکه و دو قانون فایل‌سیستم داشت که همگی با `created_via: default` بودند. این فهرست بین نسخه‌ها بدون changelog تغییر می‌کند، پس پیش از اعتمادکردن به آن، `sbx policy ls --wide --json` را بخوانید.

### Scope، منشأ و اینکه چه کسی اجازهٔ ویرایش دارد

قانونی که با `--sandbox` اضافه شده، `scope: sandbox:<name>`، `layer: local`، `origin: scoped`، `created_via: added` و `editable: true` را چاپ می‌کند. مجوز یک kit به‌شکل `created_via: provisioned` همراه با `editable: false` می‌رسد و `--source kit` آن را فهرست می‌کند. فعال‌کردن `--deny-network HOST` روی `create` یا `run` هنگام ساخت، برای هر sandbox یک deny اضافه می‌کند؛ مستندات توضیح می‌دهند چرا این کار از نظر حاکمیت امن است: یک deny محلی فقط می‌تواند دسترسی خروجی را محدودتر کند، نه گسترده‌تر.

### ترتیب تصمیم‌گیری

1. با تطبیق یک deny، بررسی همان‌جا متوقف می‌شود؛ این deny شامل UDP و جست‌وجوی نام هم می‌شود.
2. اگر هر scope فعالی اجازه بدهد، دسترسی به میزبان برقرار می‌شود.
3. هیچ قانونی تطبیق نکرد: `implicit` رد می‌شود، با دلیل `No matching allow rule (default deny)`؛ در حالت balanced یا deny-all، این وضعیت به درخواست تأیید تبدیل می‌شود.

اگر پورتی برای میزبان مشخص نشده باشد، پورت 443 ارزیابی می‌شود و `check network` فقط دسترسی شبکه را بررسی می‌کند، نه متد یا مسیر HTTP را. نام میزبانی که مجاز شده، با قواعد CIDR برای آدرسی که به آن resolve می‌شود بررسی نمی‌شود.

### در چارچوب حاکمیت سازمانی

وقتی سیاست سازمانی فعال باشد، فقط قواعد allow سازمانی دسترسی می‌دهند. قواعد allow محلی و kit غیرفعال‌اند، اما قواعد deny محلی و kit همچنان اعمال می‌شوند. حتی یک deny محلی از الزام تأیید سازمانی هم اولویت دارد: درخواست مسدود می‌شود و هیچ درخواستی برای تأیید نمایش داده نمی‌شود.

| قانون | ارزیابی‌شده در چارچوب حاکمیت |
|---|---|
| allow سازمانی | بله |
| deny سازمانی | بله |
| allow محلی | خیر |
| deny محلی | بله |
| allow در kit | خیر |
| deny در kit | بله |

## Follow-ups

- **Level 2:** به `*.example.com` اجازه می‌دهید و یک CIDR را که آدرس آن را پوشش می‌دهد deny می‌کنید. اتصال به `api.example.com` چه وضعی پیدا می‌کند؟ Expected: مجاز است؛ نام میزبانِ مجازشده با قواعد CIDR برای آدرس resolveشده بررسی نمی‌شود.
- **Level 3:** یک kit به sandbox اجازهٔ دسترسی به `example.com` را داده و می‌خواهید آنجا مسدودش کنید. با توجه به اینکه نمی‌توان قانون kit را ویرایش کرد، چه‌کار می‌کنید؟ Expected: با `--deny-network` یا `sbx policy deny network --sandbox` یک deny محلی اضافه می‌کنید؛ چون deny اولویت دارد و deny محلی فقط دسترسی را محدودتر می‌کند.
- **Level 3:** چرا می‌توان به deny محلی در چارچوب حاکمیت مرکزی اعتماد کرد؟ Expected: چون فقط می‌تواند دسترسی خروجی را محدود کند؛ درحالی‌که allowهای محلی ارزیابی نمی‌شوند، این deny حتی جلوی نمایش درخواست تأیید سازمانی را هم می‌گیرد.
- **Level 4:** چطور فهرست سیاست‌های ثبت‌شده را در نسخه‌های مختلف معتبر نگه می‌دارید؟ Expected: `sbx policy ls --wide --json` را همراه با نسخه و تاریخ ثبت کنید، چون preset بدون گزارش تغییرات عوض می‌شود.

## Wrong answers

- "قانونی که دیرتر آمده برنده است؛ پس deny را بعد از allow اضافه کنید." deny فارغ از ترتیب اولویت دارد و CLI وجود جفت متناقض را در یک scope رد می‌کند.
- "deny نام میزبان، آدرسی را هم که به آن resolve می‌شود مسدود می‌کند." قواعد میزبان و CIDR جداگانه ارزیابی می‌شوند؛ میزبان مجاز از بررسی CIDR عبور می‌کند.
- "`policy init` مقدار پیش‌فرض هر sandbox جدید را تعیین می‌کند." این گزینه یک سیاست سراسری تعیین می‌کند؛ قواعد هر sandbox از `--sandbox`، `--deny-network` یا یک kit می‌آیند.

## Taught in

[بخش سیاست‌ها](/manual-docker-sandboxes-101/sbx-policy-init-allow-deny-and-check-network) دستور زبان، scopeها و تعارض ثبت‌شده را توضیح می‌دهد و [بخش حاکمیت](/manual-docker-sandboxes-101/org-policies-profiles-and-the-audit-log) جدول اولویت را چاپ می‌کند.
