---
id: cross-entropy-is-kl-plus-entropy
title: Why minimizing cross-entropy also minimizes KL
card: math-classical-ml
kind: concept
level: 2
roles: [applied-ai-engineer, ai-evaluation-reliability-engineer, ai-data-engineer]
rounds: [ml-depth, screen]
tags: [information-theory, cross-entropy, kl-divergence, entropy]
minutes: 8
lessons: [phases/01-math-foundations/09-information-theory]
manuals: []
practice: [softmax-cross-entropy]
cheatsheet: [information-numerics]
related: [math-classical-ml/perplexity-from-cross-entropy, math-classical-ml/softmax-inf-at-large-logits]
updated: 2026-11-03
---

classifier شما با زیان cross-entropy آموزش می‌بیند. بازبین می‌پرسد چرا به‌جای آن با واگرایی KL بین برچسب‌ها و پیش‌بینی‌ها آموزش نمی‌دهید. رابطه این دو کمیت را توضیح دهید و بگویید آیا چیزی در آموزش تغییر می‌کند یا نه.

## Short answer

cross-entropy بین P و Q برابر است با آنتروپی P به‌علاوه واگرایی KL از P به Q. برچسب‌ها P را ثابت می‌کنند؛ پس آنتروپی آن هنگام آموزش ثابت است و گرادیان دو تابع هدف یکسان است. با برچسب‌های one-hot، آنتروپی صفر می‌شود و این دو مقدار برابرند: منفی لگاریتم احتمال پیش‌بینی‌شده برای کلاس درست.

## Full answer

### سه کمیت

```text
H(P)     = - sum_x p(x) log p(x)             entropy of the true distribution
H(P, Q)  = - sum_x p(x) log q(x)             cross-entropy, P true, Q predicted
KL(P||Q) =   sum_x p(x) log (p(x) / q(x))    = H(P, Q) - H(P)
```

آنتروپی، میانگین غافلگیری P هنگام کدگذاری با خودش است. cross-entropy میانگین غافلگیری هنگام کدگذاری رویدادهای P با Q است. KL غافلگیری اضافه است؛ یعنی بیت‌هایی که با کدگذاری Q به‌جای P هدر می‌روند.

### چرا optimizer نمی‌تواند بین آن‌ها تفاوتی ببیند؟

مدل Q را کنترل می‌کند. برچسب‌ها P را ثابت می‌کنند، بنابراین H(P) برای هر نمونه ثابت است. گرادیان یک مقدار ثابت صفر است؛ پس گرادیان H(P, Q) و گرادیان KL(P||Q) نسبت به مدل یکسان‌اند. با برچسب one-hot، مجموع فقط یک جمله ناصفر دارد، H(P) برابر 0 است و زیان، منفی لگاریتم احتمال پیش‌بینی‌شده برای کلاس درست می‌شود.

### چه زمانی دو مقدار متفاوت‌اند؟

وقتی آنتروپی هدف مثبت باشد، مقدارها فرق می‌کنند. label smoothing یک هدف قطعی را به هدفی نرم تبدیل می‌کند و softmax معلم در distillation هم از ابتدا نرم است. در این حالت cross-entropy نمی‌تواند از H(P) کمتر شود، اما KL در تطبیق کامل به 0 می‌رسد. گرادیان‌ها همچنان یکسان‌اند؛ پس انتخاب، عددی را که ثبت می‌کنید تغییر می‌دهد، نه مدلی را که به دست می‌آورید.

### دو نکته که باید صریح بگویید

- KL متقارن نیست. KL(P||Q) و KL(Q||P) نسبت لگاریتمی را با توزیع‌های متفاوتی وزن می‌دهند؛ بنابراین فاصله محسوب نمی‌شود.
- گرادیان cross-entropy نسبت به logitها برابر است با احتمال پیش‌بینی‌شده منهای هدف. همین فرم ساده دلیل مناسبی است که با softmax ترکیب می‌شود.

## Follow-ups

- **Level 2:** چرا KL فاصله محسوب نمی‌شود؟ Expected: متقارن نیست؛ هر جهت نسبت لگاریتمی را با توزیع متفاوتی وزن می‌دهد.
- **Level 3:** با label smoothing زیان هرگز به صفر نمی‌رسد. چرا؟ Expected: هدف نرم آنتروپی مثبت دارد و cross-entropy دست‌کم برابر آنتروپی هدف است؛ KL در تطبیق کامل به صفر می‌رسد.
- **Level 3:** زیان را نسبت به هر logit مشتق بگیرید. به چه فرمی می‌رسید؟ Expected: برای هر کلاس، احتمال پیش‌بینی‌شده منهای مقدار هدف.
- **Level 4:** در distillation، هدف softmax معلم است. کدام‌یک از این دو مقدار را ثبت می‌کنید؟ Expected: KL؛ چون آنتروپی معلم برای هر نمونه یک افست ثابت است که میزان نزدیکی دانش‌آموز را پنهان می‌کند. در هر صورت گرادیان یکسان است.

## Wrong answers

- "این دو تابع هدف متفاوت‌اند و مدل‌های متفاوتی می‌دهند." تفاوتشان آنتروپی برچسب‌هاست که به مدل وابسته نیست؛ بنابراین گرادیان‌ها برابرند.
- "cross-entropy فاصله‌ای بین دو توزیع است." متقارن نیست و وقتی توزیع‌ها با هم منطبق‌اند هم صفر نمی‌شود؛ در حالت انطباق برابر آنتروپی P است.
- "KL کمتر است، پس زیان بهتری است." KL برابر cross-entropy منهای یک مقدار ثابت است. optimizer شیب یکسانی می‌بیند.

## Taught in

[درس نظریه اطلاعات](/learn/math-foundations/information-theory) آنتروپی، cross-entropy و KL را از پایه استخراج می‌کند و سه دیدگاه درباره زیان طبقه‌بندی را نشان می‌دهد.
