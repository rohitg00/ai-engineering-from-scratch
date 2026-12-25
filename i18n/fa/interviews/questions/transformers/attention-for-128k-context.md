---
id: attention-for-128k-context
title: Design the attention stack for 128K context on one card
card: transformers
kind: design
level: 4
roles: [inference-engineer, applied-ai-engineer]
rounds: [system-design, ml-depth]
tags: [long-context, grouped-query-attention, rope, flash-attention, kv-cache, design]
minutes: 15
lessons: [phases/07-transformers-deep-dive/03-multi-head-attention, phases/07-transformers-deep-dive/04-positional-encoding, phases/07-transformers-deep-dive/12-kv-cache-flash-attention]
manuals: []
practice: [grouped-query-attention, rope]
cheatsheet: [attention-variants, positional-encoding, inference-optimization]
related: [transformers/gqa-mla-cache-tradeoff, transformers/extend-context-past-training, transformers/flash-attention-is-exact]
updated: 2026-11-03
---

پشتهٔ attention یک decoder جدید در کلاس 70B را طراحی کنید که باید روی یک شتاب‌دهندهٔ 80 GB و با batch size یک، به contextهای 128K توکنی سرویس بدهد. چیدمان headها، طرح موقعیت‌گذاری، kernel و محاسبات حافظه‌ای را که این اجزا را به هم پیوند می‌دهد، پوشش دهید.

## Short answer

از حافظه شروع کنید، چون بقیهٔ طراحی را تعیین می‌کند. با 8 هد key-value، 80 لایه و اندازهٔ head برابر 128 در قالب 16-bit، کلیدها و مقادیر ذخیره‌شده به‌ازای هر توکن و هر لایه 4096 بایت مصرف می‌کنند؛ یعنی پیش از بارگذاری حتی یک وزن، حدود 10 GiB در 32K و 40 GiB در 128K. پس چیدمان headها باید grouped-query یا latent attention باشد، نوع دادهٔ ذخیره‌شده را به FP8 کاهش می‌دهیم تا این تعداد بایت نصف شود، طرح موقعیت‌گذاری چرخش با base scaling است تا مدل بدون جدول موقعیت به 128K برسد و kernel باید tileشده باشد تا امتیازهای N در N هرگز به حافظهٔ اصلی نروند. بعد دوباره حساب کنید: وزن‌های یک مدل در کلاس 70B به‌تنهایی در 16 بیت از ظرفیت کارت 80 GB بیشترند؛ پس وزن‌ها هم باید با قالب 4-bit ذخیره شوند تا cache و activationها هم کنارشان جا بگیرند.

## Full answer

### چیدمان headها

در این مقیاس، attention چندسریِ ساده با 64 هد key-value حدود 8 برابر بیشتر فضا می‌گیرد؛ یعنی حدود 80 GiB در 32K که کل ظرفیت کارت است. grouped-query با 8 هد key-value انتخاب پیش‌فرض برای محیط production است و تقریباً کیفیت کامل را حفظ می‌کند. اگر باز هم حافظه کافی نباشد، latent attention کلیدها و مقادیر را به یک بردار کم‌رتبه فشرده می‌کند و در هر گام برای بازگشایی آن‌ها FLOPs می‌پردازد. در هر دو حالت، query headها 64 تا هستند و اندازهٔ head برابر 128 است.

### جدول حافظه

```text
per token per layer = 2 * n_kv_heads * d_head * bytes
                    = 2 * 8 * 128 * 2 = 4096 bytes (4 KiB)
32K context         = about 10 GiB
128K context        = about 40 GiB
```

بایت‌های هر مقدار را با cache از نوع FP8 نصف کنید تا رقم 128K هم نصف شود. سپس وزن‌ها را اضافه کنید. در 16 بیت، مدل در کلاس 70B به‌ازای هر پارامتر دو بایت نیاز دارد؛ پیش از ذخیرهٔ هرگونه cache، این مقدار از کل ظرفیت کارت 80 GB بیشتر است. در 8 بیت هم وزن‌ها بیشتر ظرفیت کارت را پر می‌کنند. فقط قالب وزن 4-bit برای cache از نوع FP8 در 128K و activationها جا باقی می‌گذارد. نیاز اعلام‌شده batch size یک است؛ هر درخواست هم‌زمانِ اضافه، یک cache دیگر اضافه می‌کند.

### طرح موقعیت‌گذاری

