---
id: gqa-mla-cache-tradeoff
title: Pick the attention variant for a 70B decoder
card: transformers
kind: tradeoff
level: 2
roles: [inference-engineer, applied-ai-engineer]
rounds: [ml-depth, system-design]
tags: [grouped-query-attention, multi-query-attention, latent-attention, kv-cache]
minutes: 10
lessons: [phases/07-transformers-deep-dive/03-multi-head-attention, phases/07-transformers-deep-dive/12-kv-cache-flash-attention]
manuals: []
practice: [grouped-query-attention]
cheatsheet: [attention-variants]
related: [transformers/heads-are-nearly-free, inference-serving/kv-pool-users-fit]
updated: 2026-11-03
---

برای یک decoder جدید در ردهٔ 70B، باید گونهٔ attention را انتخاب کنید: multi-head کامل، multi-query، grouped-query یا MLA با latent فشردهٔ آن. هرکدام در هر توکن چه تغییری در حافظهٔ موردنیاز هنگام decoding ایجاد می‌کنند و در عوض از چه چیزی می‌گذرید؟

## Short answer

هر چهار روش تعداد query headها را یکسان نگه می‌دارند؛ تفاوتشان در تعداد headهای کلید و مقدار است، و هنگام decoding فقط کلیدها و مقدارها ذخیره می‌شوند. در multi-query، یک head کلید-مقدار میان همهٔ query headها مشترک است؛ کوچک‌ترین cache را دارد اما مقداری افت کیفیت به‌همراه می‌آورد. در grouped-query، یک گروه از headهای کلید-مقدار به کار می‌رود؛ cache را به‌اندازهٔ `n_heads / n_kv_heads` کاهش می‌دهد و کیفیت را تقریباً کامل حفظ می‌کند، برای همین گزینهٔ پیش‌فرض است. در latent attention، کلیدها و مقدارها به یک بردار کم‌رتبه فشرده و هنگام attention بازسازی می‌شوند؛ در نتیجه حافظهٔ بیشتری صرفه‌جویی می‌شود، اما FLOPهای اضافه‌ای لازم است.

## Full answer

### سیر تکامل

| گونه | تعداد query headها | تعداد headهای کلید-مقدار | هزینهٔ cache |
|---|---|---|---|
| Multi-head | N | N | کامل |
| Multi-query | N | 1 | کمترین، همراه با افت کیفیت |
| Grouped-query | N | G، برای مثال N / 8 | کاهش به‌اندازهٔ N / G |
| Multi-head latent | N | فشرده‌شده به یک latent کم‌رتبه | باز هم کوچک‌تر، اما با محاسبات بیشتر |

### محتوای cache

بایت‌های ذخیره‌شده برای هر لایه و هر توکن برابر است با `2 * n_kv_heads * d_head * dtype_size`؛ عدد 2 تعداد کلید و مقدار را می‌شمارد. دیگر به query توکن‌های قبلی نیاز نیست، پس ذخیره نمی‌شود. یک مدل در ردهٔ 70B با 80 لایه، اندازهٔ head برابر 128 و 8 head کلید-مقدار با نوع دادهٔ 16-bit، به‌ازای هر توکن در هر لایه 4096 بایت نگه می‌دارد؛ برای context برابر 32K حدود 10 GiB و در 128K حدود 40 GiB. همین مدل با 64 head کلید-مقدار، 8 برابر بیشتر، یعنی حدود 80 GiB در 32K، نیاز دارد. این مقدار به‌تنهایی تمام حافظهٔ یک شتاب‌دهندهٔ بزرگ را برای یک درخواست اشغال می‌کند.

### بُعد کیفیت

