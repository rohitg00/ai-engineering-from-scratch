---
id: temperature-zero-two-answers
title: Temperature 0 still gave two answers
card: scenarios
kind: incident
level: 3
roles: [ai-evaluation-reliability-engineer, inference-engineer, applied-ai-engineer]
rounds: [debugging, ml-depth]
tags: [determinism, greedy, batch-invariance, prefix-cache, dtype, evals]
minutes: 25
lessons: []
manuals: [sglang-101#s-deterministic-inference-and-logprobs, vllm-101#s-get-reproducible-outputs, sglang-101#s-sglang-benchmark-serving]
practice: []
cheatsheet: []
related: [scenarios/prefix-cache-inflated-benchmark]
updated: 2026-11-03
system:
  version: SGLang 0.5.22 and vLLM 0.31.0
  model: Qwen/Qwen3-30B-A3B-Instruct-2507 on the GB10, and Qwen/Qwen3-8B-FP8 and Qwen/Qwen3-0.6B on the L4
  hardware: one GB10 with 128 GB of unified memory, and the shared second L4 of a two-GPU node
source:
  - manuals/sglang-101/capture/gpu/out-gb10/determinism.txt
  - manuals/sglang-101/capture/gpu/out-gb10/deterministic-determinism.txt
  - manuals/sglang-101/capture/gpu/out-gb10/server-deterministic.log
  - manuals/sglang-101/capture/gpu/out-l4/livecheck-2026-10-23.txt
  - manuals/vllm-101/capture/gpu/out-l4/greedy-output-cache-batch-dtype.txt
  - manuals/vllm-101/capture/gpu/out-l4/batch-invariant-cost.txt
  - manuals/vllm-101/capture/gpu/out-l4/livecheck-2026-10-22.txt
---

## Situation

یک تیم ارزیابی بنچمارک خود را با temperature برابر با 0، دو بار در برابر endpoint سرویس‌دهی تیم اجرا می‌کند؛ فهرست promptها و ترتیبشان هم در هر دو بار یکسان است. امتیازها حدود یک نمره اختلاف دارند. آن‌ها یک سؤال را که پاسخ آن تغییر کرده انتخاب می‌کنند و آن را دو بار به‌تنهایی می‌فرستند. متن دو پاسخ یکسان است. بعد آن را پنج بار به‌تنهایی و پنج بار داخل batch شانزده‌تایی، در برابر یک سرور GB10 با مدلی دارای لایه‌های mixture-of-experts می‌فرستند. نخستین درخواست از پنج درخواست تکی یک متن می‌دهد. چهار درخواست بعدی متن دیگری می‌دهند که پس از چندصد نویسه با متن اول متفاوت می‌شود. هر پنج درخواست batchشده دوباره همان متن اول را می‌دهند.

تیکت می‌گوید وزن‌ها یا tokenizer حتماً خراب است، چون temperature برابر با 0 بنا به تعریف قطعی است.

## Evidence

- [خلاصهٔ probe روی سرور پیش‌فرض GB10](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/temperature-zero-two-answers/evidence/probe-summary-default.txt)
- [همان probe روی L4، سرور پیش‌فرض در مقایسه با flag قطعی](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/temperature-zero-two-answers/evidence/probe-on-the-l4.txt)
- [سه خط شروع به کار سرور GB10 با flag قطعی](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/temperature-zero-two-answers/evidence/what-the-flag-switched.txt)
- [خلاصهٔ probe با flag قطعی روی GB10](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/temperature-zero-two-answers/evidence/probe-summary-deterministic.txt)
- [تعداد خروجی‌های greedy که با وضعیت cache و با batch تغییر کردند، در هر دو موتور](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/temperature-zero-two-answers/evidence/cache-and-batch.txt)
- [تعداد خروجی‌های greedy که بین BF16 و FP16 تغییر کردند](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/temperature-zero-two-answers/evidence/dtype.txt)
- [هزینهٔ سرعتِ حالت batch-invariant در vLLM، با قفل‌بودن فرکانس](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/temperature-zero-two-answers/evidence/batch-invariant-cost.txt)

## Questions

1. Temperature برابر با 0 توکنی را انتخاب می‌کند که بالاترین logit را دارد. وقتی هیچ‌چیز در درخواست عوض نمی‌شود، چه چیزی می‌تواند logitهای یک prompt را بین دو درخواست روی موتور سرویس‌دهی تغییر دهد؟
2. در probe مربوط به GB10، نخستین درخواست از پنج درخواست تکی با چهار درخواست بعدی تفاوت داشت و درخواست‌های batchشده با درخواست اول یکی بودند. هر دو واقعیت را با یک سازوکار توضیح دهید.
3. روی L4، سرور پیش‌فرض سه متن داد: A, B, B, B, B و بعد C, B, B, B, B. batch چه چیزی اضافه کرد؟
4. flag قطعی باعث شد هر ده درخواست یکسان شوند. فهرست کنید چه چیزهایی را تغییر داد و هزینهٔ هر تغییر چیست.
5. جدول شمارش‌ها سه علت را از هم جدا می‌کند. کدام علت با reset کردن cache برطرف می‌شود، کدام‌یک به kernelهای batch-invariant نیاز دارد و کدام‌یک نه باگ است و نه با flag قابل‌رفع؟
6. پروتکل ارزیابی‌ای بنویسید که نتیجه‌اش باید دقیقاً قابل‌تکرار باشد و بگویید برای این کار از چه چیزی صرف‌نظر می‌کنید.

## Walkthrough

جمع اعداد ممیزشناور جابجاپذیر نیست. ضرب ماتریسی، softmax یا norm جمع‌ها را به tileها تقسیم می‌کند و بسیاری از kernelها این تقسیم را بر اساس اندازهٔ batch و مسیری که prompt طی می‌کند انتخاب می‌کنند. اختلافی در کم‌ارزش‌ترین بیت می‌تواند توکنی را که بالاترین logit را دارد تغییر دهد؛ بعد از اولین توکن متفاوت، هر توکن بعدی بر اساس متنی متفاوت تولید می‌شود. پس درخواست عوض نشد، اما محاسبات اطرافش چرا.

خلاصهٔ اول سه شمارش دارد. پنج درخواست تکی دو متن متمایز دادند؛ پنج درخواست داخل batch یک متن دادند و هر پنج متن batchشده با متنِ نخستین درخواست تکی یکی بود. بر اساس راهنما، برداشت ما این است: درخواست اول prompt را از ابتدا محاسبه کرد و چهار درخواست بعدی prompt را در radix cache پیدا کردند و از مسیر prefill متفاوتی استفاده کردند. 238 نویسه‌ای که دو متن در آن مشترک‌اند، توکن‌های پیش از اولین تغییر بیت هستند. probe مربوط به L4 نقش batch را هم نشان می‌دهد. الگو در سرور پیش‌فرض این بود: A, B, B, B, B, C, B, B, B, B؛ درخواست اول به‌تنهایی با چهار درخواست بعدی فرق داشت و یکی از درخواست‌های batchشده به متن سومی رسید. batch یک بار دیگر تقسیم tileها را تغییر داد.

فهرست سوم نشان می‌دهد flag هنگام شروع کار روی GB10 چه کرد. backend مربوط به sampling به sampler مربوط به PyTorch تغییر کرد. چون backendای برای attention تعیین نشده بود، سرور به FlashInfer برگشت و شش backendای را فهرست کرد که این حالت می‌پذیرد. radix cache هم خاموش شد، چون در این نسخه cache با FlashInfer در حالت قطعی سازگار نیست. روی L4، همان flag به `fa3` برگشت و radix cache را روشن نگه داشت. خلاصهٔ چهارم نتیجهٔ GB10 را نشان می‌دهد: یک متن متمایز به‌تنهایی، یکی در batch و هر پنج متن batchشده مطابق با حالت تکی. هزینهٔ این کار روی GB10، 18 درصد کاهش throughput در concurrency برابر با 8 بود؛ از 78.92 به 64.83 tokens per second. median زمان هر توکن هم از 97.30 به 117.43 ms افزایش یافت و workload برای هر پیشوند تکراری دوباره هزینه داد.

فهرست پنجم علت‌ها را برای یک کاربر از هم جدا می‌کند. تکرار پس از خالی‌کردن cache، 0 خروجی از 32 خروجی را تغییر داد؛ تکرار با cache خاموش هم در هر دو موتور همین نتیجه را داشت. اجرای همان promptها با cache گرم، در یک موتور 21 خروجی از 32 خروجی و در موتور دیگر 11 خروجی از 32 خروجی را تغییر داد. با ارسال هم‌زمان 64 درخواست، دو اجرا با cache خاموش همچنان در 27 خروجی از 64 خروجی و 50 خروجی از 64 خروجی تفاوت داشتند؛ پس batch به‌تنهایی بیشتر خروجی‌ها را تغییر داد و در آن بار کاری نمی‌شد اثر cache را جدا کرد. فهرست dtype علت سوم است: در مدل کوچک، BF16 در مقایسه با FP16 به‌ترتیب 51 خروجی از 64 خروجی و 48 خروجی از 64 خروجی را تغییر داد؛ اما تکرار با همان dtype هیچ خروجی‌ای را تغییر نداد. فهرست آخر هزینهٔ راه‌حل موتور دیگر را نشان می‌دهد. با قفل‌بودن فرکانس، حالت batch-invariant در مدل کوچک و با یک کاربر، زمان هر توکن را 2.4 برابر طولانی‌تر کرد؛ در مدل 8B و با 8 کاربر، این افزایش 1.4 برابر بود و خروجی به‌ترتیب 58 و 27 درصد کمتر شد. probe آن موتور با فعال‌بودن این حالت، متن یکسانی را در اجرای تکی و batch سی‌ودوتایی داد؛ با خاموش‌بودن آن، متن‌ها متفاوت بودند.

## Resolution

وزن‌ها و tokenizer سالم بودند. تکرار پس از خالی‌کردن cache برای هر prompt متنی یکسان داد. سه علت امتیازها را تغییر دادند: prefix cache که برای prompt گرم از مسیر prefill متفاوتی استفاده کرد، batchای که هر درخواست در آن قرار گرفت و dtypeای که تیم بین دو endpoint ثابت نگه نداشته بود.

وقتی ارزیابی باید دقیقاً تکرار شود، بین دو اجرا کش را خالی کنید یا سرور را از نو راه‌اندازی کنید، dtype، نسخهٔ موتور و سخت‌افزار را یکسان نگه دارید و هر بار فقط یک درخواست بفرستید. این کار بدون هیچ فلگی، تکرار دقیق را ممکن می‌کند. زیر بار، حالت deterministic یا حالت batch-invariant را فعال کنید و هزینه‌اش را بپذیرید: روی GB10 و با concurrency برابر 8، افت 18 درصدی throughput؛ و روی موتور دیگر، 1.4 تا 2.4 برابر شدن زمان هر توکن. برای هر درخواستی که sampling انجام می‌دهد، یک seed بگذارید. خروجی‌ها را توکن‌به‌توکن مقایسه کنید، نه فقط بر اساس امتیاز، و پیش از اتکا به آن، تست determinism موتور را روی مدل، backend و چیدمان parallel خود اجرا کنید. این حالت را برای ترافیک production خاموش بگذارید؛ آنجا کش و kernelهای سریع‌تر از یکسان‌بودن بیت‌به‌بیت ارزش بیشتری دارند.

## Wrong turns

- "وزن‌ها یا tokenizer خراب هستند." پس از خالی‌کردن کش، در هر دو موتور تکرار اجرا هیچ‌یک از 32 خروجی را تغییر نداد؛ بنابراین همهٔ متن‌ها با هم مطابقت داشتند. وزن‌های خراب با خالی‌کردن کش درست نمی‌شوند.
- "یک seed تعیین کنید تا مشکل برطرف شود." در greedy decoding چیزی sample نمی‌شود و موتور از قبل seed را ثابت کرده است. ترتیب جمع‌ها تغییر کرده و seed روی آن اثری ندارد.
- "فلگ deterministic را در production روشن کنید." با concurrency برابر 8، این کار 18 درصد از throughput کم کرد و radix cache را در backend پیش‌فرض خاموش کرد. این هزینه را برای evaluationها و rolloutها بپذیرید، نه برای کاربران.
- "امتیازها حداکثر یک امتیاز اختلاف دارند، پس اجراها با هم سازگارند." دو اجرا ممکن است با خروجی‌های متفاوت به امتیاز یکسانی برسند و اجرای بعدی امتیاز دیگری بگیرد. توکن‌ها را مقایسه کنید.
- "طبق تعریف، Temperature 0 قطعی است." بزرگ‌ترین logit را انتخاب می‌کند، اما logits با وضعیت کش، batch و dtype تغییر کردند. در GB10، یک prompt بدون هیچ تغییری در درخواست، دو متن متفاوت تولید کرد.

## Generalize

قطعی‌بودن ویژگی کل فرایند اجراست، نه قاعدهٔ sampling. هر تغییری در batch، وضعیت کش، نوع داده، kernel یا سخت‌افزار می‌تواند یک بیت در logit و یک پاراگراف در متن جابه‌جا کند. مشخص کنید کدام‌یک را ثابت نگه می‌دارید، هزینهٔ این کار را اندازه بگیرید و تنظیم کش و توکن‌های cacheشده را کنار نتیجهٔ هر ارزیابی ثبت کنید.

## Taught in

راهنمای SGLang پروب را اجرا می‌کند و سوییچ‌ها را در [صفحهٔ inference قطعی](/manual-sglang-101/deterministic-inference-and-logprobs) فهرست می‌کند و روش خالی‌کردن کش را در [صفحهٔ benchmark آن](/manual-sglang-101/sglang-benchmark-serving) توضیح می‌دهد؛ راهنمای vLLM هم سه علت را برمی‌شمرد و هزینهٔ راه‌حل خودش را در [صفحهٔ بازتولیدپذیری](/manual-vllm-101/get-reproducible-outputs) مشخص می‌کند.
