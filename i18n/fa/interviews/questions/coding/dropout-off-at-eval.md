---
id: dropout-off-at-eval
title: Dropout that still acts during evaluation
card: coding
kind: code-reading
level: 2
roles: [applied-ai-engineer, ai-evaluation-reliability-engineer, ai-data-engineer]
rounds: [coding, debugging]
tags: [dropout, evaluation, training-loop]
minutes: 8
lessons: [phases/19-capstone-projects/36-training-loop-eval, phases/19-capstone-projects/35-gpt-model-assembly]
manuals: []
practice: [inverted-dropout]
cheatsheet: [deep-learning-training]
related: [coding/loss-shift-flatten]
updated: 2026-11-03
---

دو اجرای ارزیابی روی یک checkpoint و همان batchهای اعتبارسنجی ثابت، lossهای متفاوتی گزارش می‌کنند. لایهٔ dropout این است:

```python
def dropout_forward(x, p, rng, training):
    mask = rng.random(x.shape) >= p
    if training:
        return x * mask / (1 - p), mask
    return x * (1 - p), mask
```

همهٔ مشکلات مسیر inference را پیدا کنید و توضیح دهید تابع ارزیابی چه انتظاری دارد.

## Short answer

در inverted dropout، واحدهای باقی‌مانده هنگام آموزش مقیاس‌دهی می‌شوند تا inference تابع همانی باشد؛ اما این مسیر inference ورودی را در یک منهای p ضرب می‌کند، که مخصوص شکل غیروارونه است و همهٔ فعال‌سازی‌ها را کوچک می‌کند. همچنین در حالت inference از مولد عدد تصادفی نمونه‌گیری می‌کند و در نتیجه همهٔ اعداد تصادفی بعدی اجرا، مثل ماسک آموزش بعدی و نمونهٔ آزمایشی بعدی، تغییر می‌کنند. در inference باید ورودی بدون تغییر برگردد و مولد نباید دست‌کاری شود.

## Full answer

### دو باگ

1. مقیاس‌دهی در inference. در inverted dropout، تقسیم بر یک منهای p هنگام آموزش انجام می‌شود؛ بنابراین امید ریاضی فعال‌سازی از قبل با مقدارِ بدون dropout برابر است. مقیاس‌دهی دوباره در inference سیگنال را با نرخ یک‌دوم نصف می‌کند و به همهٔ لایه‌های بعدی آسیب می‌زند.
2. نمونه‌گیری در inference. ماسک پیش از شاخه‌گذاری نمونه‌گیری می‌شود. ارزیابی اعداد تصادفی را مصرف می‌کند؛ بنابراین نمونهٔ تولیدشده پس از probe و هر گام آموزشی بعدی، دنباله‌ای متفاوت از حالتی می‌بیند که probe اجرا نشده باشد.

### اصلاح

```python
def dropout_forward(x, p, rng, training):
    if not training:
        return x.copy(), np.ones(x.shape, dtype=bool)
    mask = rng.random(x.shape) >= p
    return x * mask / (1 - p), mask
```

در inference، لایه یک کپی از ورودی و ماسکی که همه‌جا true است برمی‌گرداند و هیچ نمونه‌گیری‌ای انجام نمی‌دهد. اگر عدد تصادفی بزرگ‌تر یا مساوی p باشد، آن ورودی را نگه دارید تا قانون مکمل درست باشد و ورودی‌های نگه‌داشته‌شده را بر یک منهای p تقسیم کنید. در گذر رو‌به‌عقب، گرادیان ورودی را در همان ماسک ضرب کنید و بر همان ضریب تقسیم کنید.

### انتظار تابع ارزیابی

تابع ارزیابی حلقهٔ آموزش، تعداد ثابتی batch اعتبارسنجی را بدون گرادیان و بدون dropout اجرا می‌کند و با یک seed و یک split یکسان، عدد آن باید بین اجراها تکرارپذیر باشد. هرگونه تصادفی‌بودن در مدل هنگام این گذر، مقایسهٔ دو اجرا را خراب می‌کند؛ چون تفاوت اندازه‌گیری‌شده مربوط به دنبالهٔ تصادفی است، نه مدل. مدل درس assembly دارای embedding dropout با مقدار 0.1 است؛ بنابراین این لایه در مسیر همهٔ ارزیابی‌ها قرار دارد.

## Follow-ups

- **Level 2:** اصلاً چرا هنگام آموزش بر یک منهای p تقسیم می‌کنیم؟ Expected: تا امید ریاضی هر فعال‌سازی با ماسک و بدون ماسک یکسان باشد؛ در این صورت inference تابع همانی می‌شود.
- **Level 2:** چرا گذر رو‌به‌عقب باید از همان ماسک استفاده کند؟ Expected: گرادیان باید فقط از واحدهایی عبور کند که نگه داشته شده‌اند و با همان مقیاس باشد؛ در غیر این صورت گرادیان با محاسبهٔ رو‌به‌جلو سازگار نیست.
- **Level 3:** ارزیابی تکرارپذیر است، اما هنوز با اجرایی که probe را رد کرده تفاوت دارد. چه چیز دیگری نمونه‌گیری می‌کند؟ Expected: تولید نمونه‌گیری‌شده در مرحلهٔ probe از مولد مشترک اعداد تصادفی برداشت می‌کند؛ برای probe مولد جداگانه‌ای در نظر بگیرید.

## Wrong answers

- "در inference همان‌طور که مقالهٔ اصلی dropout انجام داد، مقیاس را کاهش دهید." آن روش از مقیاس‌دهی هنگام آموزش صرف‌نظر می‌کند؛ ترکیب دو روش فعال‌سازی‌ها را کوچک می‌کند.
- "پیش از هر ارزیابی، مولد را دوباره seedگذاری کنید." این کار برداشت‌های اضافه را پنهان می‌کند، اما بعد از آن همچنان دنبالهٔ تصادفی آموزش را تغییر می‌دهد؛ مسیر inference اصلاً نباید نمونه‌گیری کند.
- "ورودی را وقتی نگه دارید که عدد تصادفی کمتر از p باشد." این روش کسری برابر با p را نگه می‌دارد و بقیه را حذف می‌کند؛ یعنی مکمل ماسک موردنظر.

## Taught in

درس [حلقهٔ آموزش](/learn/capstone-projects/training-loop-eval) ایجاب می‌کند که ارزیابی از گرادیان و dropout صرف‌نظر کند؛ درس [مونتاژ GPT](/learn/capstone-projects/gpt-model-assembly) جایگاه embedding dropout را مشخص می‌کند و [تمرین inverted dropout](/practice/inverted-dropout) تابع همانی بودن inference را می‌سنجد.
