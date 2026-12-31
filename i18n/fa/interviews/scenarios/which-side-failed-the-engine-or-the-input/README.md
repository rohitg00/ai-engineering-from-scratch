---
id: which-side-failed-the-engine-or-the-input
title: Which side failed, the engine or the input
card: scenarios
kind: incident
level: 2
roles: [agentic-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [debugging, screen]
tags: [errors, mcp, reverse-engineering, retries, agents]
minutes: 20
lessons: [phases/14-agent-engineering/26-failure-modes-agentic]
manuals: []
practice: []
cheatsheet: []
related: [scenarios/an-empty-list-is-not-none]
updated: 2026-11-03
system:
  version: rea 6.7.0 at 27dc42d with the Ghidra provider
  model: no model; the fixtures are the ledger binaries built at -O1 and -O2
  hardware: one aarch64 Mac
source:
  - manuals/reverse-engineering-101/capture/out/00-commands.txt
  - manuals/reverse-engineering-101/capture/out/04-inspect-binary-layout.json
  - manuals/reverse-engineering-101/capture/out/10-mcp-session.txt
  - manuals/reverse-engineering-101/capture/out/10-mcp-13-analyze-function-missing.json
  - manuals/reverse-engineering-101/capture/out/10-mcp-server.log
  - manuals/reverse-engineering-101/sections/r-3-errors.md
  - manuals/reverse-engineering-101/sections/8-1-the-rea-mcp-server.md
---

## Situation

تیمی یک pipeline ایجنتی می‌سازد که شب‌ها باینری‌ها را تحلیل می‌کند. wrapper برای خطاها یک قانون دارد: اگر هر فراخوانی شکست خورد، target را ببند، فرایند Java را متوقف کن، target را دوباره باز کن و تلاش مجدد کن. لاگ شبانه نشان می‌دهد موتور یازده بار راه‌اندازی مجدد شد و هر بار همان خطا تکرار شد؛ همچنین هر بار هزینهٔ import کردن target دوباره پرداخت شد. در لاگ دو خطا دیده می‌شود و wrapper با هر دو یکسان برخورد کرده است.

خطای اول از خط فرمان روی Macی آمد که pipeline را اجرا می‌کند: بررسی layout یک فایل object با کد خروج 1 تمام شد. خطای دوم از نشست MCP آمد: `analyze_function` برای نام رویه‌ای که ایجنت وارد کرده بود، خطا برگرداند. رکورد فرمان، دو error envelope، نمایهٔ نشست و لاگ سرور را دارید. بگویید هر خطا چه بود و قانون تلاش مجددی را بنویسید که wrapper باید می‌داشت.

## Evidence

- [فراخوانی CLI که با کد خروج 1 تمام شد](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/which-side-failed-the-engine-or-the-input/evidence/layout-call-exit-1.txt)
- [کل envelope آن فراخوانی](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/which-side-failed-the-engine-or-the-input/evidence/capability-unavailable.txt)
- [سه فراخوانی پیاپی از نشست MCP](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/which-side-failed-the-engine-or-the-input/evidence/session-around-the-error.txt)
- [خطای رمزگشایی‌شدهٔ فراخوانی MCP](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/which-side-failed-the-engine-or-the-input/evidence/invalid-request-envelope.txt)
- [انتهای شیء diagnostics](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/which-side-failed-the-engine-or-the-input/evidence/diagnostics-tail.txt)
- [لاگ سرور در حوالی فراخوانی ناموفق](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/which-side-failed-the-engine-or-the-input/evidence/server-log-around-the-error.txt)

## Questions

1. هر دو envelope پنج فیلد یکسان دارند. پیش از خواندن پیام، کدام دو فیلد تعیین می‌کنند گام بعدی چیست؟
2. خطای اول می‌گوید یک profile فقط از Linux x64 پشتیبانی می‌کند. مشکل از host بود، فایل یا موتور؟ فراخوانی درست بعدی چیست؟
3. خطای دوم `retryable: true` است. تلاش مجدد با همان آرگومان‌ها چه چیزی برمی‌گرداند و چه چیزی باید تغییر کند؟
4. شیء diagnostics چطور نشان می‌دهد که فرایند Ghidra هنگام بروز خطا سالم بوده است؟
5. کدهایی را نام ببرید که در پاسخ به آن‌ها، راه‌اندازی مجدد موتور کار درست است.

## Walkthrough

1. **اول code، category و retryable را بخوانید.** هر خطای rea شامل `code`، `category`، `message`، `retryable` و `remediation` است. code عامل تمایز است و یکی از بیست مقدار را دارد. category یکی از ده مقدار است و نوع مشکل را مشخص می‌کند. پرچم می‌گوید آیا همان فراخوانی می‌تواند بعداً موفق شود یا نه. message برای انسان نوشته شده است. wrapper بر اساس دو فیلد اول و پرچم شاخه‌بندی می‌کند و هرگز بر اساس متن message تصمیم نمی‌گیرد.
2. **خطای CLI را بخوانید.** رکورد فرمان نشان می‌دهد `inspect-binary-layout` روی فایل object اجرا شد و پس از 0.6 s با کد خروج 1 تمام شد. envelope دارای code برابر `capability_unavailable`، category برابر `unsupported_provider` و `retryable: false` است. جزئیات، provider با نام `pwntools-elf` و عملیات را مشخص می‌کنند. آن provider فقط روی یک پلتفرم، یعنی Linux x64، اجرا می‌شود، درحالی‌که pipeline روی Mac اجرا می‌شود. موتور اصلاً اجرا نشد. فراخوانی درست بعدی استفاده از provider دیگری یا host دیگری است؛ راهنما برای این دستگاه `inspect-macho` را به‌عنوان ابزار بررسی layout معرفی می‌کند. هیچ راه‌اندازی مجددی نمی‌تواند providerی را که اینجا اجرا نمی‌شود تغییر دهد.
3. **خطای MCP را بخوانید.** نمایهٔ نشست نشان می‌دهد فراخوانی پیش از آن و فراخوانی پس از آن، هر دو روی همان target باز تکمیل شدند و فراخوانی ناموفق 4 ms طول کشید. خطای رمزگشایی‌شده دارای code برابر `invalid_request`، category برابر `invalid_input` و `retryable: true` است. تنها مشکل ذکرشده در جزئیات این است که نام رویه ناشناخته است. پرچم یعنی فراخوانی اصلاح‌شده می‌تواند روی همان اتصال موفق شود. تلاش مجدد با همان نام همان خطا را برمی‌گرداند؛ پس آرگومان باید تغییر کند و `list_procedures` نام‌های معتبر را نشان می‌دهد.
4. **Diagnostics را بخوانید.** `failure_output` خروجی stdout و stderrای را نگه می‌دارد که Ghidra هنگام درخواست ناموفق نوشته است: هر دو خالی‌اند و `complete: true`. کد راه دور `not_found` است. خروجی خالی و کامل همراه با یک کد راه دور یعنی موتور به درخواست پاسخ داده و پاسخ منفی بوده است. لاگ سرور هم همین را تأیید می‌کند: دو خط با level برابر 40، یکی برای لایهٔ bridge و دیگری برای لایهٔ server، با مدت‌زمان 2.73 ms؛ خط بعدی هم `close_binary` با status برابر `ok` است. موتور پیش، هنگام و پس از این اتفاق سالم بود.
5. **زمان راه‌اندازی مجدد را درست انتخاب کنید.** راه‌اندازی مجدد به دستهٔ دیگری از codeها پاسخ می‌دهد: `provider_unavailable`، `provider_timeout` و `execution_failure`ای که diagnostics آن خروجی ناقص را نشان می‌دهد. راهنما `provider_timeout` را code مربوط به نخستین فراخوانی متکی به Ghidra می‌داند که از مهلت راه‌اندازی 330,000 ms عبور می‌کند و `target_unavailable` را code مربوط به هر ابزار provider پیش از `open_binary` می‌داند. هیچ‌کدام در این دو خطا رخ نداد.

## Resolution

هیچ‌کدام از خطاها مربوط به خود موتور نبودند. اولی مربوط به providerی بود که روی host اجرا نمی‌شود؛ قابل‌تلاش‌مجدد نبود و با ابزار دیگری رفع می‌شد. دومی آرگومان اشتباه بود؛ پس از تغییر آرگومان امکان تلاش مجدد داشت و فرایند Ghidra در همان نشست روشن ماند و فراخوانی بعدی را انجام داد. آن یازده بار راه‌اندازی مجدد هیچ نتیجه‌ای نداشت و هر بار هزینهٔ import را تحمیل کرد.

حالا wrapper پیش از هر چیز `category` و `retryable` را می‌خواند. `unsupported_provider` و `unsupported_target` به provider یا host دیگری هدایت می‌کنند و متوقف می‌شوند. `invalid_input` آرگومان را بر اساس فهرست اصلاح می‌کند و یک‌بار دیگر تلاش می‌کند. `unavailable`، `timeout` و `execution_failure`ای با خروجی ناقص، موتور را با محدودیت تعداد دفعات راه‌اندازی مجدد می‌کنند. بقیهٔ موارد همراه با message و راهکار اصلاحی به یک نفر گزارش می‌شوند. پس از این تغییر، اجرای شب بعد بدون هیچ راه‌اندازی مجددی انجام شد و هر دو خطا در گزارش به یک خط تبدیل شدند.

## Wrong turns

- "کد خروج 1 یعنی موتور crash کرده است؛ آن را راه‌اندازی مجدد کن." envelope می‌گوید `unsupported_provider` و خطا قابل‌تلاش‌مجدد نیست. provider اصلاً شروع نشد و راه‌اندازی مجدد هم چیز تازه‌ای را شروع نمی‌کند.
- "retryable برابر true است؛ پس همان فراخوانی را دوباره انجام بده." پرچم می‌گوید فراخوانی پس از تغییر ورودی می‌تواند موفق شود. همان نام ناشناخته همان پاسخ را می‌گیرد.
- "برای انتخاب شاخه، متن message را تطبیق بده." messageها برای انسان نوشته شده‌اند و ممکن است بین نسخه‌ها تغییر کنند. code، category و پرچم، قرارداد را تشکیل می‌دهند.
- "هر خط با level برابر 40 در لاگ سرور یعنی bridge ناسالم است." هر دو خط، یک درخواست ناموفق را ثبت می‌کنند که در 2.73 ms تکمیل شده است؛ خط بعدی هم فراخوانی موفقی را روی همان اتصال ثبت می‌کند.

## Generalize

error envelope پاسخی نوع‌دار است و سیاست تلاش مجددی که نوع آن را نادیده می‌گیرد، همهٔ خطاها را به پرهزینه‌ترین حالت تبدیل می‌کند. discriminator و پرچم retryable را بخوانید، جدولی از category به اقدام نگه دارید و پیش از راه‌اندازی مجدد، diagnostics را برای یافتن مدرکی مبنی بر زنده‌بودن موتور بررسی کنید. ارزان‌ترین راه‌حل برای بیشتر خطاها تغییر ورودی است و پرهزینه‌ترین، راه‌اندازی سرد؛ پس سیاست باید این دو را از هم تشخیص دهد.

## Taught in

[مرجع خطاهای Reverse Engineering 101](/manual-reverse-engineering-101/ref-errors#s-ref-errors-the-shape-every-rea-error-has) پنج فیلد و بیست code را فهرست می‌کند؛ [صفحهٔ dossier](/manual-reverse-engineering-101/analyze-function-and-pseudocode#s-analyze-function-and-pseudocode-a-name-that-does-not-exist) خطای نام ناشناخته و خطوط لاگ آن را بررسی می‌کند؛ [صفحهٔ سرور MCP](/manual-reverse-engineering-101/the-rea-mcp-server#s-the-rea-mcp-server-the-startup-deadline-against-the-client-default) مهلت راه‌اندازی و بازیابی مناسب برای timeout را شرح می‌دهد؛ و [درس حالت‌های شکست](/learn/agent-engineering/failure-modes-agentic) خطاهای زنجیره‌ای را حالتی معرفی می‌کند که در آن یک پاسخ اشتباه فراخوانی‌های بیشتری را در پی دارد.
