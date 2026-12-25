---
id: a2a-card-before-the-call
title: What an A2A client reads before its first message
card: protocols
kind: concept
level: 1
roles: [agentic-ai-engineer, forward-deployed-ai-engineer, ai-developer-relations-engineer]
rounds: [screen, system-design]
tags: [a2a, agent-card, discovery, capabilities]
minutes: 7
lessons: []
manuals: [a2a-101#s-agentcard-fields, a2a-101#s-discovery-and-supported-interfaces]
practice: []
cheatsheet: [a2a]
related: [protocols/a2a-rejected-task-loop]
updated: 2026-11-03
---

برنامه‌ریز ایجنت شما باید اجرای آزمایشی را به ایجنتی راه‌دور واگذار کند که فقط میزبان و درگاهش را می‌شناسد. توضیح دهید ابتدا چه چیزی را دریافت می‌کند، چطور تصمیم می‌گیرد کدام endpoint را فراخوانی کند و پیش از درخواست stream از آن ایجنت چه چیزی را بررسی می‌کند.

## Short answer

کارت ایجنت را با GET ساده از `/.well-known/agent-card.json` دریافت می‌کند. از `supportedInterfaces` نخستین ورودی‌ای را انتخاب می‌کند که binding و نسخه‌اش را پشتیبانی می‌کند و URL همان ورودی را فراخوانی می‌کند. پیش از `SendStreamingMessage`، `capabilities.streaming` را می‌خواند، چون اگر پرچم موجود نباشد یا false باشد، سرور باید درخواست را با `UnsupportedOperationError` رد کند.

## Full answer

### یک GET، یک سند

مشخصات سه مسیر برای دریافت کارت را نام می‌برد: URI شناخته‌شده، registry یا catalog و پیکربندی مستقیم. فقط مسیر اول استاندارد شده است. برنامه‌ریزی که میزبان‌ها را در پیکربندی خود دارد، کارت هرکدام را از مسیر well-known دریافت می‌کند.

تعریف proto برای `AgentCard` دارای 14 فیلد است و هشت مورد REQUIRED هستند: `name`، `description`، `supportedInterfaces`، `version`، `capabilities`، `defaultInputModes`، `defaultOutputModes` و `skills`. چهار مورد از آن‌ها فهرست هستند و فهرست الزامی باید دست‌کم یک عضو داشته باشد. کارتی را که یکی از این موارد را ندارد رد کنید.

### endpoint از فهرست interface انتخاب می‌شود

هر ورودی `supportedInterfaces` دارای `url`، `protocolBinding` و `protocolVersion` است که REQUIRED هستند. فهرست مرتب است و کلاینت نخستین ورودیِ پشتیبانی‌شده را انتخاب می‌کند. پشتیبانی یعنی کلاینت binding و نسخهٔ موردنظر را پیاده‌سازی کرده باشد. کلاینت `tenant` همان ورودی را نیز در هر درخواست کپی می‌کند و اگر ورودی چنین فیلدی نداشته باشد، آن را نمی‌فرستد.

### پرچم‌ها تعیین می‌کنند کدام عملیات وجود دارند

| پرچم در `capabilities` | عملیاتی که مجاز می‌کند | خطا در صورت نبودن یا `false` |
|---|---|---|
| `streaming` | `SendStreamingMessage`, `SubscribeToTask` | `UnsupportedOperationError`, `-32004` |
| `pushNotifications` | چهار عملیات پیکربندی push | `PushNotificationNotSupportedError`, `-32003` |
| `extendedAgentCard` | `GetExtendedAgentCard` | `UnsupportedOperationError`, `-32004` |

پرچمِ غایب معادل `false` است. در اجرای ثبت‌شدهٔ خطا، درخواست پیکربندی push به ایجنتی که این پرچم را نداشت، برای شناسهٔ کاری که اصلاً وجود نداشت `-32003` گرفت. کارت قبلاً پاسخ داده بود.

### مثل هر سند دیگری cache کنید

کارت به‌ندرت تغییر می‌کند. سرور باید `Cache-Control` را همراه با `max-age` و یک `ETag` ارسال کند. کلاینت آن‌ها را رعایت می‌کند و با `If-None-Match` دوباره اعتبارسنجی می‌کند.

## Follow-ups

- **Level 1:** کدام فیلد می‌گوید ایجنت چه کاری می‌تواند انجام دهد؟ Expected: `skills`؛ هرکدام دارای `id`، `name`، `description` و دست‌کم یک tag هستند؛ ایجنت را بر اساس مهارت‌ها و حالت‌های رسانه‌ای انتخاب کنید.
- **Level 2:** کارت ابتدا یک ورودی gRPC و سپس یک ورودی JSON-RPC را فهرست می‌کند و کلاینت شما فقط JSON-RPC را پشتیبانی می‌کند. کدام URL را فراخوانی می‌کنید؟ Expected: ورودی JSON-RPC؛ چون قانون می‌گوید نخستین ورودیِ پشتیبانی‌شده را انتخاب کنید.
- **Level 2:** نوع‌های رسانه‌ای چطور به ایجنت می‌رسند؟ Expected: از طریق `defaultInputModes` و `defaultOutputModes` کارت، `inputModes` و `outputModes` اختصاصی هر مهارت، و یک `mediaType` برای هر بخشی که کلاینت می‌فرستد.
- **Level 3:** توکن bearer دارید و کارت `extendedAgentCard` را تعیین می‌کند. چه چیزی عوض می‌شود؟ Expected: `GetExtendedAgentCard` را با اعتبارنامهٔ اعلام‌شده فراخوانی کنید و برای آن نشست، یا تا زمان تغییر `version` کارت، از نسخهٔ کامل‌تر کارت به‌جای کارت عمومیِ ذخیره‌شده در cache استفاده کنید.

## Wrong answers

- "فیلد `url` در سطح بالای کارت را بخوانید." نسخهٔ فعلی endpoint را به `supportedInterfaces` منتقل کرده است و دیگر `url`ای در سطح بالا وجود ندارد.
- "stream را امتحان کنید و اگر شکست خورد، از راه جایگزین استفاده کنید." پرچم از پیش به این پرسش پاسخ می‌دهد. فراخوانی ناموفق یک رفت‌وبرگشت بیهوده به‌همراه دارد.
- "شناسهٔ مهارت را در پیام بگذارید تا سرور همان مهارت را اجرا کند." هیچ فیلدی در `SendMessageRequest` یا `Message` نام یک مهارت را مشخص نمی‌کند. این فهرست، ایجنت را توصیف می‌کند.

## Taught in

بخش [فیلدهای AgentCard](/manual-a2a-101/agentcard-fields) فیلدها را فهرست می‌کند و [بخش کشف](/manual-a2a-101/discovery-and-supported-interfaces) قانون interface و جدول پرچم‌ها را توضیح می‌دهد.
