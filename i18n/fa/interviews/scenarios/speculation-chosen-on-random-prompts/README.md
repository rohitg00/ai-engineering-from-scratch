---
id: speculation-chosen-on-random-prompts
title: Speculation chosen on random prompts
card: scenarios
kind: incident
level: 3
roles: [inference-engineer, applied-ai-engineer]
rounds: [debugging, ml-depth, design-review]
tags: [speculative-decoding, eagle3, ngram, acceptance-length, dataset, ttft]
minutes: 25
lessons: []
manuals: [sglang-101#s-speculative-decoding, vllm-101#s-speed-up-decode-with-eagle3, vllm-101#s-use-n-gram-speculation-for-copy-heavy-work]
practice: []
cheatsheet: [speculative-decoding]
related: [scenarios/speculation-depth-vs-batch]
updated: 2026-11-03
system:
  version: SGLang 0.5.22
  model: Qwen/Qwen3-8B with an EAGLE3 draft of 3 tokens, and NGRAM with its defaults
  hardware: one L4 with 24 GB of memory, SM clock locked at 900 MHz
source:
  - manuals/sglang-101/capture/gpu/out-l4/spec-real-prompts.txt
  - manuals/sglang-101/sections/4-4-speculative-decoding.md
  - manuals/vllm-101/sections/4-1-speed-up-decode-with-eagle3.md
  - manuals/vllm-101/sections/4-2-use-n-gram-speculation-for-copy-heavy-work.md
---

## Situation

یک تیم inference، `Qwen/Qwen3-8B` را روی کارت‌های L4 برای سه محصول داخلی اجرا می‌کند: چت پشتیبانی، معلم ریاضی و دستیار کدنویسی. برای انتخاب یک تنظیم decode برای هر سه، engine را با dataset تصادفی benchmark client و 8 کاربر ارزیابی می‌کنند. EAGLE3 تقریباً زمان بین توکن‌ها را نصف می‌کند و روش n-gram هیچ تغییری ایجاد نمی‌کند. EAGLE3 را برای همهٔ محصولات روشن می‌کنند و تیکت n-gram را با عنوان «بدون بهبود» می‌بندند.

دو هفته بعد، چت پشتیبانی گزارش می‌دهد که در ساعت‌های شلوغ، بعد از این تغییر رسیدن اولین توکن چند ثانیه بیشتر طول می‌کشد و تعداد پاسخ‌های دقیقه‌ای هم افزایش نیافته است. معلم ریاضی نتیجهٔ عکس را گزارش می‌دهد: سرویس زیر بار بسیار سریع‌تر شده است. تیم دستیار کدنویسی که هیچ‌وقت n-gram را دریافت نکرده، مقاله‌ای می‌خواند که می‌گوید n-gram برای کدنویسی سودمند است و می‌پرسد چرا ردش کرده‌اند. از شما می‌پرسند آیا یک تنظیم می‌تواند هر سه را پوشش دهد.

## Evidence

- [ماشین، مدل، دو draft و چهار dataset](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/speculation-chosen-on-random-prompts/evidence/the-test.txt)
- [میانهٔ زمان هر توکن خروجی با 8 کاربر، بر اساس dataset و روش](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/speculation-chosen-on-random-prompts/evidence/time-per-token-at-8-users.txt)
- [میانگین طول پذیرش با 8 کاربر، بر اساس dataset](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/speculation-chosen-on-random-prompts/evidence/acceptance-by-dataset.txt)
- [توکن خروجی بر ثانیه با 32 کاربر، بر اساس dataset و روش](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/speculation-chosen-on-random-prompts/evidence/output-at-32-users.txt)
- [اولین توکن با EAGLE3 و بدترین فاصله با NGRAM در 32 کاربر](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/speculation-chosen-on-random-prompts/evidence/first-token-and-tail-at-32.txt)
- [dataset تصادفی چیست و پژوهش‌های دیگر روی promptهای واقعی به چه نتایجی رسیده‌اند](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/speculation-chosen-on-random-prompts/evidence/what-random-means.txt)
- [چهار عددی که باید در ترافیک خودتان مقایسه کنید](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/speculation-chosen-on-random-prompts/evidence/the-check-on-your-traffic.txt)

## Questions

1. پیش از جدول‌ها توضیح دهید چرا یک dataset آزمون نمی‌تواند تنظیم speculative را برای سه محصول متفاوت تعیین کند.
2. طبق جدول پذیرش، کدام dataset کمترین تعداد توکن‌های پذیرفته‌شده را به draft می‌دهد و چه ویژگی‌ای در آن ترافیک این موضوع را توضیح می‌دهد؟
3. در 32 کاربر، EAGLE3 کجا خروجی را کاهش می‌دهد و آنجا جز کاهش خروجی چه هزینه‌ای دارد؟
4. روش n-gram روی مجموعهٔ تصادفی سودی نداشت. روی کدام ترافیک مؤثر بود و با tail چه کرد؟
5. dataset تصادفی از چه چیزی ساخته شده و چرا هم کاهش عملکرد و هم بهبود را پنهان کرد؟
6. برای هر محصول یک تنظیم پیشنهاد کنید و بگویید کدام اندازه‌گیری در ترافیک production هرکدام را تأیید می‌کند.

## Walkthrough

1. **روش را پیش از نتیجه بررسی کنید.** آزمون روی یک L4 با فرکانس قفل‌شدهٔ 900 MHz اجرا شد؛ پیش از هر اجرا cache تخلیه شد، دو seed به کار رفت و خروجی 128 توکنی با ignore-eos تولید شد. فقط اجراهایی با میانهٔ فرکانس 900 MHz شمرده می‌شوند. چهار dataset عبارت‌اند از مجموعهٔ تصادفی، ShareGPT، GSM8K و کد. بنابراین تفاوت بین ردیف‌ها فقط از dataset می‌آید.
2. **زمان هر توکن را با 8 کاربر بخوانید.** EAGLE3 میانهٔ TPOT را در همهٔ datasetها کاهش داد: در مجموعهٔ تصادفی از 67.6 تا 68.2 ms به 33.8 تا 39.4 رسید؛ در ShareGPT از 66.4 تا 68.6 به 39.5 تا 43.1 رسید؛ در GSM8K از 65.5 به 33.3 تا 34.3 رسید؛ و در کد از 65.9 تا 66.4 به 36.8 رسید. در این سطح بار، همه از این بهبود بهره بردند. وضعیت n-gram متفاوت است. در مجموعهٔ تصادفی و ShareGPT کمی کندتر از حالت پیش‌فرض بود: 68.2 تا 71.4 و 69.5 تا 72.4 ms. در GSM8K به 54.6 تا 55.0 و در کد به 58.2 تا 58.8 رسید. نتیجهٔ n-gram روی مجموعهٔ تصادفی تنها نتیجه‌ای بود که به ترافیک دیگر تعمیم پیدا نکرد.
3. **پذیرش را بخوانید.** EAGLE3 در هر گام 2.69 تا 2.78 توکن را در GSM8K و 2.35 تا 2.43 توکن را در ShareGPT پذیرفت. n-gram در GSM8K بین 1.44 تا 1.46 و در ShareGPT فقط بین 1.22 تا 1.25 توکن را پذیرفت. پاسخ‌های چت بخش کمی از prompt را تکرار می‌کنند؛ بنابراین روشی که از prompt کپی می‌کند تقریباً چیزی برای یافتن ندارد و draft آموزش‌دیده هم حدس‌های ضعیف‌تری می‌زند. ریاضی و کد ساختارها را تکرار می‌کنند، پس هر دو روش بهتر حدس می‌زنند. ستون پذیرش همهٔ ستون‌های بعدی را پیش‌بینی می‌کند.
4. **خروجی را با 32 کاربر بخوانید.** در مجموعهٔ تصادفی، EAGLE3 به 239 تا 242 توکن بر ثانیه رسید، در برابر 250 تا 254 برای حالت پیش‌فرض. در ShareGPT به 277 تا 283 رسید، در برابر 281 تا 288. در هر دو مجموعهٔ شبیه چت، زیر بار خروجی کمتر شد. در GSM8K به 648 تا 660 رسید، در برابر 397؛ و در کد به 566 تا 581 رسید، در برابر 365 تا 366. راهنما این را 1.6 برابرشدن خروجی در GSM8K و کد می‌داند و می‌گوید در دو مجموعهٔ دیگر خروجی بیشتر نمی‌شود. وقتی batch پر است، هر توکن draft ردشده محاسباتی را مصرف می‌کند که می‌توانست به کاربر دیگری برسد؛ پس بهبود فقط جایی باقی می‌ماند که میزان پذیرش بالا باشد.
5. **اولین توکن و tail را بخوانید.** در 32 کاربر، EAGLE3 میانهٔ زمان اولین توکن را در مجموعهٔ تصادفی از 3.2 تا 3.5 s به 8.6 تا 8.7 s رساند و در ShareGPT از 2.7 تا 3.0 s به 5.7 تا 7.0 s. برداشت راهنما این است که draft فضایی از pool را گرفت که صف به آن نیاز داشت، پس درخواست‌ها برای گرفتن slot بیشتر منتظر ماندند. این همان شکایت چت پشتیبانی است. n-gram در 32 کاربر، P99 ITL را در برابر 83 تا 106 ms برای حالت پیش‌فرض به 244 تا 779 ms رساند: میانهٔ روان‌تر، جریان ناپایدارتر را پنهان کرد. اجراهای پیش‌فرض با یک کاربر به زیر 300 MHz افت کردند و کنار گذاشته شدند؛ تصمیم درستی بود.
6. **بپرسید dataset تصادفی چیست.** این dataset، نوبت اول گفتگوهای ShareGPT را می‌گیرد و آن را تا 512 توکن کوتاه یا تکرار می‌کند. متن واقعی است، اما ترافیک هیچ‌یک از محصولات نیست؛ تکرار داخل prompt بریده و تکرارشده هم شبیه تکرار در پاسخ ریاضی نیست. پژوهش‌هایی که راهنما به آن‌ها ارجاع می‌دهد هم‌نظرند: promptهای مصنوعی throughput مربوط به speculative را به‌طور میانگین 23 percent بیش از واقع نشان دادند، با بزرگ‌شدن batch طول بهینهٔ draft به 1 کاهش یافت و در پاسخ‌های طولانی، میزان پذیرش از حدود 3.7 به حدود 1.5 افت کرد.
7. **بررسی دفترچهٔ راهنما را اجرا کنید.** نمونه‌ای از ترافیک خودتان را با speculation و بدون آن، با طول خروجی واقعی و `--disable-ignore-eos` اجرا کنید. طول پذیرشِ `sglang:spec_accept_length`، خروجی و میانهٔ زمان هر توکن، P99 ITL و P99 TTFT، و پذیرشِ طولانی‌ترین پاسخ‌ها را جداگانه مقایسه کنید؛ هر پاسخ `/generate` در `meta_info` این موارد را ارائه می‌دهد.

## Resolution

یک تنظیم واحد برای هر سه محصول مناسب نیست، چون سود speculation به ترافیک بستگی دارد، نه به موتور. برای معلم ریاضی، EAGLE3 روشن می‌ماند: در 32 کاربر، 648 تا 660 توکن بر ثانیه در برابر 397؛ و در 8 کاربر، 33.3 تا 34.3 میلی‌ثانیه به‌ازای هر توکن در برابر 65.5. برای دستیار کدنویسی، انتخاب اول EAGLE3 است: در 32 کاربر، 566 تا 581 در برابر 365 تا 366؛ گزینهٔ دومِ کم‌هزینه‌تر n-gram است که برای کد در 8 کاربر جواب می‌دهد: 58.2 تا 58.8 در برابر 65.9 تا 66.4، به‌شرط آن‌که P99 ITL در محدودهٔ هدف محصول بماند. برای چت پشتیبانی، EAGLE3 در ساعت‌های شلوغ خاموش می‌شود: روی ShareGPT و در 32 کاربر، خروجی بیشتری نداد و میانهٔ زمان اولین توکن را از 2.7 تا 3.0 ثانیه به 5.7 تا 7.0 ثانیه رساند. اگر چت می‌خواهد از بهبودِ 8 کاربر بهره ببرد، باید سقف کاربران هر replica را آن‌قدر پایین تعیین کند که pool هیچ‌وقت گلوگاه نشود.

هر محصول باید تنظیمش را با ترافیک خودش تأیید کند: پذیرش از روی شمارنده، میانه و P99 ITL، P99 TTFT، و پذیرش طولانی‌ترین پاسخ‌ها؛ همراه با ثبت زمان. مجموعهٔ تصادفی دیگر ابزار تصمیم‌گیری نیست و فقط به‌عنوان smoke test نگه داشته می‌شود.

## Wrong turns

- "EAGLE3 زمان هر توکن را نصف کرد؛ پس به درد همه می‌خورد." در 8 کاربر، بله؛ روی همهٔ datasetها. اما در 32 کاربر روی ShareGPT، خروجی 277 تا 283 توکن بر ثانیه در برابر 281 تا 288 بود و زمان اولین توکن 5.7 تا 7.0 ثانیه در برابر 2.7 تا 3.0 ثانیه شد. سود تابعی از بار و پذیرش است.
- "n-gram هیچ بهبودی نشان نداد؛ تیکت را ببندید." روی datasetی که چیزی را کپی نمی‌کند بهبودی نداشت. روی کد، در 8 کاربر زمان هر توکن را از 65.9 تا 66.4 میلی‌ثانیه به 58.2 تا 58.8 کاهش داد و روی GSM8K به 54.6 تا 55.0 رساند.
- "مجموعهٔ تصادفی متن واقعی است، پس نمایندهٔ ترافیک واقعی است." این مجموعه، نوبت اول گفت‌وگوهای ShareGPT است که تا 512 توکن کوتاه یا تکرار شده. برای draft شبیه ShareGPT رفتار کرد و برای n-gram رفتار خاصی نداشت.
- "اولین توکن چت را با draft عمیق‌تر درست کنید." اولین توکن دیرتر آمد، چون draft بخشی از pool را گرفت که صف به آن نیاز داشت. draft عمیق‌تر فضای بیشتری از pool می‌گیرد، نه کمتر.
- "میانه‌ها را مقایسه کنید؛ دنبالهٔ توزیع خودش درست می‌شود." n-gram در 32 کاربر P99 ITL را به 244 تا 779 میلی‌ثانیه رساند، درحالی‌که میانه‌اش روی دو dataset خوب به‌نظر می‌رسید؛ در مقایسه با 83 تا 106 میلی‌ثانیه.

## Generalize

بهینه‌سازی decode که به درست‌بودن حدس وابسته است، ارزشی دارد که به چیزی بستگی دارد که حدس می‌زند؛ پس benchmark آن باید از ترافیکی استفاده کند که قرار است سرویس دهد، با همان باری که قرار است سرویس دهد، و دنبالهٔ توزیع و اولین توکن را کنار میانه گزارش کند. یک dataset مصنوعی فقط یک نقطه از این فضا را نشان می‌دهد و برای تصمیم‌گیری دربارهٔ چند محصول، برای هر محصول یک اندازه‌گیری لازم است.

## Taught in

دفترچهٔ راهنمای SGLang چهار dataset را در [صفحهٔ speculative decoding](/manual-sglang-101/speculative-decoding#s-speculative-decoding-real-prompts-on-the-l4) اجرا می‌کند و دفترچهٔ vLLM محدودیت‌های سودِ prompt تصادفی را در [صفحهٔ EAGLE3](/manual-vllm-101/speed-up-decode-with-eagle3) و موردِ پر از کپی را در [صفحهٔ n-gram](/manual-vllm-101/use-n-gram-speculation-for-copy-heavy-work) توضیح می‌دهد.