در grouped-query، query headها حفظ می‌شوند؛ بنابراین هر head همچنان پرسش خودش را مطرح می‌کند و فقط پاسخ‌هایی را که می‌تواند از آن‌ها استفاده کند، به‌اشتراک می‌گذارد. پژوهش منتشرشده نشان می‌دهد که checkpointهای multi-head آموزش‌دیده را می‌توان با fine-tuning به grouped-query تبدیل کرد و تقریباً کیفیت کامل را حفظ کرد. در multi-query، یک مجموعه پاسخ میان همهٔ headها به‌اشتراک گذاشته می‌شود و افت کیفیت بیشتر است. latent attention حافظه را با محاسبات بیشتر مبادله می‌کند: در هر گام باید latent دوباره به کلیدها و مقدارها نگاشت شود.

### Grouped-query در کد

فقط projectionهای کلید و مقدار تغییر می‌کنند. آن‌ها `n_kv_heads` head تولید می‌کنند و هرکدام تکرار می‌شود تا با query headها هم‌اندازه شود:

```python
def gqa_project(X, W, n_kv_heads, n_heads):
    kv = split_heads(X @ W, n_kv_heads)
    repeat = n_heads // n_kv_heads
    return np.repeat(kv, repeat, axis=0)
```

هنگام inference، فقط نسخه‌های `n_kv_heads` در cache هستند، نه نسخه‌های تکرارشده.

### انتخاب

برای serving با contextهای بلند در یک decoder ردهٔ 70B، grouped-query با یک گروه کوچک گزینهٔ پیش‌فرض و کم‌ریسک است. اگر حافظه محدودیت اصلی باشد و هزینهٔ محاسباتی و مهندسی را بپذیرید، latent attention را انتخاب کنید.

## Follow-ups

- **Level 2:** کدام عددها بایت‌های ذخیره‌شده به‌ازای هر توکن را تعیین می‌کنند؟ Expected: تعداد لایه‌ها، headهای کلید-مقدار، اندازهٔ head و تعداد بایت به‌ازای هر مقدار؛ همه را در 2 ضرب کنید تا هم کلید و هم مقدار حساب شود. تعداد پارامترها در این محاسبه نقشی ندارد.
- **Level 3:** چرا latent attention در هر گام محاسبات بیشتری می‌خواهد؟ Expected: چون latent ذخیره‌شده باید پیش از محاسبهٔ امتیازها، در هر گام decoding دوباره به کلیدها و مقدارهای کامل نگاشت شود.
- **Level 3:** آیا می‌توان checkpoint موجودِ multi-head را به grouped-query تبدیل کرد؟ Expected: بله؛ مقالهٔ grouped-query checkpointهای آموزش‌دیده را تبدیل و fine-tune می‌کند. پیش از انتشار، کیفیت را روی ارزیابی‌های خودتان بسنجید.
- **Level 4:** محصول در batch size برابر یک و روی کارت 40 GB، contextهای 128K می‌خواهد. کدام گونه را انتخاب می‌کنید و چه چیز دیگری لازم است؟ Expected: در 128K، grouped-query به‌تنهایی هم کارت را پُر می‌کند؛ پس باید از latent attention یا نوع دادهٔ کوچک‌تری برای کلید-مقدار استفاده کنید. وزن‌ها هم جداگانه به حافظه نیاز دارند.

## Wrong answers

- "Grouped-query محاسبات attention را کم می‌کند." امتیازها همچنان برای هر query head محاسبه می‌شوند؛ صرفه‌جویی در کلیدها و مقدارهای ذخیره‌شده است.
- "Multi-query رایگان است." یک مجموعه پاسخ را میان همهٔ headها به‌اشتراک می‌گذارد و درس از افت کیفیت آن می‌گوید.
- "اندازهٔ cache متناسب با تعداد پارامترهاست." اندازهٔ cache به تعداد headهای کلید-مقدار، لایه‌ها، اندازهٔ head و نوع داده بستگی دارد.

## Taught in

درس [multi-head attention](/learn/transformers-deep-dive/multi-head-attention) گونه‌ها و کد grouped-query را ارائه می‌کند و درس [KV cache](/learn/transformers-deep-dive/kv-cache-flash-attention) محاسبات حافظه را انجام می‌دهد.
