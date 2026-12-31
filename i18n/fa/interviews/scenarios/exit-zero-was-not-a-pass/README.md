---
id: exit-zero-was-not-a-pass
title: An exit code of zero that was not a pass
card: scenarios
kind: incident
level: 4
roles: [ai-evaluation-reliability-engineer, agentic-ai-engineer]
rounds: [debugging, design-review, system-design]
tags: [evidence, bundles, ci, reverse-engineering, unknowns]
minutes: 30
lessons: [phases/14-agent-engineering/26-failure-modes-agentic]
manuals: []
practice: []
cheatsheet: []
related: [scenarios/an-empty-list-is-not-none, scenarios/plausible-is-not-equal]
updated: 2026-11-03
system:
  version: rea 6.7.0 at 27dc42d with the Ghidra provider
  model: no model; the fixtures are the ledger binaries built at -O1 and -O2
  hardware: one aarch64 Mac
source:
  - manuals/reverse-engineering-101/capture/out/00-commands.txt
  - manuals/reverse-engineering-101/capture/out/14-compare-bundles.json
  - manuals/reverse-engineering-101/capture/out/12-evidence-export.txt
  - manuals/reverse-engineering-101/capture/out/13-evidence-import.json
  - manuals/reverse-engineering-101/capture/out/13-evidence-import-rea-6.5.0.json
  - manuals/reverse-engineering-101/capture/out/11-bundles.txt
  - manuals/reverse-engineering-101/sections/5-5-compare-and-compare-functions.md
  - manuals/reverse-engineering-101/sections/5-4-evidence-bundles-export-and-import.md
  - manuals/reverse-engineering-101/sections/r-3-errors.md
---

## Situation

یک تیم، بسته‌های Evidence مربوط به یک فایل باینری منتشرشده را در version control نگه می‌دارد. یک job شبانه، build فعلی را با rea تحلیل می‌کند، یک bundle خروجی می‌گیرد، `rea compare` را با bundle شب قبل مقایسه می‌کند و وقتی فرمان با کد خروجی 0 تمام می‌شود، در کانال تیم پیام «بدون تغییر» می‌گذارد. این job سه هفته است هر شب پیام «بدون تغییر» گذاشته. بعد نسخه‌ای با سطح بهینه‌سازی متفاوت منتشر شد، اما job باز هم پیام «بدون تغییر» گذاشت. یک بازبین دو bundle را دستی باز کرد و دید حتی یک رکورد مشترک بینشان نیست.

در همان هفته دو مشکل دیگر هم پیش آمد. job برای شناسایی ویرایش‌ها از هر فایل bundle یک digest نگه می‌دارد و خروجی همکار از همان رکوردها digest متفاوتی داشت. همچنین پس از ارتقا از نسخهٔ 6.5.0، bundle آرشیوشده‌ای که کسی دست نزده بود هنگام import رد شد. از تو می‌خواهند بگویی job طی سه هفته چه چیزی را اندازه گرفته و آن را از نو طراحی کنی.

## Evidence

- [فرمان‌های import و compare به‌همراه کدهای خروجی‌شان](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/exit-zero-was-not-a-pass/evidence/the-three-commands.txt)
- [ابتدای نتیجهٔ compare](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/exit-zero-was-not-a-pass/evidence/compare-status-and-summary.txt)
- [اولین مورد از ده تغییر](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/exit-zero-was-not-a-pass/evidence/one-unresolved-record.txt)
- [محدودیت در انتهای نتیجه](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/exit-zero-was-not-a-pass/evidence/the-closing-limitation.txt)
- [خروجی MCP و خروجی CLI از همان رکوردها](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/exit-zero-was-not-a-pass/evidence/two-exports-one-content.txt)
- [شمارش‌های import مربوط به bundleای که این نسخه نوشته](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/exit-zero-was-not-a-pass/evidence/import-of-the-current-bundle.txt)
- [import کردن bundleای که نسخهٔ قدیمی نوشته بود](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/exit-zero-was-not-a-pass/evidence/old-bundle-refused.txt)

## Questions

1. فرمان compare روی دو bundle بدون هیچ رکورد مشترکی با کد خروجی 0 تمام شد. job چه چیزی را خواند و باید چه چیزی را می‌خواند؟
2. هر تغییر با نوع `unknown` طبقه‌بندی شده و مقدار `unresolved_branch` را دارد؛ `records_removed` هم 0 است. چرا rea رکوردی را که فقط در یکی از دو طرف هست حذف‌شده محسوب نمی‌کند؟
3. دو خروجی از همان هشت رکورد، digestها و تعداد بایت‌های متفاوتی دارند. کدام digest باید در آرشیو ثبت شود و چطور بررسی می‌کنید که دو فایل شواهد یکسانی دارند؟
4. باندل قدیمی با `retryable: false` رد شد. کدام رکورد نامعتبر بود، چرا همان رکورد، و تیم با شواهدی که با نسخهٔ قدیمی ذخیره کرده چه می‌کند؟
5. قاعدهٔ تجمیع برای job شبانه را بنویسید و بگویید کدام ابزار به پرسشی پاسخ می‌دهد که job می‌خواست بپرسد.

