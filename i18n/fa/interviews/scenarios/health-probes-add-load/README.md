---
id: health-probes-add-load
title: Health probes that add load
card: scenarios
kind: incident
level: 2
roles: [inference-engineer, forward-deployed-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [debugging, design-review]
tags: [health-check, readiness, liveness, kubernetes, probes, shutdown]
minutes: 15
lessons: [phases/17-infrastructure-and-production/23-sre-for-ai]
manuals: [sglang-101#s-check-that-the-server-is-healthy, sglang-101#s-operating-sglang, vllm-101#s-check-that-the-server-is-healthy, vllm-101#s-run-vllm-in-production]
practice: []
cheatsheet: [sre-for-ai]
related: [scenarios/load-knee-and-admission-cap]
updated: 2026-11-03
system:
  version: SGLang 0.5.22 against vLLM 0.31.0
  model: Qwen/Qwen3-8B
  hardware: one L4 with 24 GB of memory
source:
  - manuals/sglang-101/capture/gpu/out-l4/server-default.log
  - manuals/sglang-101/sections/7-1-operating-sglang.md
  - manuals/vllm-101/capture/gpu/out-l4/livecheck-2026-10-22.txt
  - manuals/vllm-101/sections/1-2-check-that-the-server-is-healthy.md
---

## Situation

یک تیم پلتفرم، podهای SGLang را روی Kubernetes اجرا می‌کند. liveness probe هر چند ثانیه یک‌بار با timeout کوتاه، `/health` را درخواست می‌کند و اگر probe شکست بخورد، pod دوباره راه‌اندازی می‌شود. هنگام افزایش ناگهانی ترافیک، شلوغ‌ترین podها پشت‌سرهم restart می‌شوند. probe timeout می‌شود، pod وسط پاسخ‌دادن به درخواست‌ها از بین می‌رود، کاربرانش به podهای دیگر منتقل می‌شوند و شلوغ‌ترین pod بعدی هم probe را رد می‌کند. سرویس فقط پس از پایان جهش ترافیک به حالت عادی برمی‌گردد.

در لاگ scheduler مربوط به یکی از podهایی که restart شده، خود probeها دیده می‌شوند؛ آن‌ها به شکل دسته‌های prefill یک‌توکنی میان درخواست‌های کاربران ثبت شده‌اند. تیکت دو تغییر پیشنهاد می‌کند: timeout طولانی‌تر برای probe و memory limit بالاتر برای pod.

## Evidence

- [health probe در لاگ سرور L4 ما، حوالی خط ready](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/health-probes-add-load/evidence/probe-in-the-log.txt)
- [سه health endpoint و دو تنظیمی که پشت آن‌ها هستند](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/health-probes-add-load/evidence/three-endpoints.txt)
- [ادعای کد در برابر چیزی که دو رخداد نشان دادند](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/health-probes-add-load/evidence/the-docstring-and-the-incident.txt)
- [مسیرهای یک سرور vLLM با API key و بدون آن](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/health-probes-add-load/evidence/the-other-engine.txt)
- [اولین health check سرور vLLM پس از راه‌اندازی](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/health-probes-add-load/evidence/vllm-health-semantics.txt)

## Questions

1. لاگ حوالی خط ready را بخوان. وقتی probe وضعیت سلامت سرور را پرسید، سرور چه کاری انجام داد و این کار زیر بار چه هزینه‌ای دارد؟
2. سه endpoint و پرسشی را که هرکدام پاسخ می‌دهند نام ببر.
3. کد می‌گوید وقتی سرور مشغول است، probe هیچ هزینه‌ای ندارد. چرا این حرف دربارهٔ کار انجام‌شده درست است، اما دربارهٔ زمان‌بندی نه؟
4. probeها را طراحی کن: readiness، liveness و یک بررسی عمیق. endpoint، تنظیم، timeout و اتفاقی را که هنگام شکست می‌افتد مشخص کن.
5. موتور دیگر بدون تولید توکن به مسیر سلامت خود پاسخ می‌دهد. این موضوع برای یک بررسی عمیق چه تغییری ایجاد می‌کند؟
6. برای restart در میانهٔ پاسخ‌ها باید توقف تمیزی هم داشته باشیم. کدام signal را به کدام process می‌فرستی و چقدر منتظر می‌مانی؟

## Walkthrough

هشت خط لاگ را به‌ترتیب بخوان. ساعت 14:43:37، probe از `/health` پرسید و پاسخ 503 گرفت، چون سرور هنوز در حال راه‌اندازی بود. سرور بعد برای خودش یک درخواست به `/generate` فرستاد، garbage collector را متوقف کرد و خط ready را چاپ کرد. دو ثانیه بعد، scheduler یک دستهٔ prefill با یک توکن جدید ثبت کرد و بلافاصله پس از آن probe پاسخ 200 گرفت. هیچ کار دیگری در حال اجرا نبود. آن دستهٔ یک‌توکنی همان probe بود. به‌طور پیش‌فرض، `/health` فقط پاسخ نمی‌دهد؛ درخواستی هم از مدل می‌گذراند و منتظر نتیجه می‌ماند.

فهرست دوم سه endpoint را نام می‌برد. `/ready` وقتی tokenizer manager آماده باشد، پاسخ 200 می‌دهد و چیزی به مدل نمی‌فرستد. `/health` و `/health_generate` یک handler مشترک دارند: هنگام شروع یا خاموش‌شدن سرور، پاسخ 503 می‌دهند؛ در غیر این صورت، درخواستی یک‌توکنی با `max_new_tokens` برابر 1 می‌فرستند و منتظر هر نوع خروجی از detokenizer می‌مانند. مقدار پیش‌فرض `SGLANG_ENABLE_HEALTH_ENDPOINT_GENERATION` برابر true است، بنابراین یک `/health` ساده هم توکن تولید می‌کند. زمان انتظار `SGLANG_HEALTH_CHECK_TIMEOUT` است؛ پیش‌فرضش 20 s است. پس از آن، handler سرور را ناسالم علامت می‌زند و پاسخ 503 برمی‌گرداند.

بخش ظریف ماجرا در فهرست سوم است. docstring دربارهٔ کاری که انجام می‌شود درست می‌گوید: هر خروجی از scheduler برای اثبات زنده‌بودن کافی است، پس سرور شلوغ لازم نیست تولید توکن probe را تمام کند. اما دربارهٔ زمان‌بندی اشتباه می‌کند. درخواست probe در همان صف کاربران منتظر می‌ماند و اگر اولین توکن هر درخواستی بیشتر از timeout پروب طول بکشد، probe شکست می‌خورد. دو رخداد هر دو جنبهٔ ماجرا را نشان می‌دهند. در گزارشی، health check روی یک مدل بزرگ و زیر بار سنگین، به‌دلیل نرسیدن پاسخ از detokenizer به‌مدت 20 ثانیه شکست خورد. گزارش دیگری نشان داد درخواست probeای که timeout شده بود در scheduler باقی مانده و در نتیجه probeهای شکست‌خورده روی هم جمع شده‌اند. هنگام جهش ترافیک، probe مثل کاربری است که بعد از 20 s منصرف می‌شود و به orchestrator می‌گوید سرور را از بین ببرد.

دو فهرست آخر مربوط به موتور دیگرند. مسیرهای `/health`، `/ping` و `/load` آن بدون API key پاسخ 200 می‌دهند و پس از اولین health check سرور، به‌جای دستهٔ prefill، فهرست مدل‌ها دیده می‌شود. راهنما دلیلش را توضیح می‌دهد: مسیر سلامت وقتی موتور در حال اجراست پاسخ 200 می‌دهد و توکنی تولید نمی‌کند؛ پس پاسخ 200 ثابت نمی‌کند که یک درخواست به پایان می‌رسد. در آن موتور، مسیر سلامت عمداً برای بررسی liveness است و بررسی عمیق باید شامل یک درخواست کوتاه باشد.

## Resolution

خود probeها عامل رخداد بودند. liveness probe در هر فراخوانی توکنی تولید می‌کرد، در صف کاربران منتظر می‌ماند، زیر بار timeout می‌شد و شلوغ‌ترین pod را از بین می‌برد؛ در نتیجه بارش به pod بعدی منتقل می‌شد.

`/ready` را به‌عنوان readiness probe تنظیم کن تا pod وقتی آمادهٔ پذیرفتن درخواست‌ها شد وارد سرویس شود. برای liveness، `SGLANG_ENABLE_HEALTH_ENDPOINT_GENERATION=false` را تنظیم کن؛ در این صورت `/health` بدون فرستادن درخواست به scheduler پاسخ 200 می‌دهد و آن probe را روی pod نگه دار. `/health_generate` را به یک بررسی عمیق و کندتر منتقل کن که به یک نفر هشدار می‌دهد و چیزی را restart نمی‌کند. در این حالت، timeout پروب دیگر زیر بار مسئله‌ساز نمی‌شود و memory limit هم از اول مشکل نبود. در موتور دیگر، `/health` را همان‌طور که هست برای liveness استفاده کن و بررسی عمیق را با یک درخواست کوتاه انجام بده.

بعد توقف را هم درست کن. فقط SIGTERM به process اصلی، درخواست‌های در حال اجرا را تخلیه می‌کند: سرور هنگام تخلیه به `/health` پاسخ 503 می‌دهد، هر 5 s درخواست‌های باقی‌مانده را log می‌کند و وقتی هیچ درخواستی باقی نماند خارج می‌شود. فرستادن signal به کل process group یا خروج اجباری، کارهای در حال اجرا را متوقف می‌کند. termination grace period را طولانی‌تر از طولانی‌ترین درخواست در سقف خروجی تنظیم کن و اول `max_tokens` را محدود کن؛ وگرنه ممکن است تخلیه هیچ‌وقت به‌موقع تمام نشود.

## Wrong turns

- "timeout پروب را به یک دقیقه افزایش بده." probe همچنان در صف کاربران منتظر می‌ماند و در یکی از گزارش‌ها، درخواست probeای که timeout شده بود در scheduler باقی ماند. timeout طولانی‌تر فقط اضافه‌بار را برای مدت بیشتری پنهان می‌کند و بعد باز هم pod را از بین می‌برد.
- "memory limit مربوط به pod را افزایش بده." حافظهٔ podها تمام نشده بود. orchestrator آن‌ها را به‌دلیل انتظار بیش‌ازحد probe از بین برد.
- "برای liveness از endpoint تولیدکننده استفاده کن، چون ثابت می‌کند مدل کار می‌کند." بررسی عمیقی که زیر بار شلوغ‌ترین pod را restart می‌کند، خودش عامل رخداد است. بررسی عمیق باید به یک نفر هشدار بدهد.
- "pod را سریع از بین ببر تا بقیه جایش را بگیرند." ارسال signal به process group باعث شد ابتدا فرزند scheduler از بین برود و همهٔ درخواست‌های در حال اجرا شکست بخورند. فقط SIGTERM به process اصلی درخواست‌ها را تخلیه می‌کند.

## Generalize

probe یک client است و clientای که در همان صف کاربران منتظر می‌ماند، دقیقاً وقتی کاربران منتظرند شکست می‌خورد؛ یعنی همان زمانی که restart بیشترین آسیب را می‌زند. پرسش‌ها را از هم جدا کن: آیا process می‌تواند درخواست بپذیرد؟ آیا process زنده است؟ آیا مدل می‌تواند توکن تولید کند؟ برای هر پرسش endpoint، زمان‌بندی و پیامد جداگانه‌ای در نظر بگیر و هرگز نگذار پرسش کند باعث restart شود.

## Taught in

راهنمای SGLang probe را در لاگِ [صفحهٔ سلامت](/manual-sglang-101/check-that-the-server-is-healthy) نشان می‌دهد و تنظیمات probe، رخدادها و تخلیه را در [صفحهٔ راهبری](/manual-sglang-101/operating-sglang) توضیح می‌دهد؛ راهنمای vLLM مسیر سلامت خودش را در [صفحهٔ سلامت](/manual-vllm-101/check-that-the-server-is-healthy) شرح می‌دهد و probeهای محیط production را در [صفحهٔ production](/manual-vllm-101/run-vllm-in-production) بررسی می‌کند؛ همچنین [درس SRE برای AI](/learn/infrastructure-and-production/sre-for-ai) به runbookهای مربوط به این نوع چرخه می‌پردازد.
