---
id: chunked-prefill-8192-graph-oom
title: A bigger prefill chunk that did not start
card: scenarios
kind: incident
level: 2
roles: [inference-engineer, applied-ai-engineer]
rounds: [debugging, ml-depth]
tags: [chunked-prefill, cuda-graphs, startup, oom, kv-pool]
minutes: 20
lessons: []
manuals: [sglang-101#s-the-scheduler-loop-and-schedule-policy, sglang-101#s-forwardmode-and-cuda-graphs, sglang-101#s-mem-fraction-static-and-startup-sizing]
practice: []
cheatsheet: []
related: [scenarios/startup-oom-shared-gpu]
updated: 2026-11-03
system:
  version: SGLang 0.5.22
  model: Qwen/Qwen3-8B
  hardware: one L4, the first GPU of a two-GPU node
source:
  - manuals/sglang-101/capture/gpu/incidents/l4-chunk-8192-prefill-graph-oom.txt
  - manuals/sglang-101/capture/gpu/out-l4/server-default.log
  - manuals/sglang-101/sections/2-2-the-scheduler-loop-and-schedule-policy.md
  - manuals/sglang-101/sections/4-1-forwardmode-and-cuda-graphs.md
  - manuals/sglang-101/sections/3-2-mem-fraction-static-and-startup-sizing.md
---

## Situation

مهندسی می‌خواهد کاری کند که پرامپت‌های طولانی روی سرور L4 اجراکنندهٔ `Qwen/Qwen3-8B` زودتر به اولین توکن برسند. ایده ساده است: دو برابر کردن اندازهٔ chunk مربوط به prefill، تعداد نوبت‌های scheduler را برای یک پرامپت طولانی نصف می‌کند. سرور را با `--chunked-prefill-size 8192` راه‌اندازی می‌کنند و بقیهٔ فلگ‌ها را روی مقدار پیش‌فرض می‌گذارند.

سرور هیچ‌وقت آماده نمی‌شود. لاگ با یک `RuntimeError` از PyTorch تمام می‌شود که می‌گوید `INTERNAL ASSERT FAILED` و از خواننده می‌خواهد باگ را به PyTorch گزارش کند. مهندس برای پروژهٔ PyTorch گزارش باگ باز می‌کند و پیشنهاد می‌دهد نسخهٔ قدیمی‌تری از PyTorch را در کل ناوگان سرورها ثابت نگه دارند. همین سرور بدون فلگ chunk در تمام اجراهای benchmark این کارت سرویس داده است.

## Evidence

- [موتور، مدل، کارت و تنها فلگی که تغییر کرده است](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/chunked-prefill-8192-graph-oom/evidence/the-settings.txt)
- [شش خط آخرِ راه‌اندازی ناموفق](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/chunked-prefill-8192-graph-oom/evidence/the-failed-start.txt)
- [همان سرور با chunk پیش‌فرض](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/chunked-prefill-8192-graph-oom/evidence/the-control.txt)
- [راه‌اندازی پیش‌فرض روی همان کارت: pool، حافظهٔ آزاد و ثبت prefill](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/chunked-prefill-8192-graph-oom/evidence/default-start-pool-and-capture.txt)
- [خط تنظیماتِ راه‌اندازی پیش‌فرض](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/chunked-prefill-8192-graph-oom/evidence/default-start-settings-line.txt)
- [chunk پیش‌فرض و بزرگ‌ترین batch مربوط به decode، بر اساس حافظهٔ GPU](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/chunked-prefill-8192-graph-oom/evidence/default-chunk-by-gpu-memory.txt)
- [راهنما راه‌اندازی ناموفق را چطور تفسیر می‌کند](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/chunked-prefill-8192-graph-oom/evidence/the-manual-reading.txt)

## Questions

1. خط آخر درخواست گزارش باگ PyTorch را می‌دهد. خطا‌ی واقعی در کدام خط است و چطور می‌توان در این لاگ علت را از پیامد تشخیص داد؟
2. اندازهٔ pool در راه‌اندازی ناموفق و sweep یکسان است. حافظه کجا رفت؟
3. بعد از pool کدام مرحلهٔ راه‌اندازی اجرا می‌شود و به حافظهٔ خارج از آن نیاز دارد؟ اندازهٔ chunk نیازهای آن مرحله را چطور تغییر می‌دهد؟
4. راه‌اندازی پیش‌فرض همین مرحله را روی همین کارت ثبت کرده است. اولین شکل ثبت‌شده چقدر حافظه مصرف کرد و هنگام شروع آن چقدر حافظه باقی مانده بود؟
5. اگر تیم هنوز بخواهد اینجا از chunk به‌اندازهٔ 8192 استفاده کند، کدام فلگ جا باز می‌کند و به کدام فلگ نباید دست بزنند؟

## Walkthrough

1. **از assert به سمت بالا بخوان و در اولین خطا توقف کن.** دو خط بالاتر از assert پایتورچ، `torch.AcceleratorError: CUDA error: out of memory` قرار دارد. assert، یعنی `markCaptureEnd called with no captures in progress`، پیامی است که allocator پس از آن می‌دهد که آن خطا باعث توقف زودهنگام ثبت graph شده است. بعد scheduler از فرزندش SIGQUIT دریافت کرد. راهنما هم همین‌طور تفسیرش می‌کند: خطای واقعی، خط out-of-memory است و assert پیامد آن است.
2. **بررسی کن pool چه چیزی را اشغال کرده است.** راه‌اندازی ناموفق یک pool با 24,094 توکن تخصیص داد و برای K و V هرکدام 1.65 GB در نظر گرفت؛ همان poolی که سرورهای sweep روی این کارت داشتند. پس از تخصیص pool، 2.90 GB آزاد بود. بنابراین pool با chunk بزرگ‌تر نشد و حافظه‌ای که تمام شد، خارج از pool بود.
3. **مرحلهٔ ناموفق را پیدا کن.** خط `Capturing prefill shape (num_tokens=8192 avail_mem=2.33 GB)` آن را مشخص می‌کند. از وقتی graph قابل‌تغییر برای prefill وارد buildهای CUDA شد، سرور هنگام راه‌اندازی برای هر شکل تا اندازهٔ chunk یک prefill graph ثبت می‌کند. بزرگ‌ترین شکل، خود chunk است. ثبت graph برای 8192 توکن، activationهای یک prefill با 8192 توکن را در خود نگه می‌دارد و بیش از 2.33 GB حافظهٔ باقی‌مانده نیاز داشت.
4. **با راه‌اندازی موفق مقایسه کن.** راه‌اندازی پیش‌فرض روی این کارت همین توالی را با شکل کوچک‌تری نشان می‌دهد. آن روز pool آن 22,939 توکن داشت، پس از تخصیص pool، 2.93 GB آزاد بود و اولین شکل ثبت‌شده `num_tokens=4096` بود که 2.35 GB حافظهٔ در دسترس داشت. ثبت graph پس از 29.33 s تمام شد، 0.83 GB مصرف کرد و هنوز 1.52 GB آزاد گذاشت. ثبت دو برابر توکن به حافظه‌ای بیش از کل مقدار باقی‌مانده نیاز داشت.
5. **ببین مقدار پیش‌فرض از کجا می‌آید.** جدول صفحهٔ CUDA graphs برای کارت 20 تا 35 GB، chunk به‌اندازهٔ 4096 را تعیین می‌کند و 8192 را فقط برای کارت‌های 60 GB به بالا می‌دهد. مقدار پیش‌فرض بر اساس حافظه‌ای تنظیم شده که ثبت graph روی آن کارت می‌تواند انتظار داشته باشد. صفحهٔ scheduler تغییر اندازهٔ chunk را روی GB10 اندازه‌گیری کرد و در 1 و 2 درخواست در هر ثانیه هیچ بهبودی نیافت؛ در 0.5 درخواست در هر ثانیه هم با chunk کوچک‌تر، کارایی افت کرد. روی L4، chunk بزرگ‌تر اصلاً راه‌اندازی نشد، پس بهبودی آن اندازه‌گیری نشده است.

## Resolution

گزارش PyTorch را ببند. assert نشانهٔ ثبت graphای است که خطای out-of-memory آن را متوقف کرده؛ علت هم prefill graph برای 8192 توکن روی کارتی است که پس از تخصیص pool فقط 2.33 GB حافظهٔ آزاد داشته است. تیم chunk پیش‌فرض 4096 را نگه داشت و آن سرور روی همان کارت راه‌اندازی شد و در همهٔ اجراها سرویس داد؛ این همان کنترل ثبت‌شده در گزارش رخداد است.

اگر همچنان روی این کارت chunk بزرگ‌تری می‌خواهید، به‌جای حذف ثبت graph، برای آن جا باز کنید. `--mem-fraction-static` را یک پله پایین بیاورید تا pool کوچک‌تر شود و ثبت graph بیش از 2.33 GB حافظه داشته باشد؛ سپس خط `Capture target prefill CUDA graph end` را بخوانید تا ببینید ثبت graph چقدر حافظه مصرف کرده است. صفحهٔ CUDA graphs ترتیب کار را مشخص می‌کند: حافظهٔ ثبت graph را با کوچک‌تر کردن اندازهٔ batch مربوط به graph یا پایین آوردن fraction تنظیم کنید و graphها را روشن نگه دارید. بعد، پیش از انتشار تغییر، زمان رسیدن به اولین توکن را برای طول‌ پرامپت‌های تیم و با هر دو اندازهٔ chunk بسنجید؛ چون راهنما روی ماشینی که هر دو حالت را اجرا کرد، هیچ بهبودی از تغییر chunk پیدا نکرد.

## Wrong turns

- "نسخهٔ قدیمی‌تری از PyTorch را ثابت نگه دار؛ assert می‌گوید باگ را گزارش کن." assert از متوقف‌شدن ثبت graph خبر می‌دهد. خط out-of-memory که دو خط بالاتر است علت ماجراست و نسخهٔ قدیمی‌تر PyTorch چیزی را دربارهٔ حافظهٔ آزاد تغییر نمی‌دهد.
- "memory fraction را بالا ببر تا حافظهٔ بیشتری به ثبت graph برسد." fraction حافظه را به وزن‌ها و pool می‌دهد. بالا بردن آن، مقدار باقی‌مانده برای ثبت graph را کم می‌کند. پایینش بیاور.
- "CUDA graphs را خاموش کن و chunk بزرگ را نگه دار." سروری که graphهای decode ندارد، برای هر توکنِ هر کاربر هزینهٔ اجرای kernel را می‌پردازد. حافظهٔ ثبت graph را تنظیم کن و graphها را روشن نگه دار.
- "chunk بزرگ‌تر همیشه prefill را سریع‌تر می‌کند، پس ارزشش را دارد که حافظهٔ بیشتری بگیرد." راهنما اندازه‌های chunk را روی GB10 اندازه‌گیری کرد و دریافت که در 1 و 2 درخواست در ثانیه، هر سه تنظیم در محدودهٔ تغییرات seed نسبت به هم قرار دارند. پیش از پرداخت هزینه، اندازه‌گیری کن.

## Generalize

وقتی لاگ راه‌اندازی با assert یک کتابخانه تمام می‌شود، به سمت بالا برو و اولین خطا را پیدا کن؛ چون اغلب کتابخانه قربانی دوم است. بعد بپرس خطا در کدام مرحله رخ داده و حافظهٔ آن مرحله به چه چیزی بستگی دارد. فلگی که شکل را تغییر می‌دهد، مثل اندازهٔ chunk یا اندازهٔ batch مربوط به graph، حافظهٔ ثبت graphی را که از آن شکل استفاده می‌کند تغییر می‌دهد؛ اما poolای که fraction اندازه گرفته است برای بازکردن جا کوچک نمی‌شود. روی کارت کوچک، chunk پیش‌فرض تصمیمی دربارهٔ حافظه است، نه سرعت.

## Taught in

صفحهٔ scheduler در SGLang 101 راه‌اندازی ناموفق را در [بخش prefill تکه‌ای](/manual-sglang-101/the-scheduler-loop-and-schedule-policy) ثبت کرده است؛ بخش ثبت graph توضیح می‌دهد [chunk پیش‌فرض بر اساس حافظهٔ GPU و قاعدهٔ حافظهٔ ثبت graph چیست](/manual-sglang-101/forwardmode-and-cuda-graphs#s-forwardmode-and-cuda-graphs-what-sglang-captures-and-when-it-gives-up)؛ و صفحهٔ حافظه شرح می‌دهد [fraction چطور حافظه را بین pool و بقیهٔ موارد تقسیم می‌کند](/manual-sglang-101/mem-fraction-static-and-startup-sizing#s-mem-fraction-static-and-startup-sizing-how-sglang-decides-the-split).