## Walkthrough

1. **کدهای خروج را با نتایج تطبیق دهید.** رکورد فرمان `rea compare` را با کد خروج 0 نشان می‌دهد. واردکردن باندل فعلی هم با کد خروج 0 تمام می‌شود. فقط واردکردن باندل قدیمی با کد خروج 1 تمام می‌شود. کد خروج صفر از `rea compare` یعنی مقایسه اجرا شده، نه اینکه دو مجموعهٔ برابر پیدا کرده باشد. job وضعیت فرایند را حکم نهایی گرفت و خروجی را تجزیه نکرد.
2. **وضعیت و خلاصه را بخوانید.** نتیجه می‌گوید `status: "unknown"`. مقدار همهٔ شمارنده‌های `records_` برابر 0 است و `unresolved` برابر 10. پس دو باندل هیچ رکورد مشترکی ندارند، هیچ موردی بدون تغییر طبقه‌بندی نشده و هیچ موردی هم به‌عنوان تغییرکرده طبقه‌بندی نشده است. پیام «بدون تغییر» job، مقایسه‌ای را توصیف می‌کرد که اصلاً چیزی را مقایسه نکرده بود.
3. **یک تغییر را بخوانید.** اولین تغییر در سمت راست شناسه دارد و سمت چپ آن خالی است. طبقه‌بندی‌اش `unknown` و نوع نتیجه‌گیری‌اش `unresolved_branch` است. محدودیتِ این تغییر می‌گوید باندل نشانگر کامل‌بودن فهرست را ندارد؛ بنابراین عضویت یک‌طرفه ممکن است ناشی از ثبت ناقص باشد. rea نمی‌تواند رکوردی را که حذف شده از رکوردی که هرگز در آن سمت ثبت نشده تشخیص دهد، چون قالب باندل نمی‌گوید ثبت کامل بوده یا نه.
4. **محدودیت پایانی را بخوانید.** همان جمله نتیجهٔ کلی را می‌بندد: وضعیت عضویت یک‌طرفه همچنان نامشخص است. این دو باندل از دو build ساخته شده‌اند. هیچ `evidence_id`ای نمی‌تواند بین آن‌ها تطبیق پیدا کند، چون شناسه hash محتوای معنایی رکورد است و محتوا هم فایل متفاوتی را توصیف می‌کند. `rea compare` به پرسش «در این مجموعهٔ شواهد چه چیزی تغییر کرده؟» برای دو باندل از یک build پاسخ می‌دهد. برای دو build، پرسش را باید با `compare_functions`، یک تابع در هر نوبت، پاسخ داد.
5. **دو خروجی را بخوانید.** خروجی MCP و خروجی CLI محتوای JSON یکسان اما بایت‌های متفاوتی دارند: 178398 در برابر 178397 بایت. آن یک بایت، newlineای است که capture kit به نسخهٔ خودش اضافه کرده. digest canonical همان digestی است که از `rea evidence-export` می‌آید و نتیجهٔ compare هم همان digest را به‌عنوان digest باندل سمت چپ نشان می‌دهد. jobی که digest فایل‌ها را مقایسه می‌کند باید اول هر دو فایل را canonicalize کند یا محتوای JSON را مقایسه کند.
6. **دو واردسازی را بخوانید.** واردکردن باندل فعلی، 8 رکورد واردشده از 8 را گزارش می‌کند. واردکردن باندل قدیمی با `evidence_integrity_mismatch` در `records.3.evidence_id` و `retryable: false` متوقف می‌شود. بایت‌ها همان بایت‌هایی هستند که نسخهٔ قدیمی نوشته بود. قاعدهٔ hash تغییر کرده: نسخهٔ فعلی `null` `relationship_coverage` را در هویت رکورد لحاظ می‌کند، اما نسخهٔ قدیمی آن را نادیده می‌گرفت. رکوردهای 0 تا 2 پرونده‌هایی با شیء coverage هستند، پس شناسه‌هایشان هنوز تأیید می‌شوند. رکورد 3 اولین رکورد بدون coverage است، پس اولین شناسه‌ای است که اعتبارسنجی‌اش شکست می‌خورد.

