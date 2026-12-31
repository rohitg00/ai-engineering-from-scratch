---
id: gqa-checkpoint-pooling
title: Convert a multi-head checkpoint to grouped-query heads
card: coding
kind: estimate
level: 4
roles: [inference-engineer, applied-ai-engineer]
rounds: [coding, ml-depth]
tags: [gqa, kv-cache, checkpoint-conversion, memory]
minutes: 15
lessons: [phases/07-transformers-deep-dive/03-multi-head-attention]
manuals: []
practice: [grouped-query-attention]
cheatsheet: [attention-variants, inference-optimization]
related: [coding/gqa-repeat-not-tile, coding/split-heads-reshape]
updated: 2026-11-03
---

مدلی آموزش‌دیده با 64 سرِ query و 64 سرِ key و value دارید و می‌خواهید برای کوچک‌کردن cache، آن را با 8 سرِ key و value اجرا کنید. تابعی بنویسید که projection مربوط به key را در checkpoint به گروه‌ها تقسیم کند؛ مثلاً بگویید حافظهٔ cache برای keyها و valueها چند برابر کاهش می‌یابد و توضیح دهید چرا مدل گروه‌بندی‌شده برای قابل‌استفاده‌شدن به آموزش بیشتری نیاز دارد.

## Short answer

گروه `g` از projection جدید، میانگین سرهای پیاپی `g r` تا `g r + r - 1` است که روی ستون‌های ماتریس projection محاسبه می‌شود؛ در اینجا `r` تعداد سرهای query در هر گروه است. cache به‌جای 64، بردارهای 8 سر را نگه می‌دارد؛ بنابراین حافظه هشت برابر کمتر می‌شود. میانگین چند سر، سری نیست که مدل با آن آموزش دیده باشد؛ پس کیفیت افت می‌کند تا وقتی یک اجرای کوتاهِ آموزش ادامه‌دار، سرهای query را با گروه مشترکشان سازگار کند.

## Full answer

### گروه‌بندی

```python
def mean_pool_kv_heads(w, n_heads, n_kv_heads):
    if n_heads % n_kv_heads:
        raise ValueError("query heads must be a multiple of kv heads")
    D, cols = w.shape
    d_head = cols // n_heads
    r = n_heads // n_kv_heads
    grouped = w.reshape(D, n_kv_heads, r, d_head)
    return grouped.mean(axis=2).reshape(D, n_kv_heads * d_head)
```

تغییر شکل، ابتدا گروه‌ها و سپس سرهای داخل هر گروه را قرار می‌دهد، چون سرهای هر گروه بلوک‌های پیاپی ستون‌ها هستند. تغییر شکل به‌صورت `(D, r, G, d_head)` سرهایی را گروه‌بندی می‌کند که با فاصلهٔ `G` از هم هستند؛ در نتیجه شکل درست، اما گروه‌های اشتباه به دست می‌آید. میانگین، نه مجموع، مقیاس کلیدهای projectionشده را نزدیک به مقدار اصلی نگه می‌دارد تا امتیازهای attention در بازهٔ مناسب بمانند.

### ضریب کاهش حافظه

cache برای هر لایه، هر سر و هر توکن، یک بردار key و یک بردار value ذخیره می‌کند. تعداد سرهای query در این محاسبه دخیل نیست. کم‌کردن تعداد سرهای key و value از 64 به 8، بایت‌های ذخیره‌شده به‌ازای هر توکن را هشت برابر کاهش می‌دهد؛ این همان مثالی است که درس multi-head برای یک مدل متن‌باز بزرگ ارائه می‌کند. وزن‌ها خیلی کمتر کاهش می‌یابند، چون projectionهای query و خروجی تغییر نمی‌کنند و فقط projectionهای key و value کوچک می‌شوند.

### چرا به آموزش نیاز دارد؟

سرهای query در برابر سرهای key مخصوص خودشان آموزش دیده‌اند. پس از گروه‌بندی، هشت سر query یک سر key میانگین‌گیری‌شده را می‌خوانند که هیچ‌کدام در آموزش ندیده‌اند. در شرح پیشینهٔ درس، تبدیل checkpointهای multi-head به checkpointهای grouped-query به‌صورت روشی همراه با یک مرحلهٔ آموزش ادامه‌دار معرفی می‌شود؛ گروه‌بندی نقطهٔ شروعی نزدیک به مدل اصلی می‌دهد و آموزش تکمیلی بخش عمدهٔ کیفیت را برمی‌گرداند. اجرای مستقیم وزن‌های گروه‌بندی‌شده ممکن است، اما پیش از انتشار باید ارزیابی را دوباره انجام داد.

### چه چیزهایی تغییر نمی‌کنند؟

اندازهٔ سر، projection مربوط به query، projection خروجی و خود تابع attention ثابت می‌مانند. فقط projectionهای key و value و تکرار داخل attention تغییر می‌کنند؛ بنابراین بقیهٔ loader و بلوک دست‌نخورده می‌مانند.

## Follow-ups

- **Level 3:** چرا سرهای پیاپی را گروه‌بندی کنیم، نه اینکه هر هشتمین سر را برداریم؟ Expected: attention، گروه `h` تقسیمِ صحیح‌شده بر `r` را برای سر query شمارهٔ `h` می‌خواند؛ پس سرهای گروه‌بندی‌شده باید همان سرهایی باشند که قرار است یک گروه را با هم به اشتراک بگذارند.
- **Level 4:** وقتی مدل با context طولانی‌تری اجرا می‌شود، صرفه‌جویی در cache چه تغییری می‌کند؟ Expected: به‌عنوان ضریب تغییری نمی‌کند؛ صرفه‌جویی به‌ازای هر توکن است، پس با افزایش تعداد توکن‌های نگه‌داری‌شده، مقدار مطلق بایت‌های ذخیره‌شده بیشتر می‌شود.
- **Level 4:** گونهٔ latent چندسر، keyها و valueها را در یک latent کم‌رتبه فشرده می‌کند. در ازای صرفه‌جویی بیشتر، چه چیزی را قربانی می‌کند؟ Expected: محاسبات را؛ چون هنگام اجرای attention باید latent دوباره به keyها و valueهای کامل projection شود.

## Wrong answers

- "گروه‌بندی بدون افت است، چون میانگین، میانگین keyها را حفظ می‌کند." سرهای جداگانه از بین می‌روند؛ queryها در برابر همان سرها آموزش دیده‌اند، پس کیفیت تا زمان سازگارشدن مدل افت می‌کند.
- "cache به نسبت تعداد سرهای query به تعداد کل سرها کوچک می‌شود." فقط سرهای key و value در cache قرار می‌گیرند؛ ضریب برابر است با تعداد قدیمی سرهای key و value تقسیم بر تعداد جدیدشان.
- "سرها را جمع کنید تا هیچ اطلاعاتی از دست نرود." جمع، keyها را به‌اندازهٔ تعداد سرهای گروه مقیاس می‌دهد و امتیازها را از بازه‌ای که softmax با آن آموزش دیده خارج می‌کند.

## Taught in

درس [multi-head attention](/learn/transformers-deep-dive/multi-head-attention) پیشینهٔ grouped-query و ضریب کاهش cache را توضیح می‌دهد و [تمرین grouped-query](/practice/grouped-query-attention) گروه‌بندی checkpoint چندسر را پیاده‌سازی می‌کند.
