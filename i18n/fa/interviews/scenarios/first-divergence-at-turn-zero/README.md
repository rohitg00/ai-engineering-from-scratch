---
id: first-divergence-at-turn-zero
title: A flaky agent check that compared the wrong sessions
card: scenarios
kind: incident
level: 3
roles: [ai-evaluation-reliability-engineer, agentic-ai-engineer]
rounds: [debugging, design-review]
tags: [agents, regression-test, sessions, cassettes, determinism]
minutes: 25
lessons: []
manuals: [docker-sandboxes-101#s-session-db-sessions-diff-and-eval]
practice: []
cheatsheet: []
related: [scenarios/eval-failed-with-zero-cost]
updated: 2026-11-03
system:
  version: docker-agent v1.149.0 and sbx v0.47.0
  model: a recorded cassette of ai/qwen3:4b, replayed with no model
  hardware: one Mac, no GPU
source:
  - manuals/docker-sandboxes-101/capture/out/21-two-runs.txt
  - manuals/docker-sandboxes-101/capture/out/18-transcript.txt
  - manuals/docker-sandboxes-101/capture/out/21-sessions-diff.txt
  - manuals/docker-sandboxes-101/capture/out/21-sessions-diff.json
  - manuals/docker-sandboxes-101/capture/out/20-restricted.txt
  - manuals/docker-sandboxes-101/capture/out/21-session-db.txt
  - manuals/docker-sandboxes-101/sections/5-6-session-db-sessions-diff-and-eval.md
---

## Situation

تیمی ایجنت کوچکی دارد که فایل‌های یک repository را فهرست می‌کند و تعداد خط‌ها را می‌شمارد. هر تغییری در فایل ایجنت باید از یک بررسی بگذرد: ایجنت را اجرا کنید، بعد جدیدترین session را با session قبلی با `sessions diff` مقایسه کنید و اگر تفاوت داشتند job را ناموفق کنید. در یک هفته، این بررسی سه نتیجهٔ متفاوت داد. یک‌بار `Error: unknown shorthand flag: '1' in -1` چاپ کرد. یک‌بار موفق شد. یک‌بار هم با `sessions diverged` و اولین واگرایی در نوبت 0 شکست خورد؛ جایی که یک طرف `list_directory` را فراخواند و طرف دیگر `shell` را.

تیم این سه نتیجه را مدرکی می‌داند که ایجنت nondeterministic است و در یک pull request پیشنهاد می‌دهد بررسی را حذف کنند. شما خط فرمان‌ها، خروجی سه مقایسه و session store ماشینی را دارید که آن‌ها را اجرا کرده است.

## Evidence

- [دو اجرای ایجنت files از یک cassette واحد](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/first-divergence-at-turn-zero/evidence/two-replays-of-one-cassette.txt)
- [رونوشت مکالمه‌ای که cassette بازپخش می‌کند](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/first-divergence-at-turn-zero/evidence/the-five-turns.txt)
- [فرم نخستین تلاش، همان‌طور که متن راهنما نشان می‌دهد](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/first-divergence-at-turn-zero/evidence/the-help-form.txt)
- [دو بازپخش مقایسه‌شده](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/first-divergence-at-turn-zero/evidence/identical-over-five-turns.txt)
- [جدیدترین session در برابر سومین session جدید، با پرچم CI](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/first-divergence-at-turn-zero/evidence/the-divergence.txt)
- [اولین نوبت اجرای محدودشدهٔ ایجنت guarded](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/first-divergence-at-turn-zero/evidence/the-third-newest-session.txt)
- [جدول sessions و پنج عنوان جدیدتر](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/first-divergence-at-turn-zero/evidence/the-sessions-table.txt)

## Questions

1. کدام‌یک از سه نتیجه دربارهٔ خود ایجنت چیزی می‌گوید و کدام‌یک دربارهٔ فرمان؟
2. دو اجرا از یک ضبط با هم سازگار بودند. cassette چه چیزی را ثابت نگه می‌دارد و چه چیزی را آزاد می‌گذارد؟
3. واگرایی `list_directory` را در برابر `shell` در نوبت 0 نشان می‌دهد. این دو session کدام‌اند و از کجا می‌دانید؟
4. مقایسه چه چیزی را مقایسه می‌کند و چرا در اولین تفاوت متوقف می‌شود؟
5. بررسی را طوری بازنویسی کنید که واگرایی فقط در اثر تغییری در ایجنت رخ دهد.

## Walkthrough

1. **دو اجرا را بخوانید.** پرچم‌ها، working directory، cassette، دو پیام و پاسخ نهایی هر دو بار یکسان‌اند. cassette پاسخ‌های ثبت‌شدهٔ مدل را نگه می‌دارد و `--fake` آن‌ها را بدون مدل بازپخش می‌کند. مدل از چرخه بیرون است، پس فقط operandها و معیار آزادند.
2. **تعداد نوبت‌ها را بشمارید.** رونوشت بازپخش‌شده از cassette پنج پاسخ مدل دارد: یک فراخوانی `list_directory`، یک پاسخ، یک فراخوانی `shell` که کاربر رد کرد، یک فراخوانی `read_file` و یک پاسخ. این پنج پاسخ همان پنج نوبتی هستند که مقایسه گزارش می‌کند.
3. **فرمان ناموفق را بخوانید.** متن راهنما فرم را با ارجاع‌های منفیِ بدون نقل‌قول نشان می‌دهد و parser اولین مورد را پرچم می‌خواند. خطا فقط به parser پرچم اشاره می‌کند. همانند فرمان دوم، `--` را پیش از ارجاع‌ها بگذارید. این نتیجه چیزی دربارهٔ ایجنت نمی‌گوید.
4. **نتیجهٔ موفق را بخوانید.** دو بازپخش در هر پنج نوبت کاملاً یکسان بودند و فرم JSON مقادیر `turns_a` برابر 5، `turns_b` برابر 5 و `turns_matched` برابر 5 را می‌شمارد. بررسی دقیقاً برای رسیدن به همین نتیجه است.
5. **شکست را بخوانید.** مقایسه بین جدیدترین session با 5 نوبت و سومین session جدید با 6 نوبت است. جدیدترین session ابتدا `list_directory` را فراخواند. سومین session جدید ابتدا `shell` را با `echo m101-ok` فراخواند. آن فراخوانی اول با اجرای محدودشدهٔ فایل ایجنت دیگری، یعنی ایجنت guarded، مطابقت دارد؛ ایجنتی که به پیام کاربر متفاوتی پاسخ می‌دهد. ارجاع `-3` اصلاً به اجرای ایجنت files اشاره نمی‌کرد.
6. **session store را بخوانید.** ارجاع‌های نسبی همهٔ sessionهای یک `session.db` را بر اساس زمان ساخت می‌شمارند و جدول شامل اجراهای همهٔ فایل‌های ایجنت به‌علاوهٔ زیر-sessionهای اجراهای تیم است. عنوان هر پنج ردیف جدیدتر `Running agent` است، پس عنوان‌ها نمی‌توانند اجراها را از هم تشخیص دهند. آخرین چیزی که روی این ماشین اجرا شده، `-1` است.
7. **بخوانید که مقایسه چه چیزی را می‌سنجد.** این مقایسه توالی فراخوانی‌های ابزار را می‌سنجد و متن دستیار را نادیده می‌گیرد. بعد از اولین تفاوت، همهٔ نوبت‌های بعدی وابسته به آن هستند؛ بنابراین یک واگرایی گزارش می‌کند و متوقف می‌شود.

## Resolution

ایجنت تغییر نکرده بود. نتیجهٔ ناپایدار از operandها آمده بود: ارجاعی نسبی به session store مشترکی که اجراهای ایجنت‌های دیگر را هم در خود داشت، و فرم فرمانی که متن راهنما نشان می‌داد اما parser آن را رد می‌کرد. تنها مقایسهٔ قابل‌اتکا، یعنی دو بازپخش از یک cassette، در هر پنج نوبت مطابقت داشت.

بررسی اصلاح‌شده سه چیز را ثابت نگه می‌دارد. مدل را با ضبط یک cassette همراه با `--record=PATH` و `--models-gateway` و بازپخش هر دو طرف با `--fake` ثابت نگه می‌دارد؛ برای هر پیام فقط یک فراخوانی ابزار، چون نوبتی با دو فراخوانی موازی هنگام بازپخش پاسخ 500 می‌دهد. operandها را با اختصاص‌دادن data directory خودش به بررسی و استفاده از `--data-dir` ثابت نگه می‌دارد تا `session.db` آن فقط اجراهای خودش را داشته باشد؛ همچنین با نوشتن `--` پیش از ارجاع‌ها. معیار را هم با اجرای `sessions diff --fail-on-divergence` و خواندن فقط اولین واگرایی ثابت نگه می‌دارد. مدرک، همان نتیجهٔ موفقی است که از قبل وجود دارد: با یک cassette در هر دو طرف، گزارش 5 نوبت منطبق از 5 را شمرد و کد خروج 0 بود.

## Wrong turns

- "ایجنت nondeterministic است، پس بررسی را حذف کنید." دو بازپخش از یک cassette در هر پنج نوبت مطابقت داشتند. مقایسهٔ ناموفق دو ایجنت متفاوت را مقایسه کرده بود.
- "برای رفع خطای پرچم، ارجاع را به‌شکل `'-1'` داخل نقل‌قول بگذارید." parser همچنان خط تیرهٔ ابتدای عبارت را می‌بیند. `--` به پردازش پرچم‌ها پایان می‌دهد.
- "به‌جای فراخوانی‌های ابزار، متن دستیار را مقایسه کنید." متن اجراهای زنده تغییر می‌کند و مقایسه عمداً آن را نادیده می‌گیرد. رفتار، همان فراخوانی‌های ابزار است.
- "برای پیدا کردن باگ‌های بیشتر، نوبت‌های بعد از نوبت 0 را بخوانید." هر چیزی بعد از اولین واگرایی به آن وابسته است و مقایسه نمی‌شود.

## Generalize

بررسی regression برای ایجنت به ثابت نگه‌داشتن سه چیز نیاز دارد: پاسخ‌های مدل، operandها و معیار. cassette اولی را ثابت می‌کند. session store خصوصی و ارجاع‌های صریح، دومی را ثابت می‌کنند. مقایسهٔ فراخوانی‌های ابزار که در اولین تفاوت متوقف می‌شود، سومی را ثابت می‌کند. وقتی نتیجهٔ بررسی بین موفق و ناموفق تغییر می‌کند، پیش از سرزنش معیاری که سنجیده‌اید، مشخص کنید چه چیزی را مقایسه کرده است.

## Taught in

بخش [sessions](/manual-docker-sandboxes-101/session-db-sessions-diff-and-eval#s-session-db-sessions-diff-and-eval-sessions-diff) فرم راهنما، فرم درست و این واگرایی را نشان می‌دهد.
