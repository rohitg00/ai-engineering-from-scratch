---
id: vlm-three-parts
title: The three parts of a vision-language model
card: multimodal
kind: concept
level: 1
roles: [applied-ai-engineer, forward-deployed-ai-engineer]
rounds: [screen, ml-breadth]
tags: [vlm, projector, vision-encoder, alignment]
minutes: 8
lessons: [phases/04-computer-vision/25-vision-language-models, phases/19-capstone-projects/60-projection-layer-modality-align, phases/12-multimodal-ai/05-llava-visual-instruction-tuning]
manuals: []
practice: []
cheatsheet: [vlm-architectures, vlm-from-scratch]
related: [multimodal/train-only-the-projector, multimodal/image-tokens-per-image]
updated: 2026-11-03
---

معماری استاندارد یک مدل vision-language را که به پرسش‌هایی دربارهٔ تصویر پاسخ می‌دهد رسم کنید. سه بخش آن را نام ببرید، بگویید هرکدام چه چیزی فراهم می‌کنند و مشخص کنید انتظار دارید تیم هنگام fine-tune کردن با چند هزار تصویر برچسب‌خورده کدام بخش را آموزش دهد.

## Short answer

یک vision encoder، یک projector و یک language model. Encoder که یک vision transformer ازپیش‌آموزش‌دیده است، تصویر را به توکن‌های patch تبدیل می‌کند. Projector، یک MLP کوچک دو تا چهارلایه یا یک پل مبتنی بر query، آن توکن‌ها را به فضای embedding مدل زبانی نگاشت می‌کند تا جای یک توکن جای‌نگهدار را در prompt بگیرند. Decoder زبانی، توکن‌های تصویر و متن را به‌صورت یک توالی واحد می‌خواند و پاسخ را می‌نویسد؛ در بیشتر fine-tuneها، encoder و مدل زبانی ثابت می‌مانند یا adapter می‌گیرند و آموزش در projector انجام می‌شود.

## Full answer

### سه بخش

1. Vision encoder. یک vision transformer ازپیش‌آموزش‌دیده که با روش کنتراستیو یا خودنظارتی آموزش دیده است، برای هر patch یک توکن تولید می‌کند. با ورودی 336 پیکسلی و patchهای 14 پیکسلی، مدل مرجع 576 توکن با پهنای 1024 دریافت می‌کند.
2. Projector. یک MLP دولایه با GELU بین لایه‌ها، از پهنای encoder به پهنای مدل زبانی؛ در مدل مرجع، 1024 به 4096 و سپس 4096. سرِ سادهٔ capstone، با ابعاد 768 به 1024 و سپس 512، حدود 1.3M پارامتر دارد.
3. Language model. مدلی decoder-only که توکن‌های تصویرِ projectionشده را به‌جای جای‌نگهدار تصویر و توکن‌های متن را پس از آن‌ها دریافت می‌کند و سپس متن تولید می‌کند.

### نحوهٔ اتصال بخش‌ها

Prompt یک توکن جای‌نگهدار تصویر دارد. پیش از گذر روبه‌جلو، embeddingهای آن جایگاه‌ها با توکن‌های بیناییِ projectionشده جایگزین می‌شوند و batch را padding می‌کنند تا تعداد توکن‌های هر نمونه یکسان باشد. مدل زبانی یک توالی واحد می‌بیند؛ هیچ‌چیز دیگری در آن تغییر نمی‌کند.

### چه چیزی آموزش می‌بیند

