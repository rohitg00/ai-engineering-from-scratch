---
id: the-key-that-was-a-placeholder
title: The key in the log was a placeholder
card: scenarios
kind: incident
level: 2
roles: [agentic-ai-engineer, forward-deployed-ai-engineer]
rounds: [debugging, design-review]
tags: [sandbox, secrets, proxy, placeholder, credential-isolation]
minutes: 20
lessons: []
manuals: [docker-sandboxes-101#s-sbx-secret-set-import-and-set-custom, docker-sandboxes-101#s-sbx-policy-log-and-the-proxy, docker-sandboxes-101#s-kit-tck-diagnose-and-the-claims-this-manual-checked]
practice: []
cheatsheet: []
related: []
updated: 2026-11-03
system:
  version: sbx v0.47.0
  model: none; shell commands inside the sandbox
  hardware: one Mac with the microVM runtime
source:
  - manuals/docker-sandboxes-101/capture/out/10-env-sentinel.txt
  - manuals/docker-sandboxes-101/capture/out/10-placeholder.txt
  - manuals/docker-sandboxes-101/capture/out/10-swap-curl.txt
  - manuals/docker-sandboxes-101/capture/out/10-receiver.log
  - manuals/docker-sandboxes-101/sections/3-5-sbx-secret-set-import-and-set-custom.md
  - manuals/docker-sandboxes-101/sections/3-4-sbx-policy-log-and-the-proxy.md
  - manuals/docker-sandboxes-101/sections/7-4-kit-tck-diagnose-and-the-claims-this-manual-checked.md
---

## Situation

یک بازبین امنیتی transcript جلسهٔ یک agent در sandbox را می‌خواند. از agent خواسته شده بود یک درخواست ناموفق را اشکال‌زدایی کند؛ بنابراین `env` را اجرا کرد و متغیرهای محیطی‌اش را در log مشترک تیم چاپ کرد. یکی از خط‌ها `M101_RECV_KEY=sbx-cs-<rand>` است؛ هنگام ثبت، بخش تصادفی آن پوشانده شده. بازبین یک ticket ثبت می‌کند: agent یک credential را به‌صورت متن ساده در اختیار دارد و مقدار آن در log مشترک قرار گرفته؛ همین حالا آن را rotate کنید.

مهندس پلتفرم مخالفت می‌کند و می‌گوید این مقدار secret نیست، اما کسی نمی‌تواند دلیلش را نشان دهد. خط‌های چاپ‌شده، سابقهٔ secret در store، چهار درخواست ارسال‌شده از داخل همان sandbox و log ثبت‌شده توسط receiver میزبان را در اختیار دارید؛ همان receiverی که آن درخواست‌ها به آن رسیده‌اند.

## Evidence

- [دو خط سفارشی محیط در m101-secret](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/the-key-that-was-a-placeholder/evidence/what-the-agent-printed.txt)
- [یک secret سفارشی با پیشوند placeholder دلخواه](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/the-key-that-was-a-placeholder/evidence/how-a-placeholder-is-set.txt)
- [سابقهٔ M101_RECV_KEY در sbx secret ls](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/the-key-that-was-a-placeholder/evidence/the-stored-record.txt)
- [چهار درخواست از sandbox که placeholder را دارند](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/the-key-that-was-a-placeholder/evidence/four-requests-from-inside.txt)
- [سه درخواستی که receiver روی میزبان دریافت کرده است](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/the-key-that-was-a-placeholder/evidence/what-the-receiver-logged.txt)

## Questions

1. آیا مقدار چاپ‌شده همان credential است؟ کدام بخش از سابقهٔ store این موضوع را مشخص می‌کند؟
2. سه درخواست اول پاسخ 204 گرفتند. receiver در هر header چه مقداری دریافت کرد و این نشان می‌دهد جایگزینی کجا انجام می‌شود؟
3. درخواست چهارم پاسخی نگرفت و کد 000 دریافت کرد. چرا؟ این موضوع دربارهٔ placeholderی که به میزبانی ارسال شده و به آن bind نشده چه چیزی نشان می‌دهد؟
4. این شواهد کدام ردیف از دفتر ثبت ادعاهای راهنما را تأیید می‌کند و کدام ادعا دربارهٔ proxy هنوز بررسی‌نشده است؟
5. ticket باید به چه چیزی تبدیل شود؟

## Walkthrough

1. **دو خط چاپ‌شده را بخوانید.** `M101_RECV_KEY` مقدار `sbx-cs-<rand>` را دارد و خط سفارشی دیگر واژهٔ `proxy-managed` را در خود دارد. راهنما در این نسخه سه قالب sentinel را نام می‌برد: `proxy-managed` برای کلیدهای provider، مقداری شبیه token برای میزبان git و `sbx-cs-<rand>` برای secretهای سفارشی. مقدار چاپ‌شده قالب سفارشی را دارد.
2. **ببینید placeholder چطور ساخته و ذخیره می‌شود.** `set-custom` یک placeholder برای میزبان مقصد و نام env ذخیره می‌کند و با `--placeholder 'sk-{rand}'`، مقدار ذخیره‌شده `sk-<rand>` است. رکورد `secret ls` برای `M101_RECV_KEY` دو فیلد مهم دارد: `placeholder` برابر `sbx-cs-<rand>` است و `secret` به‌صورت `m101-d**************0000` پوشانده شده است. محیط داخل sandbox فیلد اول را دارد. فیلد دوم هرگز از store خارج نشده است.
3. **placeholder را تا یک میزبان bindشده دنبال کنید.** از داخل sandbox، سه درخواست به `host.docker.internal:18080` پاسخ 204 گرفتند: یکی با متغیر داخل `Bearer`، یکی با placeholderی که به‌صورت literal تایپ شده بود و یکی با مقدار خام و بدون scheme. receiver برای دو درخواست اول `Bearer m101-dummy-receiver-0000` را ثبت کرد؛ همان مقدار در `X-Demo` بود و برای درخواست سوم، مقدار خام کل header `Authorization` را تشکیل می‌داد. مقدار واقعی فقط در سمت میزبان ظاهر می‌شود؛ هر جا که placeholder قرار داشت. پس جایگزینی در forward proxy و به‌صورت جایگزینی زیررشته انجام می‌شود و فقط برای میزبانی رخ می‌دهد که secret به آن bind شده است.
4. **آن را تا نام دیگری دنبال کنید.** درخواست چهارم به `gateway.docker.internal:18080` رفت. این نام در `NO_PROXY` قرار دارد؛ بنابراین curl از forward proxy عبور نکرد و اتصال مستقیمی باز کرد. transparent proxy آن را مسدود کرد: پاسخ خالی، کد 000 و خروج با کد 52. چیزی جایگزین نشد. هر جای دیگری که placeholder فرستاده شود، همان placeholder باقی می‌ماند.
5. **نتیجه را در دفتر ثبت کنید.** جدول ادعاهای راهنما، ادعای «مقادیر credential هرگز وارد VM نمی‌شوند» را بر اساس این دو فایل تأییدشده می‌داند و جایگزینی header برای میزبان bindشده را نیز از هر دو سمت تأیید می‌کند. رهگیری TLS را بررسی‌نشده می‌داند، چون هیچ زنجیرهٔ گواهی خوانده نشد؛ و موضوع خروج داده از طریق یک میزبان مجاز را مورد اختلاف می‌داند، چون هیچ captureی وجود ندارد. دقیقاً همین‌ها را بگویید.

## Resolution

مقدار داخل log، placeholder یک secret سفارشی است، نه credential. خود credential در store میزبان باقی می‌ماند. forward proxy آن را فقط در درخواست‌های ارسالی به دو میزبان bindشده قرار می‌دهد و log مربوط به receiver نشان می‌دهد مقدار واقعی نخستین‌بار کجا ظاهر می‌شود. درخواست به هر نام دیگری یا placeholder را با خود می‌برد یا مسدود می‌شود. ticket با نتیجهٔ «نشت رخ نداده» بسته می‌شود، همراه با دو نکته: placeholder به خواننده نشان می‌دهد که برای آن میزبان‌ها secretای bind شده است؛ و sandbox فقط به این دلیل توانست به `localhost:18080` دسترسی پیدا کند که یک قاعدهٔ policy اجازه داده بود، پس receiver میزبانی بود که اپراتور انتخاب کرده بود.

دو بررسی به runbook اضافه کنید. اگر به نشت احتمالی از sandbox مشکوک هستید، پیش از هرگونه rotate، مقدار چاپ‌شده را با فیلد `placeholder` در `sbx secret ls --json` مقایسه کنید. برای secret سفارشی جدید، آن را به میزبان‌های دقیق bind کنید و یک درخواست به receiverی که کنترلش را دارید بفرستید تا جایگزینی یک‌بار اثبات شود؛ همان‌طور که capture این کار را کرد.

## Wrong turns

- "کلید را rotate و log را پاک‌سازی کنید." چیزی که در log است کلید نیست. rotate کردن مستلزم تغییر هم در میزبان و هم در receiver است و چیزی را حل نمی‌کند؛ transcript بعدی هم همان placeholder را نشان می‌دهد.
- "agent به keychain میزبان دسترسی پیدا کرد." مهمان هیچ مسیری به store ندارد. جایگزینی در proxy روی میزبان و پس از خروج درخواست از VM انجام می‌شود.
- "کلید واقعی را با ‎-e‎ پاس دهید تا agent خودش بتواند API را فراخوانی کند." یک متغیر ساده secret نیست و sentinel برای همین وجود دارد که مقدار هرگز وارد VM نشود. مسیر پشتیبانی‌شده، store و binding است.
- "proxy فقط header مربوط به Authorization را دست‌کاری می‌کند، پس مقدار داخل header دیگری امن است." receiver مقدار را در X-Demo هم نشان می‌دهد. secret سفارشی هر جا placeholder در درخواست به یک میزبان bindشده ظاهر شود جایگزین می‌شود؛ پس آن را به میزبان‌های دقیق bind کنید.

## Generalize

مقداری که یک فرایند داخل یک مرز نشان می‌دهد فقط وقتی secret محسوب می‌شود که همان بایت‌ها بیرون از آن مرز هم کار کنند. پیش از اعلام نشت، محل ذخیرهٔ مقدار را پیدا کنید، بایت‌های چاپ‌شده را با placeholder ذخیره‌شده مقایسه کنید و آن بایت‌ها را از یک مقصد موردنظر و یک مقصد ناموردنظر به receiverی که کنترلش را دارید بفرستید. سپس با ذکر نام فایل‌ها بنویسید آزمون دقیقاً چه چیزی را ثابت کرد و چه چیزی را ثابت نکرد.

## Taught in

[صفحهٔ secret در راهنما](/manual-docker-sandboxes-101/sbx-secret-set-import-and-set-custom) placeholder، جایگزینی و receiver را ثبت می‌کند، [صفحهٔ proxy](/manual-docker-sandboxes-101/sbx-policy-log-and-the-proxy) دو مسیر proxy را توضیح می‌دهد و [دفتر ثبت ادعاها](/manual-docker-sandboxes-101/kit-tck-diagnose-and-the-claims-this-manual-checked) مشخص می‌کند این فایل‌ها کدام ادعا را تأیید می‌کنند.
