---
id: polling-a-parked-task
title: An hour of polling a task that waited for us
card: scenarios
kind: incident
level: 2
roles: [agentic-ai-engineer, forward-deployed-ai-engineer]
rounds: [debugging, design-review]
tags: [a2a, task-states, input-required, polling, context-id]
minutes: 20
lessons: [phases/14-agent-engineering/26-failure-modes-agentic]
manuals: []
practice: []
cheatsheet: [a2a, agent-failure-modes]
related: [scenarios/cancel-a-finished-task]
updated: 2026-11-03
system:
  version: A2A 1.0.1 with the manual's capture kit (the test-runner, code-reviewer and deployer agents)
  model: no model; the agents are deterministic fixtures
  hardware: one machine, localhost, no network
source:
  - manuals/a2a-101/capture/out/06-input-required.http
  - manuals/a2a-101/capture/out/04-polling.http
  - manuals/a2a-101/capture/out/19-planner.log
  - manuals/a2a-101/sections/4-2-input-required-and-auth-required.md
  - manuals/a2a-101/sections/3-4-task-and-task-state.md
  - manuals/a2a-101/sections/3-1-message.md
  - manuals/a2a-101/sections/r-3-task-states.md
---

## Situation

یک planner، diffِ `payments-api` را برای ایجنت `code-reviewer` می‌فرستد و منتظر یافته‌ها می‌ماند. حلقهٔ انتظارش را برای هر ایجنت راه‌دور به‌کار می‌برد: پیام را می‌فرستد و بعد هر چند ثانیه یک‌بار `GetTask` را صدا می‌زند تا وضعیت completed، failed یا canceled شود. دیشب یک بازبینی هیچ‌وقت برنگشت. planner یک ساعت همان task را poll کرد، بعد اجرای خودش timeout شد و انتشار نسخه تا صبح منتظر بازبین انسانی ماند.

مهندس on-call اولین پاسخی را که بازبین فرستاده بود پیدا می‌کند. این پاسخ نشان‌دهندهٔ شکست نبود و ایجنت هم هیچ‌وقت ساکت نشده بود. planner نام branchی را که diff از آن گرفته شده بود می‌دانست، چون خودش کد را checkout کرده بود. دو رفت‌وبرگشت بازبینی از capture kit، یک رفت‌وبرگشت polling برای ایجنت دیگری جهت مقایسه و لاگ planner خود kit را در اختیار دارید؛ planner در اجرای خودش با همین سؤال روبه‌رو شده بود.

## Evidence

- [پاسخ به درخواست بازبینی](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/polling-a-parked-task/evidence/first-reply.txt)
- [یک GetTask روی taskی که هنوز در حال اجراست، از capture دیگری](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/polling-a-parked-task/evidence/a-working-task-for-comparison.txt)
- [پیامی که به سؤال پاسخ می‌دهد](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/polling-a-parked-task/evidence/the-answer.txt)
- [پاسخ به جواب](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/polling-a-parked-task/evidence/completed-reply.txt)
- [نحوهٔ رسیدگی plannerِ kit به همان سؤال](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/polling-a-parked-task/evidence/planner-log.txt)
- [نه وضعیت، دسته‌بندی‌شان و اقدام بعدی کلاینت](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/polling-a-parked-task/evidence/state-table.txt)
- [چرا پاسخ هر دو شناسه را دارد](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/polling-a-parked-task/evidence/send-both-ids.txt)

## Questions

1. اولین پاسخ چه وضعیتی داشت و پیام داخل آن را چه کسی نوشته بود؟
2. وقتی دو poll را بررسی می‌کنید، taskی که منتظر ورودی است چه تفاوتی با taskی دارد که مشغول کار است؟
3. پاسخ planner کجا می‌رود و چه فیلدهایی باید داشته باشد؟
4. حلقهٔ انتظار باید روی کدام وضعیت‌ها متوقف شود و در هرکدام قدم بعدی چیست؟
5. planner نام branch را در context خودش داشت. چرا حلقه هیچ‌وقت از آن استفاده نکرد؟

## Walkthrough

