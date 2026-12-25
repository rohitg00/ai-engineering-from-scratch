---
id: request-id-at-prompt-start
title: A request ID that opens the prompt
card: scenarios
kind: incident
level: 2
roles: [inference-engineer, applied-ai-engineer, agentic-ai-engineer]
rounds: [debugging, ml-depth]
tags: [prefix-cache, prompt-layout, radix-cache, cached-tokens, ttft]
minutes: 15
lessons: [phases/17-infrastructure-and-production/06-sglang-radixattention]
manuals: [sglang-101#s-prefix-friendly-prompts, sglang-101#s-radixcache, vllm-101#s-make-repeated-prompts-hit-the-prefix-cache]
practice: []
cheatsheet: [sglang-serving]
related: [scenarios/prefix-cache-inflated-benchmark, inference-serving/prefix-cache-order]
updated: 2026-11-03
system:
  version: SGLang 0.5.22
  model: Qwen/Qwen3-8B
  hardware: one L4 with 24 GB of memory, and a GB10 as the second machine
source:
  - manuals/sglang-101/capture/gpu/out-l4/cache-experiment.txt
  - manuals/sglang-101/capture/gpu/out-l4/server-default.log
  - manuals/sglang-101/capture/gpu/out-gb10/cache-experiment.txt
  - manuals/sglang-101/sections/3-4-prefix-friendly-prompts.md
---

## Situation

یک محصول agent برای رهگیری، همهٔ درخواست‌ها را از یک relay عبور می‌دهد. relay در ابتدای system prompt، یک خط تازه با قالب `Request id <hex>.` می‌گذارد که در هر فراخوانی مقدار جدیدی دارد. system prompt خودش 2,999 توکن است و هرگز تغییر نمی‌کند. تیم `Qwen/Qwen3-8B` را با SGLang روی یک L4 سرو می‌کند و `--enable-cache-report` را روشن کرده است.

کاربران گزارش می‌دهند که در هر نوبت، حتی هنگام تکرار یک سؤال، دریافت نخستین توکن حدود دو ثانیه طول می‌کشد. تیم سهم حافظه را دو برابر می‌کند، سیاست eviction متفاوتی امتحان می‌کند و caching سلسله‌مراتبی را روشن می‌کند. زمان انتظار تغییری نمی‌کند. endpoint مربوط به metrics نرخ cache hit را نزدیک صفر گزارش می‌دهد.

## Evidence

- [پنج درخواست که system prompt آن‌ها با شناسهٔ درخواست شروع می‌شود](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/request-id-at-prompt-start/evidence/id-at-start.txt)
- [همان پنج درخواست با system prompt ثابت](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/request-id-at-prompt-start/evidence/stable-prompt.txt)
- [همان شناسهٔ درخواست که در انتهای system prompt قرار گرفته](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/request-id-at-prompt-start/evidence/id-at-end.txt)
- [لاگ scheduler هنگام عبور هر سه شکل درخواست](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/request-id-at-prompt-start/evidence/scheduler-view.txt)
- [خلاصهٔ همان آزمایش روی GB10 با مدلی بزرگ‌تر](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/request-id-at-prompt-start/evidence/second-machine.txt)

## Questions

1. فهرست اول پنج درخواست را نشان می‌دهد. تعداد توکن‌های cacheشده دربارهٔ محل توقف تطبیق چه می‌گوید؟
2. radix tree چطور prompt را تطبیق می‌دهد و چرا پس از نخستین تفاوت، هیچ بخشی از ادامه نمی‌تواند match شود؟
3. در فهرست سوم، شناسه در انتهای prompt آمده است. پیش از خواندن نتیجه، تعداد توکن‌های cacheشده را حدس بزنید و بعد تفاوت را توضیح دهید.
4. روی سرور در حال اجرا، چه سه جایی می‌توانند hit یا miss را تأیید کنند؛ از نزدیک‌ترین مورد به درخواست تا کلی‌ترین؟
5. تیم اول سراغ تنظیم tierهای cache و سیاست eviction رفت. چرا هیچ‌کدام از این تنظیمات کمکی نکرد و promptها و فلگ‌های سرور را به چه ترتیبی تغییر می‌دهید؟

## Walkthrough

فهرست اول را فیلدبه‌فیلد بخوانید. هر درخواست حدود 3,030 توکن پرامپت می‌فرستد و سرور `cached_tokens` از 3 تا 6 را گزارش می‌کند. رسیدن اولین توکن در هر نوبت 900.0 تا 916.2 ms طول می‌کشد. پس هر درخواست هزینهٔ کامل prefill پرامپت سیستم را می‌پردازد و تنها توکن‌هایی که cache پیدا کرده، همان چند توکنی هستند که پیش از رقم‌های هگزادسیمال تصادفی می‌آیند.

فهرست دوم حالت کنترل است. همان پرسش پس از یک پرامپت سیستم پایدار، از نوبت دوم به بعد 2,998 توکن cache‌شده از 2,999 توکن را گزارش می‌کند و اولین توکن در 80.5 تا 81.2 ms می‌رسد. نوبت اول 3 توکن cache‌شده و 913.2 ms را نشان می‌دهد، چون cache را پر کرد. بنابراین وقتی پرامپت مطابقت داشته باشد، سرور و مدل می‌توانند آن را حدود یازده برابر سریع‌تر پردازش کنند.

فهرست سوم همان شناسهٔ تصادفی را به انتهای پرامپت سیستم منتقل می‌کند. تعداد توکن‌های cache‌شده به 2,983 تا 2,987 می‌رسد. پس از نوبت اول، رسیدن اولین توکن 91.8 تا 92.0 ms طول می‌کشد. توکن‌ها در هر سه حالت تقریباً یکسان‌اند؛ فقط ترتیبشان فرق می‌کند. درخت radix توکن‌ها را از اولین توکن مقایسه می‌کند و با رسیدن به اولین تفاوت، کار را متوقف می‌کند. پس از یک تفاوت، هیچ‌چیز دیگری نمی‌تواند مطابقت داشته باشد، چون مقادیر attention هر توکن بعدی به تمام توکن‌های قبلی وابسته‌اند. cacheای که توکن‌های بعدی را دوباره استفاده کند، پاسخ‌های نادرست می‌دهد.

لاگ scheduler همین ماجرا را از سمت سرور نشان می‌دهد. در نوبت‌های پایدار، لاگ `#cached-token: 2998` را با یک توکن جدید ثبت می‌کند. سپس پنج batch از prefill، حدود 3,025 تا 3,029 توکن جدید و 3 تا 6 توکن cache‌شده ثبت می‌کنند. بعد، نوبت‌هایی که شناسه در انتهای پرامپت است، 45 تا 50 توکن جدید و 2,983 تا 2,987 توکن cache‌شده ثبت می‌کنند. فهرست آخر آزمایش را روی GB10 و با یک مدل mixture-of-experts تکرار می‌کند. زمان‌ها فرق دارند: 632.2 ms در برابر 44.75 ms؛ اما تعداد توکن‌های cache‌شده یکسان است: 6 در برابر 2,998.

## Resolution

relay یک مقدار متغیر را در ابتدای تنها بخشی از پرامپت گذاشته بود که همهٔ درخواست‌ها در آن مشترک‌اند. با یک ویرایش مشکل حل شد. شناسهٔ trace را از پرامپت سیستم بیرون ببرید و به‌صورت metadata درخواست بفرستید، یا آن را در انتها قرار دهید. در اندازه‌گیری ما روی L4، میانهٔ زمان رسیدن اولین توکن از 908.3 ms با شناسه در ابتدا به 92.0 ms با شناسه در انتها کاهش یافت و میانهٔ تعداد توکن‌های cache‌شده از 5 به 2,986 از حدود 3,030 رسید.

رفع مشکل را از سه جا ثابت کنید. سرور را با `--enable-cache-report` راه‌اندازی کنید و در بلوک usage هر پاسخ، `cached_tokens` را بخوانید. در هر خط `Prefill batch` از لاگ scheduler، `#cached-token` را بخوانید. `sglang:cache_hit_rate` را از `/metrics` بخوانید. در vLLM، `vllm:prefix_cache_hits_total` و `vllm:prefix_cache_queries_total` را بخوانید. تنظیمات cache که تیم ابتدا تغییر داد، مشکل نبودند؛ چون هیچ سیاست eviction یا لایهٔ میزبان نمی‌تواند توکن‌هایی را که از ابتدا متفاوت‌اند، مطابقت دهد.

## Wrong turns

- "سهم حافظه را افزایش بده تا cache ظرفیت بیشتری داشته باشد." pool پر نبود. cache missها از ترتیب پرامپت ناشی شدند؛ بنابراین pool بزرگ‌تر فقط blockهای بیشتری را نگه می‌دارد که هیچ‌چیز با آن‌ها مطابقت ندارد.
- "Caching سلسله‌مراتبی را فعال کنید." یک لایهٔ میزبان، پیشوندهای خارج‌شده از cache را نگه می‌دارد؛ اما چیزی خارج نشده بود. پیشوند از همان ابتدا مطابقت نداشت.
- "نرخ hit پایین است، چون پرسش‌ها فرق دارند." پرسش حدود 30 توکن از انتهای یک پرامپت 2,999 توکنی است. پرسشی که تغییر می‌کند حدود 30 توکن prefill هزینه دارد، نه 2,999 توکن.
- "system prompt را hash کن و درخواست‌ها را بر اساس آن مسیردهی کن." مسیردهی وقتی اهمیت دارد که ترافیک بین چند سرور تقسیم شود؛ اما اینجا یک سرور داشتیم و پرامپت در هر درخواست، پیش از آن‌که مسیردهی کمکی بکند، فرق می‌کرد.

## Generalize

چیدمان پرامپت را بخشی از سیستم سروینگ در نظر بگیرید. ابتدا محتوایی را بگذارید که هرگز تغییر نمی‌کند، بعد محتوایی را که در هر session تغییر می‌کند و در آخر محتوایی را که در هر درخواست تغییر می‌کند. شناسه‌ها، timestampها، hashها و seedهای تصادفی را از پرامپت سیستم بیرون نگه دارید و ترتیب تعریف ابزارها و کلیدهای JSON را ثابت نگه دارید. قبل از تغییر هر پرچم cache، تعداد توکن‌های cache‌شده را در درخواست‌های واقعی‌تان بخوانید. اصلاح پرامپت می‌تواند نرخ hitای را برگرداند که هیچ پرچم سروری قادر به برگرداندنش نیست.

## Taught in

راهنمای SGLang سه شکل پرامپت را در [صفحهٔ پرامپت‌های سازگار با پیشوند](/manual-sglang-101/prefix-friendly-prompts) اندازه‌گیری می‌کند و درخت را در [صفحهٔ RadixCache](/manual-sglang-101/radixcache) توضیح می‌دهد؛ راهنمای vLLM هم همین قاعده را در [صفحهٔ prefix cache](/manual-vllm-101/make-repeated-prompts-hit-the-prefix-cache) بیان می‌کند و [درس RadixAttention](/learn/infrastructure-and-production/sglang-radixattention) سازوکار را از پایه می‌سازد.
