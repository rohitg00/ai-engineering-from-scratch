---
id: small-pool-lru-thrash
title: LRU thrash in a small pool, then a crash
card: scenarios
kind: incident
level: 3
roles: [inference-engineer, agentic-ai-engineer]
rounds: [debugging, ml-depth]
tags: [eviction, radix-cache, kv-pool, lru, cuda-graphs, multi-turn]
minutes: 25
lessons: [phases/17-infrastructure-and-production/06-sglang-radixattention]
manuals: [sglang-101#s-eviction-policies-and-hicache, sglang-101#s-operating-sglang, sglang-101#s-mem-fraction-static-and-startup-sizing, sglang-101#s-forwardmode-and-cuda-graphs]
practice: []
cheatsheet: []
related: [scenarios/request-id-at-prompt-start]
updated: 2026-12-05
system:
  version: SGLang 0.5.22
  model: Qwen/Qwen3-0.6B
  hardware: the shared second L4 of a two-GPU node, with no clock lock
source:
  - manuals/sglang-101/capture/gpu/out-l4/eviction-multiturn.txt
  - manuals/sglang-101/capture/gpu/out-l4/small-pool-crash.txt
  - manuals/sglang-101/sections/3-5-eviction-policies-and-hicache.md
  - manuals/sglang-101/sections/7-1-operating-sglang.md
---

## Situation

یک دستیار کدنویسی برای هر کاربر یک session نگه می‌دارد و در هر نوبت، کل تاریخچه را دوباره می‌فرستد. تیم با SGLang یک مدل کوچک را روی GPUای اجرا می‌کند که تیم دیگری هم از آن استفاده می‌کند؛ بنابراین `--max-total-tokens 8192` را تنظیم می‌کنند تا برای همسایه‌ها جا بماند. در آزمون بار با 24 session، هرکدام 6 نوبت، و 8 کاربر هم‌زمان، نوبت‌های اول سریع‌اند. از نوبت چهارم، زمان رسیدن به اولین توکن تا 716 ms بالا می‌رود و نرخ hit در endpoint معیارها به‌سمت صفر می‌افتد.

بعد دو نوع خرابی پدیدار می‌شود. در بعضی اجراها سرور با `CUDA error: an illegal memory access was encountered` متوقف می‌شود. در اجراهای دیگر، لاگ بدون خطا قطع می‌شود، درحالی‌که GPU روی 100 percent می‌ماند و همهٔ clientها منتظرند. تیم به سیاست eviction مشکوک می‌شود و می‌پرسد آیا باید از `lru` به `lfu` تغییر بدهد.

## Evidence

- [engine، مدل و ردگیری چندنوبتی](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/small-pool-lru-thrash/evidence/trace-and-pool.txt)
- [نرخ hit در کل ردگیری و به‌ازای هر نوبت، بر اساس اندازهٔ pool و سیاست](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/small-pool-lru-thrash/evidence/hit-rate-by-turn.txt)
- [میانهٔ زمان رسیدن به اولین توکن در نوبت‌های 5 و 6](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/small-pool-lru-thrash/evidence/ttft-at-late-turns.txt)
- [فرمان سرور، ردگیری و شمارش abortها و hangها به‌ازای هر گونه](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/small-pool-lru-thrash/evidence/aborts-and-hangs.txt)
- [abort، hang و عاملی که خرابی را پنهان کرد](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/small-pool-lru-thrash/evidence/where-it-stopped.txt)

## Questions

1. eviction چه چیزی را حذف می‌کند، چه چیزی را هرگز حذف نمی‌کند و `lru` چطور قربانی را انتخاب می‌کند؟
2. نرخ‌های hit به‌ازای هر نوبت را در ردیف اول بخوانید. الگو را با کلمات توصیف کنید و سازوکار پشت آن را نام ببرید.
3. در اندازهٔ یکسان pool، `lfu` و `slru` باعث شدند نوبت‌های پایانی همچنان اجرا شوند. این موضوع دربارهٔ working set چه می‌گوید و چه چیز دیگری آن را حل می‌کند؟
4. هر دو خرابی در یک فراخوانی از scheduler رخ می‌دهند. کدام دو تغییر باعث ناپدیدشدن خرابی شدند و هزینهٔ هرکدام چیست؟
5. راه‌حل‌ها را اولویت‌بندی کنید: pool بزرگ‌تر، سیاست متفاوت، خاموش‌کردن graphها، launch blocking. کدام را به کار می‌گیرید، کدام را آزمایش می‌کنید و کدام را هرگز به محیط production نمی‌فرستید؟

## Walkthrough

eviction توکن‌های cache‌شده‌ای را حذف می‌کند که هیچ درخواست در حال اجرایی نگهشان نداشته باشد؛ حذف از برگ‌های درخت radix انجام می‌شود. KV مربوط به یک درخواست در حال اجرا را هرگز حذف نمی‌کند. در سیاست پیش‌فرض، برگی که آخرین دسترسی قدیمی‌تری دارد زودتر حذف می‌شود. این قاعده فرض می‌کند درخواست بعدی شبیه درخواست‌های اخیر است.

ردگیری فهرست اول این فرض را نقض می‌کند. 24 session با هم‌زمانی 8 نوبتی می‌شوند و در هر نوبت تاریخچه‌ای رو به رشد را دوباره می‌فرستند. فهرست دوم نشان می‌دهد pool چه کرد. با 8,192 توکن و `lru`، نرخ hit در سه نوبت اول به‌ترتیب 0.11، 0.31 و 0.58 بود؛ سپس به 0.39، 0.016 و 0.013 رسید. تا نوبت 5، چرخهٔ 24 تاریخچهٔ رو به رشد از ظرفیت pool بزرگ‌تر شده بود. سیاست، پیشوند هر session را درست پیش از بازگشت همان session حذف می‌کرد؛ بنابراین تقریباً هر نوبت پایانی هزینهٔ prefill کامل را داشت. نرخ hit در کل ردگیری، در هر دو اجرای بدون مشکل 0.19 بود.

همین pool با `lfu` در کل ردگیری به 0.375 رسید و نرخ‌های 0.34 و 0.25 را در نوبت‌های 5 و 6 حفظ کرد. با `slru` این عدد 0.367 بود و نرخ‌های نوبت‌های 5 و 6 به 0.31 و 0.26 رسید. پس سیاست‌های مبتنی بر فراوانی دقیقاً در جایی کمک کردند که pool برای sessionهای بازگشتی بیش از حد کوچک بود. ردیف‌های پایین راه‌حل واقعی را نشان می‌دهند. در 16,384 توکن، `lru` به 0.685 رسید و نرخ hit در نوبت 6 به 0.83 افزایش یافت. pool پیش‌فرض به 0.687 رسید. نرخ همهٔ سیاست‌هایی که در poolهای بزرگ‌تر اجرا کردیم نزدیک 0.69 بود. فهرست سوم این موضوع را به زمان تبدیل می‌کند. در نوبت‌های 5 و 6، میانهٔ زمان رسیدن به اولین توکن در یک اجرای `lru` به‌ترتیب 699 و 449 ms و در اجرای دیگر 716 و 355 ms بود؛ با `lfu` یا `slru` به 143 تا 214 ms رسید و با poolهای بزرگ‌تر 56 تا 160 ms بود. فرکانس کارت قفل نشده بود، پس این اعداد را فقط با یکدیگر مقایسه کنید.

فهرست چهارم شمارش خرابی‌هاست. با تنظیمات پیش‌فرض، CUDA graphها و scheduler هم‌پوشانِ روشن، از 6 اجرا 1 مورد abort شد، 3 مورد hang کردند و 2 مورد بدون مشکل بودند. با `CUDA_LAUNCH_BLOCKING=1`، هر 3 اجرا بدون مشکل بودند. با `--disable-cuda-graph`، هر 4 اجرا بدون مشکل بودند. وقتی hierarchical caching روشن بود، هنوز 1 اجرا از 3 اجرا abort شد. فهرست پنجم نشان می‌دهد abort و تمام hangها در یک محل متوقف شدند: فراخوانی synchronize که منتظر کپی نتیجهٔ decode است، زیر event loop هم‌پوشان. خرابی با اجرای ترتیبی launchها یا با خاموش‌بودن graphها دیده نشد، بنابراین هیچ tracebackی نام kernel را نشان نمی‌دهد. هیچ گزارشی برای upstream ثبت نشد.

## Resolution

دو مشکل روی هم افتاده بودند. pool از working set مربوط به sessionهای بازگشتی کوچک‌تر بود، پس `lru` از نوبت 4 به بعد دچار thrash شد. زیر این eviction سنگین، مسیر پیش‌فرض با CUDA graphها و scheduler هم‌پوشان در 4 مورد از 6 اجرا به خطای حافظه خورد یا hang کرد.

اول pool را بزرگ کنید. در 16,384 توکن، همین ردگیری با سیاست پیش‌فرض به نرخ hit برابر 0.685 رسید و نوبت‌های پایانی زمان رسیدن به اولین توکن را در بازهٔ 56 تا 160 ms حفظ کردند. اگر سقفی مثل `--max-total-tokens` اندازهٔ pool را تعیین می‌کند، سقف را بالا ببرید. اگر محدودیت حافظه تعیین‌کننده است، در کارتی مشترک یعنی استفاده از `--mem-fraction-static` بزرگ‌تر یا KV cache از نوع FP8، نه انتخاب سیاستی تازه. بعد `max_total_num_tokens` را در لاگ راه‌اندازی بخوانید تا اندازهٔ جدید را تأیید کنید. سپس سیاست را دوباره بسنجید. در این ردگیری، سیاست متفاوت فقط در اندازهٔ pool کوچک‌تر از حد لازم مؤثر بود.

برای خرابی، وقتی pool کوچک است CUDA graphها را با `--cuda-graph-backend-decode disabled --cuda-graph-backend-prefill disabled` خاموش کنید. شواهد روی SGLang 0.5.22 با `--disable-cuda-graph` اجرا شدند؛ این نسخه هر دو املای نام را می‌پذیرد، اما SGLang 1.0 در زمان راه‌اندازی پرچم قدیمی را رد می‌کند. روی L4 ما با مدل 8B، graphها حدود 1 percent از هر گام decode صرفه‌جویی کردند؛ پس هزینه را روی مدل خودتان بسنجید. pool بزرگ‌تر جلوی thrash را گرفت، اما خرابی‌ها را در poolهای بزرگ‌تر نشمردیم، پس برای این خرابی آن را آزمایش‌نشده بدانید. `CUDA_LAUNCH_BLOCKING=1` را فقط برای اشکال‌زدایی نگه دارید.

## Wrong turns

- "به lfu تغییر بدهید و آن را به کار بگیرید." سیاست فراوانی، prompt محبوب دیروز را در حافظه نگه می‌دارد و هزینه‌اش را به prompt امروز تحمیل می‌کند. اینجا فقط به این دلیل کمک کرد که pool بیش از حد کوچک بود؛ با بزرگ‌ترشدن pool، همهٔ سیاست‌ها نتیجه‌ای یکسان دادند.
- "در production مقدار CUDA_LAUNCH_BLOCKING=1 را تنظیم کنید." در 5 مورد از 5 اجرا خرابی را پنهان کرد و باعث می‌شود اجرای هر kernel منتظر اجرای kernel قبلی بماند. از آن برای اشکال‌زدایی استفاده کنید، نه برای سرویس‌دهی.
- "برای متوقف‌کردن خرابی، hierarchical caching را روشن کنید." با روشن‌بودن لایهٔ میزبان، هنوز 1 اجرا از 3 اجرا abort شد. لایهٔ میزبان پیشوندهای حذف‌شده را نگه می‌دارد، اما مسیری را که خرابی در آن رخ داد تغییر نمی‌دهد.
- "سقف درخواست‌های در حال اجرا را بالا ببرید تا sessionها منتظر نمانند." درخواست‌های در حال اجرای بیشتر، بخش بیشتری از pool را نگه می‌دارند؛ پس eviction سنگین‌تر می‌شود و نرخ hit بیشتر افت می‌کند.

## Generalize

وقتی نرخ hit در نوبت‌های پایانی افت می‌کند اما نوبت‌های ابتدایی خوب‌اند، یعنی working set از cache بزرگ‌تر شده است. پیش از تنظیم سیاست، اندازهٔ cache را تعیین کنید؛ چون سیاست فقط انتخاب می‌کند کدام بخش از مجموعهٔ بیش از حد بزرگ از دست برود. وقتی خرابی فقط با یک الگوی بار مشخص رخ می‌دهد، مسیر اجرا را هر بار با یک تغییر عوض کنید و گزینه‌ای را که کار را برای debugger ترتیبی می‌کند فقط برای اشکال‌زدایی نگه دارید، نه برای کاربران.

## Taught in

راهنمای SGLang ردگیری و سیاست‌ها را در [صفحهٔ eviction و HiCache](/manual-sglang-101/eviction-policies-and-hicache) می‌سنجد، خرابی را در [صفحهٔ عملیاتی](/manual-sglang-101/operating-sglang) ثبت می‌کند، اندازهٔ pool را در [صفحهٔ سهم حافظه](/manual-sglang-101/mem-fraction-static-and-startup-sizing) تنظیم می‌کند و هزینه‌وفایدهٔ graphها را در [صفحهٔ CUDA graphها](/manual-sglang-101/forwardmode-and-cuda-graphs) می‌سنجد؛ [درس RadixAttention](/learn/infrastructure-and-production/sglang-radixattention) هم درختی را می‌سازد که سیاست‌ها در آن حرکت می‌کنند.
