---
id: modernize-a-2017-block
title: Review a 2017-style block against today's defaults
card: transformers
kind: design
level: 3
roles: [inference-engineer, applied-ai-engineer]
rounds: [design-review, ml-depth]
tags: [transformer-block, rmsnorm, swiglu, rope, grouped-query-attention, design-review]
minutes: 12
lessons: [phases/07-transformers-deep-dive/05-full-transformer, phases/07-transformers-deep-dive/14-build-a-transformer-capstone, phases/07-transformers-deep-dive/04-positional-encoding]
manuals: []
practice: [layer-norm-rms-norm, rope]
cheatsheet: [transformers-attention]
related: [transformers/pre-norm-vs-post-norm, transformers/residual-stream-and-dropout]
updated: 2026-11-03
---

یک بلوک decoder را به ارث می‌برید که به سبک 2017 نوشته شده: layer normalization بعد از جمع residual، یک شبکهٔ feed-forward با ReLU و عرض چهاربرابر، موقعیت‌های مطلق سینوسی که به ورودی جمع شده‌اند، ترم‌های bias روی همهٔ لایه‌های خطی و multi-head attention کامل. آن را با decoderهایی که امروز در محیط production عرضه می‌شوند مقایسه کنید و برای هر تغییری که پیشنهاد می‌دهید دلیل بیاورید.

## Short answer

نرمال‌سازی را پیش از هر زیرلایه ببرید و آن را به RMSNorm تغییر دهید؛ شبکهٔ ReLU را با SwiGLU و عرضی حدود 2.6 برابر جایگزین کنید تا سه ماتریس آن با تعداد پارامترهای قبلی برابر شوند؛ سینوس را با چرخش queryها و keyها جایگزین کنید؛ biasها را حذف کنید؛ و برای کوچک‌کردن cache هنگام decode از grouped-query attention استفاده کنید. هر تغییر، جایگزینی یک تابع است و شکل tensorها تغییر نمی‌کند. شواهد: pre-norm بدون ترفندهای warmup مدل‌های عمیق را آموزش می‌دهد، مقاله‌های منتشرشدهٔ مدل‌ها برای SwiGLU حدود نیم واحد بهبود perplexity گزارش می‌کنند، چرخش موقعیت نسبی و امکانی برای context طولانی فراهم می‌کند و grouped-query حافظهٔ cache را به نسبتی برابر با تعداد headهای query به headهای key-value کاهش می‌دهد.

## Full answer

### جدول بازبینی

| مؤلفه | وضعیت فعلی | پیشنهاد | دلیل |
|---|---|---|---|
| نرمال‌سازی | LayerNorm بعد از جمع | RMSNorm پیش از زیرلایه | pre-norm پشته‌های عمیق را بدون warmup آموزش می‌دهد؛ RMSNorm با پایداری یکسان، تفریق میانگین را حذف می‌کند |
| تابع فعال‌ساز FFN | ReLU | SwiGLU | حدود 0.5 واحد بهبود perplexity در مقایسه‌های منتشرشده |
| گسترش FFN | 4 با دو ماتریس | حدود 2.6 با سه ماتریس | بودجهٔ پارامتر یکسان |
| موقعیت | سینوس روی embedding | چرخش Q و K | موقعیت نسبی به‌صورت رایگان و مبنایی برای مقیاس‌دهی به context طولانی |
| Attention | multi-head کامل | grouped-query یا latent | headهای key-value کمتر در cache، با کیفیتی تقریباً کامل |
| ترم‌های bias | بله | خیر | بهبود جزئی perplexity و مدل کوچک‌تر |

### چه چیزی ثابت می‌ماند

ساختار پایه: embedding، پشته‌ای از بلوک‌ها که هرکدام attention و FFN را به جریان residual اضافه می‌کنند، یک norm نهایی و یک head. cross-entropy با شیفت یک‌خانه‌ای. causal mask. معماری پروژهٔ نهایی درس دقیقاً همین ساختار پایه را با اجزای مدرن پیاده‌سازی می‌کند و head آن با embedding توکن مشترک است.

