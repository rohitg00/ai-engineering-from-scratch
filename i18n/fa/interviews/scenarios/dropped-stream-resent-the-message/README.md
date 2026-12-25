---
id: dropped-stream-resent-the-message
title: A dropped stream ran the suite twice
card: scenarios
kind: incident
level: 3
roles: [agentic-ai-engineer, forward-deployed-ai-engineer]
rounds: [debugging, system-design]
tags: [a2a, streaming, sse, subscribe, idempotency, reconnect]
minutes: 25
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
  - manuals/a2a-101/capture/out/14-resubscribe.http
  - manuals/a2a-101/capture/out/14-resubscribe.events.json
  - manuals/a2a-101/capture/out/05-streaming.http
  - manuals/a2a-101/sections/4-5-streaming-and-subscribe-to-task.md
  - manuals/a2a-101/sections/3-1-message.md
---

## Situation

یک planner از طریق stream دریافتی از agent `test-runner`، یک مجموعه‌تست طولانی را زیر نظر دارد. یک load balancer بین آن‌ها قرار گرفته و اتصال‌هایی را که مدت زیادی باز می‌مانند می‌بندد. handler مربوط به stream در planner از یک REST client آمده و برای اتصالی که پیش از فریم پایانی قطع می‌شود یک قانون دارد: درخواست را دوباره بفرست. دیروز مجموعهٔ `payments-api` با هر بار قطع‌شدن اتصال، دوباره اجرا شد. هزینهٔ CI دو برابر شد و یک تست ناپایدار که بار اول قبول شده بود، بار دوم شکست خورد و جلوی انتشار را گرفت.

یکی از هم‌تیمی‌ها handler را طوری وصله کرد که پس از قطع‌شدن اتصال `SubscribeToTask` را فراخوانی کند و آن فراخوانی را در صورت بروز هر خطایی دوباره امتحان کند. دفعهٔ بعد، وقتی handler دوباره وصل شد، task قبلاً تمام شده بود؛ فراخوانی خطا داد و handler پیام "this server does not support subscriptions" را ثبت کرد و streaming را برای agent خاموش کرد. توی capture، همین توالی را داری: streamی که کلاینت پس از چهار فریم می‌بندد، فراخوانی‌ای که آن را از سر می‌گیرد و فراخوانی سومی پس از پایان کار.

## Evidence

- [stream اول؛ چهار فریم، سپس کلاینت اتصال را می‌بندد](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/dropped-stream-resent-the-message/evidence/first-stream.txt)
- [درخواستی که stream را از سر می‌گیرد](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/dropped-stream-resent-the-message/evidence/subscribe-request.txt)
- [stream دوم؛ شش فریم تا پایان](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/dropped-stream-resent-the-message/evidence/resumed-stream.txt)
- [artifact داخل اولین فریم stream دوم](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/dropped-stream-resent-the-message/evidence/snapshot-artifacts.txt)
- [فراخوانی سوم SubscribeToTask پس از پایان task؛ status و code](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/dropped-stream-resent-the-message/evidence/subscribe-after-completion.txt)
- [جزئیات داخل آن خطا](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/dropped-stream-resent-the-message/evidence/subscribe-after-completion-reason.txt)
- [رفتار هر پیاده‌سازی هنگام تکرار messageId](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/dropped-stream-resent-the-message/evidence/message-id-rule.txt)

## Questions

1. پس از بسته‌شدن stream اول در فریم چهارم، چه اتفاقی برای task افتاده است و با eventهایی که agent بعد از آن منتشر می‌کند چه می‌شود؟
2. بین دو درخواست چه تفاوتی وجود دارد و چرا یکی کار جدیدی ایجاد می‌کند اما دیگری نه؟
3. فریم اول stream دوم چه چیزی در خود دارد و کلاینت چطور آن را با داده‌هایی که از قبل دارد ادغام می‌کند؟
4. فراخوانی سوم خطا می‌دهد. معنی‌اش چیست و فراخوانی بعدی کدام است؟
5. آیا تکرار messageId اینجا از planner محافظت می‌کند؟ چرا؟

## Walkthrough

