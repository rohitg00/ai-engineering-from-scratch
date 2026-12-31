---
id: trainer-rejects-the-attention-backend
title: The trainer rejects the attention name
card: scenarios
kind: incident
level: 1
roles: [inference-engineer, ai-evaluation-reliability-engineer]
rounds: [screen, debugging]
tags: [rl, attention-backend, trainer, true-on-policy, miles]
minutes: 15
lessons: []
manuals: [miles-101#s-troubleshoot-by-symptom, miles-101#s-know-the-true-on-policy-limits, sglang-101#s-sglang-as-an-rl-rollout-engine]
practice: []
cheatsheet: []
related: [scenarios/dead-engine-and-watchdog]
updated: 2026-11-03
system:
  version: Miles main 08752a12 with its own SGLang 0.5.22 build
  model: Qwen/Qwen3-0.6B
  hardware: one GB10 with 128 GB of unified memory
source:
  - manuals/sglang-101/capture/gpu/out-miles/true-on-policy-error.log
  - manuals/miles-101/sections/7-1-troubleshoot-by-symptom.md
  - manuals/miles-101/sections/4-6-know-the-true-on-policy-limits.md
  - manuals/sglang-101/sections/7-2-sglang-as-an-rl-rollout-engine.md
---

## Situation

مهندسی می‌خواهد فاصلهٔ log probability را بین rollout engine و trainer کم کند. engine از backend توجه Triton استفاده می‌کند، برای همین او پیاده‌سازی attention مربوط به trainer را هم روی `triton` می‌گذارد؛ نام را از یک مثال کپی کرده است. فکرش این است که اگر هر دو طرف نام یک kernel را داشته باشند، اعداد بیشتری با هم سازگار می‌شوند.

اجرا حدود یک دقیقه پس از اولین خط launcher تمام می‌شود. trainer یک `ValueError` چاپ می‌کند و خطی از لایهٔ fault-tolerance می‌گوید init مربوط به trainer ناموفق بوده است. او می‌پرسد آیا image خراب است و باید tag دیگری را دریافت کند یا نه.

## Evidence

- [خط launcher، خطای trainer و init ناموفق](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/trainer-rejects-the-attention-backend/evidence/the-error.txt)
- [مدخل عیب‌یابی مربوط به این خطا](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/trainer-rejects-the-attention-backend/evidence/manual-entry.txt)
- [این مقدار flag از کجا آمده و تنها جفتی که هر دو طرف می‌پذیرند چیست](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/trainer-rejects-the-attention-backend/evidence/why-the-value-was-wrong.txt)
- [قرارداد واقعی on-policy: مدل‌ها، kernel و دو بررسی](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/trainer-rejects-the-attention-backend/evidence/the-contract.txt)

## Questions

1. کدام پردازه خطا را ایجاد کرد و خطا چه فهرستی را چاپ می‌کند؟
2. این شکست چه تفاوتی با ازکارافتادن rollout engine هنگام شروع دارد؟
3. چرا نامی که engine می‌پذیرد برای trainer نام معتبری نیست؟
4. آیا جفت تنظیمی‌ای وجود دارد که در این دستگاه یک kernel یکسان را برای هر دو طرف فراهم کند؟
5. چه چیزی را تغییر می‌دهید و کدام خط در لاگ بعدی نشان می‌دهد اجرا سالم است؟

## Walkthrough

1. **خطا را بخوانید.** trainer خطای `ValueError: Specified attn_implementation="triton" is not supported` را ایجاد کرد و نام‌هایی را که می‌پذیرد چاپ کرد: `eager`، `flash_attention_2`، `flash_attention_3`، `flash_attention_4`، `sdpa`، `flex_attention` و شکل‌های paged آن‌ها. خط بعدی از کنترلر trainer می‌گوید `phase=fail` برای `fn=init` پس از 0.7 s. trainer اصلاً بالا نیامد؛ job هم این را گزارش کرد و متوقف شد. خط launcher و خط خطا یک دقیقه با هم فاصله دارند. در مقابل، rollout engine ازکارافتاده باعث می‌شود job یک ساعت در حال اجرا بماند و خطاهای HTTP 503 بدهد.
2. **مدخل راهنما را تطبیق دهید.** صفحهٔ عیب‌یابی این نشانه را ذکر می‌کند: نام attention در trainer که کتابخانهٔ transformers نصب‌شده آن را نمی‌پذیرد، مثل `triton`. بررسی از نوع `ValueError` است که پیاده‌سازی‌های پذیرفته‌شده را فهرست می‌کند و راه‌حل انتخاب یکی از همان فهرست است. در اجراهای راهنما، تنظیم trainer روی مقدار پیش‌فرض باقی مانده بود.
3. **ببینید نام از کجا آمده است.** engine و trainer فهرست‌های متفاوتی دارند. در FSDP actor، پل ارتباطی با attention مبتنی بر Triton مربوط به engine فقط وقتی فعال می‌شود که build وجود AMD GPU را گزارش کند. روی GPU انویدیا، مقدار مستقیماً به کتابخانهٔ transformers می‌رسد؛ کتابخانه‌ای که attentionی به نام `triton` ندارد. مثالی که مهندس کپی کرده بود برای نوع دیگری از GPU بود.
4. **قرارداد را بخوانید.** در Miles یک جفت تنظیم وجود دارد که هر دو طرف را با یک kernel اجرا می‌کند: engine با backend `fa3` خود و trainer با `flash_attention_3`، برای مدل‌های dense در قرارداد Qwen3. این kernel GPUهایی با compute capability از 8.0 تا 9.0 را می‌پذیرد. GB10 بیرون از این بازه است؛ پس روی این دستگاه هیچ تنظیمی نمی‌تواند برای هر دو طرف یک kernel واحد قرار دهد. توصیهٔ راهنما بیرون از این قرارداد، زیرنظرگرفتن فاصله و پایین‌آوردن سهم sampler آن است.

## Resolution

flag مربوط به attention را در سمت trainer حذف کنید یا آن را روی نامی از فهرست خود خطا بگذارید. engine را روی backend خودش نگه دارید. دو فهرست متفاوت‌اند و تنها جفت تنظیمی که هر دو طرف را bit-exact می‌کند به GPU مبتنی بر Hopper نیاز دارد؛ این دستگاه چنین GPUای ندارد. اجرای سالم ظرف چند دقیقه خط `rollout 0` را نشان می‌دهد و فاصلهٔ step-0 هم در محدودهٔ اجراهای سالم این دستگاه برای این مدل است: 0.0136 تا 0.0164، بدون top-p یا top-k.

## Wrong turns

- "image خراب است؛ tag دیگری بگیرید." این خطا، بررسی مقدار در کتابخانهٔ trainer در برابر فهرست نام‌های خودش است. اجراهای راهنما از همین image با نام پیش‌فرض استفاده کردند و کامل شدند.
- "به engine همان نامی را بدهید که trainer دارد تا نام‌ها با هم جور شوند." موتور `triton` را می‌پذیرد، اما trainer نه. یکسان‌بودن نام‌ها به معنی یکسان‌بودن kernelها نیست و trainer همچنان از شروع کار خودداری می‌کند.
- "از جفت قراردادی استفاده کنید: FlashAttention 3 در هر دو طرف." backend مربوط به FA3 در موتور هنگام شروع، GB10 را به‌دلیل بازهٔ compute capability آن نمی‌پذیرد و بعد job یک ساعت با موتوری ازکارافتاده اجرا می‌شود.

## Generalize

دو مؤلفه که یک واژهٔ یکسان را می‌خوانند، لزوماً چیز یکسانی نمی‌خوانند. هرکدام یک تنظیم را با فهرست خودش می‌سنجد و خطایی که فهرست را چاپ می‌کند، سریع‌ترین راه‌حلی است که گیرتان می‌آید. فهرست را بخوانید، گزینه‌ای از آن انتخاب کنید و انتظار نداشته باشید نام مشترک، محاسبات عددی یکسانی به شما بدهد. توافق دقیق در سطح بیت میان یک سرور و یک trainer، قراردادی مبتنی بر فهرست مدل‌ها و بازهٔ سخت‌افزاری است، نه یک flag.

## Taught in

راهنمای Miles این خطا را در [جدول نشانه‌ها](/manual-miles-101/troubleshoot-by-symptom) و قراردادی را که هر دو طرف باید رعایت کنند در [صفحهٔ محدودیت‌های واقعی on-policy](/manual-miles-101/know-the-true-on-policy-limits) فهرست می‌کند؛ راهنمای SGLang نیز همان اجرا و منشأ مقدار flag را در [صفحهٔ موتور RL rollout](/manual-sglang-101/sglang-as-an-rl-rollout-engine) نشان می‌دهد.
