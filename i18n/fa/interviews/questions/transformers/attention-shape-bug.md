---
id: attention-shape-bug
title: Attention runs, and the context has the wrong shape
card: transformers
kind: debug
level: 2
roles: [applied-ai-engineer, inference-engineer, ai-data-engineer]
rounds: [debugging, coding]
tags: [attention, shapes, broadcasting, encoder-decoder, testing]
minutes: 8
lessons: [phases/05-nlp-foundations-to-advanced/10-attention-mechanism, phases/07-transformers-deep-dive/02-self-attention-from-scratch]
manuals: []
practice: [scaled-dot-product-attention]
cheatsheet: [transformers-attention]
related: [transformers/query-key-value-lookup]
updated: 2026-11-03
---

یک ماژول attention بین encoder و decoder بدون هیچ خطایی اجرا می‌شود، اما دقت مدل به‌آرامی از پیاده‌سازی مرجع عقب می‌افتد. وقتی tensor زمینه را چاپ می‌کنید، بُعد دوم آن طول encoder است، نه طول decoder. روند عیب‌یابی را برایم شرح دهید.

## Short answer

ماژولی که اجرا می‌شود اما شکل نادرست می‌دهد، دچار اشکال broadcast است؛ broadcast خاموش بدترین نوع باگ attention است، چون به‌جای crash کردن، دقت را پایین می‌آورد. اول شکل‌های مورد انتظار را بنویسید: scores و weights باید به‌شکل batch در طول decoder در طول encoder باشند و context باید به‌شکل batch در طول decoder در عرض حالت encoder باشد. بعد matmulای را پیدا کنید که عملوندهایش جابه‌جا شده‌اند یا درست transpose نشده‌اند، با یک transpose یا reshape اصلاحش کنید و روی شکل‌ها و نیز جمع weights برابر یک، assert بگذارید.

## Full answer

### جدول شکل‌ها

| Tensor | شکل |
|---|---|
| حالت‌های encoder H | (T_enc, d_h)؛ در encoder دوسویه، d_h دو برابر اندازهٔ hidden است |
| حالت decoder s | (d_s,) |
| امتیاز برای یک موقعیت encoder | scalar |
| وزن‌ها پس از softmax | (T_enc,) برای یک گام decoder |
| بردار context | (d_h,)، هم‌شکل با یک حالت encoder |

وقتی روی گام‌های decoder به‌صورت batch پردازش می‌شوند، شکل weights برابر `(batch, T_dec, T_enc)` و شکل context برابر `(batch, T_dec, d_h)` است.

### شکل نادرست چطور ایجاد می‌شود

شکل context برابر `weights @ H` است. اگر کد scores را به شکل `H @ H.T` ساخته باشد، چون tensor مربوط به query با حالت‌های encoder جایگزین شده، شکل‌ها همچنان با هم ضرب می‌شوند و نتیجه به‌جای طول decoder، طول encoder را دارد. چیزی خطا نمی‌دهد. لایه‌های بعدی tensor را broadcast یا reshape می‌کنند و loss همچنان پایین می‌آید، فقط آهسته‌تر.

### مراحل عیب‌یابی

1. شکل هر tensor میانی را چاپ کنید و با جدول مقایسه کنید.
2. فرمول score را بررسی کنید. در شکل additive، بردار projection یک بردار در بُعد attention را به scalar تبدیل می‌کند؛ در شکل dot، query و key باید عرض یکسانی داشته باشند و encoder دوسویه عرض key را دو برابر می‌کند؛ بنابراین شکل dot بدون یک ماتریس W میان آن‌ها جواب نمی‌دهد.
3. بررسی کنید کدام حالت decoder به‌عنوان query استفاده می‌شود. در یک فرمول‌بندی رایج، از حالت پیش از گام فعلی استفاده می‌شود و در فرمول‌بندی دیگر، از حالت پس از آن. ترکیب این دو، گرادیان‌هایی می‌دهد که به‌طرز ظریفی نادرست‌اند و تشخیصشان بسیار دشوار است.
4. با یک transpose، reshape یا projection اصلاح کنید. هر اصلاحی را که فقط با broadcast کردن ناهماهنگی را خاموش می‌کند، رد کنید.

### تست رگرسیون

```text
assert output.shape == (batch, T_dec, d_h)
assert weights.shape == (batch, T_dec, T_enc)
assert weights.sum(dim=-1) is close to 1
```

خط سوم، softmax روی محور اشتباه را می‌گیرد؛ این یکی دیگر از باگ‌های خاموش این لایه است.

## Follow-ups

- **Level 2:** کدام تست واحد بیشتر باگ‌های attention را پیدا می‌کند؟ Expected: weights باید شکل batch در طول decoder در طول encoder داشته باشند و در امتداد آخرین محور جمعشان برابر یک باشد.
- **Level 2:** ماتریس score در بُعد encoder مربعی به‌دست می‌آید. چه اتفاقی افتاده؟ Expected: keyها با خودشان امتیازدهی شده‌اند؛ tensor مربوط به query با حالت‌های encoder جایگزین شده است.
- **Level 3:** چرا score سادهٔ dot با encoder دوسویه جواب نمی‌دهد؟ Expected: عرض حالت encoder دو برابر عرض hidden است و دیگر با حالت decoder جور درنمی‌آید؛ از شکل عمومی استفاده کنید که یک ماتریس میان آن‌ها دارد.
- **Level 3:** چرا قرارداد انتخاب حالت، مشکل گرادیان است نه مشکل شکل؟ Expected: هر دو حالت شکل یکسانی دارند، پس خطایی رخ نمی‌دهد؛ گرادیان به گام اشتباه می‌رود و مدل هم‌ترازی را کمی نادرست یاد می‌گیرد.

## Wrong answers

- "خروجی را به شکل مورد انتظار reshape کنید و ادامه دهید." مقادیر داخل tensor اشتباه‌اند؛ reshape فقط ناهماهنگی را پنهان می‌کند.
- "learning rate را کم کنید؛ مدل فقط ناپایدار است." اجرا ناپایدار نیست؛ کمیت اشتباهی را محاسبه می‌کند.
- "برای اصلاح شکل، mask اضافه کنید." mask تعیین می‌کند به کدام موقعیت‌ها وزن داده شود، نه چیدمان tensor را.

## Taught in

[درس سازوکار attention](/learn/nlp-foundations-to-advanced/attention-mechanism) جدول شکل‌ها و دستور عیب‌یابی شکل را ارائه می‌کند و [درس self-attention](/learn/transformers-deep-dive/self-attention-from-scratch) projectionها را توضیح می‌دهد.