1. **اولین پاسخ را بخوانید.** وضعیت `TASK_STATE_INPUT_REQUIRED` است. پیام وضعیت نقش `ROLE_AGENT` را دارد و می‌پرسد diff باید با کدام base branch مقایسه شود. ارسال blocking در وضعیت نهایی یا وضعیت وقفه‌خورده برمی‌گردد؛ بنابراین سؤال از همان پاسخ اول، پیش از اولین poll، در اختیار planner قرار داشت.
2. **با task در حال کار مقایسه کنید.** در capture مربوط به polling، وضعیت `TASK_STATE_WORKING` است، پیام وضعیت از پیشرفت خبر می‌دهد و artifact بین دو poll بزرگ‌تر می‌شود. task متوقف‌شده هیچ‌کدام از این کارها را نمی‌کند. وضعیتش یعنی ایجنت دارد می‌گوید «نوبت شماست» و هرچقدر هم poll کنید، چیزی عوض نمی‌شود.
3. **پاسخ را بخوانید.** این یک `SendMessage` معمولی است. پیام یک `messageId` تازه، نقش `ROLE_USER` و متن `main` دارد و هر دو شناسهٔ `contextId` و `taskId` را از task کپی می‌کند. SDK مرجع، context را از task تشخیص نمی‌دهد و یک شناسهٔ تازه برایش می‌گذارد؛ بنابراین کلاینت هر دو شناسه را می‌فرستد.
4. **پاسخ دوم را بخوانید.** همان شناسهٔ task در وضعیت `TASK_STATE_COMPLETED` برمی‌گردد و پیام وضعیت `2 findings` است. حالا history هم سؤال و هم جواب را دارد و artifactِ `review.json`، `main` را به‌عنوان base مشخص می‌کند و دو یافته را همراه شمارهٔ خط‌هایشان فهرست می‌کند. شناسه و context مربوط به task هیچ‌وقت عوض نشده‌اند.
5. **لاگ planner را بخوانید.** plannerِ kit وضعیت وقفه‌خورده را می‌بیند، سؤال را می‌خواند، بر اساس context خودش با `main` پاسخ می‌دهد و یک فراخوانی بعد گزارش بازبینی را می‌گیرد. وضعیت وقفه‌خورده یک شاخه در حلقه است، نه دلیلی برای منتظر ماندن.
6. **جدول وضعیت‌ها را بخوانید.** نه وضعیت در سه دسته قرار می‌گیرند. دو وضعیت وقفه‌خورده‌اند و هرکدام اقدام بعدی متفاوتی دارند: برای ورودی، روی همان task پاسخ بدهید؛ یا درخواست را برای گرفتن مجوز به تأییدکننده بسپارید و همچنان منتظر مجوز بمانید. چهار وضعیت نهایی‌اند و چهارمین وضعیت، rejected، همان موردی است که بیشتر حلقه‌ها فراموشش می‌کنند.

## Resolution

مجموعهٔ وضعیت‌های توقف در حلقه اشتباه بود. حلقه منتظر سه وضعیت نهایی می‌ماند و هر چیز دیگری را «هنوز در حال اجرا» حساب می‌کرد؛ برای همین task وقفه‌خورده شبیه task کندی به‌نظر می‌رسید. راه‌حل این است که دو وضعیت وقفه‌خورده هم به مجموعهٔ توقف اضافه شوند و هرکدام شاخهٔ جداگانه‌ای داشته باشند. برای `TASK_STATE_INPUT_REQUIRED`، planner پیام وضعیت را می‌خواند و پیام تازه‌ای می‌فرستد که شناسهٔ task و شناسهٔ contextِ task متوقف‌شده را دارد. برای `TASK_STATE_AUTH_REQUIRED`، درخواست را به مسئول تأیید می‌سپارد و subscribe یا poll می‌کند. برای `TASK_STATE_REJECTED`، متوقف می‌شود و پیام را دنبال می‌کند. capture مسیر را ثابت می‌کند: بازبین یک فراخوانی پس از پاسخ کار را تمام کرد و artifact بازبینی را برگرداند؛ لاگ plannerِ kit هم همین روند را از ابتدا تا انتها نشان می‌دهد.

## Wrong turns

- "سریع‌تر poll کن؛ بازبین کند است." وضعیت می‌گوید ایجنت منتظر کلاینت است. نرخ poll باعث تغییر وضعیت نمی‌شود.
- "task را رها کن و درخواست تازه‌ای بفرست که نام branch را در آن آورده باشی." این کار جواب می‌دهد، اما یک task متوقف‌شده روی ایجنت باقی می‌گذارد، diff را دوباره می‌فرستد و history را از دست می‌دهد. مسیر پروتکل این است که روی همان task پیام تازه‌ای بفرستید.
- "فقط با taskId پاسخ بده؛ سرور context را می‌داند." SDK مرجع برای چنین پیامی context تازه‌ای ثبت می‌کند. هر دو شناسه را کپی کنید.
- "وضعیت وقفه‌خورده را شکست حساب کن و گزارش بده." task شناسه، history و artifactهایش را حفظ کرد. چیزی شکست نخورده بود و پاسخ کار را تمام می‌کند.
- "پاسخ را با ROLE_AGENT بفرست، چون planner یک ایجنت است." نقش، جهت پیام را مشخص می‌کند، نه نوع طرف مقابل را. سمت کلاینت `ROLE_USER` است و kit نقش دیگر را با ‎-32602‎ رد می‌کند.

## Generalize

حلقهٔ انتظار باید همهٔ وضعیت‌هایی را بشناسد که طرف مقابل می‌تواند واردشان شود و نه‌فقط روی وضعیت‌های پایان کار، بلکه روی هر وضعیتی که از فراخواننده چیزی می‌خواهد متوقف شود. وقتی یک سیستم راه‌دور با پرسشی مکث می‌کند، پاسخ اغلب از قبل در context فراخواننده موجود است و حلقه تنها چیزی است که بین سؤال و پاسخ قرار دارد.

## Taught in

[صفحهٔ وضعیت‌های وقفه‌خورده در A2A 101](/manual-a2a-101/input-required-and-auth-required) این بازبینی را از سؤال تا پاسخ دنبال می‌کند؛ [صفحهٔ task و وضعیت task](/manual-a2a-101/task-and-task-state) و [جدول وضعیت‌ها](/manual-a2a-101/ref-task-states) نه وضعیت را دسته‌بندی می‌کنند؛ [صفحهٔ پیام](/manual-a2a-101/message) قواعد شناسه‌ها را توضیح می‌دهد؛ و [درس حالت‌های شکست](/learn/agent-engineering/failure-modes-agentic) گم‌شدن context را یکی از پنج راهی می‌داند که حلقهٔ ایجنت از کار می‌افتد.
