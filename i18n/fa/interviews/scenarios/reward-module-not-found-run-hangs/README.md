---
id: reward-module-not-found-run-hangs
title: A reward import error and a run that never stopped
card: scenarios
kind: incident
level: 2
roles: [inference-engineer, ai-evaluation-reliability-engineer]
rounds: [debugging]
tags: [rl, custom-reward, pythonpath, watchdog, run-queue, miles]
minutes: 20
lessons: []
manuals: [miles-101#s-write-a-custom-reward, miles-101#s-troubleshoot-by-symptom, miles-101#s-add-a-watchdog, miles-101#s-read-your-first-ten-steps]
practice: []
cheatsheet: []
related: [scenarios/dead-engine-and-watchdog]
updated: 2026-11-03
system:
  version: Miles main 08752a12 with its own SGLang 0.5.22 build
  model: Qwen/Qwen3-0.6B
  hardware: one GB10 with 128 GB of unified memory
source:
  - manuals/miles-101/capture/gpu/out-gb10/custom-rm-noenv-hang.txt
  - manuals/miles-101/capture/gpu/watchdog.sh
  - manuals/miles-101/sections/3-5-write-a-custom-reward.md
  - manuals/miles-101/sections/7-1-troubleshoot-by-symptom.md
  - manuals/miles-101/sections/1-2-add-a-watchdog.md
---

## Situation

تیمی تابع reward خودش را به اجرای GRPO اضافه می‌کند. این تابع در فایلی داخل پوشهٔ آزمایشگاه روی میزبان قرار دارد و اجرا با `--custom-rm-path my_rewards.custom_rm` به آن اشاره می‌کند. صف اجرا، کار را شب شروع می‌کند. صبح، صف نشان می‌دهد که کار به محدودیت زمانی رسیده و با کد 124 برگشته و صفر گام کامل کرده است. container حدود دو ساعت فعال بوده است.

میزبان همچنین watchdog مربوط به رخداد قبلی را اجرا می‌کند؛ همان اسکریپتی که اجرایی را که موتور rollout آن از کار افتاده متوقف می‌کند. این watchdog فعال نشد. یکی از هم‌تیمی‌ها این را مدرک سالم‌بودن موتور می‌داند، مشکل را گردن کندی GPU می‌اندازد و پیشنهاد می‌کند محدودیت زمانی را دو برابر کنند و کار را دوباره اجرا کنند.

## Evidence

- [آنچه صف اجرا برای این کار ثبت کرد](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/reward-module-not-found-run-hangs/evidence/queue-record.txt)
- [اولین و آخرین خط دارای timestamp و اندازهٔ لاگ](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/reward-module-not-found-run-hangs/evidence/log-span-and-size.txt)
- [هر دقیقه از لاگی که خط 503 داشت](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/reward-module-not-found-run-hangs/evidence/errors-by-minute.txt)
- [استثنای rollout executor](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/reward-module-not-found-run-hangs/evidence/the-exception.txt)
- [خلاصه‌ای که capture kit برای این اجرا نوشت](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/reward-module-not-found-run-hangs/evidence/kit-summary.txt)
- [قاعدهٔ شمارش watchdog](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/reward-module-not-found-run-hangs/evidence/watchdog-rule.txt)

## Questions

1. کد خروج 124 است و تعداد گام‌ها صفر. پیش از بازکردن لاگ، این دو مورد کنار هم چه چیزی به شما می‌گویند؟
2. لاگ 183,248 خط دارد. این یک hang است، crash است یا چیز دیگری؟ اول کجای لاگ را می‌خوانید؟
3. تعداد خط‌های 503 را در هر دقیقه بشمارید و قاعدهٔ watchdog را دستی اعمال کنید. آیا watchdog اشتباه کرد که این اجرا را متوقف نکرد؟
4. استثنا را بخوانید. کدام process آن را ایجاد کرد و چرا یک متغیر محیطیِ تنظیم‌نشده به آن process می‌رسد؟
5. مایلز پس از خطا به اجرا ادامه داد. کدام guard دوم می‌توانست این اجرا را بگیرد و چه چیزی را زیر نظر دارد؟
6. پیش از تلاش بعدی چه چیزی اجرا می‌کنید و کدام خط لاگ ثابت می‌کند که اصلاح جواب داده است؟

## Walkthrough

1. **سابقهٔ صف را بررسی کنید.** صف کار را در 00:19:01 شروع کرد و در 02:17:10، همراه با `steps=0`، RC 124 را ثبت کرد. صف وقتی محدودیت زمانی خودش یک کار را متوقف می‌کند، کد 124 را می‌نویسد. پس اجرا خودبه‌خود تمام نشد و در دو ساعت هم هیچ گامی را کامل نکرد. زمان بیشتر هم تعداد گام‌ها را تغییر نمی‌داد.
2. **مدت و اندازه را بررسی کنید.** اولین خط دارای timestamp در 00:19:02 و آخرین خط در 02:17:06 است و فایل 183,248 خط دارد. اجرایی که در دو ساعت چنین لاگی می‌نویسد، در خواب نیست؛ دارد با چیزی سروکار دارد که آموزش نیست. علت نزدیک ابتدای لاگ است، نه انتهای آن.
3. **محاسبهٔ watchdog را خودتان انجام دهید.** لاگ 44 خط `503 Service Unavailable` دارد؛ 40 خط در دقیقهٔ 00:24 و 4 خط در دقیقهٔ 00:25. watchdog هر 30 ثانیه، 60 s آخر را می‌خواند و فقط وقتی شمارش از 100 بیشتر باشد یک strike اضافه می‌کند. برای متوقف‌کردن اجرا به 10 strike پیاپی نیاز دارد. این اجرا حتی یک strike هم به آن نداد. watchdog درست عمل کرد. موتور rollout از کار نیفتاده بود و یک موج کوتاه مثل این می‌تواند از یک موتور سالم هم بیاید.
4. **استثنا را بررسی کنید.** در 00:21:09، rollout executor ثبت کرد که یک کار rollout با `ModuleNotFoundError: No module named 'my_rewards'` مواجه شده است. امتیازدهی پاسخ‌ها در Ray workerها انجام می‌شود و import در همان‌جا شکست خورد. پس از این خط دیگر هیچ خط `rollout 0` ظاهر نمی‌شود، چون هیچ پاسخی را نمی‌توان امتیازدهی کرد. موج 503 که سه دقیقه بعد رخ داد، در مقایسه با این خط فقط نویز است.
5. **ببینید اجرا چه چیزی را منتقل نکرده بود.** خلاصهٔ kit پاسخ را روشن می‌کند: اجرا `--custom-rm-path my_rewards.custom_rm` را منتقل کرد، نه `-e PYTHONPATH=/root/lab` را. container پوشهٔ آزمایشگاه را به‌صورت `/root/lab` می‌بیند، اما Python آن پوشه را جست‌وجو نمی‌کند، مگر این‌که متغیر محیطی نامش را مشخص کند. launcher متغیر را به Ray workerها منتقل می‌کند؛ پس همان یک تنظیم، import را در processای که به آن نیاز دارد اصلاح می‌کند.
6. **ببینید چرا چیزی اجرا را متوقف نکرد.** راهنما همین آزمون را ثبت کرده است: پس از این خطا، کار دو ساعت فعال ماند و هیچ rollout stepای انجام نداد؛ watchdog هم متوقفش نکرد، چون موتور فقط 44 خط خطا نوشت. watchdog فقط یک الگوی خرابی را زیر نظر دارد: ازکارافتادن موتور. اجرایی که نمی‌تواند پاسخ‌هایش را امتیازدهی کند، الگوی دیگری دارد: تقریباً خطایی ندارد و پیشرفتی هم نمی‌کند.

## Resolution

اجرا در اولین rollout شکست خورد، چون ماژول reward در مسیر Python مربوط به Ray workerها نبود. container را متوقف کنید، `-e PYTHONPATH=/root/lab` را کنار `MILES_EXTRA_ARGS` اضافه کنید و دوباره شروع کنید. پیش از آن، import را با دستور تک‌خطی راهنما داخل container آزمایش کنید؛ این دستور به یک پاسخ امتیاز می‌دهد و باید `1.0` را چاپ کند. سپس تابع را روی ده پاسخی اجرا کنید که دستی امتیاز داده‌اید؛ از جمله یک پاسخ خالی و پاسخی که در محدودیت طول بریده شده باشد.

خطی که اصلاح را ثابت می‌کند، اولین خط `rollout 0` است؛ خطی که `rollout/raw_reward` محاسبه‌شده توسط تابع شما را نشان می‌دهد. بعد دو قانون برای صف تعیین کنید. خروج به‌دلیل محدودیت زمانی همراه با `steps=0` را شکست حساب کنید، نه اجرای کند. اگر تا ده دقیقه پس از شروع اجرا هیچ خط `rollout 0`ی دیده نشد، اجرا را متوقف کنید؛ طبق راهنما این نشانه آن است که موتور یا ترینر شروع به کار نکرده است.

## Wrong turns

- "watchdog متوجه ازکارافتادن موتور نشد؛ پس محدودیتش را کمتر کن." اجرا طی دو ساعت 44 خط خطا نوشت که همه‌شان در دو دقیقه رخ دادند. یک اجرای سالم با 16 پاسخ برای هر پرامپت، طی یک دقیقه 2,209 خط نوشت. محدودیتی که آن‌قدر پایین باشد که 44 خطا را بگیرد، با هر موج خطای سالم فعال می‌شود و بااین‌حال این اجرا را که باقی دو ساعت بی‌صدا ماند از دست می‌دهد.
- "محدودیت زمانی را دو برابر کن و دوباره اجرا را شروع کن." تعداد خطوط لاگ به 183,248 رسید، بی‌آنکه مرحله‌ای کامل شود. زمان بیشتر فقط خط‌های بیشتری می‌سازد و تعداد مرحله‌ها همان می‌ماند.
- "ایمیج را طوری دوباره بساز که فایل reward داخلش باشد." این کار تا تغییر بعدی reward جواب می‌دهد. لانچر همین حالا هم `PYTHONPATH` را به workerهای Ray می‌دهد؛ پس اصلاح فقط به یک متغیر در فرمان اجرا نیاز دارد.
- "reward را به‌شکل یک تابع ساده بنویس تا import ساده‌تر شود." import پیش از اجرای هر تابعی، به‌خاطر نام ماژول شکست خورد. تابع ساده بعدتر و به‌شکلی دیگر شکست می‌خورد، چون Miles منتظر نتیجه می‌ماند.

## Generalize

کاری که شروع نمی‌شود و متوقف هم نمی‌شود، پرهزینه‌ترین نوع شکست است؛ چون تمام محدودیت زمانی را مصرف می‌کند و هیچ نشانه‌ای نمی‌دهد. هر محافظ، یک الگوی مشخص از شکست را زیر نظر می‌گیرد. محافظِ موتور ازکارافتاده تعداد خطاها را می‌شمارد، اما خطای import تقریباً هیچ خطایی تولید نمی‌کند. یک محافظِ پیشرفت اضافه کنید؛ مثلاً الزام به ثبت اولین مرحله تا یک مهلت مشخص. کد خروج صف را مثل داده بخوانید و لاگ را از ابتدای اجرا بررسی کنید، جایی که اولین exception ثبت می‌شود.

## Taught in

راهنمای Miles دو تنظیم reward سفارشی را توضیح می‌دهد و این هنگ را در [صفحهٔ reward سفارشی](/manual-miles-101/write-a-custom-reward) ثبت می‌کند، این نشانه را در [صفحهٔ عیب‌یابی بر اساس نشانه](/manual-miles-101/troubleshoot-by-symptom) فهرست می‌کند، قانون شمارش خطا را در [صفحهٔ watchdog](/manual-miles-101/add-a-watchdog) می‌سازد و قانون ده‌دقیقه‌ایِ نبود اولین مرحله را در [صفحهٔ ده مرحلهٔ اول](/manual-miles-101/read-your-first-ten-steps) شرح می‌دهد.
