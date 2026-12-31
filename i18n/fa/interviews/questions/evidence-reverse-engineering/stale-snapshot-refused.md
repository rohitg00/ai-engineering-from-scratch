---
id: stale-snapshot-refused
title: profile_mismatch after an upgrade and a rename
card: evidence-reverse-engineering
kind: debug
level: 2
roles: [agentic-ai-engineer, ai-evaluation-reliability-engineer, ai-data-engineer]
rounds: [debugging, system-design]
tags: [reverse-engineering, cache, snapshot, analysis-profile, invalidation]
minutes: 8
lessons: [phases/13-tools-and-protocols/35-evidence-confidence-and-unknowns]
manuals: [reverse-engineering-101#s-snapshots-and-the-answer-cache]
practice: []
cheatsheet: [reverse-engineering]
related: [evidence-reverse-engineering/evidence-id-excludes-the-path]
updated: 2026-11-03
---

پس از ارتقای ابزار، فراخوانی `open_binary` با snapshot ذخیره‌شده، `profile_mismatch` را برمی‌گرداند، با اینکه SHA-256 هدف و provider تغییر نکرده‌اند. همان صبح، همکارم نام یک تابع را تغییر داد و بعدتر `close_binary` با مسیر snapshot با پیام «Analysis snapshots are unavailable because analysis metadata may have changed» شکست خورد. هر دو رد شدن را توضیح بده و بگو snapshot چیست و چه چیزی نیست.

## Short answer

کلید cache رشتهٔ `query_` به‌علاوهٔ یک SHA-256 از هویت target، binding، عملیات و پارامترهاست. binding شامل digest پروفایل تحلیل است که از 25 رشتهٔ نسخهٔ پارامترها به دست می‌آید؛ ارتقا دو مقدار از آن‌ها را تغییر داد، پس digest عوض شد و هیچ ورودی ذخیره‌شده‌ای نمی‌تواند تطبیق کند. import این وضعیت را به‌صورت `profile_mismatch` گزارش می‌کند. تغییر نام، یک فراخوانی تغییردهنده است و session پیش از dispatch شدن فراخوانی، cache را خالی و یک flag را تنظیم می‌کند؛ این کار حتی وقتی پاسخ خطا می‌دهد هم انجام می‌شود، چون پاسخ ناموفق ثابت نمی‌کند که write هرگز به provider نرسیده است. بنابراین export رد می‌شود و راه‌حل این است که evidence bundle را export کنید، بدون snapshot ببندید و دوباره باز کنید. snapshot فایلی از پاسخ‌های دقیقِ گذشته به‌همراه evidence bundle آن‌هاست، نه یک پایگاه دادهٔ ذخیره‌شده از provider.

## Full answer

### سه چیز متفاوت که snapshot نامیده می‌شوند

target snapshot نسخهٔ خصوصی‌ای است که launcher به‌صورت فقط‌خواندنی import می‌کند و هنگام بستن حذف می‌کند؛ هیچ‌چیزی از تحلیل در آن باقی نمی‌ماند و هر session جدید دوباره target را import می‌کند. cache مربوط به snapshot تحلیل در حافظه، حداکثر 10,000 ورودی را برای یک هویت target نگه می‌دارد. فایل snapshot همان چیزی است که `close_binary` می‌نویسد و `open_binary` می‌خواند: هویت target، binding مربوط به provider، ورودی‌های cache و evidence bundle مربوط به session. فقط query دقیقی که شرایط لازم را داشته باشد می‌تواند نتیجه‌ای را دوباره استفاده کند؛ query جدید یا زنده همچنان provider را اجرا می‌کند.

### شرایط لازم و شکل cache hit

یک فراخوانی زمانی واجد شرایط است که عملیات آن stateful نباشد، در صورت لزوم document یا address خود را مشخص کند، هیچ artifactای را تغییر ندهد و cache policy آن `snapshot` باشد. cache hit بدون تماس با provider برمی‌گردد و یک محدودیت اضافه می‌کند: «از یک snapshot تحلیل REA محلی بارگذاری شده است؛ این فراخوانی provider را دوباره اجرا نکرد.» رکورد replayشده به مسیر target بازشدهٔ فعلی متصل می‌شود و `evidence_id` خود را حفظ می‌کند، چون مسیر خارج از hash است. اندازه‌گیری‌های درس این نکته را روشن می‌کنند: query اول با import تازه 8.6 s طول کشید؛ query دیگری روی همان snapshot، چون cache miss بود، 8.5 s طول کشید؛ و تکرار همان query، رکورد یکسانی با id یکسان را در 2.1 s برگرداند.

### بارگذاری یعنی بررسی کامل

ورودی‌ها باید به ترتیب canonicalِ id باشند؛ id هر query دوباره محاسبه و تطبیق داده شود؛ هیچ idای تکراری نباشد؛ و هر ورودی باید در bundle یک رکورد شواهد با همان profile و نتیجه داشته باشد. اگر bundle رکوردی برای target دیگری داشته باشد، کل فایل رد می‌شود. نوشتن فایل atomic و دسترسی به آن فقط برای مالک است.

### چرا ترتیب invalidation مهم است

نسخهٔ فعلی ابتدا cache را invalid می‌کند و بعد provider را فراخوانی می‌کند؛ نسخهٔ قبلی فقط پس از فراخوانی موفق cache را invalid می‌کرد. مستندات قانون را روشن کرده‌اند: نوشتن metadata، cache مربوط به session فعال را خالی می‌کند، حتی اگر پاسخ فراخوانی خطا باشد، چون ممکن است provider از قبل write را اعمال کرده باشد.

## Follow-ups

- **Level 2:** برای یک تابع `analyze_function` را cache کردی و بعد دربارهٔ تابع دیگری پرسیدی. چرا cache miss شد؟ Expected: پارامترها بخشی از کلید هستند؛ پس فقط همان پرسش دقیقاً یکسان replay می‌شود.
- **Level 3:** چرا پس از موفقیت فراخوانی تغییردهنده cache را invalid نمی‌کنیم؟ Expected: پاسخ ناموفق rollback را ثابت نمی‌کند؛ بنابراین cacheای که پس از خطا نگه داشته شده باشد، ممکن است پاسخی دربارهٔ پایگاه داده‌ای replay کند که تغییر کرده است.
- **Level 3:** خواننده چطور می‌تواند بفهمد رکورد replay شده یا تازه است؟ Expected: جملهٔ محدودیت اضافه‌شده می‌گوید که provider دوباره اجرا نشده است.
- **Level 4:** پس از رد شدن به‌دلیل ارتقا، اقدام درست چیست؟ Expected: تحلیل را با profile جدید دوباره اجرا کنید و bundle قدیمی را به‌عنوان مدرکی دربارهٔ یک قرارداد قدیمی نگه دارید؛ برای اجبار به تطبیق، digest را ویرایش نکنید.

## Wrong answers

- "snapshot یک پروژهٔ ذخیره‌شده است؛ دوباره بازش کن." snapshot پاسخ پرسش‌های گذشته را نگه می‌دارد و پروژه هنگام بستن حذف می‌شود.
- "profile digest را تغییر بده تا ورودی‌های قدیمی تطبیق کنند." digest قراردادی را مشخص می‌کند که پاسخ‌ها بر اساس آن تولید شده‌اند؛ تطبیق اجباری، پاسخ‌های مربوط به قراردادی تغییرکرده را replay می‌کند.
- "تغییر نام فقط metadata است، پس پاسخ‌های cacheشده معتبر می‌مانند." تغییر نام یک فراخوانی تغییردهنده است؛ cache پیش از dispatch خالی می‌شود و export رد می‌شود.

## Taught in

[بخش snapshot](/manual-reverse-engineering-101/snapshots-and-the-answer-cache) کلید، شرایط لازم و ترتیب invalidation را توضیح می‌دهد؛ [درس شواهد](/learn/tools-and-protocols/evidence-confidence-and-unknowns) هم همین cache را می‌سازد و نسخهٔ ارتقایافتهٔ profile را رد می‌کند.
