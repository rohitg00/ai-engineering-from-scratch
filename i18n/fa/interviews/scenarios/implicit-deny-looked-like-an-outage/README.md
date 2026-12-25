---
id: implicit-deny-looked-like-an-outage
title: An implicit deny that looked like an outage
card: scenarios
kind: incident
level: 2
roles: [agentic-ai-engineer, forward-deployed-ai-engineer]
rounds: [debugging, system-design]
tags: [sandbox, network-policy, proxy, deny, agent-failure-modes]
minutes: 20
lessons: [phases/14-agent-engineering/26-failure-modes-agentic]
manuals: [docker-sandboxes-101#s-sbx-policy-init-allow-deny-and-check-network, docker-sandboxes-101#s-sbx-policy-log-and-the-proxy]
practice: []
cheatsheet: []
related: []
updated: 2026-11-03
system:
  version: sbx v0.47.0
  model: none; shell commands inside the sandbox
  hardware: one Mac with the microVM runtime
source:
  - manuals/docker-sandboxes-101/capture/out/09-blocked.txt
  - manuals/docker-sandboxes-101/capture/out/09-check-verbose.json
  - manuals/docker-sandboxes-101/capture/out/09-policy-log.txt
  - manuals/docker-sandboxes-101/capture/out/09-allow.txt
  - manuals/docker-sandboxes-101/capture/out/09-allowed.txt
  - manuals/docker-sandboxes-101/capture/out/09-blocked-by-rule.txt
  - manuals/docker-sandboxes-101/capture/out/09-deny-conflict.txt
  - manuals/docker-sandboxes-101/sections/3-3-sbx-policy-init-allow-deny-and-check-network.md
  - manuals/docker-sandboxes-101/sections/3-4-sbx-policy-log-and-the-proxy.md
---

## Situation

از یک shell agent در sandbox خواسته می‌شود در نخستین مرحلهٔ یک کار بزرگ‌تر، صفحه‌ای را از `example.com` دریافت کند. agent گزارش می‌دهد که شبکه در sandbox قطع است و از اپراتور می‌خواهد اتصال را تعمیر کند. اپراتور دستور agent را در `sbx exec` وارد می‌کند و کمتر از یک ثانیه بعد پاسخ می‌گیرد؛ پس چیزی timeout نشده است. sandbox با preset متعادل ساخته شده و قانون اختصاصی ندارد.

حدس اول تیم این است که proxy خراب شده، چون پاسخ دو خط وضعیت متناقض دارد. حدس دوم، شکست DNS است. دو درخواستی را که اپراتور اجرا کرده، بررسی policy برای آن host، لاگ policy و دستورهایی را که بعداً قوانین را تغییر داده‌اند، در اختیار داری.

## Evidence

- [درخواست HEAD و درخواست GET به example.com از داخل m101-policy](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/implicit-deny-looked-like-an-outage/evidence/what-the-agent-saw.txt)
- [نتیجهٔ بررسی example.com با sbx policy check network](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/implicit-deny-looked-like-an-outage/evidence/check-network-before-any-rule.txt)
- [لاگ policy مربوط به m101-policy](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/implicit-deny-looked-like-an-outage/evidence/the-policy-log.txt)
- [یک قانون allow در محدودهٔ sandbox و فهرست policy پس از افزودنش](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/implicit-deny-looked-like-an-outage/evidence/one-allow-rule-later.txt)
- [درخواست HEAD پس از افزودن قانون allow](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/implicit-deny-looked-like-an-outage/evidence/the-same-request-after-the-allow.txt)
- [درخواست GET پس از جایگزینی قانون allow با deny](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/implicit-deny-looked-like-an-outage/evidence/an-explicit-deny-reads-differently.txt)
- [قانون deny که درحالی‌که قانون allow هنوز وجود دارد اضافه شده است](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/implicit-deny-looked-like-an-outage/evidence/a-deny-against-an-existing-allow.txt)

## Questions

1. درخواست HEAD دو خط وضعیت چاپ کرد و با کد خروج 0 تمام شد. هر خط را کدام مؤلفه فرستاد و چرا کد خروج 0 است؟
2. نتیجهٔ بررسی می‌گوید implicit و هیچ قانونی را نام نمی‌برد. چه چیزی تکلیف درخواست را مشخص کرد؟
3. لاگ دو host مجاز با مسیرهای proxy متفاوت نشان می‌دهد. forward-bypass چه چیزی به تو می‌گوید؟
4. پس از افزودن قانون allow، در خط وضعیت اولِ همان درخواست چه تغییری رخ داد؟
5. deny صریح، بدنهٔ متفاوتی برمی‌گرداند. از داخل sandbox و از روی host چطور دو نوع deny را از هم تشخیص می‌دهی؟
6. چرا بار اول قانون deny رد شد و ترتیب درست کار چیست؟

## Walkthrough

1. **درخواست HEAD را خط‌به‌خط بخوان.** `HTTP/1.1 200 OK` همان forward proxy است که `CONNECT` را می‌پذیرد. `HTTP/1.1 403 Forbidden` پایین آن، درون نشست TLS و با بدنهٔ متنی سادهٔ 90 byte، دریافت شد؛ گواهی‌اش هم مورد اعتماد sandbox است. curl هر دو خط را چاپ کرد و با کد خروج 0 تمام شد، چون پاسخ کاملی دریافت کرده بود. درخواست GET بدنه را نشان می‌دهد: برای `example.com:443` تأیید لازم است. نه چیزی کند بود و نه چیزی غیرقابل‌دسترسی. یک proxy پاسخ داد و تصمیمش را اعلام کرد.
2. **از authorizer بپرس.** `sbx policy check network` همان authorizer مربوط به proxy را اجرا می‌کند، اما چیزی نمی‌فرستد. برای این host در محدودهٔ sandbox، نتیجه `allowed: false`، `deny_kind: implicit` و دلیل `No matching allow rule (default deny)` است؛ قانونی هم پیدا نمی‌شود. preset متعادل 194 host را فهرست می‌کند و `example.com` بین آن‌ها نیست. درخواست با هیچ قانونی منطبق نشد و به‌طور پیش‌فرض رد شد.
3. **لاگ را بخوان.** ردیف مسدودشده نام host، مسیر proxy یعنی `forward`، متن قانون یعنی `no applicable policies for op(...)` و همان دلیل را نشان می‌دهد. دو ردیف مجاز نشان می‌دهند preset چه چیزهایی را می‌پذیرد: یک host بسته‌ها از مسیر `forward` و یک host دانلود از مسیر `forward-bypass`؛ تونلی که proxy آن را بررسی نمی‌کند. لاگ نشان می‌دهد چه چیزی عبور کرده و نتیجهٔ بررسی می‌گوید چرا.
4. **قانون محدود اضافه کن.** `sbx policy allow network --sandbox m101-policy example.com` برای همان sandbox یک قانون در محدودهٔ محلی اضافه می‌کند و `policy ls` بعد از آن 195 host را می‌شمارد. درخواست HEAD یکسان حالا با `HTTP/1.0 200 Connection established` شروع می‌شود و پس از آن `HTTP/2 200` مربوط به سرور مقصد می‌آید. proxy اتصال را تونل می‌کند و دیگر خودش پاسخی نمی‌دهد.
5. **دو نوع deny را مقایسه کن.** وقتی قانون deny جایگزین allow شده باشد، متن بدنهٔ درخواست GET `Blocked by local rule for example.com:443` است. حالت implicit درخواست تأیید می‌کند. روی host، نتیجهٔ بررسی برای حالت دوم `deny_kind: explicit` را همراه با شناسهٔ قانون گزارش می‌کند و برای حالت اول `implicit` را.
6. **ترتیب را رعایت کن.** وقتی قانون allow برای همان host در همان محدوده وجود داشت، قانون deny مربوط به `example.com` رد شد و خطا نام قانون allow را ذکر کرد. اول قانون allow را حذف کن، بعد قانون deny را اضافه کن. هنگام ارزیابی، deny اولویت دارد؛ اما CLI هر دو قانون را هم‌زمان ذخیره نمی‌کند.

## Resolution

قطعی‌ای در کار نبود. `example.com` در فهرست مجاز preset متعادل که 194 host دارد نیست. proxy اتصال را به‌طور پیش‌فرض و ضمنی رد کرد و درون TLS پاسخ 403 با پیام نیاز به تأیید برگرداند. یک قانون allow در محدودهٔ sandbox همان درخواست را به تونلی تبدیل کرد که از سرور مقصد پاسخ 200 می‌گرفت. گزارش agent از همان جهتی اشتباه بود که درسِ حالت‌های شکست پیش‌بینی می‌کند: فقط یک کد وضعیت را دید و علتی را گزارش کرد که بررسی‌اش نکرده بود.

راهکارها:

1. دستورالعمل‌های agent را طوری تغییر بده که اگر پاسخ 403 با بدنهٔ نیازمند تأیید گرفت، آن را به‌عنوان تصمیم policy و همراه با host و port گزارش کند تا اپراتور بتواند قانون اضافه کند.
2. پیش از دست‌کاری شبکه، `sbx policy check network --sandbox NAME host:port --json` را اجرا کن و `deny_kind` و `rule` را بخوان.
3. برای یک agent، با `--sandbox` قانون اضافه کن و policy سراسری را برای hostهایی نگه دار که همهٔ agentها به آن‌ها نیاز دارند. پیش از افزودن deny در یک محدوده، هر قانون allow مربوط به همان host را در همان محدوده حذف کن.

## Wrong turns

- "daemon را restart کن؛ proxy دو کد متفاوت برمی‌گرداند." هر دو خط نشان می‌دهند proxy کارش را انجام می‌دهد: خط اول تونل را می‌پذیرد و خط دوم host را رد می‌کند. restart هیچ قانونی را تغییر نمی‌دهد.
- "مشکل DNS است، چون example.com resolve نمی‌شود." درخواست با نام host به proxy رسید و proxy بر اساس policy آن را رد کرد. بدنه، نتیجهٔ بررسی و لاگ، همگی نام host و port را نشان می‌دهند.
- "example.com را در سطح سراسری مجاز کن تا دیگر این اتفاق نیفتد." قانون سراسری host را برای همهٔ sandboxها مجاز می‌کند. محدودهٔ محلی برای نیاز یک agent مشخص است.
- "همین حالا قانون deny اضافه کن تا agent نتواند دوباره امتحان کند." قانون deny با قانون allow در همان محدوده تعارض دارد و رد می‌شود؛ ضمن اینکه کار agent به آن host نیاز داشت. گزارش را اصلاح کن، نه host را.

## Generalize

وقتی agent از شکست گزارش می‌دهد، ادعایی در اختیارت می‌گذارد، نه تشخیص علت. فراخوانی را بیرون از agent بازتولید کن، کل پاسخ را بخوان نه فقط خط وضعیت اول را، و پیش از جست‌وجوی ایراد شبکه، از لایهٔ policy دربارهٔ تصمیمش بپرس. deny همراه با بدنه یک پاسخ است؛ timeout یک خطاست.

## Taught in

[صفحهٔ policy](/manual-docker-sandboxes-101/sbx-policy-init-allow-deny-and-check-network) محدوده‌ها و `check network` را توضیح می‌دهد؛ [صفحهٔ proxy](/manual-docker-sandboxes-101/sbx-policy-log-and-the-proxy) پاسخ 403 و لاگ را بررسی می‌کند و [درس حالت‌های شکست](/learn/agent-engineering/failure-modes-agentic) به حالتی می‌پردازد که agent علتی را گزارش می‌کند که بررسی‌اش نکرده است.
