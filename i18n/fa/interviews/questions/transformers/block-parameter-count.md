---
id: block-parameter-count
title: Count the parameters of a decoder stack by hand
card: transformers
kind: estimate
level: 3
roles: [inference-engineer, applied-ai-engineer, ai-data-engineer]
rounds: [ml-depth, screen]
tags: [parameter-count, feed-forward, swiglu, embeddings, estimation]
minutes: 10
lessons: [phases/07-transformers-deep-dive/05-full-transformer]
manuals: []
practice: []
cheatsheet: [transformers-attention]
related: [transformers/residual-stream-and-dropout]
updated: 2026-11-03
---

تعداد پارامترهای یک پشتهٔ decoder را با عرض مدل 4096، تعداد 32 لایه و شبکهٔ feed-forward از نوع SwiGLU با ضریب گسترش 2.6 حساب کنید. سپس یک embedding و head خروجیِ بدون اشتراک‌وزن برای واژگانی با اندازهٔ 128K اضافه کنید. مجموع تقریباً چقدر می‌شود و چرا مدل منتشرشده با این اندازه کمی فرق دارد؟

## Short answer

در هر بلوک، attention برای چهار projection به `4 d^2` نیاز دارد و SwiGLU به `3 d (r d)`؛ درمجموع حدود `3 r d^2`. با عرض و ضریب گسترش داده‌شده، این مقدار حدود 67M به‌علاوهٔ 131M، یعنی تقریباً 198M برای هر بلوک است و 32 بلوک حدود 6.3B می‌شود. embedding و head بدون اشتراک‌وزن حدود 1B اضافه می‌کنند؛ پس پشته به حدود 8B می‌رسد. مدل واقعی از grouped-query attention استفاده می‌کند که projectionهای key و value را کوچک‌تر می‌کند، و FFN پهن‌تری با ضریب گسترش 3.5 دارد؛ در نتیجه پارامترها از attention به FFN منتقل می‌شوند، اما مجموع نزدیک به همان مقدار می‌ماند.

## Full answer

### محاسبهٔ هر بلوک

```text
attention:  Q, K, V, O projections, each d x d        -> 4 d^2
FFN:        three matrices of d x (r d)               -> 3 r d^2
norms:      two vectors of length d                   -> negligible
```

با `d = 4096` و `r = 2.6`:

```text
4 * 4096^2        = about 67M
3 * 2.6 * 4096^2  = about 131M
per block         = about 198M
32 blocks         = about 6.3B
```

### Embeddingها

مدلی که وزن‌ها را به‌اشتراک نمی‌گذارد، embedding توکن با شکل `(vocab, d)` و یک head جداگانه با همان اندازه دارد. در ابعاد 128K در 4096، این دو روی‌هم حدود 1B پارامتر اضافه می‌کنند. مدلِ دارای وزن‌های مشترک از همان ماتریس استفاده می‌کند و نیمی از این مقدار را ذخیره می‌کند.

### چرا عدد مدل منتشرشده فرق دارد

دو انتخاب معماری تعداد پارامترها را جابه‌جا می‌کنند، بی‌آنکه مجموع خیلی تغییر کند:

1. **Grouped-query attention.** Projectionهای key و value، `d` را به `n_kv_heads * d_head` نگاشت می‌کنند، نه `d` را به `d`؛ بنابراین attention کمتر از `4 d^2` پارامتر دارد.
2. **FFN پهن‌تر.** مدل منتشرشده از ضریب گسترش حدود 3.5 استفاده می‌کند؛ بنابراین FFN پارامترهای بیشتری از `3 * 2.6 * d^2` محاسبه‌شده در بالا دارد.

مجموع همچنان نزدیک 8B می‌ماند. در هر دو نسخه، FFN حدود دوسوم پارامترهای بلوک را در اختیار دارد.

### این محاسبه به چه دردی می‌خورد

برای تخمین حافظهٔ وزن‌ها در یک نوع دادهٔ مشخص، حد بالای بودجهٔ cache که روی کارت باقی می‌ماند و بررسی معقول‌بودن اعداد وقتی config file یا model card مشکوک به نظر می‌رسد.

## Follow-ups

- **Level 2:** چرا normها ناچیزند؟ Expected: هر norm یک یا دو بردار به طول d است؛ یعنی چند هزار پارامتر در برابر میلیون‌ها پارامتر هر ماتریس.
- **Level 3:** grouped-query attention چطور تعداد پارامترهای هر بلوک را تغییر می‌دهد؟ Expected: Projectionهای K و V به ابعاد `d` در `n_kv_heads * d_head` کوچک می‌شوند؛ بنابراین attention کمتر از `4 d^2` پارامتر دارد.
- **Level 3:** چرا ضریب گسترش 4 با دو ماتریس از نظر تعداد پارامترها برابر ضریب گسترش حدود 2.6 با سه ماتریس است؟ Expected: `2 * 4 d^2 = 8 d^2` و `3 * 2.6 d^2` حدود `8 d^2` می‌شود؛ بلوک امروزی بودجهٔ پارامترها را حفظ کرده و activation را تغییر داده است.
- **Level 4:** تیم وزن‌های embedding و head را به‌اشتراک می‌گذارد. چه چیزی در شمارش عوض می‌شود و چه چیزی را بررسی می‌کنید؟ Expected: حدود نیمی از 1B حذف می‌شود؛ بررسی کنید که logits خروجی همچنان از ترانهادهٔ embedding استفاده می‌کند و کیفیت حفظ می‌شود.

## Wrong answers

- "تعداد پارامترها با طول دنباله افزایش می‌یابد." هیچ وزنی به دنباله وابسته نیست؛ طول دنباله حافظهٔ activation و محاسبات را تغییر می‌دهد، نه تعداد پارامترها را.
- "Embedding در حد خطای گردکردن است." در ابعاد 128K در 4096، حدود 1B پارامتر دارد؛ بیش از یک‌دهم کل مدل.
- "بیشتر پارامترها در attention هستند." FFN حدود دوسوم پارامترهای هر بلوک را دارد.

## Taught in

[درس کامل transformer](/learn/transformers-deep-dive/full-transformer) این محاسبه را انجام می‌دهد و تفاوت عدد منتشرشده را توضیح می‌دهد.
