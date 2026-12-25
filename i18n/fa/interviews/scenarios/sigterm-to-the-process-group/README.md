---
id: sigterm-to-the-process-group
title: A rolling update that dropped every running answer
card: scenarios
kind: incident
level: 2
roles: [inference-engineer, forward-deployed-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [debugging, design-review]
tags: [shutdown, sigterm, drain, rolling-update, kubernetes, grace-period]
minutes: 20
lessons: [phases/17-infrastructure-and-production/23-sre-for-ai]
manuals: [sglang-101#s-operating-sglang]
practice: []
cheatsheet: [sre-for-ai, sglang-serving]
related: [scenarios/health-probes-add-load]
updated: 2026-12-05
system:
  version: SGLang 0.5.22 on its MLX path
  model: mlx-community/Qwen3-0.6B-4bit
  hardware: one laptop with unified memory, which captures no CUDA graphs
source:
  - manuals/sglang-101/capture/out/server-default.log
  - manuals/sglang-101/capture/out/shutdown-exploratory.log
  - manuals/sglang-101/capture/out/shutdown-exploratory.txt
  - manuals/sglang-101/sections/7-1-operating-sglang.md
---

## Situation

یک تیم پلتفرم، podهای SGLang را با به‌روزرسانی rolling مستقر می‌کند. container سرور را از طریق یک اسکریپت wrapper کوچک راه می‌اندازد. وقتی orchestrator از pod می‌خواهد متوقف شود، wrapper سیگنالی را که دریافت کرده به کل گروه فرایندها می‌فرستد. هر استقرار موجی از درخواست‌های ناموفق به‌دنبال دارد. پاسخ کاربرانی که وسط دریافت پاسخ بوده‌اند قطع می‌شود و لاگ pod هر سروری که متوقف شده از crash خبر می‌دهد، با اینکه مشکلی در مدل وجود نداشته است.

مهندس on-call انتهای یکی از لاگ‌ها را می‌خواند و crash را پیدا می‌کند. تیم دو پیشنهاد دارد: مهلت خاتمه را از 30 s به پنج دقیقه افزایش دهد و برای streamهای قطع‌شده در gateway یک retry اضافه کند. پیش از اعمال هرکدام، شواهد را بررسی می‌کنید.

## Evidence

- [انتهای لاگ سرور متوقف‌شده، همان‌طور که تیم آن را خوانده است](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/sigterm-to-the-process-group/evidence/group-signal.txt)
- [رفتار سرور هنگام دریافت SIGTERM توسط فرایند اصلی](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/sigterm-to-the-process-group/evidence/how-the-drain-works.txt)
- [ارسال SIGTERM فقط به فرایند اصلی، درحالی‌که یک درخواست در حال اجراست](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/sigterm-to-the-process-group/evidence/main-process-signal.txt)
- [درخواست کامل می‌شود و سرور خارج می‌شود](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/sigterm-to-the-process-group/evidence/drain-finishes.txt)
- [چیزی که client هنگام drain دیده است](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/sigterm-to-the-process-group/evidence/what-the-client-saw.txt)
- [دو حالتی که drain را دور می‌زنند و قانون مهلت خاتمه](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/sigterm-to-the-process-group/evidence/two-exits-skip-the-drain.txt)

## Questions

1. لاگ می‌گوید یکی از subprocessها با کد خروج -15 crash کرده. این کد خروج چیست و چه کسی سیگنال را فرستاده است؟
2. شرح drain را بخوانید. سیگنال باید به کدام فرایند برسد و هنگام اجرای drain برای health endpoint چه اتفاقی می‌افتد؟
3. در capture دوم، هنگام اجرای یک درخواست، سیگنال به یک فرایند فرستاده می‌شود. مسیر درخواست را از زمان سیگنال تا کد خروج دنبال کنید.
4. مهلت خاتمهٔ طولانی‌تری پیشنهاد شده است. چه چیزی مقدار مناسب را تعیین می‌کند و چرا باید اول سقف خروجی را در نظر گرفت؟
5. دو حالتی را نام ببرید که سرور در آن‌ها drain را نادیده می‌گیرد و دام متغیر محیطی در نسخهٔ ثبت‌شده را توضیح دهید.

## Walkthrough

1. **کد خروج را بخوانید.** کد خروج منفی، شمارهٔ یک سیگنال است و 15 یعنی SIGTERM. در فهرست اول، فرایند والد ثبت می‌کند که SIGTERM را دریافت کرده و drain را شروع می‌کند؛ در همان ثانیه، فرزند scheduler با همان سیگنال از کار می‌افتد. دو فرایند نمی‌توانند یک سیگنال را هم‌زمان دریافت کنند، مگر اینکه فرستنده آن را به گروه فرستاده باشد. wrapper همین کار را کرد. scheduler زودتر از کار افتاد، فرایند والد متوجه شد فرزندش از دسترس خارج شده، مسیر crash را در پیش گرفت، برای عیب‌یابی 5 ثانیه صبر کرد و کل درخت فرایندها را کشت. همهٔ درخواست‌های در حال اجرا همراه با scheduler از بین رفتند. crash ثبت‌شده در لاگ، نشانهٔ رفتار wrapper است، نه نقصی در سرور.
2. **ببینید drain را کدام فرایند مدیریت می‌کند.** راهنما این مسیر را شرح می‌دهد. هنگام دریافت SIGTERM، سرور HTTP مقدار `gracefully_exit` را تنظیم می‌کند و `/health` شروع به پاسخ‌دادن با 503 می‌کند. watchdog در tokenizer manager هر 5 s این flag را بررسی می‌کند و تا وقتی درخواستی باقی مانده، هر 5 s تعداد درخواست‌های باقی‌مانده را در لاگ می‌نویسد. سپس `ShutdownReq` را برای schedulerها می‌فرستد و 15 s به آن‌ها فرصت خروج می‌دهد؛ بعد از آن، آن‌ها را می‌کشد. drain در فرایند اصلی انجام می‌شود. schedulerی که خودش سیگنال را دریافت کند، هیچ‌وقت درخواست shutdown را دریافت نمی‌کند؛ بنابراین drain شروع نمی‌شود.
3. **توقف سالم را بخوانید.** در capture دوم، probe هنگام اجرای یک درخواست 3000توکنی، SIGTERM را فقط به فرایند سرور فرستاد. اجرای decode batchها پس از خط سیگنال ادامه دارد و یک ثانیه بعد، لاگ می‌گوید هنگام shutdown یک health check رسید و پاسخ 503 گرفت. orchestrator به همین 503 نیاز دارد: ارسال ترافیک به اینجا را متوقف کن؛ pod در حال خارج‌شدن است. ده ثانیه بعد، درخواست پاسخ 200 می‌گیرد، watchdog صفر درخواست باقی‌مانده را ثبت می‌کند و فرایند سرور کارش را تمام می‌کند.
4. **چیزی را که client دیده بخوانید.** health برابر با 200 پیش از سیگنال، 503 هنگام drain، تکمیل درخواست با هر 3000 توکن و دلیل پایان `length` پس از 14.2 s و کد خروج 0. چیزی از دست نرفت و سرور حدود سیزده ثانیه پس از سیگنال از کار خارج شد.
5. **دو حالتی را بخوانید که drain را دور می‌زنند.** اگر سرور از قبل `UnHealthy` باشد، فوراً خارج می‌شود. سروری که متغیر force-shutdown برایش تنظیم شده هم همین‌طور است؛ نام این متغیر به نسخه بستگی دارد. در نسخهٔ 0.5.22، یعنی نسخهٔ زمان این رخداد، watchdog فقط `SGL_FORCE_SHUTDOWN` را می‌خواند و تنظیم‌کردنِ تنها `SGLANG_FORCE_SHUTDOWN` هیچ اثری نداشت. در نسخهٔ 1.0، watchdog `SGLANG_FORCE_SHUTDOWN` را می‌خواند و سروری که `SGL_FORCE_SHUTDOWN` برایش تنظیم شده باشد، هنگام شروع با خطا متوقف می‌شود. شواهد به راهنما ارجاع می‌دهند که اکنون قانون نسخهٔ 1.0 را بیان می‌کند. همین شواهد قانون مهلت خاتمه را هم مشخص می‌کنند: باید از زمان لازم برای یک درخواست در سقف خروجی بیشتر باشد؛ پاسخ 32Kتوکنی با سرعت 30 توکن در ثانیه به بیش از 18 دقیقه نیاز دارد.

## Resolution

wrapper خودش حادثه بود. یک SIGTERM را به سیگنالی برای همهٔ پردازه‌ها تبدیل کرد؛ scheduler پیش از آن‌که پردازهٔ والد بتواند درخواست‌ها را تخلیه کند از کار افتاد و پردازهٔ والد گزارشی از خرابی داد که خودش باعثش نشده بود. راه‌حل این است که `sglang serve` را پردازهٔ اصلی کانتینر قرار دهید و `exec` را در اسکریپت یا به‌عنوان entrypoint بگذارید تا سیگنال orchestrator فقط به سرور برسد. خروجی ضبط‌شده مدرک است: وقتی سیگنال به یک پردازه فرستاده شد، درخواست 3000 توکنی کامل شد، `/health` هنگام تخلیه 503 برگرداند و کد خروج 0 بود.

بعد زمان توقف را تنظیم کنید. اول `max_tokens` را محدود کنید و دورهٔ مهلت را بیشتر از زمان لازم برای یک درخواست در آن سقف بگذارید. مهلت پنج‌دقیقه‌ای بدون سقف خروجی همچنان هر پاسخی را که بیش از پنج دقیقه طول بکشد قطع می‌کند. برای توقف اجباری در محیط آزمایش روی SGLang 1.0، `SGLANG_FORCE_SHUTDOWN=1` را تنظیم کنید. در سرور ضبط‌شدهٔ 0.5.22 فقط نام قدیمی `SGL_FORCE_SHUTDOWN` کار می‌کرد و 1.0 با آن اجرا نمی‌شود. retry در gateway را کنار بگذارید: تخلیه، پاسخ را روی همان podی کامل می‌کند که cache آن را نگه داشته است؛ retry پاسخ را روی pod دیگری از اولین توکن دوباره شروع می‌کند.

## Wrong turns

- "مهلت توقف را به پنج دقیقه افزایش دهید." سیگنال مستقیماً به فرزند scheduler رسید، بنابراین تخلیه اصلاً شروع نشد. هیچ مهلتی نمی‌تواند به تخلیه‌ای که شروع نمی‌شود کمک کند؛ مهلتی هم که از زمان لازم برای یک پاسخ در سقف خروجی کوتاه‌تر باشد، پاسخ‌ها را قطع می‌کند.
- "جریان‌های خراب را در gateway دوباره امتحان کنید." retry باعث می‌شود هزینهٔ prompt و توکن‌های تولیدشده روی یک pod دیگر دوباره پرداخت شود. تخلیه پاسخ را همان‌جایی کامل می‌کند که در حال اجراست.
- "برای توقف سریع در staging، متغیر توقف اجباری را تنظیم کنید." توقف اجباری تخلیه را رد می‌کند، و همین منشأ حادثه است. نام متغیر هم به نسخه بستگی دارد: 0.5.22 فقط SGL_FORCE_SHUTDOWN را می‌خواند و 1.0 فقط SGLANG_FORCE_SHUTDOWN را می‌خواند و با نام قدیمی اجرا نمی‌شود.
- "scheduler از کار افتاد؛ پس برای engine باگ ثبت کنید." کد خروج -15 یعنی سیگنال، نه خرابی. لاگ می‌گوید اول کدام پردازه از کار افتاد و چه کسی سیگنال را فرستاد.

## Generalize

توقف graceful پروتکلی میان یک فرستنده و یک گیرنده است. مشخص کنید تخلیه در اختیار کدام پردازه است، مطمئن شوید فقط همان پردازه سیگنال را می‌گیرد و مهلتی را که به آن می‌دهید بر اساس طولانی‌ترین کاری تنظیم کنید که اجازه می‌دهید انجام شود. بعد، هنگام اجرای یک درخواست، توقف را آزمایش کنید و کد خروج را بخوانید؛ چون توقفی که روی سرور بیکار کار می‌کند، چیزی را ثابت نمی‌کند.

## Taught in

راهنمای SGLang هر دو روش توقف و دام نام متغیر را در [بخش shutdown صفحهٔ عملیاتی](/manual-sglang-101/operating-sglang#s-operating-sglang-graceful-shutdown-signal-the-main-process-only) ثبت کرده است؛ [درس SRE برای AI](/learn/infrastructure-and-production/sre-for-ai#runbooks-as-code) هم ساختار runbookی را ارائه می‌دهد که این بررسی را به آزمونی تکرارپذیر تبدیل می‌کند.
