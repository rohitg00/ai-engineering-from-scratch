---
id: cancel-a-finished-task
title: A shutdown that retried a cancel forever
card: scenarios
kind: incident
level: 2
roles: [agentic-ai-engineer, forward-deployed-ai-engineer]
rounds: [debugging, design-review]
tags: [a2a, task-states, cancel, terminal-states, retries]
minutes: 20
lessons: [phases/14-agent-engineering/26-failure-modes-agentic]
manuals: []
practice: []
cheatsheet: [a2a, agent-failure-modes]
related: [scenarios/task-not-found-in-two-bindings]
updated: 2026-11-03
system:
  version: A2A 1.0.1 with the manual's capture kit (the test-runner, code-reviewer and deployer agents)
  model: no model; the agents are deterministic fixtures
  hardware: one machine, localhost, no network
source:
  - manuals/a2a-101/capture/out/10-cancel.http
  - manuals/a2a-101/sections/4-4-cancel-task-and-terminal-states.md
  - manuals/a2a-101/sections/5-5-errors.md
  - manuals/a2a-101/sections/r-3-task-states.md
---

## Situation

یک سرویس ناظر، ناوگانی از ایجنت‌های راه‌دور را مدیریت می‌کند. در پایان اجرا، همهٔ taskهایی را که شروع کرده فهرست می‌کند و `CancelTask` را برای تک‌تک آن‌ها می‌فرستد. قاعده‌اش برای هر فراخوانی ساده است: خطا یعنی «هنوز نه»، پس فراخوانی را دوباره می‌فرستد تا یک task برگردد. دیشب فرایند خاموش‌سازی تمام نشد. دو task روی ایجنت `test-runner`، تمام شب در هر بار تلاش خطا برگرداندند.

مهندس on-call گزارش supervisor را می‌خواند. یکی از آن دو task را اپراتوری، در اوایل اجرا و از طریق همان ایجنت، دستی متوقف کرده بود. وقتی روال خاموش‌سازی نتوانست آن را لغو کند، مهندس پیام «دوباره تلاش کن» فرستاد تا بیدارش کند و با نوع دیگری از خطا روبه‌رو شد. در تیکت آمده که ایجنت گیر کرده و باید دوباره راه‌اندازی شود. چهار تبادلی را در اختیار دارید که کیت ثبت اجرا برای همین توالی فراخوانی‌ها ضبط کرده است.

## Evidence

- [درخواست ارسالی برای شروع مجموعه و وضعیتی که در پاسخ برگشت](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/cancel-a-finished-task/evidence/the-send.txt)
- [پاسخ به نخستین CancelTask](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/cancel-a-finished-task/evidence/first-cancel.txt)
- [دومین CancelTask با همان شناسه، وضعیت و کد](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/cancel-a-finished-task/evidence/second-cancel.txt)
- [جزئیات خطای دومین لغو](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/cancel-a-finished-task/evidence/second-cancel-reason.txt)
- [پیامی که برای task لغوشده فرستاده شد و کدی که دریافت کرد](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/cancel-a-finished-task/evidence/message-after-cancel.txt)
- [جزئیات خطای پیام](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/cancel-a-finished-task/evidence/message-after-cancel-reason.txt)
- [آنچه مشخصات و پیاده‌سازی‌ها دربارهٔ لغو تکراری می‌گویند](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/cancel-a-finished-task/evidence/after-a-cancel-that-errors.txt)

## Questions

1. لغو اول چه پاسخی داد و task هنوز چه چیزی همراه داشت؟
2. لغو دوم و پیام بعدی دو کد متفاوت گرفتند. جزئیاتشان چه وجه مشترکی دارد؟
3. لغو تکراری خطاست یا no-op؟ مشخصات چه می‌گوید و کیت و پیاده‌سازی مرجع چه می‌کنند؟
4. کدام فراخوانی به supervisor می‌گوید ادامه بدهد یا نه، و سه نتیجهٔ ممکن آن چیست؟
5. supervisor چطور کاری را که task لغوشده انجام می‌داد ادامه می‌دهد؟

## Walkthrough

