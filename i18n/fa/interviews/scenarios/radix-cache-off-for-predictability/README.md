---
id: radix-cache-off-for-predictability
title: The radix cache turned off for predictability
card: scenarios
kind: incident
level: 2
roles: [inference-engineer, applied-ai-engineer]
rounds: [debugging, screen, ml-breadth]
tags: [prefix-cache, radix-cache, ttft, shared-prefix, system-prompt]
minutes: 20
lessons: [phases/17-infrastructure-and-production/06-sglang-radixattention]
manuals: [sglang-101#s-radixcache, vllm-101#s-make-repeated-prompts-hit-the-prefix-cache, vllm-101#s-ref-lab-notes]
practice: []
cheatsheet: [sglang-serving]
related: [scenarios/prefix-cache-inflated-benchmark, scenarios/request-id-at-prompt-start, inference-serving/prefix-cache-order]
updated: 2026-11-03
system:
  version: SGLang 0.5.22, with vLLM 0.31.0 as the second engine
  model: Qwen/Qwen3-30B-A3B-Instruct-2507 on the GB10, and Qwen/Qwen3-8B on the L4
  hardware: one GB10 with 128 GB of unified memory, and one L4 with 24 GB of memory
source:
  - manuals/sglang-101/sections/3-3-radixcache.md
  - manuals/sglang-101/capture/gpu/out-gb10/bench-shared-prefix.txt
  - manuals/sglang-101/capture/gpu/out-gb10/no-radix-cache-bench-shared-prefix.txt
  - manuals/sglang-101/capture/gpu/out-l4/server-prefix-default.log
  - manuals/sglang-101/capture/gpu/out-l4/server-prefix-no-radix-cache.log
  - manuals/vllm-101/sections/3-2-make-repeated-prompts-hit-the-prefix-cache.md
  - manuals/vllm-101/sections/r-7-lab-notes.md
---

## Situation

پس از رخدادی در بنچمارک که در آن cache پیشوندیِ گرم باعث شد سرورِ پربار سریع‌تر به نظر برسد، یک تیم پلتفرم سیاست تازه‌ای می‌نویسد: production و بنچمارک باید هم‌خوان باشند؛ بنابراین هر سرور SGLang با `--disable-radix-cache` شروع به کار می‌کند و replicaهای vLLM با `--no-enable-prefix-caching`. این تغییر روز جمعه منتشر می‌شود.

دوشنبه، مشتری‌ای که دستیارش همراه هر سؤال یک system prompt حدوداً دوهزار توکنی می‌فرستد گزارش می‌دهد که حالا رسیدن به توکن اول به‌جای کمتر از یک ثانیه، چند ثانیه طول می‌کشد و سرویس با همان تعداد کاربر، در هر دقیقه به سؤال‌های کمتری پاسخ می‌دهد. تیم پلتفرم جواب می‌دهد که مدل و سخت‌افزار تغییری نکرده‌اند و اعداد جدید «واقعی» هستند. از شما می‌خواهند موضوع را روشن کنید.

## Evidence

- [بنچمارک پیشوند مشترک: چهار گروه 16‌تایی از پرامپت‌ها، هرکدام با یک system prompt](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/radix-cache-off-for-predictability/evidence/the-shared-prefix-workload.txt)
- [اجرای پیشوند مشترک روی GB10 با radix cache روشن](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/radix-cache-off-for-predictability/evidence/gb10-with-the-cache.txt)
- [همان اجرا روی GB10 با ‎--disable-radix-cache](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/radix-cache-off-for-predictability/evidence/gb10-without-the-cache.txt)
- [دو خط prefill روی L4 با cache و 2,048 توکن مشترک](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/radix-cache-off-for-predictability/evidence/l4-prefill-with-the-cache.txt)
- [دو خط prefill روی L4 بدون cache و 4,096 توکن مشترک](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/radix-cache-off-for-predictability/evidence/l4-prefill-without-the-cache.txt)
- [همان آزمایش روی موتور دیگر، با cache روشن و خاموش بر اساس طول پیشوند مشترک](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/radix-cache-off-for-predictability/evidence/the-other-engine.txt)
- [جدول SGLang روی L4 بر اساس طول پیشوند مشترک، همراه با نکتهٔ مربوط به کلاک](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/radix-cache-off-for-predictability/evidence/the-factor-and-its-caveat.txt)

## Questions

1. cache پیشوندی چه تغییری در کار سرور ایجاد می‌کند و چه چیزی را تغییر نمی‌دهد؟
2. در دو اجرای GB10، زمان توکن اول و توان عملیاتی چقدر تغییر کرد و کدام خط ثابت می‌کند که همان مقدار کار درخواست شده بود؟
3. چهار خط prefill روی L4 را بخوانید. `#new-token`، `#cached-token` و `#pending-token` دربارهٔ هر پیکربندی چه می‌گویند؟
4. هر دو موتور اندازه‌گیری شدند. آیا این اثر مختص یک موتور است و اندازه‌اش به طول پیشوند مشترک چه وابستگی‌ای دارد؟
5. هدف سیاست، قابل‌پیش‌بینی کردن اعداد بود. کدام راه‌حل این هدف را بدون تحمیل هزینه برآورده می‌کند؟

## Walkthrough

1. **بدانید cache چه چیزی را ذخیره می‌کند.** درخت، ورودی‌های KV هر پرامپتی را که سرور دیده است فهرست‌بندی می‌کند. درخواست جدید، طولانی‌ترین پیشوند منطبق را دوباره استفاده می‌کند و فقط توکن‌های پس از آن را prefill می‌کند. کار decode همان می‌ماند؛ پس cache hit فقط زمان prefill را حذف می‌کند، نه چیز دیگری را. system promptی که در همهٔ درخواست‌ها تکرار می‌شود بهترین حالت است: کل بخش مشترک از درخت تأمین می‌شود.
2. **بار کاری را بخوانید.** کیت، بنچمارک پیشوند مشترک خود موتور را اجرا می‌کند: چهار گروه 16‌تایی از پرامپت‌ها، برای هر گروه یک system prompt با 2,048 توکن، یک سؤال 128 توکنی برای هر پرامپت و سقف هم‌زمانی هشت درخواست. سرور دوم با cache غیرفعال شروع به کار می‌کند.
3. **دو اجرای GB10 را مقایسه کنید.** هر دو برای 64 درخواست، مجموع 146646 توکن ورودی را گزارش می‌کنند؛ پس کلاینت همان کار را درخواست کرده است. اجرای دارای cache، 28.97 s طول کشید و با میانهٔ TTFT برابر با 690.96 ms، خروجی 141.38 توکن در ثانیه داد. اجرای بدون cache، 50.26 s طول کشید، خروجی‌اش به 81.49 رسید و میانهٔ TTFT به 2542.06 ms افزایش یافت؛ P99 آن هم 3304.86 ms بود، در برابر 2051.54. سرعت پردازش توکن‌های ورودی هم همین را نشان می‌دهد: 5061.63 با درخت و 2917.46 بدون آن. هر دو شکایت مشتری—دیرتر رسیدن توکن اول و پاسخ‌گویی به سؤال‌های کمتر در دقیقه—در همین جفت نتیجه دیده می‌شوند.
4. **خطوط prefill روی L4 را بخوانید.** با cache و پرامپت مشترک 2,048 توکنی، یک batch تعداد 814 توکن جدید را prefill کرد و 12965 توکن را از cache خواند؛ batch بعدی هم 936 توکن جدید را prefill کرد و 15107 توکن cache‌شده داشت. بدون cache و با پرامپت مشترک 4,096 توکنی، هر batch تعداد 4096 توکن جدید را prefill کرد و هیچ توکنی از cache نخواند؛ 11987 توکن هم برای chunkهای بعدی در انتظار ماندند. هر درخواست هزینهٔ کل پرامپتش را، به‌شکل chunkهایی به‌اندازهٔ prefill، پرداخت کرد و درخواست‌های دیگر منتظر ماندند.
5. **موتور دیگر را هم بررسی کنید.** روی L4 با vLLM، cache میانهٔ زمان توکن اول را در همهٔ طول‌های پیشوند مشترک نزدیک 400 ms نگه داشت: 408، 488، 396، 410 و 375 ms. بدون cache، با بزرگ‌تر شدن بخش مشترک زمان توکن اول افزایش یافت: 392، 753، 1,213، 2,550 و 13,353 ms؛ خروجی هم از 113.6 به 19.6 توکن در ثانیه افت کرد. مستندات می‌گوید دو ردیف آخر را با احتیاط بخوانید، چون GPU در آن موارد دچار افت فرکانس شد؛ همچنین ردیف 1,024 توکنی را مقایسهٔ تمیز معرفی می‌کند: با cache، زمان توکن اول حدود سه برابر بهتر و خروجی 50 درصد بیشتر بود. این اثر در هر دو موتور دیده می‌شود و با افزایش طول بخش مشترک بزرگ‌تر می‌شود.
6. **حد بالای اثر را مشخص کنید.** جدول SGLang روی L4 در 4,096 توکن مشترک، 486 ms را در برابر 14,537 ms نشان می‌دهد؛ یعنی 29.9 برابر، و توان عملیاتی هم 3.7 برابر است. اجرای بدون cache با فرکانس 975 MHz در برابر 1,410 MHz اجرا شد و در 37 درصد نمونه‌هایش پرچم حرارتی داشت؛ بنابراین مستندات هر دو نسبت را حد بالای اثر می‌داند و یادآوری می‌کند که اختلاف 31 درصدی کلاک نمی‌تواند اختلاف 30 برابری را توضیح دهد. برای اندازه‌ای که می‌توان به آن اعتماد کرد، جفت نتایج GB10 را بخوانید که چنین اختلافی نداشت.

## Resolution

سیاست باعث رخداد شد. cache نبود که بنچمارک را گمراه‌کننده کرد؛ روش آزمایش مقصر بود، چون کیت یک seed را روی یک سرور دوباره به کار برد و بین اجراها هرگز cache را flush نکرد. حذف cache از production، کاری را حذف کرد که ترافیک مشتری به صرفه‌جویی در آن وابسته است. روی GB10، میانهٔ TTFT در اجرای پیشوند مشترک از 690.96 ms به 2542.06 ms رسید و خروجی از 141.38 به 81.49 توکن در ثانیه افت کرد، درحالی‌که تعداد توکن‌های ورودی همان 146646 بود.

راه‌حل این است که cache را در هر دو موتور دوباره روشن کنید و بنچمارک‌ها را با یک پروتکل قابل‌پیش‌بینی کنید: پیش از هر اجرای قابل‌مقایسه cache را flush کنید، در هر اجرا seed تازه‌ای به کار ببرید و تعداد توکن‌های cache‌شده را کنار نتیجه ثبت کنید. اصلاح production را با `#cached-token` در خطوط prefill ثابت کنید؛ این مقدار باید بخش عمدهٔ هر پرامپت مشترک را پوشش دهد. همچنین میانهٔ TTFT ترافیک مشتری باید دوباره به سطح زمان cache‌شده نزدیک شود. تنها استثنای مستندات را نگه دارید: cache را فقط برای آزمایش اینکه آیا پاسخ نادرست از KV استفاده‌شدهٔ مجدد ناشی می‌شود خاموش کنید و اول `--kv-canary log` را امتحان کنید.

## Wrong turns

- "cache باعث شد بنچمارک دروغ بگوید، پس در production جایی ندارد." بنچمارک به‌خاطر استفادهٔ دوباره از پرامپت‌ها بدون flush گمراه‌کننده شد. cache در production به پرامپت‌هایی کمک می‌کند که واقعاً تکرار می‌شوند و system prompt مشتری دقیقاً از همین نوع است.
- "فقط توکن اول تحت‌تأثیر قرار می‌گیرد و توان عملیاتی تغییری نمی‌کند." روی GB10، خروجی از 141.38 به 81.49 توکن در ثانیه افت کرد و اجرا به‌جای 28.97، 50.26 s طول کشید. محاسبهٔ دوبارهٔ prefill، قدم‌هایی را اشغال می‌کند که می‌توانستند صرف decode شوند.
- "این اثر مختص SGLang است." موتور دیگر روی همان کارت، در 1,024 توکن مشترک از 396 به 1,213 ms و در 4,096 توکن مشترک از 375 به 13,353 ms رسید.
- "به‌جایش system prompt مشتری را کوتاه کنید." این پرامپت بخشی از محصول مشتری است. قابلیت سرور که کار تکراری را حذف می‌کند راه‌حل کم‌هزینه‌تری است و طبق اندازه‌گیری مستندات، وقتی چیزی مشترک نیست cache هزینه‌ای ندارد.
- "cache را خاموش نگه دارید، چون ممکن است پاسخ نادرست از KV استفاده‌شدهٔ مجدد ناشی شود." این تنها دلیلی است که مستندات می‌پذیرد؛ حتی در این حالت هم می‌گوید اول `--kv-canary log` را امتحان کنید و cache را فقط برای آزمایش خاموش کنید.

## Generalize

خطای اندازه‌گیری را باید در روش اندازه‌گیری اصلاح کرد، نه در خود سیستم. وقتی cache یا هر وضعیت دیگری بین اجراهای بنچمارک باقی می‌ماند، آن را بین اجراها reset و ثبت کنید؛ سازوکار را از production حذف نکنید، چون همان وضعیت در آنجا هدف کار است. پیش از تغییر یک پیش‌فرضِ صرفه‌جو در کار، ترافیک تکرارشونده را اندازه بگیرید و حساب کنید آن پیش‌فرض چقدر در آن صرفه‌جویی می‌کند.

## Taught in

راهنمای SGLang این جفت را در [صفحهٔ RadixCache](/manual-sglang-101/radixcache#s-radixcache-the-same-test-on-a-24-gb-l4) اندازه‌گیری می‌کند؛ راهنمای vLLM موتور دیگر را در [صفحهٔ prefix cache](/manual-vllm-101/make-repeated-prompts-hit-the-prefix-cache) می‌سنجد و جدول کامل را در [یادداشت‌های آزمایشگاه](/manual-vllm-101/ref-lab-notes) آورده است؛ [درس RadixAttention](/learn/infrastructure-and-production/sglang-radixattention) هم درخت و موارد برتری و ضعف آن را آموزش می‌دهد.