چرخاندن queryها و keyها با baseی که از طریق NTK-aware scaling یا YaRN برای طول هدف مقیاس‌بندی شده باشد. این روش پارامتری اضافه نمی‌کند، فاصلهٔ نسبی را رمزگذاری می‌کند و خانوادهٔ مرجعِ درس با همین روش از 8K به 128K رسید. جدول یادگرفتنی به 128K سطر نیاز دارد و در همان‌جا متوقف می‌شود. attention با linear-bias جایگزینی معتبر هنگام آموزش است که برون‌یابی قدرتمندی دارد؛ اما چرخش یک کنترل ساده‌تر ارائه می‌دهد و با اکوسیستم سازگارتر است.

### هسته

از حدود 2K توکن به بعد، attention محدود به پهنای باند حافظه است؛ بنابراین در 128K نمی‌توان از kernel tileشده صرف‌نظر کرد. پیاده‌سازی tileشدهٔ فعلیِ متناسب با سخت‌افزار را به کار ببرید و اگر generation پشتیبانی می‌کند، از FP8 استفاده کنید. kernel آموزش را هم روی نسخه‌ای نگه دارید که backward pass دارد.

### پیش از تصمیم نهایی چه چیزهایی را بسنجیم

1. Perplexity در طول هدف و نیز در طول کوتاه اولیه، پس از fine-tune برای زمینهٔ بلند.
2. اوج مصرف حافظه در 128K، وقتی وزن‌های quantizeشده، cache و activationها روی کارت‌اند؛ همچنین افت کیفیت ناشی از وزن‌های 4-bit.
3. زمان به‌ازای هر توکن در 128K در مقایسه با 8K، برای اطمینان از رفتار خطی kernel و cache.

## Follow-ups

- **Level 3:** چرا برای برون‌یابی، attention با linear-bias را انتخاب نکنیم؟ Expected: برای یک مدل جدید انتخاب معقولی است؛ اما ابزارهای زمینهٔ بلند و یک base برای مقیاس‌بندی، برای چرخش آماده‌اند و پس از آموزش هیچ‌کدام را نمی‌توان عوض کرد.
- **Level 4:** بعداً محصول به batch size برابر 8 در 128K نیاز پیدا می‌کند. چه چیزی تغییر می‌کند؟ Expected: cache هشت برابر می‌شود؛ پس باید سراغ latent attention، نوع ذخیره‌سازی کوچک‌تر، حداکثر طول کوتاه‌تر یا کارت‌های بیشتر بروید. وزن‌ها تغییر نمی‌کنند.
- **Level 4:** از ابتدا grouped-query بسازیم یا یک checkpoint چندسری را تبدیل کنیم؟ Expected: برای مدل جدید از ابتدا بسازید؛ تبدیل همراه با fine-tune برای checkpointهای موجود است و به بررسی کیفیت نیاز دارد.
- **Level 4:** Flash Attention از کجا دیگر کمکی نمی‌کند؟ Expected: ترافیک N در N را حذف می‌کند، اما اندازهٔ cache را کاهش نمی‌دهد؛ cache همچنان به‌صورت خطی با طول زمینه رشد می‌کند، پس در 128K محاسبات cache تعیین‌کننده می‌شوند.

## Wrong answers

- "برای کیفیت، از attention چندسریِ کامل استفاده کنید؛ حافظه ارزان است." در 128K، خود cache کامل از ظرفیت کارت بیشتر می‌شود.
- "سینوسوئید هر طولی را پوشش می‌دهد؛ پس مسئلهٔ طرح موقعیت‌گذاری حل شده است." فرمول قابل تعمیم است، اما مدل آن فازها را ندیده؛ چرخش همراه با base scaling است که در عمل به 128K رسید.
- "در یک مدل باکیفیت، kernel tileشده را کنار بگذارید، چون خروجی را تغییر می‌دهد." این روش تا جابه‌جایی ترتیب عملیات در 16-bit دقیق است و باعث می‌شود زمینهٔ بلند به‌صرفه باشد.

## Taught in

[درس multi-head attention](/learn/transformers-deep-dive/multi-head-attention) گونه‌های مختلف head را توضیح می‌دهد، [درس positional encoding](/learn/transformers-deep-dive/positional-encoding) ترفندهای مقیاس‌بندی را پوشش می‌دهد و [درس KV cache و Flash Attention](/learn/transformers-deep-dive/kv-cache-flash-attention) محاسبات حافظه را انجام می‌دهد.