1. **درخواست ارسالی را بخوانید.** برنامه‌ریز، اجرای کامل مجموعه را با تنظیم `returnImmediately` درخواست کرد و task در وضعیت `TASK_STATE_SUBMITTED` برگشت. task وجود دارد و هنگام نبودن کلاینت هم اجرا می‌شود.
2. **لغو اول را بخوانید.** پاسخ، خود task است که حالا در وضعیت `TASK_STATE_CANCELED` قرار دارد و پیام وضعیتش «به درخواست کلاینت لغو شد» است. تاریخچه شامل درخواست و پیام پیشرفت ایجنت است و artifactها دو بخش از log را دارند که مجموعه نوشته بود. لغو درخواستی است که سرور می‌تواند رد کند؛ این یکی موفق بود.
3. **لغو دوم را بخوانید.** وضعیت HTTP برابر با 200 است، چون خطاهای JSON-RPC در پاسخ 200 ارسال می‌شوند. بدنه یک `error` با کد -32002 و پیام «Task cannot be canceled» دارد. جزئیات، دلیل `TASK_NOT_CANCELABLE` و در `metadata`، وضعیت `TASK_STATE_CANCELED` را مشخص می‌کنند. خطا نمی‌گوید «بعداً دوباره امتحان کن»؛ می‌گوید task قبلاً تمام شده و توضیح می‌دهد چگونه.
4. **پیام را بخوانید.** پیام «دوباره تلاش کن» شناسهٔ task و شناسهٔ context مربوط به task لغوشده را دارد. کد آن -32004 و دلیلش `UNSUPPORTED_OPERATION` است. metadata همان وضعیت را مشخص می‌کند. task پایانی، پیام، درخواست لغو و subscription را رد می‌کند. فقط `GetTask` همچنان پاسخ می‌دهد.
5. **قاعده را بخوانید.** یک بخش از مشخصات، برای task تمام‌شده `TaskNotCancelableError` را فهرست می‌کند و بخش دیگری می‌گوید cancel idempotent است. هم این سرور و هم SDK مرجع، -32002 برمی‌گردانند و لغو task حذف‌شده ممکن است not found برگرداند. کلاینت نمی‌داند با کدام سرور روبه‌رو می‌شود؛ پس اگر درخواست لغو خطا داد، `GetTask` را فراخوانی می‌کند. Canceled یعنی لغو قبلی موفق بوده است. یک وضعیت پایانی دیگر یعنی task زودتر تمام شده است. Running یعنی سرور نتوانسته آن را متوقف کند.
6. **مجموعهٔ وضعیت‌های توقف را بررسی کنید.** چهار وضعیت پایانی داریم: completed، failed، canceled و rejected. حلقه‌ای که «یک task» را شرط موفقیت بداند، برای taskی که از قبل در یکی از این وضعیت‌هاست هرگز تمام نمی‌شود.

## Resolution

هیچ‌چیز گیر نکرده بود. قاعدهٔ retry در supervisor، وضعیت دائمی را با خطای موقتی اشتباه گرفت و مهندس هم با فرستادن پیام «دوباره تلاش کن» همان اشتباه را تکرار کرد. راه‌حل در کلاینت است. اگر `CancelTask` خطا برگرداند، supervisor یک بار `GetTask` را فراخوانی می‌کند و وضعیت را می‌خواند. وضعیت پایانی، ورودی را می‌بندد. کد -32004 همراه metadata آن بررسی می‌شود، چون همین کد برای کارتی بدون streaming و کارتی بدون extended card هم به‌کار می‌رود. برای ادامهٔ کار، supervisor در همان context یک task تازه شروع می‌کند و task تمام‌شده را در `referenceTaskIds` نام می‌برد. هرگز برای task پایانی پیام نمی‌فرستد. در ثبت اجرا، هر فراخوانی پس از لغو، یک درخواست و یک پاسخ قطعی است؛ خاموش‌سازی حالا همین‌قدر طول می‌کشد: یک بار پیمایش فهرست.

## Wrong turns

- "لغو را آن‌قدر تکرار کنید تا task برگردد." لغو دوم هر بار -32002 برمی‌گرداند و metadata آن از قبل وضعیت نهایی را مشخص کرده است. تکرار فقط وقتی متوقف می‌شود که کلاینت جلوی آن را بگیرد.
- "برای راه‌اندازی مجدد task، به آن پیام بدهید." task پایانی دیگر تغییر نمی‌کند. پیام -32004 می‌گیرد. کار تازه یعنی task تازه، با شناسهٔ قبلی در `referenceTaskIds`.
- "-32004 را این‌طور بخوانید: «این سرور از cancel پشتیبانی نمی‌کند»." این کد سه حالت را پوشش می‌دهد: نبودن streaming، نبودن extended card و پایانی‌بودن task. پیام و metadata، یا یک `GetTask`، آن‌ها را از هم متمایز می‌کند.
- "حلقه را برای completed، failed و canceled متوقف کنید." Rejected هم پایانی است. حلقه‌ای که آن را فراموش کند، task ردشده را تا ابد بررسی می‌کند.
- "ایجنت را دوباره راه‌اندازی کنید." ایجنت به همهٔ فراخوانی‌ها فوراً و با خطای درست پاسخ داد. راه‌اندازی مجدد، task store را دور می‌ریزد و جست‌وجوی بعدی را به not found تبدیل می‌کند.

## Generalize

خطای یک عملیات تغییردهنده، دلیل تکرار همان عملیات نیست. وضعیتی را که خطا مشخص می‌کند بخوانید یا آن را دریافت کنید و بر اساس وضعیت تصمیم بگیرید. خطاهایی را که با گذشت زمان تغییر می‌کنند از خطاهایی که هیچ فراخوانی بعدی نمی‌تواند تغییرشان دهد جدا کنید و بگذارید مجموعهٔ وضعیت‌های پایانی در ماشین حالت، هر حلقه را متوقف کند؛ حتی وضعیت‌هایی را که انتظارشان را نداشتید.

## Taught in

[صفحهٔ لغو در A2A 101](/manual-a2a-101/cancel-task-and-terminal-states) این چهار تبادل را مرور می‌کند؛ [جدول وضعیت‌ها](/manual-a2a-101/ref-task-states) گام بعدی کلاینت را برای هر وضعیت نشان می‌دهد؛ [صفحهٔ خطاها](/manual-a2a-101/errors) توضیح می‌دهد چرا یک کد سه حالت را پوشش می‌دهد؛ و [درس حالت‌های شکست](/learn/agent-engineering/failure-modes-agentic) زنجیرهٔ خطاهایی را شرح می‌دهد که وقتی کلاینت نتواند «من شکست خوردم» را از «این کار شدنی نیست» تشخیص دهد، شروع می‌شود.
