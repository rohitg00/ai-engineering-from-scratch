---
id: five-identical-calls
title: Five identical calls and a run that ended itself
card: scenarios
kind: incident
level: 2
roles: [agentic-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [debugging, design-review]
tags: [agents, tool-calls, permissions, background-agents, degenerate-loop]
minutes: 20
lessons: [phases/14-agent-engineering/26-failure-modes-agentic]
manuals: [docker-sandboxes-101#s-sub-agents-transfer-task-and-background-agents, docker-sandboxes-101#s-permissions-safety-and-hooks]
practice: []
cheatsheet: []
related: [scenarios/denied-by-policy-or-by-the-user]
updated: 2026-11-03
system:
  version: docker-agent v1.149.0 and sbx v0.47.0
  model: ai/qwen3:4b through the local model runner, at temperature 0
  hardware: one Mac, no GPU
source:
  - manuals/docker-sandboxes-101/capture/fixtures/agents/team.yaml
  - manuals/docker-sandboxes-101/capture/out/19-transcript.txt
  - manuals/docker-sandboxes-101/capture/out/19-background.txt
  - manuals/docker-sandboxes-101/capture/out/19-background.ndjson
  - manuals/docker-sandboxes-101/sections/5-4-sub-agents-transfer-task-and-background-agents.md
  - manuals/docker-sandboxes-101/sections/5-5-permissions-safety-and-hooks.md
---

## Situation

یک ایجنت هماهنگ‌کننده در یک job شبانه با `--exec` اجرا می‌شود و کسی پای ترمینال نیست. فایل ایجنت برایش یک زیرایجنت، یعنی writer، و toolsetِ `background_agents` را تعریف کرده تا بتواند writer را در پس‌زمینه اجرا کند، منتظر بماند و جملهٔ writer را تکرار کند. job چند هفته بدون مشکل کار می‌کرد، وقتی هماهنگ‌کننده از `transfer_task` استفاده می‌کرد. یکی از هم‌تیمی‌ها پیام کاربر را طوری تغییر داد که یک ایجنت پس‌زمینه بخواهد و اجرای بعدی با کد خروج 1 و این خط متوقف شد: `Agent terminated: detected 5 consecutive identical calls to run_background_agent`.

هم‌تیمی خط را باگ زمان اجرا می‌داند: مدل کار می‌کرد و runtime آن را متوقف کرد. راه‌حل پیشنهادی، افزایش محدودیت فراخوانی‌های تکراری و عوض‌کردن مدل است. پیش از انتشار هرکدام از این تغییرها، اجرای job را بررسی می‌کنید.

## Evidence

- [ایجنت هماهنگ‌کنندهٔ فایل تیم](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/five-identical-calls/evidence/the-team-file.txt)
- [همان هماهنگ‌کننده در اجرای قبلی، با transfer_task](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/five-identical-calls/evidence/a-delegation-that-needed-no-approval.txt)
- [پیام کاربر، نخستین فراخوانی ایجنت پس‌زمینه و پاسخی که برگشت](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/five-identical-calls/evidence/the-first-call-and-its-answer.txt)
- [پنج فراخوانی بعدی و پنج پاسخشان](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/five-identical-calls/evidence/five-more-rounds.txt)
- [یک دور در جریان رویدادها، از فراخوانی ابزار تا پیام بعدی](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/five-identical-calls/evidence/one-round-in-the-event-stream.txt)
- [آخرین خط اجرای job](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/five-identical-calls/evidence/the-termination.txt)
- [هر حالت ایمنی با فراخوانی‌ای که هیچ الگویی آن را تطبیق نمی‌دهد چه می‌کند](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/five-identical-calls/evidence/the-safety-modes.txt)

## Questions

1. پیش از بازکردن جریان رویدادها، فهرست کنید که مدل پس از نخستین فراخوانی‌اش چه پاسخ‌هایی می‌توانسته دریافت کند و یک ایجنت درستکار با هر پاسخ چه می‌کند.
2. runtime شش بار درخواست تأیید کرد و کسی پاسخی نداد. چرا این درخواست‌ها مطرح شدند و چه چیزی هرکدام را به ردشدن تبدیل کرد؟
3. آرگومان‌های شش فراخوانی را مقایسه کنید. بعد از دور اول چه چیزی تغییر کرد و این چه چیزی دربارهٔ برداشت مدل از پاسخ نشان می‌دهد؟
4. نام دروازه‌ای را بگویید که اجرا را پایان داد، مقدار پیش‌فرضش چیست و چرا همان فایل ایجنت یک اجرا قبل کار می‌کرد.
5. تغییر فایل ایجنت یا فرمانی را بنویسید که به هماهنگ‌کنندهٔ بدون ترمینال اجازه می‌دهد ایجنت پس‌زمینه را شروع کند و بگویید چه چیزی را بدون تغییر می‌گذارید.

## Walkthrough

1. **فایل ایجنت را بخوانید.** ایجنت ریشه `max_iterations: 6`، `sub_agents: [writer]`، `handoffs: [reviewer]` و یک toolset از نوع `background_agents` دارد. فایل هیچ بلوک `permissions` ندارد و فرمان هم حالت ایمنی‌ای انتخاب نکرده است. بنابراین هر فراخوانی‌ای که به‌طور پیش‌فرض تأیید نشده باشد باید از کسی اجازه بگیرد.
2. **دور اول را بخوانید.** runtime برای `run_background_agent`، `tool_call_confirmation` را با `safety_label` `unknown` در metadata ایجاد کرد. در حالت `--exec` ترمینالی نیست که پاسخ بدهد، پس runtime پرسش را به ردشدن تبدیل کرد. پاسخ ابزار به‌صورت متن ساده به مدل برگشت: `The user rejected the tool call.`
3. **پنج دور بعدی را بخوانید.** مدل همان فراخوانی را پنج بار دیگر، با همان ایجنت و همان وظیفه، فرستاد. بعد از دور اول `expected_output` را حذف کرد و هیچ چیز دیگری را تغییر نداد. ردشدن، پاسخ نهایی دربارهٔ همان فراخوانی است. مدل با آن مثل خطایی موقت برخورد کرد و دوباره تلاش کرد.
4. **یک دور را در جریان رویدادها بخوانید.** فراخوانی ابزار `safety_label: unknown` را دارد. دو رویداد hook، تبدیل‌های داخلی، `tool_input_transform` و `tool_response_transform` هستند و هر دو `allowed: true` را گزارش می‌کنند. هیچ hook از نوع `pre_tool_use` و هیچ الگوی allow تصمیمی نگرفتند. نتیجه `isError: true` و بعد `message_added` دارد و نوبت بعدی مدل از همان وضعیت شروع می‌شود.
5. **آخرین خط را بخوانید.** runtime بعد از پنج فراخوانی یکسان پشت‌سرهم، اجرا را متوقف کرد. راهنما این محدودیت را `max_consecutive_tool_calls` می‌نامد و مقدار 0 یعنی پیش‌فرض 5. runtime حلقه‌ای را تشخیص داد که مدل متوجهش نشد. یک اجرا قبل، همان هماهنگ‌کننده `transfer_task` را فراخواند؛ تنها ابزاری که همیشه بدون درخواست تأیید می‌شود، پس آن اجرا هیچ تأییدی نخواست.
6. **جدول حالت ایمنی را بخوانید.** اجرایی که هیچ حالتی انتخاب نکرده، پیش‌فرض قدیمی را نگه می‌دارد: ابزارهای فقط‌خواندنی اجرا می‌شوند و برای هر ابزار دیگری تأیید خواسته می‌شود. ابزار ایجنت پس‌زمینه فقط‌خواندنی نیست و برچسبش `unknown` است. در حالت `restricted`، برچسب ناشناخته رد می‌شود و در حالت `strict` یا `balanced` دوباره تأیید خواسته می‌شود. فقط یک الگوی `allow` یا `autonomous` اجازهٔ اجرای فراخوانی را می‌دهد. راهنما اضافه می‌کند که داخل یک تسکِ در حال اجرا، فراخوانی‌ای که نیاز به تأیید داشته باشد به‌طور خودکار رد می‌شود؛ بنابراین یک هماهنگ‌کنندهٔ بدون رابط کاربری به قانون مجازسازی برای `run_background_agent` و ابزارهایی که زیرایجنت‌هایش فراخوانی می‌کنند نیاز دارد.

## Resolution

علت، اجرای بدون رابط کاربری با ابزاری است که برچسبش `unknown` است و هیچ الگوی مجازی ندارد. برای هر فراخوانی تأیید خواسته شد، هر درخواست تأیید به رد شدن انجامید و مدل فراخوانی را تکرار کرد. محدودیت تکرار طبق طراحی عمل کرد: حلقهٔ بی‌پایان را به یک کد خروج تبدیل کرد.

راه‌حل، مجوز است، نه افزایش محدودیت. یک الگوی `allow` برای `run_background_agent` به فایل ایجنت اضافه کنید و برای ابزارهایی که نویسنده فراخوانی می‌کند الگوهای مجازسازی بگذارید؛ سپس با `--exec` دوباره اجرا کنید. راهنما پیکربندی اصلاح‌شده را اجرا نکرده، پس بررسی با شماست: نخستین فراخوانی `run_background_agent` باید به‌جای رد شدن، یک شناسهٔ تسک در جریان برگرداند و اجرا باید با جملهٔ نویسنده و کد خروج 0 تمام شود. محدودیت را روی مقدار پیش‌فرض نگه دارید. حالت ایمنی را از `autonomous` دور نگه دارید.

شواهدی که نشان می‌دهد علت، مجوز بوده، همین حالا در جریان اجرا هست: در هر دور تأییدی دیده می‌شود که کسی نیست به آن پاسخ دهد، نتیجه‌ای با `isError: true` و هیچ قانون یا هوکی در تصمیم‌گیری دیده نمی‌شود. اجرای دارای `transfer_task` روی همان فایل، سوی دیگر ماجرا را نشان می‌دهد: ابزاری که به تأیید نیاز ندارد یک بار اجرا شد و نتیجه را برگرداند.

## Wrong turns

- "محدودیت فراخوانی‌های پیاپی را افزایش دهید تا اجرا بتواند تمام شود." همهٔ فراخوانی‌ها با همان رد شدن مواجه شدند. دورهای بیشتر یعنی رد شدن‌های بیشتر؛ تنها چیزی که اجرا را تمام کرد، محدودیت بود.
- "کار را با `--yolo` اجرا کنید." این یعنی `--safety autonomous`: همهٔ ابزارها مجازند، از جمله همهٔ ابزارهای زیرایجنت‌ها. یک الگوی مجازسازی برای یک ابزار، تغییر محدودتری است.
- "مدل مقصر است؛ عوضش کنید." مدل یک رشتهٔ خطا دریافت کرد و چیز دیگری نه. مدل دیگری هم ممکن است به همان روش دوباره تلاش کند؛ به همین دلیل runtime دروازه‌بانی می‌کند. پیش از سراغ مدل رفتن، مجوز را بررسی کنید.
- "یک هوک `pre_tool_use` اضافه کنید که پاسخ allow بدهد." در هوکی که پیش از تصمیم‌گیری اجرا می‌شود، verdict از نوع allow صرفاً یک پیشنهاد است. هوک می‌تواند درخواست را رد کند یا تأیید بخواهد، اما نمی‌تواند مجوز بدهد.

## Generalize

نتیجهٔ ابزاری که به‌شکل متن به مدل برمی‌گردد، ورودی‌ای است که مدل می‌تواند نادیده بگیرد. وقتی کسی نیست به پرسش‌های اجرا پاسخ دهد، برای ابزارهایی که ایجنت باید فراخوانی کند الگوهای مجازسازی صریح و فقط همان‌ها را تعیین کنید و محدودیت‌های runtime را که جلوی تکرار یک مرحله را می‌گیرند حفظ کنید. خط پایان را نشانهٔ درست‌کارکردن دروازه بدانید و بعد دلیل نیاز مدل به آن را پیدا کنید.

## Taught in

[بخش زیرایجنت‌ها](/manual-docker-sandboxes-101/sub-agents-transfer-task-and-background-agents) این اجرا را ثبت می‌کند، [بخش مجوزها](/manual-docker-sandboxes-101/permissions-safety-and-hooks#s-permissions-safety-and-hooks-the-order-and-what-a-hook-can-change) ترتیب تصمیم‌گیری را شرح می‌دهد و [درس حالت‌های شکست](/learn/agent-engineering/failure-modes-agentic) تکرار یک مرحله را نمونه‌ای از شکست در دروازه‌بانی می‌داند.
