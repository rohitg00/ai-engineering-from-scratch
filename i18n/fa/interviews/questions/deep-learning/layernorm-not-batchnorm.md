---
id: layernorm-not-batchnorm
title: Why transformers normalize across features, not the batch
card: deep-learning
kind: tradeoff
level: 3
roles: [inference-engineer, applied-ai-engineer, ai-data-engineer]
rounds: [ml-depth, design-review]
tags: [normalization, layer-norm, batch-norm, rmsnorm, transformers]
minutes: 12
lessons: [phases/03-deep-learning-core/07-regularization]
manuals: []
practice: [layer-norm-rms-norm, batch-norm]
cheatsheet: [deep-learning-training]
related: [deep-learning/train-mode-and-eval-mode, deep-learning/inverted-dropout-scale]
updated: 2026-11-03
---

یک تیم دستورالعمل آموزش بینایی ماشین را برای transformer به کار می‌گیرد و batch normalization را نگه می‌دارد. آموزش ناپایدار است و تولید متن با یک توالی در هر بار، خروجی بی‌معنی می‌دهد. توضیح دهید چرا transformerها به‌جای آن از layer normalization استفاده می‌کنند و چه زمانی یک قدم جلوتر می‌روید و RMSNorm را انتخاب می‌کنید.

## Short answer

Batch normalization هر ویژگی را در بُعد batch نرمال می‌کند؛ بنابراین آمارش به اندازهٔ batch و به توالی‌هایی که در یک batch کنار هم قرار گرفته‌اند وابسته است. در batchهای کوچک این آمار پرنویز است و در batch یک‌تایی بی‌معنا می‌شود؛ ضمن اینکه مسیرهای آموزش و inference با هم فرق دارند. Layer normalization در بُعد ویژگی‌های یک نمونه نرمال‌سازی می‌کند؛ بنابراین به batch وابسته نیست و در هر دو حالت یکسان عمل می‌کند، چیزی که توالی‌های با طول متغیر و تولید توالی‌به‌توالی به آن نیاز دارند. RMSNorm حذف میانگین و پارامتر انتقال را کنار می‌گذارد، دقت را حفظ می‌کند و هزینهٔ normalization را حدود 10 درصد کاهش می‌دهد؛ به همین دلیل بیشتر مدل‌های زبانی بزرگ جدید از آن استفاده می‌کنند.

## Full answer

### Batch normalization و دو وابستگی‌اش

Batch normalization برای هر ویژگی، میانگین batch را کم می‌کند، بر انحراف معیار batch به‌علاوهٔ epsilon تقسیم می‌کند و سپس مقیاس gamma و انتقال beta را که یادگرفتنی‌اند اعمال می‌کند. دو پیامد دارد. اول اینکه خروجی یک نمونه به نمونه‌های دیگر همان batch وابسته است. درس اندازهٔ حدود 32 را به‌عنوان حد پایین مطرح می‌کند؛ کمتر از آن، آمار پرنویز است و در batch یک‌تایی واریانس صفر می‌شود. دوم اینکه inference به batch دسترسی ندارد، بنابراین از میانگین‌های متحرکی استفاده می‌کند که با momentum برابر 0.1 حین آموزش جمع‌آوری شده‌اند؛ این یعنی مسیر کد دومی داریم که خودش منبع دیگری برای باگ است. مدل‌های دنباله‌ای با هر دو مشکل مواجه‌اند: طول‌ها متغیر است، حافظه اندازهٔ batch را محدود می‌کند و تولید متن هر بار یک توالی را اجرا می‌کند.

### Layer normalization

Layer normalization میانگین و واریانس را روی D ویژگیِ یک نمونه محاسبه می‌کند و فقط همان نمونه را نرمال می‌کند. وابستگی به batch ندارد، میانگین متحرک نمی‌خواهد و محاسبه‌اش در آموزش و inference یکسان است. Transformerها آن را پیرامون هر بلوک attention و هر بلوک feed-forward اعمال می‌کنند: در چیدمان Post-LN بعد از بلوک‌ها و در چیدمان Pre-LN پیش از آن‌ها. درس اشاره می‌کند که Pre-LN آموزش پایدارتری دارد.