- مرحلهٔ اول، هم‌ترازی: encoder و مدل زبانی را ثابت نگه دارید و projector را با جفت‌های تصویر و کپشن آموزش دهید؛ loss مدل‌سازی زبان روی کپشن اعمال می‌شود. در نسخهٔ capstone، از loss هم‌ترازی cosine بین یک بردار تصویر تجمیع‌شده و یک بردار کپشن استفاده می‌شود؛ این loss در 200 گام، از حدود 1.07 به حدود 0.80 می‌رسد و فقط projector تغییر می‌کند.
- مرحلهٔ دوم، instruction tuning: مدل زبانی را، اغلب از طریق adapterها، از حالت ثابت خارج کنید؛ projector را هم قابل‌آموزش نگه دارید و روی سه‌تایی‌های تصویر، پرسش و پاسخ آموزش دهید.
- در recipeهای پیشرفته، پیش‌آموزش بزرگ‌مقیاس روی داده‌های درهم‌تنیدهٔ تصویر و متن میان این دو مرحله قرار می‌گیرد و برای تیمی کوچک دسترس‌پذیر نیست.

### چرا projector کافی است

Encoder از قبل تصویر را بازنمایی می‌کند و مدل زبانی از قبل با واژه‌ها استدلال می‌کند. کار projector این است که اولی را به زبان دومی درآورد؛ کاری که با کمی خم‌کردن فضای نمایش هم شدنی است. Encoder در capstone دارای 86M پارامتر و projector حدود 1.3M پارامتر است؛ اگر فقط projector را آموزش دهید، چندصد گام روی یک GPU کافی است.

## Follow-ups

- **Level 1:** چرا projector باید دو لایه داشته باشد، نه یک لایه؟ Expected: یک لایهٔ خطی فقط چرخش و مقیاس‌دهی می‌کند؛ غیرخطی‌بودن میان دو لایه اجازه می‌دهد نگاشت خم شود و همین برای هم‌ترازکردن ویژگی‌های بیناییِ کنتراستیو با embeddingهای مدل زبانی کافی است.
- **Level 2:** مدل زبانی به‌جای تصویر چه چیزی می‌بیند؟ Expected: به‌جای جای‌نگهدار، رشته‌ای از embeddingها را می‌بیند؛ یکی برای هر توکن patchِ projectionشده. مدل با آن‌ها مثل توکن‌ها رفتار می‌کند و پردازش ویژه‌ای برایشان ندارد.
- **Level 2:** پل با مجموعه‌ای ثابت از queryهای یادگرفتنی چه تغییری ایجاد می‌کند؟ Expected: توکن‌های patch را به تعداد ثابتی فشرده می‌کند و در ازای ایجاد گلوگاه، فضای متن را کاهش می‌دهد؛ MLP همهٔ patchها را نگه می‌دارد.
- **Level 3:** کدام بخش سقف کیفیت استدلال را تعیین می‌کند؟ Expected: مدل زبانی؛ encoder فقط ورودی آن را فراهم می‌کند، بنابراین مدل زبانی بزرگ‌تر بیش از یک پل هوشمندانه‌تر benchmarkها را بهبود می‌دهد.

## Wrong answers

- "مدل زبانی از راه cross-attention به تصویر نگاه می‌کند." در این الگو، تصویر به شکل توکن‌هایی در توالی ورودی وارد می‌شود؛ پل‌های cross-attention خانوادهٔ دیگری هستند.
- "اول vision encoder را fine-tune کنید؛ این همان بخشی است که تصویر را می‌بیند." در مرحلهٔ اول، encoder ازپیش‌آموزش‌دیده و ثابت است؛ بودجهٔ آموزشی تیم کوچک صرف projector می‌شود.
- "Projector برای انتقال تصویر باید شبکهٔ بزرگی باشد." در capstone، projector یک MLP دولایه و بسیار کوچک‌تر از encoder است و آموزش آن چند دقیقه طول می‌کشد.

## Taught in

[درس vision-language models](/learn/computer-vision/vision-language-models) الگو و سه مرحلهٔ آموزش آن را شرح می‌دهد؛ [capstone لایهٔ projection](/learn/capstone-projects/projection-layer-modality-align) پل را به‌تنهایی آموزش می‌دهد و [درس LLaVA](/learn/multimodal-ai/llava-visual-instruction-tuning) recipe مرجع را ارائه می‌کند.
