---
id: gqa-repeat-not-tile
title: GQA that pairs query heads with the wrong group
card: coding
kind: code-reading
level: 3
roles: [inference-engineer, applied-ai-engineer]
rounds: [coding, ml-depth]
tags: [gqa, kv-heads, attention-variants]
minutes: 10
lessons: [phases/07-transformers-deep-dive/03-multi-head-attention]
manuals: []
practice: [grouped-query-attention]
cheatsheet: [attention-variants]
related: [coding/gqa-checkpoint-pooling, coding/split-heads-reshape]
updated: 2026-11-03
---

یک پیاده‌سازی GQA با این خط، سرهای key و value را تا تعداد سرهای query تکرار می‌کند؛ در اینجا شکل `kv` برابر است با batch، groups، tokens، head size:

```python
kv_full = np.tile(kv, (1, n_heads // n_kv_heads, 1, 1))
```

شکل‌ها با هم جور درمی‌آیند، اما خروجی‌ها برای هر پیکربندی با بیش از یک گروه نادرست‌اند. توضیح بده کدام سر query در نهایت به کدام گروه وصل می‌شود و بسط درست را بنویس.

## Short answer

تایل‌کردن، کل بلوک گروه‌ها را تکرار می‌کند؛ بنابراین سر query `h` گروه `h` را می‌خواند، به‌صورت پیمانه‌ای نسبت به تعداد گروه‌ها. قرارداد این است که سرهای query متوالی یک گروه را به اشتراک می‌گذارند: سر `h` گروه `h` را می‌خواند که با ضریب تکرار تقسیمِ صحیح شده است. به‌جای تایل‌کردن بلوک، هر گروه را در جای خودش در امتداد محور head تکرار کن.

## Full answer

### دو چیدمان

با چهار سر query و دو گروه، ضریب تکرار دو است. بسط درست دنبالهٔ گروه‌های `0, 0, 1, 1` را می‌دهد: دو سر query اول گروه صفر را به اشتراک می‌گذارند و دو سر بعدی گروه یک را. تایل‌کردن `0, 1, 0, 1` را می‌دهد؛ بنابراین سرهای یک و دو جفت‌هایشان را عوض می‌کنند. هر سر همچنان تانسور key و value با شکل درست دارد؛ به همین دلیل هیچ بررسیِ شکلی خطا نمی‌دهد، اما نیمی از سرها با keyهای اشتباه attention می‌گیرند.

### اصلاح

```python
def repeat_kv(kv, n_heads):
    B, G, T, d_head = kv.shape
    if n_heads % G:
        raise ValueError("query heads must be a multiple of kv heads")
    r = n_heads // G
    return np.repeat(kv, r, axis=1)
```

`np.repeat` در امتداد محور group، هر گروه را `r` بار کنار خودش کپی می‌کند و نگاشتِ مبتنی بر تقسیمِ صحیح را می‌سازد. بررسی بخش‌پذیری باید همین‌جا انجام شود، چون ضریب تکرارِ غیرصحیح بی‌سروصدا بریده می‌شود و سرها را حذف می‌کند.

### چرا این نگاشت یک قرارداد است، نه یک انتخاب

وزن‌های projection در checkpoint آموزش‌دیده با یک نگاشت مشخص یاد گرفته شده‌اند. درس multi-head روند تکامل را توضیح می‌دهد: multi-head attention با یک گروه برای هر سر، multi-query attention با یک گروه مشترک، و حالت گروه‌بندی‌شدهٔ بین این دو که در آن `r` سر اول به گروه صفر وصل‌اند. مدلی که با میانگین‌گیری از سرهای متوالی از وزن‌های multi-head تبدیل شده، فقط وقتی درست کار می‌کند که attention هم گروه‌ها را به همان ترتیب متوالی بخواند.

### چرا وجود دارد

در cache فقط `G` سر key و value نگه‌داری می‌شود، نه `H`؛ در نتیجه cache به‌اندازهٔ ضریب `H / G` کوچک‌تر می‌شود، درحالی‌که کیفیت به multi-head attention استاندارد نزدیک می‌ماند. مثال درس، یک مدل بزرگ و متن‌باز است که 64 سر query را در برابر فقط 8 گروه مشترک قرار می‌دهد.

## Follow-ups

- **Level 3:** اگر یک گروه داشته باشیم، تابع چه چیزی محاسبه می‌کند؟ Expected: multi-query attention؛ همهٔ سرهای query از یک سر key و value مشترک استفاده می‌کنند.
- **Level 3:** ضریب مقیاس‌دهی بعد از تکرار از کجا می‌آید؟ Expected: از جذر اندازهٔ head؛ درست مثل multi-head attention. تقسیم بر جذرِ کل عرض، یک باگ رایجِ جداگانه است.
- **Level 4:** یک framework چطور از materialize کردن نسخه‌های تکراری جلوگیری می‌کند؟ Expected: محور group را داخل attention kernel پخش می‌کند، یا فراخوانی attention مستقیماً تعداد کمتری سر key و value می‌پذیرد؛ بنابراین حافظه فقط گروه‌ها را نگه می‌دارد.

## Wrong answers

- "وقتی شکل‌ها با هم جور باشند، tile و repeat نتیجهٔ یکسانی می‌دهند." آن‌ها تخصیص‌های متفاوتی میان سرها و گروه‌ها می‌سازند؛ فقط یکی با وزن‌های آموزش‌دیده سازگار است.
- "از میانگین گروه‌ها استفاده کن و برای همهٔ سرها یک تانسور key به کار ببر." این کار مدل را به multi-query attention تبدیل می‌کند، اما وزن‌هایش برای آن آموزش ندیده‌اند.
- "نگاشت مهم نیست، چون attention نسبت به جایگشت ناورداست." attention نسبت به keyهای داخل یک head ناورداست، نه نسبت به این‌که یک سر query کدام سر key را بخواند.

## Taught in

[درس multi-head attention](/learn/transformers-deep-dive/multi-head-attention) گونهٔ grouped-query و روش تکرار آن را توضیح می‌دهد و [تمرین grouped-query](/practice/grouped-query-attention) نگاشت سرها به گروه‌ها را می‌سنجد.
