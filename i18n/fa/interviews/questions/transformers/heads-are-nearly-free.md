---
id: heads-are-nearly-free
title: What eight heads cost that one head does not
card: transformers
kind: concept
level: 2
roles: [inference-engineer, applied-ai-engineer]
rounds: [ml-depth, screen]
tags: [multi-head-attention, head-dimension, output-projection, fused-qkv]
minutes: 8
lessons: [phases/07-transformers-deep-dive/03-multi-head-attention, phases/19-capstone-projects/33-multihead-self-attention]
manuals: []
practice: [multi-head-split-merge]
cheatsheet: [transformers-attention, attention-variants]
related: [transformers/why-scale-by-sqrt-dk]
updated: 2026-11-03
---

در یک لایهٔ attention، تعداد headها را از یک به هشت افزایش می‌دهید و عرض مدل را ثابت نگه می‌دارید. چه تغییری در تعداد پارامترها، محاسبات و توانایی بازنمایی لایه رخ می‌دهد؟ و چرا متخصصان اجازه نمی‌دهند عرض headها از حدود 32 کمتر شود؟

## Short answer

پارامترها تغییر نمی‌کنند: چهار projection همچنان `d_model` در `d_model` هستند و headها فقط تقسیم‌بندی دوبارهٔ همان ماتریس‌ها به قطعه‌هایی با عرض `d_model / n_heads` هستند. محاسبات هم تقریباً ثابت می‌ماند، چون attention هر head به شکل یک batched matmul در امتداد محور head اجرا می‌شود. هر head می‌تواند روی رابطه‌ای جداگانه تخصص پیدا کند و projection خروجی جایی است که headها با هم ترکیب می‌شوند. قاعدهٔ سرانگشتی درس می‌گوید عرض هر head را دست‌کم 32 نگه دارید؛ چون head باریک‌تر ابعاد خیلی کمی می‌بیند و بالاتر از 256 هم مزیت تعداد زیادی متخصص کوچک را از دست می‌دهید. در همین حال، خودِ مقیاس‌دهی `sqrt` واریانس امتیاز را در هر عرضی ثابت نگه می‌دارد.

## Full answer

### تقسیم، توجه و ترکیب

```python
def split_heads(X, n_heads):
    n, d = X.shape
    d_head = d // n_heads
    return X.reshape(n, n_heads, d_head).transpose(1, 0, 2)

def combine_heads(H):
    h, n, d_head = H.shape
    return H.transpose(1, 0, 2).reshape(n, h * d_head)
```

X را به Q، K و V نگاشت کنید، هرکدام را به headها تقسیم کنید، attention ضرب داخلی مقیاس‌شده را برای هر head اجرا کنید، headها را دوباره کنار هم بگذارید و در ماتریس خروجی `W_o` ضرب کنید. GPU امتیازهای هر head را به‌شکل یک batched matmul با شکل `(heads, N, d_head)` در `(heads, d_head, N)` پردازش می‌کند. با اضافه‌شدن headها، ورودی‌های batch بیشتر می‌شوند، نه وزن‌ها.

### اهمیت projection خروجی

headها هنگام اجرای خود attention با هم ارتباطی ندارند؛ هرکدام روی زیرفضای متفاوتی کار می‌کنند. `W_o` با شکل `(d_model, d_model)` جایی است که خروجی‌هایشان ترکیب می‌شود. بدون آن، headها فقط می‌توانند در لایه‌های بعدی دوباره ترکیب شوند و ظرفیت این بلوک بی‌دلیل محدود می‌شود.

### آنچه headها یاد می‌گیرند

پژوهش‌های probing از 2019 تا 2024 نقش‌های متفاوتی پیدا کرده‌اند: headهایی که به توکن قبلی توجه می‌کنند، headهای کپی، headهایی که موجودیت‌های نام‌دار را دنبال می‌کنند و headهای القایی. headهای القایی جفت‌هایی هستند که رخداد قبلی توکن فعلی را پیدا می‌کنند و چیزی را که پس از آن آمده کپی می‌کنند؛ این سازوکار زیربنای in-context learning است. یک head مجبور بود همهٔ این نقش‌ها را در یک softmax مخلوط کند.

### انتخاب عرض head

| اندازهٔ مدل | d_model | n_heads | d_head |
|---|---|---|---|
| کوچک (حدود 125M) | 768 | 12 | 64 |
| پایه (حدود 350M) | 1024 | 16 | 64 |
| بزرگ (حدود 1B) | 2048 | 16 | 128 |
| پیشرو (حدود 70B) | 8192 | 64 | 128 |

عرض head تقریباً همیشه 64 یا 128 می‌شود؛ این عرض مشخص می‌کند یک head چه مقدار می‌تواند ببیند.

### پیاده‌سازی عملیاتی

یک لایهٔ خطی D را به 3D نگاشت می‌کند و خروجی به Q، K و V تقسیم می‌شود. سه لایهٔ جداگانه هم همین کار را انجام می‌دهند؛ چون سه matmul با وزن‌های `(D, D)` با یک matmul با وزنِ روی‌هم‌چیدهٔ `(3D, D)` برابر است. اما در لایهٔ fused فقط یک kernel اجرا می‌شود، نه سه تا.

## Follow-ups

- **Level 2:** اگر محاسبات یکسان است، چرا projection ادغام‌شدهٔ QKV سریع‌تر است؟ Expected: به‌جای سه بار، یک بار kernel اجرا می‌شود و یک matmul انجام می‌گیرد؛ وزنِ روی‌هم‌چیده همان نتیجه را می‌دهد.
- **Level 3:** اگر projection خروجی را حذف کنید چه مشکلی پیش می‌آید؟ Expected: headها فقط در لایه‌های بعدی می‌توانند با هم ترکیب شوند؛ بنابراین بلوک با وجود درست‌ماندن شکل‌ها، توان بازنمایی‌اش را از دست می‌دهد.
- **Level 3:** head القایی چیست؟ Expected: جفتی از headها که رخداد قبلی توکن فعلی را پیدا و توکنی را که پس از آن آمده کپی می‌کند؛ مدارِ زیربنایی in-context learning.
- **Level 4:** Grouped-query attention، query headها را حفظ می‌کند و چیز دیگری را کوچک‌تر می‌کند. چه چیزی و چرا؟ Expected: headهای کلید و مقدار؛ چون فقط آن‌ها در cache زمان decoding نگه داشته می‌شوند. کم‌کردن تعدادشان حافظهٔ cache را کاهش می‌دهد و query headها کیفیت را حفظ می‌کنند.

## Wrong answers

- "headهای بیشتر یعنی پارامترهای بیشتر." اندازهٔ projectionها ثابت می‌ماند؛ headها تقسیم‌بندی دوبارهٔ همان ماتریس‌ها هستند.
- "headها هنگام attention با هم تبادل اطلاعات می‌کنند." آن‌ها در زیرفضاهای جداگانه کار می‌کنند؛ ترکیب فقط در projection خروجی و لایه‌های بعدی رخ می‌دهد.
- "هر تعداد head که عرض اجازه می‌دهد استفاده کنید." headهایی باریک‌تر از قاعدهٔ سرانگشتی 32 در درس، ابعاد خیلی کمی می‌بینند؛ عرض‌های رایج 64 و 128 هستند.

## Taught in

درس [multi-head attention](/learn/transformers-deep-dive/multi-head-attention) تقسیم‌بندی و جدول عرض‌ها را می‌سازد و [پروژهٔ نهایی attention](/learn/capstone-projects/multihead-self-attention) projection را ادغام می‌کند و ماتریس خروجی را توضیح می‌دهد.
