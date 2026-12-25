---
id: tp2-refused-then-dp2-starved
title: Tensor parallel refused, data parallel starved
card: scenarios
kind: incident
level: 3
roles: [inference-engineer, forward-deployed-ai-engineer]
rounds: [debugging, system-design]
tags: [tensor-parallel, data-parallel, shared-gpu, kv-pool, load-balancing, round-robin]
minutes: 25
lessons: []
manuals: [sglang-101#s-tp-size-dp-size-and-attn-dp-size, sglang-101#s-mem-fraction-static-and-startup-sizing]
practice: []
cheatsheet: []
related: [scenarios/startup-oom-shared-gpu, scenarios/load-knee-and-admission-cap]
updated: 2026-11-03
system:
  version: SGLang 0.5.22
  model: Qwen/Qwen3-8B
  hardware: a node with two L4 GPUs, the second shared with another team's pods
source:
  - manuals/sglang-101/capture/gpu/incidents/l4-tp-unbalanced-memory.txt
  - manuals/sglang-101/capture/gpu/out-l4/server-dp2.log
  - manuals/sglang-101/capture/gpu/out-l4/server-dp2-tokens.log
  - manuals/sglang-101/sections/6-1-tp-size-dp-size-and-attn-dp-size.md
  - manuals/sglang-101/sections/3-2-mem-fraction-static-and-startup-sizing.md
---

## Situation

یک تیم `Qwen/Qwen3-8B` را با یک L4 سرویس می‌دهد و ظرفیت بیشتری می‌خواهد. نود یک L4 دوم هم دارد، پس برنامه این است که از هر دو استفاده کند. تلاش اول `--tp-size 2` است. سرور دو ثانیه بعد از بالا آمدن NCCL از کار می‌افتد و `RuntimeError` می‌گوید ظرفیت حافظه متوازن نیست و ممکن است بعضی GPUها درگیر پردازش‌های دیگری باشند. بررسی سریع نود نشان می‌دهد دو پاد کوچک از تیم دیگری روی کارت دوم هستند.

تلاش دوم `--dp-size 2` است: دو کپی از مدل پشت یک کنترلر. اجرا می‌شود و تیم آزمون بار را انجام می‌دهد. در 64 کاربر، این دو کپی در هر ثانیه خروجی کمتری از یک کارت می‌دهند و تولید اولین توکن برای هر درخواست چندین ثانیه طول می‌کشد. مهندسی از تیم دیگر می‌گوید خود نود نیمه‌خراب است و درخواست ثبت تیکت سخت‌افزار می‌دهد. از شما می‌خواهند اول لاگ‌ها را بخوانید.

## Evidence

- [آنچه GPU دوم چند دقیقه پیش از شروع در اختیار داشت](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/tp2-refused-then-dp2-starved/evidence/the-other-tenant.txt)
- [شروع tensor parallel؛ دو ثانیه بعد از بالا آمدن NCCL](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/tp2-refused-then-dp2-starved/evidence/tp2-refused.txt)
- [شروع data parallel: وزن‌ها و pool هر rank](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/tp2-refused-then-dp2-starved/evidence/dp2-two-pools.txt)
- [چهار خط decode مربوط به دو rank زیر بار 64 درخواست](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/tp2-refused-then-dp2-starved/evidence/dp2-under-load.txt)
- [بررسی tensor parallel چه می‌کند و چرا درست است](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/tp2-refused-then-dp2-starved/evidence/the-check-and-the-rule.txt)
- [روش پیش‌فرض توزیع بار چطور کپی کوچک را پر کرد](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/tp2-refused-then-dp2-starved/evidence/what-round-robin-did.txt)
- [همان دو کپی، با مسیریابی درخواست‌ها بر اساس تعداد توکن](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/tp2-refused-then-dp2-starved/evidence/routed-by-tokens.txt)

## Questions

1. بررسی tensor parallel چه چیزی را مقایسه می‌کند و چرا شروع data parallel موفق شد، درحالی‌که آن یکی شکست خورد؟
2. هر دو کپی وزن‌های یکسانی بار کردند. چرا اندازهٔ یکی از poolها یک‌هشتم دیگری است؟
3. زیر بار، کدام rank صف درخواست‌ها را در اختیار داشت و کدام‌یک تقریباً بیکار بود؟ کدام روش پیش‌فرض کار را به آنجا فرستاد؟
4. آیا دو کپی با poolهای هم‌اندازه ظرفیت را دوبرابر می‌کردند؟ پیش از ادعای چنین چیزی، چه چیزی را می‌خوانید؟
5. دو راه‌حل نام ببرید که هر دو کارت را نگه می‌دارند و یکی که این کار را نمی‌کند؛ بگویید کدام‌یک را راهنما اندازه‌گیری کرده است.

## Walkthrough

1. **بررسی tensor parallel در خطا را بخوانید.** هر rank پیش از بارگذاری وزن‌ها حافظهٔ آزادش را اندازه می‌گیرد و گروه، کمترین مقدار را نگه می‌دارد. اگر این مقدار کمتر از 90 درصد حافظهٔ آزاد محلی باشد، سرور متوقف می‌شود. خطا سه عدد را چاپ می‌کند: حافظهٔ آزاد پیش از بارگذاری، 18.28 GB، حافظهٔ محلی کارت و 90 درصد آن، یعنی 19.53 GB که در خط آمده است. دو پاد روی کارت دوم هرکدام 1,746 MiB مصرف می‌کردند و در مجموع 3,506 MiB درگیر بود؛ همین باعث شد مقدار کارت از حد تعیین‌شده پایین‌تر بیاید. در این نسخه هیچ flagی بررسی را غیرفعال نمی‌کند. درست است که بررسی متوقف می‌شود، چون هر rank در گروه tensor parallel سهم یکسانی از وزن‌ها و pool یکسانی دارد؛ بنابراین کارت دارای کمترین حافظه، اندازهٔ pool هر دو را تعیین می‌کند.
2. **دلیل موفق‌شدن شروع data parallel را بخوانید.** هر کپی اندازهٔ pool خودش را تعیین می‌کند، پس بررسی توازن وجود ندارد. هر دو rank، 15.28 GB وزن بار کردند. بعد از آن، برای rank 0 مقدار 6.59 GB و برای rank 1 مقدار 3.17 GB حافظه آزاد ماند، چون پادها بقیه را مصرف می‌کردند. اندازهٔ poolها به‌ترتیب 24,094 و 2,925 توکن شد. چهار درخواست 640 توکنی pool کوچک را پر می‌کنند.
3. **چهار خط decode را بخوانید.** rank 1 چهار درخواست را با مصرف توکن 0.82 تا 0.87 اجرا کرد، حدود 25 توکن در ثانیه نوشت و 59 درخواست در صف داشت. rank 0 یک تا 3 درخواست را با مصرف 0.02 تا 0.07 اجرا کرد، کمتر از 10 توکن در ثانیه نوشت و صفی نداشت. روش پیش‌فرض کنترلر، `auto`، بیرون از disaggregation به `round_robin` تبدیل می‌شود و round robin به poolها یا صف‌ها توجه نمی‌کند. بنچمارک 64 درخواست را باز نگه می‌دارد؛ بنابراین 63 درخواست روی کپی کوچک ماندند: 4 درخواست در حال اجرا و 59 درخواست در انتظار. کلاینت هم نمی‌توانست درخواست بیشتری به کپی بزرگ بفرستد تا کپی کوچک یک جای خالی آزاد کند.
4. **میزان افت را عددی کنید.** در 64 کاربر، این دو کپی 41.7 توکن در ثانیه تولید کردند، درحالی‌که یک L4 به 250.9 رسید. میانهٔ زمان P99 تا اولین توکن، روی سه seed، برای دو کپی 391 ثانیه و برای یک L4 برابر با 33.4 بود. در دو بار بالای آزمون، فرکانس دو کارت به‌ترتیب 765 و 675 MHz بود که پایین‌تر از حداقل فرکانس بود؛ کارت تکی هم با فرکانس‌های 1,320 و 1,080 MHz اجرا شد. پس بخشی از افت به فرکانس مربوط است. حتی تا 4 کاربر هم دو کپی 16 تا 41 درصد کندتر بودند؛ دلیلی که راهنما جداگانه مشخص نکرده است.
5. **راه‌حل اندازه‌گیری‌شده را بخوانید.** با `--load-balance-method total_tokens`، هر درخواست به کپی‌ای می‌رود که کمترین تعداد توکن را در اختیار دارد. همان دو کپی نامتوازن در 64 کاربر، 114.7 توکن در ثانیه تولید کردند؛ در مقایسه با 41.7 برای round robin و 250.9 برای یک کارت. میانهٔ زمان تا اولین توکن هم از 4,763 به 3,977 ms کاهش یافت. در آن اجرا فرکانس 1,020 MHz بود، درحالی‌که پیش‌تر 675 بود؛ پس بخشی از این بهبود ممکن است ناشی از فرکانس کارت باشد. راهنما دو کپی با poolهای هم‌اندازه را اندازه‌گیری نکرده و دو سرور پشت gateway با وزن‌دهی را هم نسنجیده است. انتظار راهنما این است که data parallelism فقط وقتی ظرفیت را افزایش دهد که pool همهٔ کپی‌ها تقریباً هم‌اندازه باشد.

## Resolution

نود خراب نیست. کارت دوم میزبان یک tenant دیگر است و هر دو چیدمان واکنش مخصوص خودشان را به این وضعیت نشان دادند: بررسی توازن، چیدمان اول را پیش از بارگذاری متوقف کرد و چیدمان دوم به یک کپی poolی با اندازهٔ 2,925 توکن داد و بعد هر درخواست دومی را به آن فرستاد. تیم برای ترافیک عملیاتی به یک L4 برگشت، چون در همهٔ بارها از دو کپی بهتر بود، و درخواست داد پادها را جابه‌جا کنند. وقتی هر دو کارت کاملاً در اختیارشان باشد، دوباره `--dp-size 2` را شروع می‌کنند و فقط وقتی آن را می‌پذیرند که دو خط `#tokens` مربوط به rankهای `DP0` و `DP1` تقریباً یکسان باشند.

دو خط decode مدرک این تحلیل‌اند: rank دارای pool کوچک، 59 درخواست منتظر داشت، درحالی‌که rank دارای pool بزرگ فقط 2 تا 7 درصد از pool خود را مصرف می‌کرد. مسیریابی بر اساس تعداد توکن، خروجی دو کپی را در 64 کاربر از 41.7 به 114.7 توکن در ثانیه رساند، اما همچنان از یک کارت ضعیف‌تر بود؛ پس محدودیت، pool است نه router.

## Wrong turns

- "tensor parallel رد می‌شود، پس از data parallel استفاده کنید که شروع می‌شود." شروع‌شدن با سرویس‌دهی فرق دارد. پیش از آزمون بار، خط `#tokens` هر rank را بخوانید؛ چون هر کپی pool خودش را تعیین می‌کند و هیچ‌کس آن‌ها را با هم مقایسه نمی‌کند.
- "سهم حافظه را پایین بیاورید تا بررسی tensor parallel قبول شود." بررسی، حافظهٔ آزاد پیش از بارگذاری وزن‌ها را مقایسه می‌کند، نه سهم حافظه را. کارت کوچک‌تر همچنان اندازهٔ pool هر دو rank را تعیین می‌کند.
- "round robin عادلانه است، پس افت حتماً از سخت‌افزار است." round robin poolها یا صف‌ها را نمی‌خواند. با 64 درخواست باز، 63 درخواست روی کپی دارای pool کوچک ماندند.
- "مسیریابی را درست کنید تا دو کپی توان عملیاتی را دوبرابر کنند." با مسیریابی بر اساس توکن، دو کپی 114.7 توکن در ثانیه تولید کردند، درحالی‌که یک کارت 250.9 تولید می‌کرد. pool کوچک همچنان وجود دارد و بخشی از بهبود هم به فرکانس بالاتر مربوط بود.

## Generalize

چیدمان موازی یعنی هر عضو سهم برابری دارد. tensor parallelism پیش از بارگذاری این فرض را بررسی می‌کند و وقتی ظرفیت کارتی کم باشد متوقف می‌شود. data parallelism بررسی‌ای انجام نمی‌دهد و به هر کپی، هرچه از کارت خودش باقی مانده بدهد؛ بنابراین کارت مشترک به کپی کوچکی تبدیل می‌شود که router ناآگاه اول آن را پر می‌کند. پیش از اضافه‌کردن GPU، بررسی کنید چه چیز دیگری روی آن اجراست و پس از شروع، خط pool همهٔ rankها را بخوانید. ظرفیتی که برای هر rank تأیید نکرده‌اید، جمعی است که واقعاً جمع نمی‌شود.

## Taught in

صفحهٔ parallelism در SGLang 101 هر دو روش شروع و راه‌حل مسیریابی را در [آنچه روی دو L4 اتفاق افتاد](/manual-sglang-101/tp-size-dp-size-and-attn-dp-size#s-tp-size-dp-size-and-attn-dp-size-what-happened-on-two-l4s) و [data parallelism روی همان دو کارت جواب نداد](/manual-sglang-101/tp-size-dp-size-and-attn-dp-size#s-tp-size-dp-size-and-attn-dp-size-data-parallelism-on-the-same-pair-lost) ثبت کرده است؛ صفحهٔ حافظه هم توضیح می‌دهد چرا اندازهٔ pool براساس حافظهٔ آزاد همان کارت تعیین می‌شود: [SGLang چطور تقسیم را تعیین می‌کند](/manual-sglang-101/mem-fraction-static-and-startup-sizing#s-mem-fraction-static-and-startup-sizing-how-sglang-decides-the-split).
