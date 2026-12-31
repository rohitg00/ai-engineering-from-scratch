---
id: softmax-shift-max
title: Why softmax subtracts the row maximum first
card: coding
kind: code-reading
level: 1
roles: [applied-ai-engineer, inference-engineer, ai-data-engineer, ai-evaluation-reliability-engineer]
rounds: [coding, screen]
tags: [softmax, numerical-stability, numpy]
minutes: 6
lessons: [phases/07-transformers-deep-dive/02-self-attention-from-scratch]
manuals: []
practice: [softmax-cross-entropy]
cheatsheet: [transformers-attention]
related: [coding/loss-shift-flatten, coding/scale-by-sqrt-dk]
updated: 2026-11-03
---

یک داوطلب این softmax را برای یک batch از logits نوشته است. آزمون‌ها روی ورودی‌های کوچک قبول می‌شوند، اما برای یک سطر واقعی attention مقدار NaN برمی‌گردانند:

```python
def softmax(x):
    e = np.exp(x)
    return e / e.sum(axis=-1, keepdims=True)
```

اشکال چیست، چطور آن را اصلاح می‌کنید و چرا اصلاح، نتیجه را تغییر نمی‌دهد؟

## Short answer

یک logit بزرگ باعث می‌شود نمایی به بی‌نهایت سرریز کند و بی‌نهایت تقسیم بر بی‌نهایت NaN می‌شود. پیش از محاسبهٔ نمایی، بیشینهٔ هر سطر را از همان سطر کم کنید. اگر یک ثابت یکسان از همهٔ درایه‌های یک سطر کم شود، softmax آن سطر تغییر نمی‌کند؛ چون ثابت در صورت و مخرج حذف می‌شود.

## Full answer

### خطا

امتیازهای attention و logits مدل زبانی می‌توانند به ده‌ها یا صدها برسند. نمایی چنین مقداری در float جا نمی‌شود؛ بنابراین، سطر به بی‌نهایت تبدیل می‌شود و تقسیم، NaN می‌دهد. ورودی‌های کوچک آزمون این مشکل را نشان نمی‌دهند.

### اصلاح

```python
def softmax(x):
    shifted = x - np.max(x, axis=-1, keepdims=True)
    e = np.exp(shifted)
    return e / e.sum(axis=-1, keepdims=True)
```

بعد از انتقال، بزرگ‌ترین درایهٔ هر سطر صفر می‌شود؛ پس بزرگ‌ترین مقدار نمایی یک است و سرریزی رخ نمی‌دهد. درایه‌هایی که خیلی کمتر از بیشینه‌اند به صفر سرریزِ کاهشی می‌شوند که حد درست آن‌هاست.

### چرا نتیجه یکسان می‌ماند؟

Softmax یک سطر، نمایی هر درایه را بر مجموع نمایی‌های همان سطر تقسیم می‌کند. کم‌کردن یک ثابت، هر مقدار نمایی را در یک ضریب یکسان ضرب می‌کند و آن ضریب در نسبت حذف می‌شود. انتقال باید برای هر سطر جداگانه و روی محور آخر انجام شود. گرفتن یک بیشینه برای کل batch درستی نتیجه را عوض نمی‌کند، اما ممکن است یک سطر بسیار بزرگ، همهٔ سطرهای دیگر را به سمت سرریز کاهشی ببرد.

### دو نکتهٔ دیگر که دردسرساز می‌شوند

- بُعد را با `keepdims=True` نگه دارید تا تفریق در امتداد سطر broadcast شود، نه در امتداد batch.
- اگر فراخواننده هنوز به logits نیاز دارد، آن‌ها را درجا تغییر ندهید.

## Follow-ups

- **Level 1:** این انتقال در attention کجا هم دیده می‌شود؟ Expected: در softmax روی امتیازهای مقیاس‌دهی‌شده؛ به همین دلیل درس attention ابتدا شکل انتقال‌یافته را می‌نویسد.
- **Level 2:** چرا گرفتن بیشینهٔ کل batch یک باگ است؟ Expected: یک سطر با logit بسیار بزرگ، همهٔ سطرهای دیگر را خیلی پایین‌تر از صفر می‌برد؛ درنتیجه، آن سطرها به‌طور کامل به صفر سرریز کاهشی می‌شوند و تقسیم بر صفر رخ می‌دهد.
- **Level 2:** تمرین گرادیان میانگین cross-entropy را هم می‌خواهد. این گرادیان چیست؟ Expected: softmax منهای هدف one-hot، تقسیم بر اندازهٔ batch.

## Wrong answers

- "logitها را به یک بازهٔ امن محدود کنید." محدودسازی، توزیع را تغییر می‌دهد؛ انتقال این کار را نمی‌کند.
- "از float64 استفاده کنید تا مشکل برطرف شود." این کار فقط آستانه را جابه‌جا می‌کند؛ امتیازهای attention در سطرهای طولانی همچنان سرریز می‌کنند.
- "به‌جای بیشینه، میانگین را کم کنید." میانگین، بزرگ‌ترین مقدار را محدود نمی‌کند؛ بنابراین ممکن است یک سطر همچنان سرریز کند.

## Taught in

درس [self-attention](/learn/transformers-deep-dive/self-attention-from-scratch) در نخستین گام، softmax شیفت‌داده‌شده را می‌سازد و [تمرین softmax و cross-entropy](/practice/softmax-cross-entropy) آن را با logits بزرگ بررسی می‌کند.
