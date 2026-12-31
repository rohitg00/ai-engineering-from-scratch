---
id: prefix-cache-inflated-benchmark
title: More load gave a faster first token
card: scenarios
kind: incident
level: 3
roles: [inference-engineer, ai-evaluation-reliability-engineer]
rounds: [debugging, ml-depth]
tags: [benchmark, prefix-cache, ttft, experiment-hygiene]
minutes: 25
lessons: [phases/17-infrastructure-and-production/22-load-testing-llm-apis]
manuals: [sglang-101#s-sglang-benchmark-serving, vllm-101#s-benchmark-your-server-in-15-minutes]
practice: []
cheatsheet: [inference-load-testing, sglang-serving]
related: [inference-serving/prefix-cache-order, inference-serving/goodput-sets-the-cap]
updated: 2026-11-03
system:
  version: SGLang 0.5.22
  model: Qwen/Qwen3-30B-A3B-Instruct-2507
  hardware: one GB10 (DGX Spark)
source:
  - manuals/sglang-101/sections/5-1-sglang-benchmark-serving.md
  - manuals/sglang-101/capture/gpu/out-gb10/server-default.command.txt
  - manuals/sglang-101/capture/gpu/out-gb10/bench-random-c8.txt
  - manuals/sglang-101/capture/gpu/out-gb10/bench-random-c32.txt
  - manuals/sglang-101/capture/gpu/out-gb10/server-default.log
  - manuals/sglang-101/capture/gpu/out-l4/prefix-cache-flush.txt
---

## Situation

یک کیت بنچمارک با `Qwen/Qwen3-30B-A3B-Instruct-2507` یک سرور SGLang راه‌اندازی می‌کند و بار را به‌تدریج روی آن افزایش می‌دهد. هر اجرا پرامپت‌های تصادفی 512 توکنی می‌فرستد و 128 توکن خروجی می‌خواهد. کیت هر سقف هم‌زمانی را یک‌بار و به‌ترتیب، روی همان سرور اجرا می‌کند.

گزارش می‌گوید سقف 8، میانهٔ زمان رسیدن به توکن اول را به 677.61 ms رسانده و سقف 32 آن را به 390.38 ms. با چهار برابر بار، توکن اول سریع‌تر رسیده است. یکی از هم‌تیمی‌ها می‌خواهد نتیجه را با این عبارت منتشر کند: «scheduler زیر بار کارآمدتر می‌شود». پیش از انتشار، اجرای آزمایشی را بررسی می‌کنید.

## Evidence

- [فرمان سرور](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/prefix-cache-inflated-benchmark/evidence/server-command.txt)
- [بخش توکن اول با سقف 8](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/prefix-cache-inflated-benchmark/evidence/ttft-cap-8.txt)
- [بخش توکن اول با سقف 32](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/prefix-cache-inflated-benchmark/evidence/ttft-cap-32.txt)
- [آرگومان‌های کلاینت](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/prefix-cache-inflated-benchmark/evidence/client-arguments.txt)
- [دو خط prefill از اجرای با سقف 32](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/prefix-cache-inflated-benchmark/evidence/prefill-lines.txt)
- [همان سقف‌ها با سه seed](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/prefix-cache-inflated-benchmark/evidence/three-seed-rerun.txt)
- [یک بار، چهار بار پشت‌سرهم](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/prefix-cache-inflated-benchmark/evidence/flush-test.txt)

## Questions

1. چه توضیح‌هایی با کاهش میانهٔ زمان رسیدن به توکن اول هنگام افزایش بار سازگارند؟ پیش از خواندن گزارش‌ها دست‌کم دو مورد را نام ببرید.
2. میانگین و P99 با سقف 32 خیلی بیشتر از میانه‌اند. این شکل توزیع چه چیزی را نشان می‌دهد؟
3. در آرگومان‌های کلاینت چه چیزی باعث می‌شود دو اجرا پرامپت‌های یکسان بفرستند؟
4. خطوط prefill چه چیزی را ثابت می‌کنند و چه چیزی را ثابت نمی‌کنند؟
5. چطور sweep را دوباره اجرا می‌کنید تا نتیجه قابل‌اعتماد باشد؟

## Walkthrough

1. **به یک نمونه شک کنید.** هیچ مدل صفی پیش‌بینی نمی‌کند که بار بیشتر، توکن اول را سریع‌تر کند. هر سقف فقط یک‌بار اجرا شده، پس اول باید به روش شک کرد، نه scheduler. علت‌های احتمالی را یادداشت کنید: cache گرم، کلاک متفاوت GPU، pool متفاوت یا نویز در یکی از اجراها.
2. **کل توزیع را بخوانید.** با سقف 32، میانه 390.38 ms بود، اما میانگین 1166.51 ms و P99 برابر با 2910.22 ms بود. میانه‌ای که خیلی پایین‌تر از میانگین است نشان می‌دهد درخواست‌ها به گروهی سریع و گروهی کند تقسیم شده‌اند. چیزی هزینهٔ بخشی از درخواست‌ها را پایین آورده است.
3. **آرگومان‌های کلاینت را بخوانید.** اجرا از دیتاست تصادفی همراه با `seed=7` و `flush_cache=False` استفاده کرده است. seed یکسان در هر اجرا همان پرامپت‌های ابتدایی را می‌فرستد. بین اجراها روی همان سرور چیزی cache را پاک نکرده است.
4. **گزارش سرور را بخوانید.** دو batch مربوط به prefill به‌ترتیب 14 و 15 درخواست را پذیرفته‌اند که هرکدام فقط به یک توکن جدید نیاز داشتند؛ تعداد توکن‌های cache‌شده هم 6879 و 7634 بود. این پرامپت‌ها از اجرای قبلی در cache مانده بودند. پرامپت cache‌شده از prefill عبور می‌کند، بنابراین توکن اولش سریع می‌رسد.
5. **بشمارید و بعد آزمایش کنید.** مستندات خطوط prefill هر اجرا را شمرده‌اند. با سقف 32، پیش از شروع اجرا 64 مورد از 128 پرامپت در cache بود. با سقف 8، تعدادشان 16 مورد از 64 بود. در سقف 32 نیمی از درخواست‌ها و در سقف 8 یک‌چهارم آن‌ها از این مزیت برخوردار بودند. بعد متغیری را که توضیح شما مقصر می‌داند تغییر دهید: هر سقف را با سه seed اجرا کنید؛ نتیجهٔ 677.61 ms دیگر تکرار نمی‌شود.

## Resolution

نتیجه را cache پیشوندی رقم زد. کیت یک seed و یک سرور را دوباره استفاده کرد و هرگز cache را پاک نکرد؛ بنابراین هر اجرا پرامپت‌های اجرای قبلی را پیدا می‌کرد. sweep با seedهای 1، 2 و 3 در سقف 8 میانهٔ 209.98 ms و در سقف 32 میانهٔ 416.37 ms به دست داد. وقتی اجراها تمیز باشند، همان‌طور که صف پیش‌بینی می‌کند، با بالا رفتن سقف، توکن اول دیرتر می‌رسد.

راه‌حل، تعریف یک پروتکل است؛ نه تغییر پرچم سرور:

1. هر اجرا را با cache خالی شروع کنید. `--flush-cache` را به کلاینت بنچمارک بدهید، `POST /flush_cache` را فراخوانی کنید یا سرور را از نو راه‌اندازی کنید.
2. بررسی کنید که flush انجام شده باشد. سرور فقط زمانی cache را flush می‌کند که هیچ درخواستی در حال اجرا یا انتظار نباشد.
3. برای هر اجرا seed تازه‌ای به کار ببرید تا کلاینت پرامپت‌های جدید بفرستد.
4. مقدار `sglang:cached_tokens_total` را قبل و بعد از هر اجرا ثبت کنید و تعداد توکن‌های cache‌شده را کنار نتیجه بنویسید.

آزمایشی جداگانه روی L4 اندازهٔ اثر را سنجید. در اجرایی که بدون flush تکرار شد، میانهٔ زمان رسیدن به توکن اول حدود 4.8 برابر کمتر از اجرای تازه بود. پس از flush، نتیجه دوباره به مقدار نزدیک به اجرای تازه برگشت.

## Wrong turns

- "scheduler در سقف بالا بهتر batch می‌کند." صف فقط می‌تواند زمان انتظار را بیشتر کند. میانه پایین آمد چون cache، کار prefill را حذف کرد.
- "برای بنچمارک، cache پیشوندی را خاموش کنید." در اجراهای production، cache روشن است. بین اجراها آن را reset کنید و hitها را ثبت کنید تا آزمایش سرور واقعی را بسنجد.
- "در هر سقف، درخواست‌های بیشتری را با همان seed اجرا کنید." درخواست‌های بیشتر با همان seed همان پرامپت‌ها را تکرار می‌کنند و cache را گرم نگه می‌دارند.
- "کلاک GPU را مقصر بدانید." تغییر کلاک می‌تواند نتیجه را جابه‌جا کند، اما خطوط prefill توکن‌های cache‌شده را نشان می‌دهند؛ تغییر کلاک نمی‌تواند باعث آن‌ها شود.

## Generalize

بنچمارکی که ورودی‌هایش را تکرار می‌کند، درواقع cache خودش را اندازه می‌گیرد. پیش از اعتماد به نتیجه‌ای که برخلاف انتظار است، کل توزیع را بخوانید، بررسی کنید چه وضعیتی از اجراهای قبلی باقی مانده و همان متغیری را تغییر دهید که توضیحتان مقصر می‌داند. برای هر نقطه سه seed اجرا کنید و بازهٔ نتایج را گزارش دهید. زمان هر توکن کمتر از زمان توکن اول در معرض این خطاست، چون cache hit کار prefill را حذف می‌کند، اما کار decode را تغییر نمی‌دهد.

## Taught in

[بخش بنچمارک SGLang 101](/manual-sglang-101/sglang-benchmark-serving#s-sglang-benchmark-serving-reset-the-prefix-cache-between-runs) این نتیجه و علتش را بررسی می‌کند و [درس تست بار](/learn/infrastructure-and-production/load-testing-llm-apis) توضیح می‌دهد که چرا پرامپت‌های تکراری در یک حلقه فقط یک نقطه را می‌آزمایند.
