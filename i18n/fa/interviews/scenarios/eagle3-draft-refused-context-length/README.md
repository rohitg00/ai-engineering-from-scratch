---
id: eagle3-draft-refused-context-length
title: The draft that declared 2,048 positions
card: scenarios
kind: incident
level: 2
roles: [inference-engineer, applied-ai-engineer]
rounds: [debugging, ml-depth]
tags: [speculative-decoding, eagle3, draft-model, context-length, startup]
minutes: 20
lessons: []
manuals: [sglang-101#s-speculative-decoding]
practice: []
cheatsheet: []
related: [scenarios/speculation-depth-vs-batch]
updated: 2026-11-03
system:
  version: SGLang 0.5.22
  model: Qwen/Qwen3-30B-A3B-Instruct-2507 with the lmsys/SGLang-EAGLE3-Qwen3-30B-A3B-Instruct-2507-SpecForge-Nex draft, and Qwen/Qwen3-8B with the Tengyunw/qwen3_8b_eagle3 draft
  hardware: one GB10 with unified memory, and one L4 as the second machine
source:
  - manuals/sglang-101/capture/gpu/out-gb10/server-eagle3-no-env.log
  - manuals/sglang-101/capture/gpu/out-gb10/server-eagle3.command.txt
  - manuals/sglang-101/capture/gpu/out-gb10/server-eagle3.log
  - manuals/sglang-101/capture/gpu/out-l4/server-eagle3-no-env.log
  - manuals/sglang-101/sections/4-4-speculative-decoding.md
---

## Situation

یک تیم روی سرور mixture-of-experts خود در GB10 قابلیت speculation مربوط به EAGLE-3 را اضافه می‌کند. مدل draft و تنظیمات را از cookbook برمی‌دارند: سه step، top-k برابر با یک و چهار توکن draft. شروع کار داخل draft worker با پیامی دربارهٔ دو طول context `ValueError` شکست می‌خورد و child مربوط به scheduler خارج می‌شود.

همان روز، کمی قبل‌تر، یکی از همکاران همین قابلیت را برای مدل dense 8B روی L4 و با draft آموزش‌دیدهٔ خودش فعال کرده بود و سرور بدون هیچ تغییری بالا آمده بود. تیم نتیجه می‌گیرد draft منتشرشده برای مدل 30B معیوب است و پیش از ارسال درخواست draft جدید، مشغول آماده‌کردن issue برای نویسندگان آن می‌شود. از تو می‌خواهند پیش از ارسال issue، دو log را بررسی کنی.

## Evidence

- [انتهای traceback مربوط به شروع ناموفق](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/eagle3-draft-refused-context-length/evidence/the-refusal.txt)
- [مدل هدف 8B و draft آن روی L4، بدون override](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/eagle3-draft-refused-context-length/evidence/l4-draft-loaded.txt)
- [خط تنظیمات اجرای L4](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/eagle3-draft-refused-context-length/evidence/l4-pool-and-context.txt)
- [فرمان اجرای موفق](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/eagle3-draft-refused-context-length/evidence/the-command-that-started.txt)
- [همان بررسی با override تنظیم‌شده](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/eagle3-draft-refused-context-length/evidence/override-accepted.txt)
- [دو pool مدل هدف و draft](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/eagle3-draft-refused-context-length/evidence/pool-with-draft.txt)
- [override چه کاری می‌کند و چه کاری نمی‌کند](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/eagle3-draft-refused-context-length/evidence/what-the-variable-does.txt)

## Questions

1. خطا از کدام مؤلفه آمده، مدل هدف یا draft، و بررسی کدام دو عدد را با هم مقایسه می‌کند؟
2. جفت L4 بدون تغییر بالا آمد. چه تفاوتی بین دو تنظیمات draft وجود دارد؟
3. پیغام خطا نام یک متغیر محیطی را می‌آورد. تنظیم آن چه چیزی را تغییر می‌دهد و چه چیزی را همان‌طور باقی می‌گذارد؟
4. خطوط pool اجرای موفق را بخوان. draft چقدر حافظه مصرف کرد و speculation کدام محدودیت درخواست را تنظیم کرد؟
5. promptهای benchmark 512 توکن بودند. کدام رخداد در راهنما نشان می‌دهد draft با 2,048 موقعیت روی ورودی‌های بلند چه می‌کند و پیش از production چطور آن را آزمایش می‌کنی؟

## Walkthrough

1. **از انتهای traceback به سمت بالا برو تا به اولین فریمی برسی که می‌شناسی.** فریم‌ها از scheduler به `maybe_init_draft_worker`، سپس به EAGLE draft worker و بعد به model config می‌روند؛ خطا در `_derive_context_length` صادر می‌شود. پس این بررسی متعلق به model config مربوط به draft است. این بررسی طول context مدل هدف، یعنی 262144، را با طولی که برای draft محاسبه کرده، یعنی 2048، مقایسه می‌کند و چون مقدار هدف بزرگ‌تر است، شروع را رد می‌کند. جملهٔ آخر پیام راه‌حل را مشخص می‌کند: `SGLANG_ALLOW_OVERWRITE_LONGER_CONTEXT_LEN=1` را تنظیم کن.
2. **با جفت L4 مقایسه کن.** روی L4، مدل هدف با 6.41 GB حافظهٔ آزاد بارگذاری شد؛ draft از نوع `LlamaForCausalLMEagle3` مقدار 1.90 GB دیگر مصرف کرد، pool به 8,827 توکن رسید و خط تنظیمات این است: `context_len=40960`. این draft تعداد 40,960 موقعیت را تعریف می‌کند، درست به‌اندازهٔ مدل هدفش؛ بنابراین چیزی نبود که بررسی رد کند. این متغیر به یک draft config تعلق دارد، نه به EAGLE-3. طبق قاعدهٔ راهنما، پیش از تنظیم آن باید `max_position_embeddings` را در هر دو config مقایسه کنی.
3. **اجرای موفق را بخوان.** فرمان cookbook برای این جفت با متغیر شروع می‌شود. وقتی متغیر تنظیم شده باشد، همان هشدار دربارهٔ 262144 در برابر 2048 همچنان چاپ می‌شود و خط بعدی تغییر را توضیح می‌دهد: مقدار `max_position_embeddings` مربوط به draft به 262144 تغییر داده می‌شود. راهنما معنای این کار را دقیقاً مشخص می‌کند: متغیر فقط بررسی را حذف می‌کند؛ به draft یاد نمی‌دهد promptهای بلند را بخواند.
4. **هزینهٔ حافظهٔ draft را بخوان.** pool مدل هدف در 9.92 GB برای هر K و V، تعداد 216,775 توکن را نگه می‌دارد. pool مربوط به draft هم همان تعداد توکن را با 0.21 GB برای هر K و V دارد؛ این pool پس از بارگذاری 1.58 GB وزن در 1.30 s به دست آمده است. شروع کار همچنین `max_running_requests` را روی 48 تنظیم کرد؛ سقفی که هر handler مربوط به speculation وقتی خودت مقداری تعیین نکرده باشی تنظیم می‌کند. روی L4، همین طراحی draft pool را از 24,094 توکن به 8,827 کاهش داد؛ بنابراین روی کارت کوچک، draft حافظه‌ای را می‌گیرد که batch به آن نیاز دارد.
5. **رخدادی را پیدا کن که override پنهان می‌کند.** رخداد شمارهٔ 6783 در فهرست رخدادهای راهنما، مدلی 70B را با EAGLE-3 و draft config دارای 2,048 موقعیت و بدون rope scaling اجرا کرد. معیار پذیرش در ورودی 1k برابر 3.2 توکن، در 3k برابر 1.6 و در 10k برابر 1.2 بود؛ در 10k، سرور با speculation به 63.9 توکن در ثانیه رسید، درحالی‌که بدون speculation این عدد 102.7 بود. افزودن rope scaling و 131,072 موقعیت به draft config مشکل را حل کرد. اجرای راهنما روی GB10 از promptهای 512 توکنی استفاده کرد و می‌گوید این آزمایش دربارهٔ contextهای بلند چیزی به تو نمی‌گوید. برای آزمایش، باید `accept len` را در خط‌های decode log یا `sglang:spec_accept_length` را از metrics، با بلندترین promptهای خودت بخوانی و زمان هر توکن را با speculation خاموش، روی همان promptها مقایسه کنی.

## Resolution

مدل draft معیوب نیست. config آن 2,048 موقعیت تعریف می‌کند و بررسی طول context، این مقدار را در برابر مدل هدف 262,144 توکنی رد می‌کند. فرمان cookbook برای این جفت متغیر را تنظیم می‌کند و سرور با آن بالا آمد؛ pool مدل هدف 216,775 توکن، draft برابر با 1.58 GB و سقف 48 درخواست هم‌زمان داشت. issue برای نویسندگان draft ارسال نشد.

سپس تیم با متغیر طوری برخورد کرد که انگار حذف بررسی به‌معنای رفع مشکل است. آن‌ها طول پذیرش را روی بلندترین promptهای خود با decode log و endpoint مربوط به metrics اندازه گرفتند و `--max-running-requests` را خودشان بر اساس concurrencyای تنظیم کردند که در sweep هنوز speculation در آن بهتر عمل می‌کرد. اگر پذیرش روی promptهای بلند مثل رخداد شمارهٔ 6783 افت کند، گام بعدی استفاده از draft config با rope scaling و تعداد موقعیت کافی است، یا خاموش‌کردن speculation برای آن ترافیک؛ نه بزرگ‌ترکردن override.

## Wrong turns

- "مدل draft خراب است؛ یک مدل جدید بخواه." draft بارگذاری شد و پس از حذف بررسی سرویس داد. configای که 2,048 موقعیت تعریف می‌کند، محدودیت همان draft است، نه نقص وزن‌هایش.
- "متغیر را در هر جایی که EAGLE-3 اجرا می‌شود تنظیم کن." draft روی L4 به متغیر نیاز نداشت، چون تعداد موقعیت‌هایش با مدل هدف یکسان بود. فقط برای draft configای تنظیمش کن که به آن نیاز دارد، آن هم پس از مقایسهٔ دو config.
- "override مشکل را حل کرد؛ پس promptهای بلند مشکلی ندارند." override یک بررسی را حذف می‌کند. در رخداد شمارهٔ 6783، draft با 2,048 موقعیت در ورودی 10k به 1.2 توکن پذیرفته‌شده رسید و سرور را از حالت بدون speculation کندتر کرد.
- "طول context مدل هدف را به 2048 کاهش بده تا بررسی قبول شود." این کار سقف هر درخواست را به محدودیت draft می‌رساند و contextهای بلندی را که مدل 30B برایشان انتخاب شده بود کنار می‌گذارد. config مربوط به draft را اصلاح کن یا محدودیتش را بسنج.

## Generalize

ردشدن هنگام راه‌اندازی، بررسی قراردادی بین دو مؤلفه است و سریع‌ترین راه عبور از آن خاموش‌کردن بررسی است. پیش از این کار، ببین هر طرف چه مقداری تعریف کرده و بررسی از چه چیزی محافظت می‌کند. overrideای که یک بررسی را حذف می‌کند، ناهماهنگی را دست‌نخورده باقی می‌گذارد؛ در نتیجه سنجشی که آن بررسی نماینده‌اش بود—اینجا طول پذیرش روی promptهای بلند—به مسئولیت تو تبدیل می‌شود. دو config را مقایسه کن، بررسی را فقط برای جفتی حذف کن که به آن نیاز دارد و چیزی را که بررسی از آن محافظت می‌کرد اندازه بگیر.

## Taught in

صفحهٔ speculative decoding در SGLang 101 هر دو اجرا را در [چیزی که روی GB10 اندازه گرفتیم](/manual-sglang-101/speculative-decoding#s-speculative-decoding-what-we-measured-on-a-gb10) ثبت می‌کند، سقف را در [محدودیتی که کسی نخواسته بود](/manual-sglang-101/speculative-decoding#s-speculative-decoding-the-limit-nobody-asked-for) ارائه می‌دهد و شکست مربوط به promptهای بلند را زیر عنوان [رخدادها](/manual-sglang-101/speculative-decoding#s-speculative-decoding-incidents) فهرست می‌کند.
