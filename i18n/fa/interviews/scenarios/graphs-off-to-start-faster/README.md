---
id: graphs-off-to-start-faster
title: CUDA graphs turned off to start faster
card: scenarios
kind: incident
level: 2
roles: [inference-engineer]
rounds: [debugging, ml-breadth, design-review]
tags: [cuda-graphs, cold-start, startup, decode, tpot, autoscaling]
minutes: 20
lessons: []
manuals: [sglang-101#s-forwardmode-and-cuda-graphs, sglang-101#s-operating-sglang]
practice: []
cheatsheet: [sglang-serving]
related: [scenarios/cold-start-on-gb10, scenarios/thermal-throttle-voided-ab-test]
updated: 2026-11-03
system:
  version: SGLang 0.5.22
  model: Qwen/Qwen3-30B-A3B-Instruct-2507
  hardware: one GB10 with 128 GB of unified memory
source:
  - manuals/sglang-101/capture/gpu/out-gb10/server-no-cuda-graph.command.txt
  - manuals/sglang-101/capture/gpu/out-gb10/server-default.command.txt
  - manuals/sglang-101/capture/gpu/out-gb10/server-default.log
  - manuals/sglang-101/capture/gpu/out-gb10/server-no-cuda-graph.log
  - manuals/sglang-101/capture/gpu/out-gb10/bench-random-c1.txt
  - manuals/sglang-101/capture/gpu/out-gb10/no-cuda-graph-bench-random-c1.txt
  - manuals/sglang-101/capture/gpu/out-gb10/bench-random-c8.txt
  - manuals/sglang-101/capture/gpu/out-gb10/no-cuda-graph-bench-random-c8.txt
  - manuals/sglang-101/sections/4-1-forwardmode-and-cuda-graphs.md
  - manuals/sglang-101/sections/7-1-operating-sglang.md
---

## Situation

تیمی `Qwen/Qwen3-30B-A3B-Instruct-2507` را روی nodeهای GB10 و پشت autoscaler اجرا می‌کند. آماده‌شدن podهای جدید بیش از شش دقیقه طول می‌کشد؛ پس autoscaler در هر افزایش بار، podهای اضافی بالا می‌آورد و صورت‌حساب بیشتر می‌شود. مهندسی لاگ راه‌اندازی را می‌خواند، می‌بیند CUDA graphها دو بار capture می‌شوند و پیشنهاد می‌کند هر دو backend مربوط به graph غیرفعال شوند: «capture فقط هزینهٔ راه‌اندازی است و capture مربوط به prefill به‌تنهایی نیم دقیقه طول می‌کشد.» بازبین جلوی تغییر را می‌گیرد: «graphها هستند که decode را سریع می‌کنند؛ زمان هر توکن را دو برابر می‌کنی.»

هر دو نفر یک لاگ را خوانده‌اند، اما هیچ‌کدام اندازه‌گیری نکرده‌اند. pod با هر تنظیم مجدداً راه‌اندازی شده و خروجی kit هر دو سرور روی درایو مشترک است.

## Evidence

- [فرمان سرور با غیرفعال‌بودن هر دو backend مربوط به graph](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/graphs-off-to-start-faster/evidence/the-change.txt)
- [انتهای راه‌اندازی سرور پیش‌فرض، همراه با خط زمان‌بندی‌ها](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/graphs-off-to-start-faster/evidence/startup-with-graphs.txt)
- [مرحله‌های راه‌اندازی سرور بدون graph](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/graphs-off-to-start-faster/evidence/startup-without-graphs.txt)
- [میانهٔ TPOT و خروجی با graph و بدون آن، سه seed، از 1 تا 64 کاربر](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/graphs-off-to-start-faster/evidence/decode-on-the-gb10.txt)
- [یک اجرای kit با یک کاربر و graphهای فعال](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/graphs-off-to-start-faster/evidence/one-user-with-graphs.txt)
- [همان اجرای kit با یک کاربر و graphهای غیرفعال](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/graphs-off-to-start-faster/evidence/one-user-without-graphs.txt)
- [جایگاه راهنمای graphها، حافظه و راه‌اندازی](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/graphs-off-to-start-faster/evidence/the-position.txt)

## Questions

1. از خط زمان‌بندی‌های راه‌اندازی، شش دقیقه کجا صرف می‌شود و چه مقدارش مربوط به capture graph است؟
2. CUDA graph در یک مرحلهٔ decode چه چیزی را حذف می‌کند و این حذف در کدام مدل و GPU بیشترین ارزش را دارد؟
3. دو اجرای kit با یک کاربر را بخوانید. graphها چه تغییری در فاصلهٔ معمول بین توکن‌ها ایجاد کردند و در بدترین حالت چه تغییری؟
4. جدول سه‌مرحله‌ای seed، نتیجه‌ای روی GB10 نشان می‌دهد که با نتیجهٔ L4 در راهنما فرق دارد. چرا دو کارت ممکن است دربارهٔ یک قابلیت نتیجهٔ متفاوتی بدهند؟
5. آیا غیرفعال‌کردن graphها مشکل autoscaler را حل می‌کند؟ چه چیزی آن را حل می‌کند؟
6. بازبین در چه شرایطی درست می‌گوید؟ شکل مدل و نوع بار را مشخص کنید.

## Walkthrough

1. **خط زمان‌بندی‌های سرور پیش‌فرض را بخوانید.** در آن آمده است: `load_weight=323.61`، `kv_cache_allocation=2.09`، `scheduler_e2e=369.03`، `cuda_graph={prefill=35.06, decode=4.61, ...}` و `tokenizer_e2e=373.52`. بارگذاری وزن‌ها از کل زمان راه‌اندازی 373.52 s، برابر با 323.61 s بود. capture مربوط به prefill، 35.06 s و capture مربوط به decode، 4.61 s طول کشید. captureها حافظه هم مصرف کردند: این بخش برای prefill، مقدار 2.14 GB و برای decode، مقدار 1.73 GB را گزارش می‌کند.
2. **راه‌اندازی بدون graph را بخوانید.** سرور ثبت کرد که graph مربوط به prefill غیرفعال شده، چون پیکربندی backend را به `disabled` تعیین کرده بود؛ poolای با ظرفیت 258017 توکن در برابر 227243 توکن با graphها تخصیص یافت و راه‌اندازی با `scheduler_e2e=341.39` و `tokenizer_e2e=346.34` تمام شد؛ مقدار همهٔ فیلدهای graph هم 0.00 بود. بارگذاری وزن‌ها 322.24 s طول کشید. بنابراین این تغییر زمان capture را حذف کرد و pool بزرگ‌تری به‌دست داد، اما راه‌اندازی همچنان 346.34 s طول کشید، چون 322.24 s بارگذاری وزن‌ها را دربر می‌گرفت.
3. **بدانید graph چه چیزی را کم می‌کند.** یک مرحلهٔ decode شامل صدها فراخوانی کوچک kernel است و هرکدام برای هر درخواست، یک توکن تولید می‌کنند. graph آن‌ها را یک بار ثبت و بعد با یک فراخوانی CPU دوباره اجرا می‌کند. صرفه‌جویی از زمان فراخوانی‌ها می‌آید؛ هزینه‌ای ثابت در هر مرحله که وقتی خود مرحله کوتاه است اهمیت پیدا می‌کند. این سازوکار برای مدل dense کوچک روی GPU سریع و در batch 1 ساخته شده است.
4. **جدول سه seed را بخوانید.** در این مدل mixture-of-experts روی GB10، میانهٔ TPOT برای یک کاربر با graph، 32.52 ms و بدون آن 33.09 ms بود؛ برای 8 کاربر، 102.21 در برابر 104.77؛ و برای 64 کاربر، 254.06 در برابر 253.77. خروجی به‌ترتیب 29.14 در برابر 28.72، سپس 74.11 در برابر 73.46 و در آخر 235.38 در برابر 235.79 بود. برداشت راهنما این است: اجرای یک مرحله از این مدل در batch 1 حدود 32 ms طول می‌کشد، این زمان را پهنای باند حافظه تعیین می‌کند و زمان فراخوانی‌ای که graph حذف می‌کند در مقایسه با آن ناچیز است.
5. **اجراهای تکی kit را بخوانید.** با graph و یک کاربر، میانهٔ TPOT برابر 30.84 ms، میانهٔ ITL برابر 30.79 و P99 ITL برابر 32.21 بود. بدون graph، این مقادیر 31.29، 31.40 و 41.72 بودند. میانه‌ها با جدول سه seed هم‌خوانی دارند. P99 ITL بیشتر تغییر کرد و از 32.21 به 41.72 ms رسید؛ اما این‌ها اجراهای تکی و بدون ثبت فرکانس کلاک هستند، پس دنبالهٔ توزیع سرنخی برای اندازه‌گیری بیشتر است، نه یک نتیجهٔ قطعی. در 8 کاربر، مقدار kit برابر 97.30 در برابر 100.03 ms بود. ستون اولین توکن این اجراها را برای مقایسه به‌کار نبرید، چون kit بین اجراها cache را تخلیه نکرده بود.
6. **جایگاه این تنظیم را در نظر بگیرید.** graphها را روشن نگه دارید و اندازه‌شان را با ترافیک خود تنظیم کنید. برای رفع مشکل حافظه، آن‌ها را خاموش نکنید؛ در عوض `--cuda-graph-max-bs-decode` یا `--mem-fraction-static` را کاهش دهید. روی GB10، graphها decode را حداکثر 3 درصد تغییر دادند و روی L4 با مدل dense 8B، حدود 1 درصد از زمان هر مرحله را کم کردند. flag قدیمی `--disable-cuda-graph` هنوز در v0.5.22 کار می‌کند، اما استفاده از دو flag جداگانه برای هر فاز به‌جای آن توصیه شده است.

## Resolution

هیچ‌کدام از دو مهندس دربارهٔ میزان اثر درست نمی‌گفتند. غیرفعال‌کردن graphها زمان capture را حذف کرد: 35.06 s برای prefill و 4.61 s برای decode. با این حال، راه‌اندازی به‌جای 373.52 s همچنان 346.34 s طول کشید، چون 322.24 s بارگذاری وزن‌ها بر زمان راه‌اندازی غالب بود. در decode هم نگرانی بازبین دربارهٔ این مدل و کارت محقق نشد: زمان میانهٔ هر توکن از 1 تا 64 کاربر حداکثر 3 درصد تغییر کرد و خروجی در محدودهٔ پراکندگی seedها ماند.

پس این تغییر مشکل افزایش بار را حل نمی‌کند و باید روی بارگذاری وزن‌ها کار کرد. وزن‌ها را روی درایو محلی نگه دارید، سرور را بین دوره‌های افزایش بار روشن بگذارید، cacheهای kernel و مدل را روی volumeهایی mount کنید که بعد از پایان عمر pod باقی می‌مانند و طبق توضیحات صفحهٔ عملیاتی، readiness probe و سیاست scale-up را بر پایهٔ زمان اندازه‌گیری‌شدهٔ 373.52 s تنظیم کنید. graphها را روشن نگه دارید، چون سروری که graph مربوط به decode ندارد برای هر توکن و هر کاربر، هزینهٔ فراخوانی را می‌پردازد؛ هزینه‌ای که در مدل‌های dense کوچک‌تر و مراحل کوتاه خودش را نشان می‌دهد. اگر تیم می‌خواهد حافظه آزاد کند، اهرم مناسب `--cuda-graph-max-bs-decode` است، نه حذف خود capture. پیش از هر تغییری از این نوع، زمان را ثبت کنید، سه seed را بسنجید و این دو مقدار را با هم مقایسه کنید؛ مثل جدول. دنبالهٔ توزیع را هم در کنار میانه بخوانید.

## Wrong turns

- "هزینهٔ capture فقط مربوط به راه‌اندازی است، پس حذفش کن." این 35.06 به‌علاوهٔ 4.61 ثانیه به زمان شروعی اضافه می‌شود که 323.61 ثانیه صرف بارگذاری وزن‌ها می‌کند. حذفش زمان شروع را از 373.52 به 346.34 ثانیه رساند، اما مشکل افزایش بار را برطرف نکرد.
- "بدون گراف‌ها، زمان هر توکن دو برابر می‌شود." در این مدل mixture-of-experts روی GB10، میانهٔ TPOT با یک کاربر از 32.52 به 33.09 ms و با 64 کاربر از 254.06 به 253.77 رسید. گلوگاه این مرحله پهنای‌باند حافظه است، نه فراخوانی‌ها.
- "نتیجهٔ GB10 برای همهٔ مدل‌ها تکلیف را روشن می‌کند." روی L4 با یک مدل dense 8B، گراف‌ها حدود 1 درصد از زمان هر مرحله را کم کردند؛ روی یک مدل کوچک با GPU سریع، سهم فراخوانی‌ها حتی بیشتر است. میزان صرفه‌جویی به طول مرحله بستگی دارد.
- "گراف‌ها را خاموش کن تا فضای KV pool برگردد." اندازهٔ pool از 227243 به 258017 توکن رسید، اما راهنما می‌گوید به‌جایش اندازهٔ دستهٔ گراف یا سهم حافظه را کاهش بده تا decode همچنان از گراف‌ها استفاده کند.
- "برای روشن شدن وضعیت دنباله، ستون first-token کیت را بخوان." کیت بین اجراها cache را خالی نکرده، پس مقدار first-token قابل‌مقایسه نیست. اختلاف P99 ITL با یک کاربر، 32.21 در برابر 41.72 ms، اول به اجرایی با seedها و ثبت فرکانس کلاک نیاز دارد.

## Generalize

پیش از حذف یک فاز، ببین زمان کجا صرف می‌شود. زمان شروع، درست مثل یک مرحلهٔ decode، از بخش‌هایی با اندازه‌های بسیار متفاوت تشکیل شده است و بخشی که حذف‌کردنش آسان است به‌ندرت همان بخشی است که بیشترین زمان را می‌گیرد. هزینه و سود هر قابلیت را روی مدل و GPU خودت و با بار کاری خودت، همراه با seedها و ثبت فرکانس کلاک، اندازه‌گیری کن؛ چون صرفه‌جویی‌ای که برای یک طول مرحله واقعی است، ممکن است برای طول دیگری فقط نویز باشد.

## Taught in

راهنمای SGLang این دو را روی GB10 و L4 در [صفحهٔ CUDA graphs](/manual-sglang-101/forwardmode-and-cuda-graphs#s-forwardmode-and-cuda-graphs-what-we-measured-on-a-gb10) اندازه‌گیری می‌کند و در [صفحهٔ راهبری](/manual-sglang-101/operating-sglang#s-operating-sglang-cold-start-is-weights-plus-compilers) شروع سرد را به فازهایش تقسیم می‌کند.