## Resolution

سه هفته job فقط اندازه می‌گرفت که آیا `rea compare` می‌تواند شروع شود یا نه. وضعیت را هیچ‌وقت نمی‌خواند. طراحی جدید JSON را می‌خواند و یک قاعده را اعمال می‌کند: نتیجه‌ای با وضعیت `unknown` یا با `unresolved` بزرگ‌تر از 0، قبولی محسوب نمی‌شود و پیام تعداد را مشخص می‌کند. یک `pass` به وضعیت `unchanged` نیاز دارد و باید همهٔ رکوردها طبقه‌بندی شده باشند. job فقط باندل‌های یک build را مقایسه می‌کند. وقتی build عوض می‌شود، هر دو build را باز می‌کند و برای هر تابع موردنظر `compare_functions` را فراخوانی می‌کند؛ همچنین هشت بُعد هر رکورد را می‌خواند، همان‌طور که راهنما برای `_percent_change` و `_total` نشان می‌دهد.

آرشیو digest canonical مربوط به `rea evidence-export` را کنار هر باندل و نسخهٔ reaای که آن را نوشته نگه می‌دارد. تیم شواهد ذخیره‌شده را مهاجرت نمی‌دهد. برای باندل‌های قدیمی، نسخهٔ قدیمی را برای خواندنشان در دسترس نگه می‌دارد و شواهدی را که هنوز لازم دارد با نسخهٔ فعلی دوباره تولید می‌کند. اولین اجرای شبانه بعد از تغییر، نتیجه‌ای با `unresolved: 10` و نشان قرمز ثبت کرد؛ همان چیزی که دو build سزاوارش بودند.

## Wrong turns

- "کد خروج 0 یعنی مقایسه موفق بوده است." کد خروج می‌گوید فرمان کامل شده است. حکم نهایی در `status` است و در اینجا مقدارش `unknown` بود.
- "ده رکورد حل‌نشده در سمت راست و هیچ‌کدام در سمت چپ یعنی ده رکورد اضافه شده‌اند." باندل نشانگر کامل‌بودن ندارد، پس rea نمی‌تواند بگوید سمت چپ به‌طور کامل ثبت شده یا نه. نتیجه را نامشخص اعلام می‌کند و شما هم باید همین کار را بکنید.
- "باندل قدیمی را با محاسبهٔ دوبارهٔ شناسه‌ها و واردکردنش درست کنید." این ردشدن را نمی‌توان با تلاش دوباره رفع کرد و rea شواهد را مهاجرت نمی‌دهد. شناسه‌ای که خودتان حساب کنید دیگر مدرکی نیست که ابزار آن را نوشته باشد.
- "برای تشخیص تغییر، digest فایل‌ها را مقایسه کنید." دو خروجی معتبر از همان رکوردها فقط به‌خاطر یک newline پایانی تفاوت داشتند. digestهای canonical یا محتوای JSON را مقایسه کنید.

## Generalize

ابزاری که می‌تواند بگوید «نمی‌دانم» به خواننده‌ای نیاز دارد که این را تشخیص دهد. هر pipelineای که نتیجه را به قبولی یا مردودی تبدیل می‌کند باید فیلدی را بخواند که حکم را در خود دارد و هر مقداری غیر از قبولی را مردودی در نظر بگیرد؛ از جمله نامشخص، حل‌نشده و ردشده. نسخهٔ ابزار را کنار هر artifactای که نوشته ثبت کنید، چون قواعد هویت یک قالب ممکن است بین نسخه‌ها تغییر کند؛ و همیشه فرم‌های canonical را مقایسه کنید، نه فایل‌های خام را.

## Taught in

صفحهٔ [compare در Reverse Engineering 101](/manual-reverse-engineering-101/compare-and-compare-functions#s-compare-and-compare-functions-rea-compare-on-two-bundles) این نتیجه را می‌خواند؛ صفحهٔ [bundles](/manual-reverse-engineering-101/evidence-bundles-export-and-import#s-evidence-bundles-export-and-import-a-bundle-from-an-earlier-release) دو خروجی و واردسازی ردشده را توضیح می‌دهد؛ [مرجع خطاها](/manual-reverse-engineering-101/ref-errors#s-ref-errors-codes-that-are-not-errors) نتایجی را فهرست می‌کند که از نتیجه‌گیری خودداری می‌کنند و با کد خروج 0 تمام می‌شوند؛ و [درس failure modes](/learn/agent-engineering/failure-modes-agentic) نشان می‌دهد چرا pipelineای که فقط crashها را علامت‌گذاری می‌کند، بیشتر خطاها را از دست می‌دهد.
