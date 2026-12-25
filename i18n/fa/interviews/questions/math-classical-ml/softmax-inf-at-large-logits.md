---
id: softmax-inf-at-large-logits
title: A cross-entropy that returns inf on real batches
card: math-classical-ml
kind: debug
level: 2
roles: [applied-ai-engineer, inference-engineer, ai-evaluation-reliability-engineer]
rounds: [debugging, ml-depth]
tags: [numerical-stability, softmax, log-sum-exp, overflow]
minutes: 8
lessons: [phases/01-math-foundations/13-numerical-stability, phases/01-math-foundations/06-probability-and-distributions]
manuals: []
practice: [softmax-cross-entropy]
cheatsheet: [information-numerics]
related: [math-classical-ml/log-probs-instead-of-products, math-classical-ml/variance-of-large-numbers]
updated: 2026-11-03
---

پیاده‌سازی cross-entropy از صفر در unit testها و روی logits کوچک قبول می‌شود. اما روی batchهای واقعی، loss به‌صورت inf برمی‌گردد. batch را چاپ می‌کنید و یکی از بردارهای logit این است: [100, 101, 102]. علت و راه‌حل را مرحله‌به‌مرحله توضیح دهید و بگویید چرا راه‌حل تقریبی نیست.

## Short answer

مقدار نماییِ 100 حدود 2.69 در 10 به توان 43 است؛ خیلی بیشتر از بیشینهٔ حدود 3.4 در 10 به توان 38 در float32. بنابراین هر جمله از مخرج softmax سرریز می‌کند و نسبت به inf یا nan می‌رسد. پیش از محاسبهٔ نمایی، بزرگ‌ترین logit را از همهٔ logitها کم کنید. در محاسبات دقیق، احتمال‌ها دقیقاً یکسان می‌مانند و حالا بزرگ‌ترین جمله exp(0) است که برابر با 1 می‌شود.

## Full answer

### inf از کجا می‌آید؟

Softmax مقدار exp یک logit را بر مجموع exp همهٔ logitها تقسیم می‌کند. تابع exp منبع اصلی سرریز در کدهای ML است: exp(88.7) به حد float32 نزدیک است و exp(89.0) از قبل inf شده است. در بردار سؤال، همهٔ جمله‌ها سرریز می‌کنند؛ پس مجموع inf می‌شود، نسبت nan و لگاریتم آن nan یا inf.

### جابجایی

فرض کنید c بزرگ‌ترین logit باشد. صورت و مخرج را در exp(-c) ضرب کنید:

```text
softmax(x_i) = exp(x_i - c) / sum_j exp(x_j - c)
```

عامل exp(c) حذف می‌شود، پس نتیجه همان تابع قبلی است. بعد از جابه‌جایی، بزرگ‌ترین جملهٔ نمایی exp(0) = 1 است؛ بنابراین چیزی سرریز نمی‌کند. از آنجا که یکی از جمله‌ها برابر 1 است، مجموع دست‌کم 1 می‌شود و لگاریتم مجموع به منفی بی‌نهایت نمی‌رسد. برای بردار سؤال، logitهای جابه‌جاشده -2، -1 و 0 هستند؛ مقادیر نمایی 0.135، 0.368 و 1.000 و احتمال‌ها 0.090، 0.245 و 0.665 هستند.

### اول log-probabilityها را حساب کنید

احتمال را حساب نکنید و بعد از آن لگاریتم بگیرید. log-probability را مستقیم از logitها به دست آورید:

```text
log_softmax(x_i) = (x_i - c) - log(sum_j exp(x_j - c))
loss = -log_softmax(x_true)
```

این همان ترفند log-sum-exp است. به همین دلیل، loss تابعی در framework که logits می‌گیرد، این دو مرحله را با هم ادغام می‌کند. همین ترفند حالتی را هم پوشش می‌دهد که همهٔ logitها منفیِ بزرگ باشند: بدون آن، همهٔ expها به 0 underflow می‌کنند و لگاریتم منفی بی‌نهایت می‌شود.

## Follow-ups

- **Level 2:** چرا جابه‌جایی احتمال‌ها را تغییر نمی‌دهد؟ Expected: عامل exp(c) هم در صورت و هم در مخرج ظاهر می‌شود و حذف می‌شود.
- **Level 2:** وقتی همهٔ logitها خیلی منفی‌اند چه مشکلی پیش می‌آید؟ Expected: همهٔ مقادیر نمایی به 0 underflow می‌کنند و لگاریتم مجموع منفی بی‌نهایت می‌شود؛ همان جابه‌جایی این مشکل را حل می‌کند، چون بزرگ‌ترین جمله exp(0) = 1 می‌شود.
- **Level 3:** چرا loss را از log-softmax حساب کنیم، نه از لگاریتم softmax؟ Expected: احتمالی که به 0 underflow کرده، لگاریتمش منفی بی‌نهایت است؛ log-softmax لگاریتم log-sum-exp را کم می‌کند و هیچ‌وقت احتمال را تشکیل نمی‌دهد.
- **Level 3:** چرا تابع loss در framework به‌جای احتمال‌ها، logits می‌گیرد؟ Expected: log-softmax و negative log-likelihood را در یک مرحلهٔ پایدار ادغام می‌کند، بنابراین هنگام ورود داده، فراخواننده دچار overflow یا underflow نمی‌شود.

## Wrong answers

- "همهٔ logitها را روی 80 clamp کنید و ادامه دهید." clamp شدن هر logit احتمال‌ها را تغییر می‌دهد. جابه‌جایی همان احتمال‌ها را دقیقاً و بدون هیچ محدودیتی روی logitها به دست می‌دهد.
- "به float64 تغییر دهید." بازهٔ نماییِ بزرگ‌تر فقط نقطهٔ سرریز را عقب می‌برد. logitها حین آموزش بزرگ می‌شوند و از آن هم عبور می‌کنند.
- "یک epsilon کوچک داخل log اضافه کنید." inf پیش از log و در تابع نمایی ایجاد می‌شود. epsilon برای مخرج بی‌نهایت کاری نمی‌کند.

## Taught in

[درس پایداری عددی](/learn/math-foundations/numerical-stability) ترفند log-sum-exp را اثبات می‌کند و [درس احتمال](/learn/math-foundations/probability-and-distributions) روش پایدار softmax و log-softmax را می‌سازد.