### RMSNorm

RMSNorm بر جذر میانگین مربعات ویژگی‌ها تقسیم می‌کند و حاصل را در gamma ضرب می‌کند. در این روش میانگین کم نمی‌شود و beta هم وجود ندارد. ایدهٔ اصلی این است که مرکزدهی مجدد دقت چندانی اضافه نمی‌کند و هزینهٔ محاسباتی دارد؛ حذف آن دقت را حفظ می‌کند و سربار normalization را حدود 10 درصد کاهش می‌دهد. در مقیاس میلیاردها پارامتر، این صرفه‌جویی واقعی است و بیشتر مدل‌های زبانی بزرگ مدرن از آن استفاده می‌کنند.

### چرا batch normalization اصلاً مفید است؟

توضیح اولیهٔ منتشرشده، یعنی internal covariate shift، نادرست تشخیص داده شده است. بهبود از هموارتر شدن سطح تابع زیان و پیش‌بینی‌پذیرتر شدن گرادیان‌ها می‌آید و به optimizer اجازه می‌دهد گام‌های بزرگ‌تری بردارد. Layer normalization و RMSNorm همین اثر را بدون وابستگی به batch فراهم می‌کنند.

## Follow-ups

- **Level 3:** Batch normalization هنگام inference به چه چیزی نیاز دارد که layer normalization به آن نیاز ندارد؟ Expected: به میانگین‌های متحرکِ میانگین و واریانس که حین آموزش جمع‌آوری شده‌اند؛ layer normalization آمار را از خود نمونه محاسبه می‌کند.
- **Level 3:** بلوک transformer، normalization را کجا قرار می‌دهد؟ Expected: در Post-LN بعد از هر بلوک attention و feed-forward، یا در Pre-LN پیش از آن‌ها؛ Pre-LN آموزش پایدارتری دارد.
- **Level 4:** RMSNorm چه چیزهایی را حذف می‌کند و هزینه‌اش چیست؟ Expected: حذف میانگین و پارامتر انتقال را؛ درس گزارش می‌کند که دقت یکسان می‌ماند و سربار normalization حدود 10 درصد کمتر می‌شود.
- **Level 4:** چرا توضیح اولیهٔ batch normalization دیگر پذیرفته نیست؟ Expected: پژوهش‌های بعدی نشان دادند که بهبود از هموارتر شدن سطح تابع زیان و کوچک‌تر شدن ثابت‌های Lipschitz می‌آید و به optimizer اجازه می‌دهد گام‌های بزرگ‌تری بردارد.

## Wrong answers

- "Batch normalization فقط به batch بزرگ‌تری نیاز دارد." تولید متن هر بار یک توالی را اجرا می‌کند و طول توالی‌ها هم متغیر است؛ راه‌حل، normalizationی است که در بُعد batch محاسبه نشود.
- "Layer normalization منظم‌ساز ضعیف‌تری است، پس یک راه‌حل میانه محسوب می‌شود." این روش روی ویژگی‌ها نرمال‌سازی می‌کند؛ برای توالی‌ها محور مناسبی است و ناهمخوانی بین آموزش و inference را از بین می‌برد.
- "RMSNorm تقریبی است و دقت را کاهش می‌دهد." درس همان دقت را گزارش می‌کند؛ بازمرکزدهی تأثیر کمی دارد و هزینهٔ محاسباتی ایجاد می‌کند.

## Taught in

[درس منظم‌سازی](/learn/deep-learning-core/regularization) هر سه نوع نرمال‌سازی را پیاده‌سازی می‌کند و دلیل انتخاب ترنسفورمرها را توضیح می‌دهد.
