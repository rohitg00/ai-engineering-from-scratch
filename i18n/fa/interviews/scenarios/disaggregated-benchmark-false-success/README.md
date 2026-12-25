---
id: disaggregated-benchmark-false-success
title: A split benchmark that counted failures as wins
card: scenarios
kind: incident
level: 3
roles: [inference-engineer, ai-evaluation-reliability-engineer]
rounds: [debugging, design-review]
tags: [disaggregation, benchmark, kv-transfer, retokenized, false-success, router]
minutes: 20
lessons: [phases/17-infrastructure-and-production/22-load-testing-llm-apis]
manuals: [sglang-101#s-prefill-decode-disaggregation, sglang-101#s-sglang-benchmark-serving, sglang-101#s-sgl-model-gateway, vllm-101#s-split-prefill-and-decode]
practice: []
cheatsheet: [async-disaggregated-inference, inference-load-testing]
related: [scenarios/prefix-cache-inflated-benchmark]
updated: 2026-12-05
system:
  version: SGLang 0.5.22 with the mooncake_tcp transfer backend
  model: Qwen/Qwen3-8B
  hardware: two L4s in one node, the second shared with another team
source:
  - manuals/sglang-101/capture/gpu/incidents/l4-pd-mooncake-tcp-queue.txt
  - manuals/sglang-101/capture/gpu/incidents/l4-pd-summary-lines.txt
  - manuals/sglang-101/capture/gpu/out-l4/bench-pd-swap.txt
  - manuals/sglang-101/sections/6-3-prefill-decode-disaggregation.md
---

## Situation

تیمی می‌خواهد جلوی مکث پرامپت‌های طولانی و متوقف‌شدن streamهای کاربران دیگر را بگیرد؛ برای همین `Qwen/Qwen3-8B` را بین یک سرور prefill روی L4 اول و یک سرور decode روی L4 دوم تقسیم می‌کند و آن‌ها را پشت router می‌گذارد. این دو کارت RDMA ندارند، پس KV cache از طریق TCP جابه‌جا می‌شود. کارت دوم، podهای تیم دیگری را هم اجرا می‌کند.

آن‌ها sweep با نرخ ثابت را از طریق router اجرا می‌کنند. با نرخ ثابت 8 درخواست در ثانیه، خلاصه 240 درخواست موفق از 240 و توان عملیاتی خروجی 751.85 توکن در ثانیه را نشان می‌دهد؛ بیشتر از 728.61 بهترین سرور تک‌تایی آن‌ها در همان نرخ. اسلاید آماده است. بازبین یک‌بار دیگر خلاصه را می‌خواند و روی یک خط مکث می‌کند: میانگین زمان تا اولین توکن 0.00 ms است.

## Evidence

- [بک‌اند انتقال و دو استخر KV هنگام راه‌اندازی](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/disaggregated-benchmark-false-success/evidence/two-pools.txt)
- [سرور decode منتظر می‌ماند، صف انتقال پر می‌شود و نشست از کار می‌افتد](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/disaggregated-benchmark-false-success/evidence/queue-fills.txt)
- [تعداد انتقال‌های ناموفق و خلاصهٔ بنچمارک در 8 درخواست در ثانیه](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/disaggregated-benchmark-false-success/evidence/the-summary-that-lied.txt)
- [خطوط خلاصهٔ sweep با prefill روی کارت کامل و decode روی کارت مشترک](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/disaggregated-benchmark-false-success/evidence/sweep-summary-lines.txt)
- [همان sweep با جابه‌جایی نقش‌ها](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/disaggregated-benchmark-false-success/evidence/the-swap.txt)

## Questions

1. دو خط مربوط به استخرها را بخوانید. چه عدم‌تقارنی را توصیف می‌کنند و این وضعیت چه اثری بر درخواستی دارد که روی یک کارت prefill و روی کارت دیگر decode می‌شود؟
2. خط decode، 2 درخواست در حال اجرا و 19 درخواست ازپیش‌اختصاص‌یافته را نشان می‌دهد. سرور decode منتظر چیست و در مدتی که انتظار می‌کشد، سمت prefill چه چیزی انباشته می‌شود؟
3. بعد از خراب‌شدن نشست، همهٔ درخواست‌های بعدی همچنان موفق شمرده شدند. router چطور می‌تواند با وجود نداشتن متن، پاسخ 200 برگرداند و کدام دو عدد در خلاصه این مسئله را آشکار می‌کنند؟
4. تقسیم جابه‌جاشده تا 8 کاربر جواب داد و از 16 کاربر به بعد متن از دست رفت. این موضوع دربارهٔ سمتِ آسیب‌پذیر در برابر استخر کوچک چه می‌گوید؟
5. قاعده‌ای را بنویسید که کیت بنچمارک پیش از چاپ عدد توان عملیاتی اعمال می‌کند.
6. تقسیم prefill-decode چه زمانی ارزش حالت‌های خرابی تازه‌اش را دارد و پیش از حفظ آن، چه اندازه‌گیری‌ای باید انجام شده باشد؟

## Walkthrough

از استخرها شروع کنید. سرور prefill یک KV cache با ظرفیت 24,094 توکن تخصیص داد و سرور decode روی کارت مشترک، 2,925 توکن تخصیص داد. درخواست روی استخر بزرگ prefill می‌شود و بعد باید جایی در استخر کوچک پیدا کند. استخر decode هم‌زمان به‌اندازهٔ حدود چهار درخواست از اندازهٔ ما جا دارد؛ بنابراین تقریباً هر درخواستی که سمت prefill تمام می‌کند، باید منتظر حافظهٔ decode بماند.

فهرست دوم انتظار را نشان می‌دهد. سرور decode دو درخواست را اجرا کرد و 19 درخواست دیگر که ازپیش تخصیص یافته بودند، منتظر حافظه ماندند. prefill همچنان برای آن‌ها KV cache تولید می‌کرد و مسیر انتقال TCP به decode پر شد: لاگ، 4,096 ردشدن به‌دلیل پرشدن صف را ثبت می‌کند. حدود سه دقیقه از شروع sweep گذشته بود که نشست انتقال از کار افتاد. همهٔ انتقال‌های بعدی هم از هر دو سمت شکست خوردند: prefill نتوانست قطعهٔ KV خودش را بفرستد و decode نتوانست cache را از نمونهٔ prefillی بگیرد که آن را ازکارافتاده تصور می‌کرد. نشست دیگر برقرار نشد.

فهرست سوم بخش خطرناک ماجراست. لاگ prefill، 2,902 انتقال ناموفق دارد، اما بنچمارک همچنان همهٔ 240 درخواست را در آن نرخ موفق می‌شمارد و 30,720 توکن تولیدشده گزارش می‌کند. دو عدد ماجرا را لو می‌دهند. تعداد توکن‌های retokenized برابر 0 است؛ یعنی متنی به کلاینت برنگشته تا بشمارد. میانگین TTFT برابر 0.00 ms است، چون هیچ توکن اولی نرسیده است. router برای درخواستی که decode آن اصلاً اجرا نشده، پاسخ 200 برگرداند و کلاینت طول خروجی درخواستی را به‌عنوان خروجی تولیدشده شمرد. به همین دلیل، سروری که هیچ متنی ننوشته بود توان عملیاتی 751.85 نشان داد.

خطوط خلاصهٔ sweep نشان می‌دهند که تقسیم در هر بارِ آزمایش زیر بار، زود شکست خورد. در 2 کاربر، از 2,048 توکن تولیدشده فقط 512 توکن به‌صورت متن برگشت؛ در 4 کاربر هیچ‌کدام برنگشت، بااین‌حال توان عملیاتی چاپ‌شده به 2,516.97 رسید. در sweep با نرخ ثابت، از 0.5 درخواست در ثانیه به بعد بیشتر متن از دست رفت. تقسیم جابه‌جاشده، با decode روی کارت کامل و prefill روی کارت مشترک، از 1 تا 8 کاربر کار کرد و همهٔ توکن‌ها retokenized شدند. در 16 کاربر، از 8,192 توکن فقط 2,048 توکن به‌صورت متن برگشت و در 32 کاربر هیچ‌کدام برنگشت؛ اما توان عملیاتی چاپ‌شده همچنان 333.41 بود. پس استخر کوچک، تقسیم را در هر سمتی که قرار بگیرد مختل می‌کند؛ فقط وقتی سمت prefill باشد، دیرتر به مشکل می‌خوریم.

## Resolution

هیچ نتیجهٔ اندازه‌گیری‌شده‌ای برای این تقسیم زیر بار روی این جفت کارت‌ها وجود ندارد و تیم نباید ادعایی دربارهٔ عملکردش مطرح کند. نشست انتقال بین دو سرور با استخرهای نامتقارن از کار افتاد و بازیابی نشد؛ بعد از آن router پاسخ‌های خالی را موفق شمرد. این شواهد با SGLang 0.5.22 و `sgl-model-gateway` آن ثبت شده‌اند. در SGLang 1.0، آن gateway با `sgl-router` جایگزین شد و هنوز کسی این تقسیم را از router جدید اجرا نکرده است. فرض نکنید که همان موفقیت کاذب را گزارش می‌کند یا این مشکل را رفع می‌کند.

سه راهکار در پیش است. اول، کیت بنچمارک هر اجرایی را که زمان تا اولین توکن برای همهٔ درخواست‌هایش 0 باشد رد می‌کند و در هر خلاصه، `Total generated tokens (retokenized)` را کنار تعداد توکن‌های تولیدشده گزارش می‌دهد. دوم، تقسیم به دو استخر با اندازهٔ متناسب با ترافیک نیاز دارد؛ چیزی که کارت مشترک فراهم نمی‌کرد، و متریک‌های `sglang:num_transfer_failed_reqs_total` و `sglang:num_bootstrap_failed_reqs_total` باید در طول اجرا ثابت بمانند. سوم، تیم به یک سرور برمی‌گردد، هنگام رسیدن پرامپت‌های طولانی تأخیر بین توکن‌ها را اندازه می‌گیرد و فقط وقتی تقسیم می‌کند که آن اندازه‌گیری نشان دهد کپی‌های data-parallel پشت router نمی‌توانند تداخل prefill را برطرف کنند.

## Wrong turns

- "این تقسیم 751.85 توکن در ثانیه داد؛ بیشتر از سرور تک‌تایی." تعداد توکن‌های retokenized برابر 0 بود. توان عملیاتی توکن‌هایی را شمرد که کلاینت درخواست کرده بود، نه توکن‌هایی را که واقعاً دریافت شده بودند.
- "240 درخواست موفق از 240 یعنی router و هر دو سرور سالم‌اند." router برای درخواست‌هایی که انتقالشان شکست خورده بود، پاسخ 200 برگرداند. فقط تعداد توکن‌های retokenized و زمان تا اولین توکن نشان می‌دهند که متن خالی بوده است.
- "اندازهٔ صف انتقال را افزایش بده تا lane درخواست را رد نکند." lane پر شد، چون decode در یک pool با ظرفیت 2,925 توکن فقط می‌توانست دو درخواست را نگه دارد. صف بزرگ‌تر فقط همین خطا را دیرتر می‌کند.
- "کل کارت را به decode بده؛ آن‌وقت تقسیم‌بندی جواب می‌دهد." تقسیم‌بندی جابه‌جاشده برای 16 کاربر متن را از دست داد و در 32 کاربر همه‌چیز را. pool کوچک در هر دو حالت تقسیم‌بندی را می‌شکند، فقط در بار متفاوتی.
- "بعداً یک بررسی پنجم اضافه کن؛ اسلاید باید آماده باشد." عدد throughput از اجرایی که هیچ متنی تولید نکرده دیر نشده؛ اشتباه است. قانون پذیرش باید پیش از اولین اسلاید در کیت باشد.

## Generalize

یک pipeline متشکل از دو سرویس می‌تواند در مرز کار موفقیت گزارش کند، درحالی‌که کار اصلاً انجام نشده است؛ چون مؤلفه‌ای که به کلاینت پاسخ می‌دهد همان مؤلفه‌ای نیست که شکست خورده. خلاصهٔ هر benchmark باید بررسی کند که خروجی واقعاً وجود دارد، نه اینکه فقط درخواست پاسخ گرفته باشد؛ و هر معماری split پیش از آنکه عددش معنایی داشته باشد، به یک baseline تک‌سروری و شمارندهٔ خطای انتقال نیاز دارد.

## Taught in

راهنمای SGLang هر دو نوع split را در [صفحهٔ جداسازی](/manual-sglang-101/prefill-decode-disaggregation) ثبت می‌کند، کلاینت benchmark را در [صفحهٔ benchmark](/manual-sglang-101/sglang-benchmark-serving) و router را در [صفحهٔ router](/manual-sglang-101/sgl-model-gateway) توضیح می‌دهد؛ راهنمای vLLM هم همین split را در [صفحهٔ prefill و decode](/manual-vllm-101/split-prefill-and-decode) پوشش می‌دهد و [درس تست بار](/learn/infrastructure-and-production/load-testing-llm-apis) توضیح می‌دهد چرا ممکن است کلاینت گزارش نادرست بدهد.
