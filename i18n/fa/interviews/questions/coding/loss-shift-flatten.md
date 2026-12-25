---
id: loss-shift-flatten
title: A training loss that reaches zero and learns nothing
card: coding
kind: code-reading
level: 2
roles: [applied-ai-engineer, inference-engineer, ai-data-engineer, ai-evaluation-reliability-engineer]
rounds: [coding, debugging]
tags: [cross-entropy, loss-alignment, training-loop]
minutes: 8
lessons: [phases/19-capstone-projects/36-training-loop-eval]
manuals: []
practice: [softmax-cross-entropy]
cheatsheet: [gpt-from-scratch-training]
related: [coding/softmax-shift-max, coding/bigram-beats-unigram]
updated: 2026-11-03
---

همکارت گزارش می‌دهد که loss مدل زبانی‌اش خیلی زود در آموزش به نزدیک صفر می‌رسد، اما نمونه‌های تولیدشده بی‌معنی‌اند. کد batch این است:

```python
def calc_loss_batch(model, tokens):
    logits = model(tokens)
    return cross_entropy(logits.reshape(-1, logits.shape[-1]), tokens.reshape(-1))
```

چه مشکلی پیش آمده و نسخهٔ درست چه شکلی است؟

## Short answer

targetها همان inputها هستند؛ بنابراین مدل یاد می‌گیرد توکنی را پیش‌بینی کند که همین حالا دریافت کرده است. این کار ساده است و loss را به صفر می‌رساند، اما چیزی یاد نمی‌گیرد. target در موقعیت `t` باید input در موقعیت `t + 1` باشد. آخرین توکن را از inputها و اولین توکن را از targetها حذف کن، سپس هر دو را به‌ترتیب به شکل‌های batch ضرب‌در time ضرب‌در vocabulary و batch ضرب‌در time تخت کن.

## Full answer

### هم‌ترازی

برای توکن‌های ورودی `t0, t1, t2, t3`، targetها `t1, t2, t3, t4` هستند. هر موقعیت توکن بعدی را پیش‌بینی می‌کند؛ به همین دلیل یک نمونهٔ آموزشی به طول context به‌علاوهٔ یک شناسهٔ خام نیاز دارد. سازندهٔ batch دو تانسور را از ابتدا جابه‌جا‌شده تولید می‌کند، یا تابع loss آن‌ها را جابه‌جا می‌کند:

```python
def calc_loss_batch(model, inputs, targets):
    logits = model(inputs)
    V = logits.shape[-1]
    return cross_entropy(logits.reshape(-1, V), targets.reshape(-1))
```

با `inputs = window[:-1]` و `targets = window[1:]`.

### چرا تخت‌کردن لازم است؟

cross-entropy ماتریسی از ردیف‌ها و کلاس‌ها و برداری از شناسه‌های کلاس می‌گیرد. تخت‌کردن محورهای batch و time در یک محور، logits سه‌بعدی را به آن ماتریس و targetهای دوبعدی را به آن بردار تبدیل می‌کند؛ میانگین روی ردیف‌ها هم میانگین همهٔ موقعیت‌های پیش‌بینی‌شده است. باگ، تخت‌کردن نیست؛ جابه‌جاییِ انجام‌نشده است.

### چرا نشانهٔ مشکل، loss نزدیک به صفر است؟

برای پیش‌بینی توکن فعلی از روی همان توکن، فقط یک نگاشت همانی از embedding به output head لازم است؛ head مشترک این نگاشت را عملاً رایگان فراهم می‌کند. loss آموزشی پایین می‌آید و loss ارزیابی هم همین‌طور، اما فقط بررسی کیفی نمونه نشان می‌دهد که چیزی یاد گرفته نشده است. به همین دلیل حلقهٔ آموزش در هر گام probe ادامهٔ تولیدشده را چاپ می‌کند، نه فقط دو loss را.

### بخش عددی

تمرین همچنین بررسی می‌کند که cross-entropy از softmax جابه‌جاشده محاسبه شود تا logits بزرگ سرریز نکنند و loss میانگین نمونه‌ها باشد، نه مجموع آن‌ها.

## Follow-ups

- **Level 2:** کدام نشانه در حلقهٔ آموزش زودتر این باگ را آشکار می‌کند؟ Expected: نمونهٔ تولیدشده در گام probe؛ هر دو loss عالی به نظر می‌رسند.
- **Level 2:** loss اعتبارسنجی هم نزدیک صفر است. چرا دادهٔ کنارگذاشته‌شده مشکل را آشکار نمی‌کند؟ Expected: نشت target در تعریف loss است و تعریف loss در هر دو بخش یکسان است.
- **Level 3:** مجموعه‌دادهٔ پنجرهٔ لغزان چطور از همان ابتدا جلوی این مشکل را می‌گیرد؟ Expected: پنجره‌ای به طول context به‌علاوهٔ یک برمی‌گرداند و همان‌جا در مجموعه‌داده آن را به input و target تقسیم می‌کند؛ بنابراین حلقه هیچ‌وقت جفت‌های جابه‌جانشده را نمی‌بیند.
- **Level 3:** در داده‌های supervised fine-tuning توکن‌های دستور را mask می‌کنی. mask در مقایسه با جابه‌جایی کجا اعمال می‌شود؟ Expected: بعد از جابه‌جایی، تا موقعیت‌های نادیده‌گرفته‌شده با targetهای جابه‌جاشده هم‌تراز باشند.

## Wrong answers

- "نرخ یادگیری بیش از حد بالاست." نرخ یادگیری بالا باعث واگرایی یا نوسان می‌شود؛ افت ناگهانی loss به صفر نشان‌دهندهٔ نشت در تابع هدف است.
- "تخت‌کردن، محورهای batch و time را با هم مخلوط می‌کند." تخت‌کردن لازم است؛ ردیف‌ها پیش‌بینی‌های مستقلی هستند و ترتیبشان برای میانگین‌گیری اهمیتی ندارد.
- "مدل روی مجموعهٔ آموزش بیش‌برازش کرده است." بیش‌برازش باعث اختلاف میان loss آموزش و اعتبارسنجی می‌شود؛ اینجا هر دو افت می‌کنند.

## Taught in

[درس حلقهٔ آموزش](/learn/capstone-projects/training-loop-eval) هم‌ترازی loss و probe کیفی را توضیح می‌دهد و [تمرین softmax و cross-entropy](/practice/softmax-cross-entropy) محاسبهٔ loss روی batch را می‌سنجد.
