---
id: sliding-window-dataset
title: Count the windows a token stream gives you
card: tokenization-decoding
kind: code-reading
level: 2
roles: [ai-data-engineer, applied-ai-engineer, inference-engineer]
rounds: [coding, ml-depth]
tags: [dataset, sliding-window, stride, shift-by-one, reproducibility]
minutes: 8
lessons: [phases/19-capstone-projects/31-tokenized-dataset-sliding-window]
manuals: []
practice: []
cheatsheet: [gpt-from-scratch-training]
related: [tokenization-decoding/read-the-decoder-round-trip]
updated: 2026-11-03
---

کد این دیتاست را از درس بخوان. `ids` کل پیکره است که به شکل یک tensor از شناسه‌های توکن ذخیره شده.

```python
@staticmethod
def count_windows(num_ids, context_length, stride):
    usable = num_ids - (context_length + 1)
    if usable < 0:
        return 0
    return 1 + usable // stride

def __getitem__(self, index):
    start = index * self.stride
    end = start + self.context_length + 1
    window = self.ids[start:end]
    return window[:-1].clone(), window[1:].clone()
```

چرا هر پنجره به یک شناسه بیشتر از طول context نیاز دارد، وقتی stride را نصف می‌کنی تعداد نمونه‌ها چطور تغییر می‌کند، و loader برای اینکه دو اجرا ترتیب یکسانی ببینند چه می‌کند؟

## Short answer

هدف، ورودی است که یک خانه به چپ شیفت داده شده؛ پس برای T شناسهٔ ورودی، T به‌علاوهٔ 1 شناسه لازم است. تعداد نمونه‌ها برابر است با 1 به‌علاوهٔ کفِ (N منهای T منهای 1) بر stride، یا اگر جریان بیش‌ازحد کوتاه باشد صفر. نصف‌کردن stride از T به T بر 2 تقریباً تعداد نمونه‌ها را دو برابر می‌کند و نیمی از هر پنجره با پنجرهٔ مجاورش مشترک می‌شود؛ stride برابر 1 تعداد را تقریباً T برابر می‌کند. loader با seed پایه به‌علاوهٔ شمارهٔ epoch یک generator را مقداردهی اولیه می‌کند؛ در نتیجه، با هر بار اجرای مجدد همان ترتیب shuffle می‌شود و هر epoch یک shuffle تازه می‌گیرد.

## Full answer

### قرارداد شکل

یک مدل زبانی علّی، `(B, T)` شناسهٔ ورودی و `(B, T)` شناسهٔ هدف می‌گیرد؛ هدف در موقعیت t همان ورودی در t به‌علاوهٔ 1 است. یک برش از T به‌علاوهٔ 1 شناسه هر دو tensor را از یک حافظه می‌سازد و اشتباهِ شیفت‌دادن را ناممکن می‌کند: `window[:-1]` و `window[1:]`.

### شمارش

```text
examples = max(0, 1 + (N - (T + 1)) // S)
```

اگر پنجرهٔ آخر نتواند T به‌علاوهٔ 1 شناسه را کامل کند، حذف می‌شود. padding هم معتبر است، اما ماسک loss را پیچیده می‌کند؛ برای همین درس آن را حذف می‌کند.

### Stride در برابر افزونگی

| Stride | هم‌پوشانی | مثال‌ها |
|---|---|---|
| T | هیچ‌کدام | حدود N بر T |
| T بر 2 | نصف هر پنجره | حدوداً دو برابر |
| 1 | تقریباً همه | حدود T برابر |

هم‌پوشانی بیشتر، مرز پنجره‌ها را جابه‌جا می‌کند؛ بنابراین مدل در هر epoch وظایف متفاوت بیشتری برای پیش‌بینی توکن بعدی می‌بیند، اما هزینهٔ محاسباتی هر epoch بالاتر می‌رود. در بیشتر اجراهای pretraining، stride را برابر طول context می‌گیرند، چون پیکره از آن بزرگ‌تر است که در یک epoch پوشش داده شود.

### حافظه

دیتاست یک نسخه از جریان شناسه‌ها را ذخیره می‌کند و نقطهٔ شروع هر پنجره را هنگام نیاز محاسبه می‌کند؛ بنابراین، هزینهٔ حافظه با تعداد نمونه‌هایی که stride ایجاد می‌کند بیشتر نمی‌شود.

### قطعی‌بودن

```python
generator = torch.Generator()
generator.manual_seed(base_seed + epoch)
```

seed پایهٔ یکسان، در هر epoch از هر اجرا ترتیب یکسانی می‌دهد و شمارهٔ epoch باعث می‌شود هر epoch یک shuffle تازه بگیرد. بدون این کار، دو اجرایی که فقط در یک hyperparameter فرق دارند، ترتیب دادهٔ متفاوتی هم خواهند داشت و منحنی‌های loss به دلایلی نامرتبط با آن تغییر از هم فاصله می‌گیرند.

## Follow-ups

- **Level 2:** چرا پنجرهٔ آخر را به‌جای حذف‌کردن padding نمی‌کنی؟ Expected: برای padding به ماسک loss نیاز است تا موقعیت‌های padding در محاسبه حساب نشوند؛ حذف‌کردن، loss را ساده نگه می‌دارد.
- **Level 3:** چرا برای هر epoch seed می‌گذاری، نه فقط یک‌بار برای هر اجرا؟ Expected: یک generator که فقط یک‌بار seed می‌گیرد و در epochهای بعدی به کارش ادامه می‌دهد هم بازتولیدپذیر است، اما برای ساخت ترتیب epoch شمارهٔ k باید همهٔ epochهای قبلی را دوباره طی کرد؛ seedگذاری با seed پایه به‌علاوهٔ شمارهٔ epoch، ترتیب epoch شمارهٔ k را مستقیماً می‌سازد؛ چیزی که اجرای ازسرگرفته‌شده به آن نیاز دارد.
- **Level 3:** هزینه و فایدهٔ stride برابر 1 چیست؟ Expected: حدود T برابر محاسبات در هر epoch و افزونگی زیاد، در برابر بیشترین تنوع مرزها.
- **Level 4:** جریان شناسه‌ها را بعد از windowing به train و validation تقسیم می‌کنی. چه مشکلی پیش می‌آید؟ Expected: پنجره‌های هم‌پوشان از مرز تقسیم عبور می‌کنند؛ پس متن validation در train هم دیده می‌شود. اول جریان را تقسیم کن و بعد برای هر بخش پنجره بساز.

## Wrong answers

- "تعداد نمونه‌ها N تقسیم بر T است." این فرمول شناسهٔ اضافهٔ هر پنجره و stride را نادیده می‌گیرد؛ فرمول هر دو را در نظر می‌گیرد.
- "seed ثابت باعث می‌شود هر epoch ترتیب یکسانی ببیند." شمارهٔ epoch به seed اضافه می‌شود؛ بنابراین هر epoch یک shuffle تازه می‌گیرد و هر اجرا بازتولیدپذیر است.
- "هدف همان پنجرهٔ ورودی است." هدف همان پنجره است که یک خانه به چپ شیفت داده شده؛ هر دو tensor از یک برش و با همان شناسه‌ها ساخته می‌شوند.

## Taught in

[پروژهٔ پایانی دیتاست پنجرهٔ لغزان](/learn/capstone-projects/tokenized-dataset-sliding-window) فرمول شمارش، برش با شیفت یک‌خانه‌ای و loader با seed را توضیح می‌دهد.