### چطور تغییرات را ایمن اعمال کنیم

1. هر جایگزینی را پشت یک flag قرار دهید و بعد از هر تعویض، شکل خروجی را بررسی کنید؛ همان‌طور که مرحلهٔ build درس انجام می‌دهد.
2. بلوک قدیمی و جدید را برای تعداد گام‌های ثابتی روی یک وظیفهٔ کپی کوچک آموزش دهید و loss را مقایسه کنید؛ تمرین درس از 100 گام یک وظیفهٔ آزمایشی استفاده می‌کند.
3. از فراخوانی attention بهینه‌شدهٔ framework استفاده کنید تا هرجا ورودی‌ها اجازه می‌دهند، kernel کاشی‌بندی‌شده اجرا شود.
4. پیش از head یک norm نهایی نگه دارید؛ pre-norm به آن نیاز دارد، اما post-norm نداشت.

### چه چیزهایی به آموزش دوباره نیاز دارند

همهٔ این تغییرها تابعی را که بلوک محاسبه می‌کند عوض می‌کنند؛ بنابراین نمی‌توان با ویرایش کد، checkpoint آموزش‌دیده با بلوک قدیمی را به آن‌ها منتقل کرد. grouped-query استثنایی است که در منابع پژوهشی جداگانه به آن پرداخته‌اند: می‌توان checkpoint آموزش‌دیدهٔ multi-head را تبدیل کرد و سپس fine-tune کرد.

## Follow-ups

- **Level 3:** چرا گسترش SwiGLU حدود 2.6 است، نه 4؟ Expected: به‌جای دو ماتریس سه ماتریس دارد و مقدار آن طوری انتخاب شده که تعداد کل پارامترها با شبکهٔ قبلی برابر بماند.
- **Level 3:** کدام‌یک از این شش تغییر را می‌توان بدون آموزش دوباره روی checkpoint موجود اعمال کرد؟ Expected: هیچ‌کدام به‌صورت بی‌دردسر؛ grouped-query را می‌توان تبدیل و fine-tune کرد، اما بقیه تابع را عوض می‌کنند و به آموزش نیاز دارند.
- **Level 4:** در بازبینی از تغییر چه چیزی خودداری می‌کنید؟ Expected: ساختار پایهٔ residual، causal mask و loss توکن بعدی؛ بلوک مدرن اجزا را بهبود داده، نه چارچوب را.
- **Level 4:** تیم می‌خواهد سینوس را نگه دارد چون پارامتری ندارد. پاسخ شما چیست؟ Expected: چرخش هم پارامتری ندارد، داخل attention اعمال می‌شود، فاصلهٔ نسبی را کدگذاری می‌کند و با مقیاس‌دهی مبنایش به contextهای طولانی‌تر تعمیم می‌یابد.

## Wrong answers

- "RMSNorm تقریب ارزان‌تری است که دقت را کم می‌کند." طبق درس، پایداری آن دست‌کم به‌اندازهٔ روش قبلی است و یک عملیات کمتر دارد.
- "SwiGLU پارامترهای feed-forward را دو برابر می‌کند." با عرض حدود 2.6 برابر، تعداد پارامترهای سه ماتریس آن با دو ماتریس قبلی برابر می‌شود.
- "pre-norm نیاز به هرگونه نرمال‌سازی نهایی را از بین می‌برد." برعکس، به آن نیاز پیدا می‌شود: جریان residual نرمال‌نشده است، بنابراین head به یک norm نهایی نیاز دارد.

## Taught in

[درس کامل transformer](/learn/transformers-deep-dive/full-transformer) جدول مقایسهٔ 2017 با 2026 را ارائه می‌کند، [پروژهٔ نهایی](/learn/transformers-deep-dive/build-a-transformer-capstone) بلوک مدرن را سرهم می‌کند و [درس کدگذاری موقعیتی](/learn/transformers-deep-dive/positional-encoding) چرخش را توضیح می‌دهد.
