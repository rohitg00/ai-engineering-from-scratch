---
id: eval-failed-with-zero-cost
title: Two of two evals failed, and none of them ran
card: scenarios
kind: incident
level: 3
roles: [ai-evaluation-reliability-engineer, agentic-ai-engineer]
rounds: [debugging, design-review]
tags: [agents, evals, judge-model, containers, model-runner]
minutes: 25
lessons: []
manuals: [docker-sandboxes-101#s-session-db-sessions-diff-and-eval, docker-sandboxes-101#s-dmr-compose-models-and-the-mcp-gateway-service]
practice: []
cheatsheet: []
related: [scenarios/first-divergence-at-turn-zero]
updated: 2026-11-03
system:
  version: docker-agent v1.149.0 and sbx v0.47.0
  model: ai/qwen3:4b through the local model runner, as the subject and as the judge
  hardware: one Mac, no GPU
source:
  - manuals/docker-sandboxes-101/capture/out/22-eval.txt
  - manuals/docker-sandboxes-101/capture/out/22-eval-run.json
  - manuals/docker-sandboxes-101/capture/out/22-eval-gateway.txt
  - manuals/docker-sandboxes-101/capture/out/22-eval-container-env.txt
  - manuals/docker-sandboxes-101/capture/out/22-eval-run-container-env.json
  - manuals/docker-sandboxes-101/capture/fixtures/evals/list-files.json
  - manuals/docker-sandboxes-101/sections/5-6-session-db-sessions-diff-and-eval.md
  - manuals/docker-sandboxes-101/sections/6-5-dmr-compose-models-and-the-mcp-gateway-service.md
---

## Situation

یک job شبانه، agent فایل‌ها را با دو نشست eval ذخیره‌شده و با کمک یک مدل محلی به‌عنوان داور امتیازدهی می‌کند. دیشب job `Errors: 2/2 evaluations failed` را چاپ کرد و هزینهٔ کل صفر بود؛ بااین‌حال یک pull request را مسدود کرد. به نویسندهٔ pull request گفته شد که agent پسرفت کرده است. نویسنده پاسخ داد تغییر فقط یک کلمه در دستورالعمل بوده و نشست‌ها را خواست؛ اما هیچ نشستی وجود نداشت.

مهندس on-call با فعال‌کردن فلگ models gateway در فرمان دوباره تلاش کرد و آن را به نشانی‌ای اشاره داد که کانتینرها برای model runner استفاده می‌کنند. آن تلاش پیش از اجرای هر چیزی با کد خروجی 1 متوقف شد و خط آخرش HTTP 403 بود. تلاش سوم، با تنظیم همان نشانی در محیط کانتینرهای eval، هر دو eval را اجرا کرد. سه اجرا و دو امتیازی را که از اجرای سوم به دست آمد بررسی می‌کنی.

## Evidence

- [اجرای eval که pull request را مسدود کرد](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/eval-failed-with-zero-cost/evidence/the-first-run.txt)
- [بخش خلاصهٔ اجرای اول](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/eval-failed-with-zero-cost/evidence/the-first-run-summary.txt)
- [تلاش دوم، با فعال‌کردن models gateway در فرمان](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/eval-failed-with-zero-cost/evidence/the-gateway-flag.txt)
- [تلاش سوم، با فرستادن gateway به کانتینرها](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/eval-failed-with-zero-cost/evidence/the-container-variable.txt)
- [فراخوانی‌های ابزار مورد انتظار در eval فهرست فایل‌ها](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/eval-failed-with-zero-cost/evidence/the-expected-tool-calls.txt)
- [دومین فراخوانی ابزاری که agent در eval فهرست فایل‌ها انجام داد](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/eval-failed-with-zero-cost/evidence/the-extra-call.txt)
- [نشانی پایهٔ model runner برای هر فراخواننده](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/eval-failed-with-zero-cost/evidence/five-base-urls.txt)

## Questions

1. اجرای اول می‌گوید دو ارزیابی شکست خوردند. کدام بخش از خروجی نشان می‌دهد اصلاً ارزیابی‌ای اجرا شده یا نه؟
2. چرا تلاش دوم پیش از اولین eval متوقف شد و 403 به چه چیزی اشاره می‌کند؟
3. در تلاش سوم، یک فلگ به متغیر محیطی تبدیل شد. چه کسی این متغیر را می‌خواند و چه کسی نمی‌خواند؟
4. کدام عدد در اجرای سوم دربارهٔ agent یافته‌ای را نشان می‌دهد و agent با چه کاری آن را به دست آورد؟
5. شرط را طوری بازنویسی کن که evalای که اجرا نشده نتواند به‌عنوان پسرفت، pull request را مسدود کند.

## Walkthrough

1. **خط زیر هر حکم را بخوان.** هر دو eval یک دلیل یکسان دارند: کانتینر agent با کد خروجی 1 شکست خورد و stderr آن می‌گوید نتوانسته مدل‌ها را بگیرد، چون فایل اجرایی `docker` در مسیر پیدا نشده است. agent داخل image ارزیابی، از طریق خط فرمان docker به‌دنبال model runner می‌گردد و image نسخهٔ ثابت‌شده، خط فرمان docker ندارد. agent هرگز به پرامپتی پاسخ نداد. هیچ‌چیزی امتیازدهی نشد.
2. **بخش خلاصه را بخوان.** `failed_evals` برابر 2 است و همهٔ شمارنده‌های دیگر 0 هستند: `total_cost`، `sizes_total`، `tools_count`، `relevance_total`. `sessions` برابر null است. حکمی مبنی بر شکست همراه با مجموع‌های صفر و بدون نشست یعنی eval اصلاً شروع نشده است، نه اینکه agent عملکرد بدی داشته باشد.
3. **تلاش gateway را بررسی کن.** فلگ، نشانی مدل را برای کل فرمان تغییر داد. ابتدا داور اعتبارسنجی می‌شود و روی میزبان اجرا می‌شود، نه داخل کانتینر. میزبان به نامی که فقط برای کانتینرها قابل دسترسی است دسترسی ندارد؛ بنابراین بررسی داور با HTTP 403 شکست خورد و فرمان پیش از ساخت کانتینر با کد خروجی 1 خارج شد. 403 به درخواست داور اشاره دارد، نه agent.
4. **تلاش با متغیر کانتینر را بررسی کن.** `-e DOCKER_AGENT_MODELS_GATEWAY=...` متغیر را فقط داخل کانتینرهای eval تنظیم می‌کند. نشانی میزبانِ داور بدون تغییر ماند. هر دو eval اجرا شدند. امتیاز اندازه در 2 مورد از 2 قبول شد، ارتباط‌مندی در 2 مورد از 2 قبول شد و میانگین F1 فراخوانی‌های ابزار 83.3 درصد بود. یکی از evalها همچنان در `tool calls score 0.67` شکست خورد.
5. **فراخوانی‌های مورد انتظار و فراخوانی اضافه را بررسی کن.** eval فهرست فایل‌ها انتظار یک نوبت assistant با یک فراخوانی `list_directory` را دارد. agent آن فراخوانی را انجام داد و بعد فراخوانی دومی به `shell` با `wc -l README.md` انجام داد. یک فراخوانی مورد انتظار، دو فراخوانی واقعی و F1 برابر 0.67. این تنها عدد در سه اجراست که چیزی دربارهٔ agent می‌گوید: agent یک گام بیشتر از نشست ذخیره‌شده برداشت.
6. **جدول نشانی‌های پایه را بخوان.** یک model runner داریم، اما نشانی پایه برای هر فراخواننده متفاوت است: فرایند میزبان از `localhost:12434` استفاده می‌کند، کانتینر از `model-runner.docker.internal` و agent محصورشده از پراکسی sandbox عبور می‌کند. داور و agent تحت ارزیابی در دو محل اجرا شدند؛ پس به دو نشانی نیاز داشتند.

## Resolution

مسدودشدن pull request ناشی از خطای زیرساخت بود. کانتینرهای eval راهی برای پیدا‌کردن model runner نداشتند و اجرای اول هیچ‌چیزی را امتیازدهی نکرد. راه‌حل، فرمان سوم است: با `-e`، gateway را به کانتینرها بده و داور را با نشانی جداگانهٔ خودش روی میزبان نگه دار. شواهد در همان اجراست: دو eval اجرا شدند، اندازه در 2 مورد از 2 قبول شد، ارتباط‌مندی در 2 مورد از 2 قبول شد، فراخوانی‌های ابزار F1 برابر 83.3 درصد داشتند و هزینه همچنان صفر بود، چون مدل محلی قیمتی ندارد. در model runner محلی، هزینه نمی‌تواند اجراشدن یا نشدن را مشخص کند؛ پس مجموع‌ها و نشست‌ها را بخوان.

شرط از دو جهت تغییر می‌کند. اگر تعداد خطاها بیشتر از 0 باشد، job را به‌عنوان خراب متوقف می‌کند؛ و فقط از evalهایی که واقعاً اجرا شده‌اند، پسرفت گزارش می‌دهد. حالا 0.67 باقی‌مانده به تصمیم یک نفر تبدیل می‌شود: agent بعد از فهرست دایرکتوری، با `shell` تعداد خط‌ها را شمرد. اگر این فراخوانی اضافه مطلوب است، یک فراخوانی مورد انتظار دوم به نشست ذخیره‌شده اضافه می‌شود. اگر مطلوب نیست، دستورالعمل را تغییر می‌دهند. در هر صورت eval کارش را انجام داد: فراخوانی‌ای را شناسایی کرد که نشست ذخیره‌شده درخواستش نکرده بود.

## Wrong turns

- "agent پسرفت کرده؛ pull request را برگردان." هیچ evalای اجرا نشد. هر دو شکست خطای کانتینر بودند، همهٔ مجموع‌های خلاصه 0 هستند و `sessions` برابر null است.
- "فلگ gateway را در فرمان بگذار تا کانتینرها runner را پیدا کنند." این فلگ داور را هم جابه‌جا می‌کند؛ داور روی میزبان اجرا می‌شود و نمی‌تواند به نامی که فقط در کانتینر قابل دسترسی است وصل شود. اجرا پیش از شروع هر eval با 403 شکست می‌خورد.
- "image مربوط به eval را دوباره بساز و خط فرمان docker را داخل آن قرار بده." نسخهٔ image انتشار ثابت‌شده است و کانتینرها آدرس نداشتند، نه اینکه فایل اجرایی نداشته باشند. فرمان eval گزینهٔ `-e` را دارد تا آن آدرس را به آن‌ها بدهد.
- "فراخوانی `shell` را به فهرست مورد انتظار اضافه کن و ادامه بده." اول تصمیم بگیر که آیا فراخوانی اضافه مطلوب است. هدف eval این است که فراخوانی‌ای را پیدا کند که نشست ذخیره‌شده درخواستش نکرده است.

## Generalize

نتیجهٔ eval دو لایه دارد: اینکه eval اجرا شده یا نه، و اینکه چه امتیازی گرفته است. مجموع‌های صفر و نبود نشست نشان می‌دهند لایهٔ اول شکست خورده؛ پس پیش از حکم، خطای زیر آن را بخوان. در شرط، خطاها را از شکست‌ها جدا کن. و یادت باشد داور و مورد ارزیابی ممکن است در دو محل متفاوت اجرا شوند و برای یک سرویس، نشانی‌های متفاوتی داشته باشند.

## Taught in

[بخش eval](/manual-docker-sandboxes-101/session-db-sessions-diff-and-eval#s-session-db-sessions-diff-and-eval-eval) سه تلاش را ثبت کرده است و [بخش model runner](/manual-docker-sandboxes-101/dmr-compose-models-and-the-mcp-gateway-service#s-dmr-compose-models-and-the-mcp-gateway-service-docker-model-runner-on-port-12434) نشانی پایهٔ هر فراخواننده را مشخص می‌کند.
