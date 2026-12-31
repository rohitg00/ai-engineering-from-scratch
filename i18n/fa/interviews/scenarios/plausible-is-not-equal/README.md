---
id: plausible-is-not-equal
title: A rebuilt function that was plausible, not equal
card: scenarios
kind: incident
level: 4
roles: [agentic-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [debugging, ml-depth, design-review]
tags: [reverse-engineering, verification, decompiler, evidence, agents]
minutes: 30
lessons: [phases/14-agent-engineering/26-failure-modes-agentic]
manuals: []
practice: []
cheatsheet: []
related: [scenarios/an-empty-list-is-not-none, scenarios/exit-zero-was-not-a-pass]
updated: 2026-11-03
system:
  version: rea 6.7.0 at 27dc42d with the Ghidra provider
  model: no model; the fixtures are the ledger binaries built at -O1 and -O2
  hardware: one aarch64 Mac
source:
  - manuals/reverse-engineering-101/capture/out/10-mcp-22-verify-reconstruction.json
  - manuals/reverse-engineering-101/capture/out/17-harness.txt
  - manuals/reverse-engineering-101/capture/out/17-harness-execute-plausible.json
  - manuals/reverse-engineering-101/capture/out/17-harness-execute-equal.json
  - manuals/reverse-engineering-101/capture/out/17-harness-bytes.json
  - manuals/reverse-engineering-101/sections/7-1-verify-reconstruction.md
  - manuals/reverse-engineering-101/sections/7-2-a-proof-harness-outside-rea.md
---

## Situation

از یک ایجنت خواسته می‌شود دو تابع از fixtureِ `ledger` را بر اساس pseudocodeِ Ghidra، یعنی `percent_change` و `grade`، بازسازی کند تا تیم بتواند فایل object اصلی را کنار بگذارد. ایجنت با `long`ای که decompiler ارائه کرده، `percent_change` را می‌نویسد و `grade` را به‌شکل چهار مقایسهٔ آستانه‌ای پیاده‌سازی می‌کند. ده تست دست‌نویسِ harness درس را اجرا می‌کند و هر ده تست قبول می‌شوند. بعد `verify_reconstruction` را روی دو رکورد `compare_functions` اجرا می‌کند که بیلدهای `-O1` و `-O2` را پوشش می‌دهند؛ می‌بیند دو ادعا قبول و دو ادعا رد شده‌اند و گزارش می‌دهد: «percent_change تأیید شد که برابر است؛ total بین بیلدها تغییر کرده، پس کامپایلر خرابش کرده است.»

سرپرست تیم گزارش را می‌خواند و دو سؤال می‌پرسد. ادعای قبول‌شده در آن ابزار دربارهٔ یک تابع چه چیزی را ثابت می‌کند و ادعای ردشده چه چیزی را ثابت می‌کند؟ و کدام تست تعیین می‌کند که توابع بازسازی‌شده با نسخه‌های اصلی برابرند؟ رکورد راستی‌آزمایی، یادداشت‌های harness و خروجی‌های harness برای دو جفت کاندید را در اختیار دارید.

## Evidence

- [وضعیت راستی‌آزمایی، خلاصه و اولین ادعا](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/plausible-is-not-equal/evidence/verify-status-and-first-claim.txt)
- [ادعای اسمبلی total](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/plausible-is-not-equal/evidence/total-assembly-claim.txt)
- [harness چیست و چه چیزی اجرا کرده است](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/plausible-is-not-equal/evidence/the-harness.txt)
- [جفتِ ایجنت روی grid، head و اولین عدم‌تطابق](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/plausible-is-not-equal/evidence/plausible-pair.txt)
- [دو سلول نمره‌ای که بازسازی آستانه‌ای اشتباه کرده است](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/plausible-is-not-equal/evidence/plausible-grade-misses.txt)
- [جفت برابر روی همان grid](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/plausible-is-not-equal/evidence/equal-pair.txt)
- [بازسازی‌ای که در مقایسهٔ بایت‌ها یک ورودی جدولش اشتباه است](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/plausible-is-not-equal/evidence/wrong-constant-passes-bytes.txt)

## Questions

1. یک ادعا با `observed_status: "unchanged"` قبول شده است. چه چیزی مقایسه شده و اینجا «بدون تغییر» یعنی چه؟
2. ادعاهای `total` رد شدند، با اینکه هر دو بیلد از یک خط منبع می‌آیند. آیا رد شدن یک ادعا می‌گوید رفتار تابع تغییر کرده است؟
3. هر ده تست ساده برای جفتِ ایجنت قبول شدند. از 92 سلول grid، چندتا را اشتباه پاسخ داد و این خطاها به کدام دسته‌های خطر تعلق دارند؟
4. کدام جفت در همهٔ سلول‌ها با هم مطابقت دارد و پیش از اینکه آن را برابر اعلام کنید، باید چه آزمون دیگری را هم بگذراند؟
5. کاندیدی که یک ورودی جدولش اشتباه است، بایت‌های ماسک‌شدهٔ برابر و relocationهای مطابق دارد. کدام بررسی خطا را پیدا می‌کند؟
6. قاعدهٔ پذیرش تابع بازسازی‌شده را به‌ترتیب بنویسید.

## Walkthrough

1. **ببینید verifier چه چیزی را مقایسه می‌کند.** رکورد راستی‌آزمایی `status: "fail"` را دارد که شامل دو ادعای ساختاریِ قبول‌شده و دو ادعای ساختاریِ ردشده است. اولین ادعا، `percent-change-assembly`، `pass` را نشان می‌دهد و وضعیت ثبت‌شدهٔ آن `unchanged` است. وضعیت هر ادعای ساختاری از یک بُعدِ یک رکورد `compare_functions` گرفته می‌شود و آن بُعد، diff خط‌به‌خطِ متنی است که Ghidra چاپ کرده. پس قبول شدن یعنی متن‌های اسمبلی خط‌به‌خط یکسان بوده‌اند؛ نه چیزی بیشتر. خود رکورد هم محدودیتش را صریح می‌گوید: قبول شدن، اثبات نمی‌کند که کل پیاده‌سازی معادل است.
2. **ادعای ردشده را بخوانید.** `total-assembly` `fail` را نشان می‌دهد و وضعیت ثبت‌شدهٔ آن `changed` است. بیلد `-O2` از `total` متن Ghidra متفاوتی با بیلد `-O1` دارد، چون بهینه‌ساز حلقه را باز کرده است. طبق شمارش راهنما، `-O1` به‌جای 13 دستور، 62 دستور دارد. یک خط منبع، دو متن. رد شدن ادعای متنی نمی‌گوید که رفتار تغییر کرده و حرف ایجنت دربارهٔ خراب شدن `total` هیچ پشتوانه‌ای ندارد.
3. **ببینید harness چه کاری انجام می‌دهد.** یادداشت‌های harness دو مرحله را شرح می‌دهند. در مرحلهٔ اول، کد منبع اصلی و هر کاندید را در یک برنامه کامپایل می‌کند و هر دو را روی 92 سلول اجرا می‌کند. در مرحلهٔ دوم، هر کاندید را برای target اصلی کامپایل می‌کند و پس از ماسک‌کردن relocationها، آن را با object اصلی مقایسه می‌کند. rea 6.7.0 هیچ‌کدام از این دو مرحله را ندارد؛ این همان کاری است که ایجنت باید اجرا می‌کرد و نکرد.
4. **جفتِ ایجنت را روی grid بررسی کنید.** جفت محتمل، بازسازیِ `long` برای `percent_change` به‌همراه بازسازی آستانه‌ایِ `grade` است. `naive_passed` درست است و فهرست عدم‌تطابق‌ها بلافاصله شروع می‌شود: در `before` 3 و `after` 2147483647، نسخهٔ اصلی ‎-133‎ را برمی‌گرداند و کاندید ‎-1431655899‎ را. طبق شمارش راهنما در کل فایل، 28 مورد از 92 سلول اشتباه‌اند؛ 26 موردشان سلول‌های سرریزِ `percent_change` هستند که در آن‌ها نسخهٔ اصلی حاصل‌ضرب را پیش از تقسیم به 32 بیت برمی‌گرداند، اما بازسازیِ `long` این کار را نمی‌کند.
5. **دو سلول نمره‌ای را بررسی کنید.** بازسازی آستانه‌ای برای نمرهٔ 110 و نیز برای `INT_MAX` مقدار 4 را برمی‌گرداند؛ درحالی‌که در switch نسخهٔ اصلی هیچ موردی برای آن وجود ندارد و مقدار 0 برمی‌گرداند. دستهٔ خطر «فراتر از موارد switch» است. هیچ‌کدام از ده تست ساده به این دو خطر نرسیدند و به همین دلیل همه قبول شدند.
6. **جفت برابر را بررسی کنید.** جفتی که اول ضرب می‌کند و switch را نگه می‌دارد، در همان 92 سلول فهرست عدم‌تطابق و فهرست اختلاف با oracle خالی دارد. یعنی مرحلهٔ اول را گذرانده است. بااین‌حال، این هنوز اثبات برابری بایت‌ها نیست.
7. **مرحلهٔ دوم را برای ثابت اشتباه بررسی کنید.** کاندید `grade_case10_wrong` پس از ماسک‌کردن، 46 بایت کد برابر با نسخهٔ اصلی دارد؛ یک relocation هم با offset، type و section یکسان دارد و وضعیتش `fail` است. جدول آن به‌ترتیب 1، 2، 3، 4، 3 را می‌خواند، درحالی‌که جدول نسخهٔ اصلی 1، 2، 3، 4، 4 را دارد. فقط خواندن مقداری که relocation به آن اشاره می‌کند این خطا را پیدا می‌کند. بازسازی می‌تواند ادعای متنی و مقایسهٔ بایت‌های ماسک‌شده را بگذراند، اما باز هم نمرهٔ متفاوتی محاسبه کند.

## Resolution

گزارش پس گرفته و بازنویسی می‌شود. ادعاهای `percent_change` که قبول شدند می‌گویند Ghidra برای هر دو بیلد متن یکسانی چاپ کرده است؛ ادعاهای `total` که رد شدند می‌گویند متن‌های چاپ‌شده متفاوت‌اند. هیچ‌کدام دربارهٔ رفتار چیزی نمی‌گویند و در بیلد `-O2` هم چیزی خراب نشده است. دو کاندید ایجنت قابل‌قبول به‌نظر می‌رسند: کامپایل می‌شوند، ده تست ساده را می‌گذرانند و در 28 مورد از 92 سلول grid شکست می‌خورند. کاندیدهای پذیرفته‌شده، `percent_change`ی هستند که اول ضرب می‌کند و `grade`ی که switch را نگه می‌دارد. آن‌ها در هر 92 سلول با نسخهٔ اصلی مطابقت دارند، بایت‌های ماسک‌شده‌شان با نسخهٔ اصلی برابر است، رکوردهای relocation آن‌ها ساختار یکسانی دارند و جدول مورد اشاره در هر دو طرف مقادیر 1، 2، 3، 4، 4 را می‌خواند.

قاعدهٔ پذیرش تیم چهار مرحله دارد و قبول شدن در هیچ مرحله‌ای به‌تنهایی جای قبولی در مراحل دیگر را نمی‌گیرد: ادعاهای ساختاری در rea قبول شوند؛ مرحلهٔ اول روی هر سلول grid در یک host مشخص به نتیجهٔ یکسان برسد؛ مرحلهٔ دوم بایت‌های ماسک‌شده و رکوردهای relocation را تطبیق دهد؛ و بایت‌هایی که هر relocation به آن‌ها اشاره می‌کند خوانده و مقایسه شوند. host و کامپایلر همراه مدرک ثبت می‌شوند، چون سلول تله روی این hostِ arm64 یک مقدار برمی‌گرداند اما روی x86-64 باعث trap می‌شود.

## Wrong turns

- "verify_reconstruction برای percent_change قبول شد، پس بازسازی تأییدشده است." ادعاها دو متن Ghidra از دو بیلد نسخهٔ اصلی را مقایسه کردند. آن‌ها اصلاً بازسازی را ندیدند؛ قبول شدن هم یعنی متن‌ها یکسان‌اند.
- "ادعاهای total رد شدند، پس کامپایلر چیزی را که total محاسبه می‌کند تغییر داده است." یک خط منبع، متن‌های متفاوت. نتیجهٔ ردشدن فقط می‌گوید متن‌ها فرق دارند و همین‌جا تمام می‌شود.
- "هر ده تست، ازجمله تقسیم بر صفر و نمرهٔ منفی، قبول شدند؛ پس بازسازی درست است." هیچ‌کدام از ده تست به سلول سرریز یا نمرهٔ فراتر از آخرین مورد نمی‌رسد. به همین دلیل grid دارای 92 سلول است.
- "بایت‌های ماسک‌شده برابرند و relocation هم مطابق است؛ پس لازم نیست جدول را بخوانیم." همین بررسی کاندیدِ دارای ثابت اشتباه را رد می‌کند. بایت‌هایی را بخوانید که هر relocation به آن‌ها اشاره می‌کند.

## Generalize

verifier فقط می‌تواند ادعاهایی را ارزیابی کند که برای بررسی‌شان ساخته شده و قبولی‌اش همان محدودیتی را دارد که خودش اعلام می‌کند. پیش از پذیرفتن نتیجه، بپرسید چه چیزی با چه چیزی مقایسه شده و آیا artifact موردنظر شما اصلاً ورودی بوده است یا نه. برای تابع بازسازی‌شده، برابری زنجیره‌ای از بررسی‌هاست که هرکدام عیبی را پیدا می‌کنند که بررسی قبلی از قلم انداخته است: متن، رفتار روی gridی که همهٔ خطرهای نشان‌داده‌شده در listing را پوشش می‌دهد، بایت‌های ماسک‌شده و داده‌هایی که آن بایت‌ها به آن‌ها اشاره می‌کنند. تست‌هایی که قبول می‌شوند، بی‌آنکه به خطری برسند، دربارهٔ آن خطر چیزی نمی‌سنجند.

## Taught in

در [صفحهٔ راستی‌آزمایی Reverse Engineering 101](/manual-reverse-engineering-101/verify-reconstruction#s-verify-reconstruction-what-a-pass-does-not-prove) چهار ادعا بررسی می‌شوند؛ [صفحهٔ harness](/manual-reverse-engineering-101/a-proof-harness-outside-rea#s-a-proof-harness-outside-rea-leg-two-recompile-and-compare-bytes) هر دو مرحله را روی این کاندیدها اجرا می‌کند؛ [درس 36](/learn/tools-and-protocols/rebuild-and-prove-equal) ساخت harness را آموزش می‌دهد؛ و [درس حالت‌های شکست](/learn/agent-engineering/failure-modes-agentic) ادعای موفقیتی را نام می‌برد که هیچ بررسی وضعیت پشتیبانش نیست.
