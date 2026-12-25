---
id: split-heads-reshape
title: Split heads with the right shape and the wrong numbers
card: coding
kind: code-reading
level: 2
roles: [applied-ai-engineer, inference-engineer, ai-data-engineer]
rounds: [coding, debugging]
tags: [multi-head-attention, reshape, transpose]
minutes: 8
lessons: [phases/07-transformers-deep-dive/03-multi-head-attention]
manuals: []
practice: [multi-head-split-merge]
cheatsheet: [transformers-attention]
related: [coding/output-projection-missing, coding/gqa-repeat-not-tile]
updated: 2026-11-03
---

در یک پیاده‌سازی، تنسوری با شکل batch, tokens, features با یک فراخوانی به headها تقسیم می‌شود:

```python
def split_heads(x, n_heads):
    B, T, D = x.shape
    return x.reshape(B, n_heads, T, D // n_heads)
```

آزمون شکل قبول می‌شود، اما همهٔ آزمون‌های attention شکست می‌خورند. توضیح بده تابع واقعاً چه تغییری در داده‌ها ایجاد کرده و نسخهٔ درست را بنویس.

## Short answer

عملیات reshape به‌تنهایی فقط حافظه را بازتفسیر می‌کند. ترتیب بایت‌ها را حفظ می‌کند و برچسب‌های تازه‌ای به آن‌ها می‌دهد؛ بنابراین محور head به‌جای برش‌زدن محور ویژگی‌ها، از میان توکن‌ها و ویژگی‌ها می‌گذرد. تقسیم درست ابتدا شکل را به batch, tokens, heads, head size تغییر می‌دهد و سپس محورهای token و head را جابه‌جا می‌کند؛ در نتیجه head `h` برای هر توکن، یک بلوک پیوسته از `d_head` ستون مجاور را در اختیار دارد.

## Full answer

### باگ چه می‌کند

در حافظهٔ سطری (row-major)، ابتدا ویژگی‌های توکن صفر، بعد ویژگی‌های توکن یک و به همین ترتیب ذخیره می‌شوند. تغییر مستقیم شکل به batch, heads, tokens, head size آن فهرست تخت را به بخش‌های مساوی تقسیم می‌کند. در نتیجه، «head» اول `T` ضرب‌در `d_head` عدد اول را می‌گیرد؛ یعنی بردارهای کامل ویژگیِ چند توکن اول، نه بخشی از ویژگی‌های هر توکن. شکل‌ها با هم جور درمی‌آیند، اما اعداد به‌هم می‌ریزند.

### اصلاح

```python
def split_heads(x, n_heads):
    B, T, D = x.shape
    if D % n_heads:
        raise ValueError("features must divide into heads")
    d_head = D // n_heads
    return x.reshape(B, T, n_heads, d_head).transpose(0, 2, 1, 3)


def merge_heads(x):
    B, H, T, d_head = x.shape
    return x.transpose(0, 2, 1, 3).reshape(B, T, H * d_head)
```

ابتدا شکل را به batch, tokens, heads, head size تغییر بده؛ این کار فقط محور آخر را تقسیم می‌کند. بعد محورها را جابه‌جا کن تا محور head پیش از محور token بیاید. برای ادغام، همین دو عملیات را به ترتیب معکوس انجام بده. یک reshape و یک transpose، بدون حلقه؛ نسخهٔ فریم‌ورک هم در پشت صحنه همین کار را انجام می‌دهد.

### نسخهٔ strideدارِ این باگ

در نسخهٔ نادرست دومی، head `h` ستون‌های `h`، `h + H`، `h + 2H` و همین‌طور به بعد را می‌گیرد. این کار محور ویژگی‌ها را برش می‌زند؛ بنابراین attention جداگانهٔ هر head اجرا می‌شود، اما با قراردادی که در آن هر head یک بلوک پیوسته از ستون‌ها را در اختیار دارد سازگار نیست. در نتیجه، checkpoint آموزش‌دیده با چیدمان استاندارد دیگر در آن بارگذاری نمی‌شود.

### روش آزمودنش

`merge_heads(split_heads(x, H))` باید دقیقاً `x` را برگرداند و `split_heads(x, H)[b, h, t, j]` باید با `x[b, t, h * d_head + j]` برابر باشد. آزمون دوم همان آزمونی است که در هر دو نسخهٔ نادرست شکست می‌خورد.

## Follow-ups

- **Level 2:** چرا آزمون رفت‌وبرگشت، باگ reshape ساده را پیدا می‌کند؟ Expected: `merge_heads` پیش از reshape، محورهای head و token را جابه‌جا می‌کند؛ بنابراین reshape ساده را خنثی نمی‌کند و ویژگی‌ها با ترتیب دیگری برمی‌گردند. فقط اگر ادغام هم با reshape ساده نوشته شود، باگ پنهان می‌ماند.
- **Level 2:** ضریب مقیاس بعد از تقسیم چه می‌شود؟ Expected: ریشهٔ دومِ اندازهٔ head، نه ریشهٔ دومِ کل بُعد ویژگی‌ها.
- **Level 3:** بعد از تقسیم، attention چطور هم‌زمان برای همهٔ headها اجرا می‌شود؟ Expected: با یک batched matmul روی محورهای ابتدایی batch و head؛ بنابراین اضافه‌کردن headها به kernel launch بیشتری نیاز ندارد.

## Wrong answers

- "برای اندازه‌های برابر، reshape همان transpose است." reshape برچسب‌های حافظه را عوض می‌کند؛ transpose ترتیب آن را جابه‌جا می‌کند.
- "هر نوع تقسیمی درست است، به‌شرطی که ادغام آن را برگرداند." آزمون‌های attention و هر checkpoint بارگذاری‌شده به این وابسته‌اند که هر head یک بلوک از ستون‌های مجاور را در اختیار داشته باشد.
- "روی headها حلقه بزن و ستون‌ها را برش بزن." درست است، اما کند است؛ reshape و transpose در دو عملیات به همان نتیجه می‌رسند.

## Taught in

درس [multi-head attention](/learn/transformers-deep-dive/multi-head-attention) جفت عملیات تقسیم و ترکیب را به‌صورت reshape و سپس transpose توضیح می‌دهد و [تمرین تقسیم و ادغام](/practice/multi-head-split-merge) تک‌تک عناصر بخش‌های حاصل از تقسیم را بررسی می‌کند.
