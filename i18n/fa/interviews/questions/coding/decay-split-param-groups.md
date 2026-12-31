---
id: decay-split-param-groups
title: Which parameters get weight decay
card: coding
kind: code-reading
level: 3
roles: [applied-ai-engineer, inference-engineer, ai-data-engineer]
rounds: [coding, ml-depth]
tags: [adamw, weight-decay, parameter-groups, layernorm]
minutes: 10
lessons: [phases/19-capstone-projects/36-training-loop-eval]
manuals: []
practice: [adam-step]
cheatsheet: [optimizers-schedules, gpt-from-scratch-training]
related: [coding/adamw-decoupled-decay, coding/rmsnorm-vs-layernorm]
updated: 2026-11-03
---

اجرای آموزش در چند هزار گام اول سالم به‌نظر می‌رسد، اما بعد loss شروع به افزایش می‌کند و نمونه‌ها افت می‌کنند. optimizer با یک گروه پارامتر ساخته شده است:

```python
optimizer = AdamW(model.parameters(), lr=lr, weight_decay=weight_decay)
```

تابعی بنویسید که گروه‌های پارامتر را درست بسازد و توضیح دهید کدام tensorها باید از decay مستثنا شوند و چرا.

## Short answer

decay باید روی tensorهای ماتریسی اعمال شود؛ یعنی وزن‌های لایه‌های خطی و جدول‌های embedding، نه روی scaleهای نرمال‌سازی یا biasها. decay دادن به scale در LayerNorm طی هزاران گام آن را به‌سمت صفر می‌کشاند تا نرمال‌سازی از کار بیفتد؛ این با خرابیِ دیرهنگام سازگار است. پارامترها را بر اساس شکل به گروه‌های decay و بدون decay تقسیم کنید و هر دو را به optimizer بدهید.

## Full answer

### تقسیم‌بندی

```python
def build_param_groups(model, weight_decay):
    decay, no_decay = [], []
    for name, p in model.named_parameters():
        if not p.requires_grad:
            continue
        (decay if p.dim() >= 2 else no_decay).append(p)
    return [
        {"params": decay, "weight_decay": weight_decay},
        {"params": no_decay, "weight_decay": 0},
    ]
```

tensor دوبعدی یا بزرگ‌تر، ماتریس وزن یا جدول embedding است. tensor یک‌بعدی scale یا shift است؛ این دسته پارامترهای LayerNorm و همهٔ biasها را هم شامل می‌شود. قانون مبتنی بر بُعد ساده است و با روش استاندارد هم‌خوانی دارد.

### چرا decay دادن به scale مضر است؟

weight decay در هر گام همهٔ پارامترهای مشمول decay را به‌سمت صفر می‌کشد. وزن خطی از جهت‌های مختلف فشار گرادیان می‌گیرد و این کشش نقش منظم‌سازی دارد. اما scale در LayerNorm فقط یک وظیفه دارد: تعیین بزرگی فعال‌سازی‌های نرمال‌شده. کشش پیوسته به‌سمت صفر، جریان باقیماندهٔ هر بلوک را آن‌قدر کوچک می‌کند که سیگنال برای لایه‌های بعدی کافی نیست. این اثر به‌آرامی انباشته می‌شود و به همین دلیل اجرا در ابتدا خوب به‌نظر می‌رسد.

### چرا decay دادن به bias هدر دادن است؟

از نظر ریاضی decay دادن به bias بی‌ضرر است، اما چرخه‌های به‌روزرسانی را صرف پارامتری می‌کند که منظم‌سازی لازم نیست کنترلش کند. تقسیم‌بندی، bias را همراه با scaleها کنار می‌گذارد.

### چطور تقسیم‌بندی را آزمایش کنیم؟

یک تست واحد می‌تواند پارامترهای نام‌گذاری‌شده را پیمایش کند و بررسی کند که هر scale و bias در گروه بدون decay و هر وزن خطی و embedding در گروه decay قرار گرفته باشد. درس حلقهٔ آموزش دقیقاً همین تست را به‌عنوان تمرین اول فهرست می‌کند.

## Follow-ups

- **Level 3:** سرِ مدل زبانی به embedding توکن‌ها متصل است. در کدام گروه قرار می‌گیرد و چند بار؟ Expected: یک‌بار، در گروه decay، چون همان tensor جدول embedding است.
- **Level 3:** مدلی به‌جای LayerNorm از RMSNorm استفاده می‌کند. آیا قانون فرق می‌کند؟ Expected: نه؛ وزن RMSNorm یک‌بعدی است و خارج از گروه decay می‌ماند.
- **Level 4:** چرا مشکل در اواخر آموزش ظاهر می‌شود، نه از همان ابتدا؟ Expected: decay در هر گام scale را به‌اندازهٔ کسری کوچک کاهش می‌دهد؛ بنابراین آسیب طی هزاران گام انباشته می‌شود و بعد فعال‌سازی‌ها بیش‌ازحد کوچک می‌شوند.

## Wrong answers

- "طبق تعریف، weight decay روی همهٔ وزن‌ها اعمال می‌شود." روش استاندارد، tensorهای نرمال‌سازی و bias را مستثنا می‌کند؛ اعمال decay به همه‌چیز به‌مرور نرمال‌سازی را مختل می‌کند.
- "بر اساس نام پارامتر تصمیم بگیرید و هر چیزی را که bias نام دارد مستثنا کنید." نام‌ها در پیاده‌سازی‌های مختلف فرق دارند؛ قانون مبتنی بر بُعد قابل‌اتکاتر است.
- "weight decay را آن‌قدر کم کنید تا اجرا پایدار شود." مقدار کمتر، روند تغییر را کند می‌کند؛ اما همچنان scaleها را به‌سمت صفر می‌کشد.

## Taught in

درس [حلقهٔ آموزش](/learn/capstone-projects/training-loop-eval) تقسیم‌بندی دوگروهی AdamW و تست آن را تعریف می‌کند و [تمرین Adam](/practice/adam-step) decay جداشده‌ای را پیاده‌سازی می‌کند که این گروه‌ها به آن داده می‌شوند.
