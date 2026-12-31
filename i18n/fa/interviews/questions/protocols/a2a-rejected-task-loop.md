---
id: a2a-rejected-task-loop
title: The poll loop that never ends and the deploy that should not
card: protocols
kind: debug
level: 2
roles: [agentic-ai-engineer, forward-deployed-ai-engineer]
rounds: [debugging, coding]
tags: [a2a, task-state, terminal-state, artifacts, polling]
minutes: 8
lessons: []
manuals: [a2a-101#s-cancel-task-and-terminal-states, a2a-101#s-task-and-task-state]
practice: []
cheatsheet: [a2a]
related: [protocols/a2a-card-before-the-call]
updated: 2026-11-03
---

یک برنامه‌ریز با `GetTask` از ایجنتی راه‌دور نظرسنجی می‌کند تا کار تمام شود. وقتی وضعیت completed، failed یا canceled باشد متوقف می‌شود. در برابر ایجنت deploy، حلقه هیچ‌وقت برنمی‌گردد. در برابر اجراکنندهٔ آزمون، برنامه‌ریز buildای را deploy می‌کند که مجموعهٔ آزمون‌هایش شکست خورده بود. هر دو باگ را توضیح دهید.

## Short answer

حلقه سه وضعیت پایانی را می‌شناسد، اما چهار وضعیت وجود دارد. ایجنت deploy کار را رد کرد و کاری که در وضعیت `TASK_STATE_REJECTED` است دیگر هرگز تغییر نمی‌کند؛ بنابراین حلقه تا ابد می‌چرخد. اجراکنندهٔ آزمون کاری را که از او خواسته شده بود به پایان رساند، پس وضعیت کار `TASK_STATE_COMPLETED` است؛ حتی اگر آزمونی شکست خورده باشد، چون نتیجهٔ آزمون یک خروجی است و خروجی‌ها در artifactها منتقل می‌شوند.

## Full answer

### نه وضعیت؛ دو مجموعه که کلاینت باید به‌صورت ثابت تعریف کند

| دسته | وضعیت‌ها |
|---|---|
| فعال | `TASK_STATE_SUBMITTED`, `TASK_STATE_WORKING` |
| متوقف‌شده | `TASK_STATE_INPUT_REQUIRED`, `TASK_STATE_AUTH_REQUIRED` |
| پایانی | `TASK_STATE_COMPLETED`, `TASK_STATE_FAILED`, `TASK_STATE_CANCELED`, `TASK_STATE_REJECTED` |

`TASK_STATE_UNSPECIFIED` مقدار صفر proto است. آن را، و هر نام ناشناخته‌ای را، خطا در نظر بگیرید. proto چهار وضعیت را پایانی و دو وضعیت را متوقف‌شده علامت‌گذاری می‌کند و هیچ جدول انتقالی ارائه نمی‌دهد؛ پس هر انتقال از وضعیتی را که پایانی نیست بپذیرید. ایجنت deploy می‌تواند مستقیماً از submitted کار را رد کند.

### باگ اول: پایانِ فراموش‌شده

Rejected یعنی ایجنت تصمیم گرفته کار را انجام ندهد. در اجرای ثبت‌شده، پیام وضعیت این بود: "Production deploys are outside this agent's policy. Use the release train." این درخواست همیشه همان پاسخ رد را می‌گیرد؛ بنابراین برنامه‌ریز باید متوقف شود و از پیام پیروی کند، نه اینکه دوباره تلاش کند.

### اشکال دوم: وضعیت، حکم نهایی نیست

Completed یعنی کار با موفقیت تمام شده و وظیفه اجرای مجموعهٔ تست‌ها بوده است. در اجرای مسدودشدهٔ ثبت‌شده، پیام وضعیت می‌گفت "1 failed, 11 passed" و آرتیفکت `summary.json` شامل `"passed": 11` و `"failed": 1` بود. برنامه‌ریز پیش از deploy، تعداد `failed` را در بخش دادهٔ آن می‌خواند. پیام نباید خروجی یک کار را در خود داشته باشد.

### کاری که تمام شده هنوز به چه پرسشی پاسخ می‌دهد

| فراخوانی روی یک کار نهایی | پاسخ |
|---|---|
| `GetTask` | کار نهایی، تا وقتی سرور آن را نگه می‌دارد |
| `SendMessage` همراه با `taskId` آن | `UnsupportedOperationError`, `-32004` |
| `SubscribeToTask` | `UnsupportedOperationError`, `-32004` |
| `CancelTask` | `TaskNotCancelableError`, `-32002` |

برای ادامه، در همان `contextId` کار تازه‌ای شروع کنید و کار تمام‌شده را در `referenceTaskIds` نام ببرید.

## Follow-ups

- **Level 2:** حلقه باید چه وضعیت‌های دیگری را مدیریت کند و چگونه؟ Expected: دو وضعیت وقفه‌خورده؛ به `TASK_STATE_INPUT_REQUIRED` با پیامی روی همان کار پاسخ دهید و `TASK_STATE_AUTH_REQUIRED` را به تأییدکننده‌ای بیرون از A2A ارجاع دهید، درحالی‌که subscribe یا poll می‌کنید.
- **Level 3:** `CancelTask` را فراخوانی می‌کنید و `-32002` می‌گیرید. بعد چه‌کار می‌کنید؟ Expected: `GetTask` را فراخوانی کنید؛ canceled یعنی لغو قبلی موفق بوده، یک وضعیت نهایی دیگر یعنی کار زودتر تمام شده، و وضعیت در حال اجرا یعنی سرور نمی‌تواند آن را متوقف کند.
- **Level 3:** فرایند ایجنت وسط کار از کار افتاد و ارسال مسدودشوندهٔ شما خطا برگرداند. آیا کار شکست خورده است؟ Expected: نتیجه را نامشخص در نظر بگیرید؛ SDK مرجع کار را به‌صورت failed ذخیره می‌کند، اما کلاینت فقط خطا دیده است، پس وضعیت کار را دوباره بخوانید.
- **Level 4:** چطور یک بازبینی کامل‌شده را با diff تغییریافته ادامه می‌دهید؟ Expected: یک کار تازه با همان `contextId`، بدون `taskId` و با کار قبلی در `referenceTaskIds`؛ به کار نهایی پیام دیگری نمی‌توان فرستاد.

## Wrong answers

- "وضعیت را با رشتهٔ حروف کوچک `completed` مقایسه کنید." نسخهٔ فعلی نام‌های enum مثل `TASK_STATE_COMPLETED` را می‌فرستد و نام ناشناخته باید خطا باشد، نه اینکه منتظر بمانید.
- "یعنی تست‌ها قبول شده‌اند." Completed یعنی ایجنت کاری را که از او خواسته شده بود تمام کرده است. حکم نهایی در آرتیفکت آمده است.
- "به کار ردشده پیام دیگری بفرستید و دوباره درخواست کنید." کار نهایی پیام نمی‌پذیرد. در همان context کار تازه‌ای شروع کنید.

## Taught in

[بخش وضعیت‌های نهایی](/manual-a2a-101/cancel-task-and-terminal-states) چهار پایانِ اجراهای ثبت‌شده را نشان می‌دهد و [بخش وضعیت کار](/manual-a2a-101/task-and-task-state) هر ۹ مقدار را دسته‌بندی می‌کند.
