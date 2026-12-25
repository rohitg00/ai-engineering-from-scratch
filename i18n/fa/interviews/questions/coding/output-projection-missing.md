---
id: output-projection-missing
title: Attention heads that never mix
card: coding
kind: debug
level: 3
roles: [applied-ai-engineer, inference-engineer, ai-data-engineer]
rounds: [coding, debugging, ml-depth]
tags: [multi-head-attention, output-projection, softmax-axis]
minutes: 10
lessons: [phases/07-transformers-deep-dive/03-multi-head-attention]
manuals: []
practice: [multi-head-split-merge]
cheatsheet: [transformers-attention]
related: [coding/split-heads-reshape, coding/gqa-repeat-not-tile]
updated: 2026-11-03
---

یک اجرای forward در multi-head attention آزمون‌های split و merge را می‌گذراند، اما در آزمون سرتاسری با مرجع شکست می‌خورد و checkpoint آموزش‌دیده‌ای که در آن بارگذاری شده، خروجی‌های بی‌معنی تولید می‌کند:

```python
def multi_head_attention(x, w_q, w_k, w_v, w_o, n_heads):
    Q, K, V = split_heads(x @ w_q, n_heads), split_heads(x @ w_k, n_heads), split_heads(x @ w_v, n_heads)
    d_head = Q.shape[-1]
    scores = Q @ K.swapaxes(-1, -2) / np.sqrt(d_head)
    weights = softmax(scores, axis=-2)
    return merge_heads(weights @ V), weights
```

هر دو ایراد را پیدا کن و توضیح بده هرکدام چه اثری روی مدل دارند.

## Short answer

softmax به‌جای محور key روی محور query نرمال‌سازی می‌شود؛ بنابراین مجموع هر ستون برابر یک است و وزن‌های هر query دیگر توزیعی روی keyها نیستند. projection خروجی هم جا افتاده است: سرهای ادغام‌شده بدون ضرب در `w_o` برگردانده می‌شوند؛ درحالی‌که تنها راه تبادل اطلاعات میان سرها همین ضرب است. روی آخرین محور نرمال‌سازی کن و نتیجهٔ ادغام‌شده را در ماتریس خروجی ضرب کن.

## Full answer

### ایراد اول: محور softmax

شکل scoreها برابر است با batch، heads، queries، keys. هر ردیف query باید به توزیعی روی keyها تبدیل شود؛ بنابراین softmax باید روی آخرین محور اجرا شود. اگر روی محور یکی‌مانده‌به‌آخر اجرا شود، مجموع هر ستون key در میان queryها برابر یک می‌شود و مجموع وزن‌دار valueها دیگر نشان نمی‌دهد که «این توکن به چه چیزی توجه می‌کند».

### ایراد دوم: projection خروجی

هر head توجه را در زیر‌فضای خودش محاسبه می‌کند و headها هنگام خودِ محاسبهٔ توجه با هم تعاملی ندارند. ترکیب headها در مرحلهٔ الحاق و سپس اعمال ماتریس خروجی انجام می‌شود. بدون این ماتریس، خروجی مدل فقط کنار هم قرار گرفتن نتایج مستقل هر head است؛ لایهٔ بعدی تابعی متفاوت از تابعی را می‌بیند که وزن‌ها برای آن آموزش دیده‌اند و checkpoint بارگذاری‌شده خروجی‌های بی‌معنا تولید می‌کند.

### تابع اصلاح‌شده

```python
def multi_head_attention(x, w_q, w_k, w_v, w_o, n_heads):
    Q = split_heads(x @ w_q, n_heads)
    K = split_heads(x @ w_k, n_heads)
    V = split_heads(x @ w_v, n_heads)
    d_head = Q.shape[-1]
    scores = Q @ K.swapaxes(-1, -2) / np.sqrt(d_head)
    weights = softmax(scores, axis=-1)
    return merge_heads(weights @ V) @ w_o, weights
```

### چرا آزمون‌های reshape قبول شدند

هر دو ایراد بعد از split و قبل از merge، یا بعد از merge رخ می‌دهند. توابع کمکی reshape درست هستند و شکل خروجی نهایی با مرجع مطابقت دارد، چون `w_o` مربعی است. فقط مقایسهٔ مقادیر با مرجع یا استفاده از یک checkpoint واقعی این ایرادها را آشکار می‌کند.

### چرا مقیاس‌دهی همچنان درست است

تقسیم بر اندازهٔ head انجام می‌شود، نه پهنای کامل مدل. این بخش از پاسخ درست است؛ تقسیم بر جذر پهنای کامل، خطای رایج سومی است که این تمرین هم آن را می‌سنجد.

## Follow-ups

- **Level 3:** چرا شکل projection خروجی، پهنای کامل در پهنای کامل است؟ Expected: چون الحاق همهٔ headها پهنای کامل دارد و این ماتریس آن را دوباره به پهنای مدل نگاشت می‌کند؛ این تنها ماتریسی است که از همهٔ headها ورودی می‌گیرد.
- **Level 3:** برای اینکه projection جاافتاده زودتر شناسایی شود، چه آزمونی اضافه می‌کنید؟ Expected: حالتی که در آن `w_o` ماتریس همانی نباشد تا خروجی‌های projectionشده و projectionنشده با هم فرق کنند.
- **Level 4:** یک مطالعهٔ probing نشان می‌دهد یکی از headها به توکن قبلی توجه می‌کند. نتیجهٔ آن head در کجای این کد به جریان باقیمانده می‌رسد؟ Expected: فقط از طریق بلوک ستون‌های مربوط به آن در الحاق و سطرهای `w_o` که آن را می‌خوانند؛ `w_o` تعیین می‌کند لایهٔ بعدی چه سهمی از آن head را ببیند.

## Wrong answers

- "محور softmax اهمیتی ندارد، چون امتیازها متقارن هستند." امتیازها به‌شکل query در برابر key هستند و متقارن نیستند؛ این دو نرمال‌سازی برای هر ورودی حقیقی متفاوت‌اند.
- "برای صرفه‌جویی در پارامترها، projection خروجی را حذف کنید؛ مرحلهٔ ادغام خودش headها را دوباره ترکیب می‌کند." مرحلهٔ ادغام فقط الحاق می‌کند؛ بدون projection، headها هیچ‌وقت با هم تعامل نمی‌کنند.
- "اگر checkpoint ماتریس projection خروجی نداشت، از ماتریس همانی استفاده کنید." checkpoint آموزش‌دیده همیشه این ماتریس را دارد؛ نبودن این tensor یعنی نگاشت نام‌ها اشتباه است.

## Taught in

[درس توجه چندسری](/learn/transformers-deep-dive/multi-head-attention) توضیح می‌دهد که headها فقط از طریق projection خروجی با هم ترکیب می‌شوند و [تمرین split و merge](/practice/multi-head-split-merge) محور softmax و projection را بررسی می‌کند.