1. **stream اول را بخوان.** چهار فریم می‌رسد: یک `task` در `TASK_STATE_SUBMITTED`، یک `statusUpdate` برای `TASK_STATE_WORKING`، یک `artifactUpdate` که `test-log.txt` را با اولین فایل تست باز می‌کند و یک `artifactUpdate` که فایل دوم را اضافه می‌کند. بعد یادداشت کیت می‌گوید کلاینت اتصال را بسته است. هیچ فریمی وضعیت پایانی نداشت، پس task هنوز فعال است. چرخهٔ عمر task به هیچ stream خاصی وابسته نیست. agent ادامه می‌دهد و دو فایل دیگر به artifact ذخیره‌شدهٔ خود اضافه می‌کند؛ این eventها اتصال بازی ندارند که از طریق آن منتقل شوند.
2. **درخواست دوم را بخوان.** متد `SubscribeToTask` است و params فقط شناسهٔ task را دارند. نه پیامی وجود دارد و نه `messageId`. این فراخوانی نمایی از کاری را باز می‌کند که وجود دارد و چیزی ایجاد نمی‌کند. handler قدیمی planner به‌جای آن یک `SendStreamingMessage` جدید فرستاد؛ و پیامِ بدون `taskId` هر بار یک task جدید شروع می‌کند.
3. **stream دوم را بخوان.** فریم 1 یک شیء کامل `task` است که هنوز در `TASK_STATE_WORKING` قرار دارد. artifact مربوط به `test-log` آن از قبل چهار بخش دارد، `test_suite_01` تا `test_suite_04`؛ ازجمله دو فایلی که stream اول منتقل نکرده بود. فریم‌های 2 تا 5، `test_suite_05` را به `test_suite_08` اضافه می‌کنند و آخری `lastChunk` را تنظیم می‌کند. فریم 6 یک `statusUpdate` برای `TASK_STATE_COMPLETED` همراه با `96 passed` است. هیچ چیزی دوباره پخش نمی‌شود و پروتکل cursor ندارد. کلاینت گزارش ناقص خود را با artifact موجود در snapshot جایگزین می‌کند و بعد فریم‌های بعدی را به آن می‌افزاید.
4. **فراخوانی سوم را بخوان.** پاسخ `Content-Type: application/json` دارد، نه یک event stream. این یک `error` با code برابر با -32004 و دلیل `UNSUPPORTED_OPERATION` است و metadata وضعیت `TASK_STATE_COMPLETED` را مشخص می‌کند. این حالتِ task پایانی برای آن code است، نه یک قابلیتِ پشتیبانی‌نشده. کلاینت تلاش برای اتصال مجدد را متوقف می‌کند و task نهایی را با `GetTask` می‌خواند.
5. **قانون شناسه را بررسی کن.** اگر پاسخ ارسال در راه گم شده باشد، می‌توان در تلاش مجدد برای همان ارسال از همان `messageId` استفاده کرد. هیچ پیاده‌سازی‌ای شناسهٔ تکراری را رد نمی‌کند و بدون `taskId`، هر نسخهٔ تکراری task دیگری ایجاد می‌کند. پس شناسه فقط زمانی از planner محافظت می‌کند که احتمال داشته باشد ارسال به مقصد نرسیده باشد. اینجا task وجود دارد و کلاینت شناسه‌اش را دارد؛ فراخوانی درست subscribe است، نه send.

## Resolution

قانون اتصال مجدد باعث اجرای دوباره شد. یک `SendStreamingMessage` هم فرمان است و هم نما؛ فرستادن دوبارهٔ فرمان، کار را تکرار می‌کند. این اصلاح چهار بخش دارد. بسته‌شدن اتصال فقط خواندن را متوقف می‌کند و به‌تنهایی هیچ اتفاق دیگری نمی‌اندازد. اگر آخرین فریم وضعیت پایانی نبود، handler با شناسهٔ task، `SubscribeToTask` را فراخوانی می‌کند. نسخهٔ خودش را از snapshot `task` در فریم اول بازسازی می‌کند و بقیهٔ موارد را به آن می‌افزاید. در صورت دریافت -32004، تلاش برای اتصال مجدد را متوقف می‌کند و `GetTask` را فراخوانی می‌کند. capture مدرک ماجراست: یک شناسهٔ task در هر دو stream ادامه پیدا می‌کند، stream ازسرگرفته‌شده چهار فایل گمشده و `96 passed` پایانی را می‌رساند و agent مجموعه‌تست را فقط یک بار اجرا کرده است.

## Wrong turns

- "اگر اتصال قطع شد، درخواست را دوباره بفرست." درخواست پیام دارد و پیامِ بدون شناسهٔ task یک task جدید شروع می‌کند. مجموعه‌تست دوباره اجرا می‌شود.
- "با همان messageId دوباره بفرست؛ سرور درخواست تکراری را حذف می‌کند." تشخیص درخواست تکراری اختیاری است؛ هیچ پیاده‌سازی‌ای شناسهٔ تکراری را رد نمی‌کند و هر نسخهٔ بدون شناسهٔ task یک task جدید ایجاد می‌کند.
- "اتصال قطع شد، پس task تمام شده است." فقط وضعیت پایانی در یک فریم task را تمام می‌کند. کیت همچنین هنگام یک درخواست ورودی اتصال را می‌بندد و زمان بستن اتصال در سرورها متفاوت است. پس از هر بار بسته‌شدن، `GetTask` را فراخوانی کن.
- "-32004 یعنی این سرور SubscribeToTask ندارد." metadata وضعیت تکمیل‌شده را مشخص می‌کند. نتیجه فقط یک `GetTask` فاصله دارد.
- "فریم‌های جدید را به گزارش ناقص قبلی اضافه کن." وقتی هیچ اتصالی باز نبود، دو فایل نوشته شد. snapshot آن‌ها را دارد، پس اول نسخهٔ محلی را جایگزین کن و بعد فریم‌های بعدی را اضافه کن.

## Generalize

کار را از نمای آن جدا نگه دار. فرمانی که کار ایجاد می‌کند باید فقط یک بار فرستاده شود و اتصال مجدد باید با شناسهٔ همان کار، یک نما باز کند؛ نه اینکه فرمان را تکرار کند. از snapshotی که سرور مالک آن است از سر بگیر و بگذار وضعیت پایانی در داده‌ها، نه پایان اتصال، مشخص کند که کار تمام شده است.

## Taught in

[صفحهٔ streaming در A2A 101](/manual-a2a-101/streaming-and-subscribe-to-task) این قطع‌شدن و subscribeای را دنبال می‌کند که آن را بازیابی می‌کند؛ [صفحهٔ message](/manual-a2a-101/message) توضیح می‌دهد هر پیاده‌سازی با `messageId` تکراری چه می‌کند و [درس حالت‌های شکست](/learn/agent-engineering/failure-modes-agentic) تکرار یک مرحله را در میان راه‌هایی فهرست می‌کند که چرخهٔ agent را دچار مشکل می‌کنند.
