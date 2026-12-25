---
id: kit-from-a-local-registry
title: A kit from a local registry, three refusals
card: scenarios
kind: incident
level: 2
roles: [agentic-ai-engineer, forward-deployed-ai-engineer]
rounds: [debugging, design-review]
tags: [sandbox, kits, oci, buildx, allowlist]
minutes: 20
lessons: []
manuals: [docker-sandboxes-101#s-syntax-docker-sandbox-kit-3-and-kit-yaml, docker-sandboxes-101#s-sbx-kit-pack-push-sign-and-verify, docker-sandboxes-101#s-ref-sources-and-the-conflicts-register]
practice: []
cheatsheet: []
related: []
updated: 2026-11-03
system:
  version: sbx v0.47.0
  model: none; shell commands inside the sandbox
  hardware: one Mac with the microVM runtime
source:
  - manuals/docker-sandboxes-101/capture/out/28-kit-inspect.txt
  - manuals/docker-sandboxes-101/capture/out/28-kit-inspect-source.txt
  - manuals/docker-sandboxes-101/capture/out/28-buildx.txt
  - manuals/docker-sandboxes-101/capture/out/28-buildx-docker-driver.txt
  - manuals/docker-sandboxes-101/capture/out/13-kit-v3-validate.txt
  - manuals/docker-sandboxes-101/capture/out/12-validate.txt
  - manuals/docker-sandboxes-101/sections/4-1-syntax-docker-sandbox-kit-3-and-kit-yaml.md
  - manuals/docker-sandboxes-101/sections/4-3-sbx-kit-pack-push-sign-and-verify.md
  - manuals/docker-sandboxes-101/sections/r-7-sources-and-the-conflicts-register.md
---

## Situation

یک تیم پلتفرم نخستین kit نسخهٔ v3 خود را می‌نویسد؛ workloadی از نوع shell با یک host مجاز، و آن را به registry داخلی تیم می‌فرستد. در capture، یک registry محلی در `localhost:15000` نقش آن را دارد. بعد سه دستور پشت‌سرهم شکست می‌خورند. `sbx kit inspect` روی reference فرستاده‌شده می‌گوید kit نصب نمی‌شود، چون منبعش در allowlist نیست. `sbx kit inspect` روی پوشهٔ منبع سعی می‌کند آن را build کند، اما با خطای exporter متوقف می‌شود. `sbx kit validate` روی همان پوشه می‌گوید kit یک source kit نسخهٔ v3 است و مسیر بارگذاری builder مربوط به kit ندارد. مهندسی نتیجه می‌گیرد که kitهای v3 در این نسخه کار نمی‌کنند و پیشنهاد می‌دهد kit را به mixin نسخهٔ v2 بازنویسی کند.

سه شکست، لاگ‌های build مربوط به دو push که با دو builder متفاوت انجام شده‌اند و خروجی validate برای یک mixin نسخهٔ v2 از همان درخت فایل‌ها را در اختیار داری.

## Evidence

- [دو تنظیمی که inspect ردشده پیشنهاد می‌کند و کد خروج آن](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/kit-from-a-local-registry/evidence/the-refused-inspect.txt)
- [sbx kit inspect روی پوشهٔ منبع v3](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/kit-from-a-local-registry/evidence/inspect-of-the-source-directory.txt)
- [ابتدای build با builder از نوع docker-container](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/kit-from-a-local-registry/evidence/the-driver-that-worked.txt)
- [مرحله‌های export و push در build با docker-container](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/kit-from-a-local-registry/evidence/what-the-container-driver-exported.txt)
- [همان build با driver پیش‌فرض daemon میزبان](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/kit-from-a-local-registry/evidence/what-the-default-driver-exported.txt)
- [sbx kit validate روی source kit نسخهٔ v3](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/kit-from-a-local-registry/evidence/validate-on-the-v3-directory.txt)
- [sbx kit validate روی mixin نسخهٔ v2](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/kit-from-a-local-registry/evidence/validate-on-the-v2-mixin.txt)

## Questions

1. سه شکست و یک نتیجه‌گیری؛ پیش از خواندن لاگ‌های build، شکست‌ها را بر اساس مؤلفه‌ای که هر پیام را تولید کرده دسته‌بندی کن.
2. کدام دستورهای sbx kit یک kit نسخهٔ v3 را می‌پذیرند و کدام نمی‌پذیرند؟
3. دو build از driverهای متفاوتی استفاده کردند. هرکدام چه چیزی export کردند و کدام نتیجه واقعاً یک kit است؟
4. ردشدن به‌خاطر allowlist از چه چیزی محافظت می‌کند و کدام‌یک از دو تنظیم پیشنهادی را اعمال می‌کنی؟
5. وقتی سه علت برطرف شوند، kit چطور به sandbox می‌رسد و راهنما اذعان می‌کند چه چیزی را ثبت نکرده است؟

## Walkthrough

1. **نسل‌ها را از هم جدا کن.** `sbx kit validate`، mixin نسخهٔ v2 را با `VALID` تأیید می‌کند و پوشهٔ v3 را به‌عنوان source kit نسخهٔ v3 که builder ندارد رد می‌کند. نتیجه‌گیری راهنما دربارهٔ تعارض C13 این است که `validate`، `pack`، `push` و `pull` ابزارهای نسخه‌های v1 و v2 هستند. kit نسخهٔ v3 یک OCI image است که با ابزارهای Docker ساخته و push می‌شود. پس شکست validate ایراد محسوب نمی‌شود؛ این دستور اساساً برای این kit در نظر گرفته نشده است.
2. **برای فهمیدن driver، دو لاگ build را بخوان.** build موفق با builder از نوع `docker-container` اجرا شد. مرحلهٔ export آن layerها، یک manifest، یک config، یک attestation manifest و یک manifest list نوشت و بعد manifest را push کرد. build دیگر با driver `docker` مربوط به daemon میزبان اجرا شد؛ در مرحلهٔ export یک image نوشت، به آن نام داد و با docker آن را push کرد، اما manifest list و attestation نداشت. راهنما بعداً registry را بررسی کرد: driver پیش‌فرض یک manifest از نوع Docker schema 2 بدون annotation فرستاده بود و imageای که descriptor annotation ندارد، از دید هیچ مصرف‌کننده‌ای kit نیست. push دوم ظاهراً موفق بود، اما چیزی تولید کرد که هیچ sandboxی نمی‌تواند استفاده کند.
3. **شکست inspect منبع را با این نکته بخوان.** `sbx kit inspect` روی پوشه تلاش کرد kit را با daemon میزبان بسازد، اما OCI exporter برای driver از نوع `docker` پشتیبانی نمی‌شود. راه‌حل همان مرحلهٔ 2 است: استفاده از builder نوع `docker-container` یا image store مربوط به containerd که در خطا نام برده شده است.
4. **قاعدهٔ پذیرش را بخوان.** ردشدن reference فرستاده‌شده از طرف `kit.allowedSources` است که از نسخهٔ v0.34.0 به بعد، طبق ثبت تعارض C40، به‌طور پیش‌فرض روی `docker.io/` تنظیم شده است. خطا دو مقدار پیشنهاد می‌کند. پیشوند registry یعنی `localhost:15000/m101/` را اضافه کن و `*` را تنظیم نکن؛ خود خطا می‌گوید مجازکردن هر منبع راه‌دوری توصیه نمی‌شود. خط descriptor در build موفق، نام frontend یعنی `3.0.0-m.8` را مشخص می‌کند؛ این نسخه نقطهٔ عطفی است، پس نسخهٔ دقیق frontend را هم در ticket ثبت کن.
5. **با reference اجرا کن.** یک workload نسخهٔ v3 با `sbx run` یا `sbx create` اجرا می‌شود و باید reference را به‌جای نام agent قرار داد؛ یک sandbox هم نمی‌تواند kitهای v3 را با kitهای v1 یا v2 ترکیب کند. راهنما صریحاً می‌گوید هیچ captureای اجرای sbx با kit نسخهٔ v3 را نشان نمی‌دهد، چون capture kit هرگز `sbx settings` را عوض نمی‌کند. هنگام گزارش این نکته را ذکر کن.

## Resolution

سه علت وجود دارد و هیچ‌کدام به‌معنای خراب‌بودن نسخه نیست. دستورهای artifact مربوط به `sbx kit` ابزارهای v1 و v2 هستند؛ بنابراین اجرای `validate` روی پوشهٔ v3 دستور اشتباهی است. driver پیش‌فرضِ build یعنی `docker` نمی‌تواند OCI image را export کند؛ پس چیزی که push کرده kit نیست و inspect منبع هم به همین دلیل شکست می‌خورد. builder از نوع `docker-container`، manifest list را همراه descriptor annotationها export کرد. daemon فقط kitهایی را از پیشوندهای موجود در `kit.allowedSources` می‌پذیرد که به‌طور پیش‌فرض `docker.io/` است؛ پس باید پیشوند registry تیم را اضافه کرد. پس از عوض‌کردن builder و افزودن پیشوند، kit با reference اجرا می‌شود. پیشنهاد بازنویسی به mixin نسخهٔ v2 پس گرفته می‌شود و تیم ثبت می‌کند که اجرای خودشان نخستین اندازه‌گیری این kit است، چون راهنما هیچ اندازه‌گیری‌ای ندارد.

## Wrong turns

- "kit.allowedSources را روی * بگذار تا همهٔ registryها کار کنند." خطا همین گزینه را نام می‌برد و توصیه می‌کند از آن استفاده نشود. allowlist تنها کنترلی است که بین یک reference واردشده و kitای که sandbox را پیکربندی می‌کند قرار دارد.
- "push با driver پیش‌فرض موفق شد، پس نسخهٔ موجود در registry درست است." یک image بدون descriptor annotation فرستاده است. مصرف‌کننده آن را image معمولی می‌بیند، نه kit.
- "چون validate روی آن موفق می‌شود، kit را به mixin نسخهٔ v2 بازنویسی کن." ابزارهای v2 موفق شدند چون آن kit نسخهٔ v2 بود. kit نسخهٔ v3 به Buildx نیاز دارد، نه قالب دیگری.
- "sandbox مربوط به kit builder را بساز و دوباره validate را اجرا کن." در capture، build منبع در daemon میزبان اجرا شد و پس از آن وضعیت builder برابر not created بود. مسیر validate همچنان فقط artifactهای v1 و v2 را نام می‌برد.

## Generalize

وقتی یک قابلیت تازه از سه راه شکست می‌خورد، پیش از قضاوت دربارهٔ خود قابلیت، مؤلفهٔ پشت هر پیام را مشخص کن. بررسی قالب، build exporter و فهرست پذیرش سه سیستم متفاوت‌اند و هرکدام راه‌حل خودش را دارد. موفق‌شدن دستور push ثابت نمی‌کند artifact شکل موردنیاز مصرف‌کننده را دارد. manifest را دوباره بخوان.

## Taught in

[صفحهٔ descriptor](/manual-docker-sandboxes-101/syntax-docker-sandbox-kit-3-and-kit-yaml) دو build و ردشدن به‌خاطر allowlist را ثبت می‌کند؛ [صفحهٔ دستورهای kit](/manual-docker-sandboxes-101/sbx-kit-pack-push-sign-and-verify) ابزارهای v2 و تنظیمات kit را توضیح می‌دهد؛ و [فهرست تعارض‌ها](/manual-docker-sandboxes-101/ref-sources-and-the-conflicts-register) دربارهٔ C13 و C40 تصمیم‌گیری می‌کند.
