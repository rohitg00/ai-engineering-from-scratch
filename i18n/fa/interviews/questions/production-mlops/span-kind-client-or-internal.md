---
id: span-kind-client-or-internal
title: Which agent spans are CLIENT and which are INTERNAL
card: production-mlops
kind: concept
level: 1
roles: [ai-evaluation-reliability-engineer, inference-engineer, ai-data-engineer]
rounds: [screen, ml-breadth]
tags: [opentelemetry, tracing, spans, genai-conventions]
minutes: 5
lessons: [phases/13-tools-and-protocols/20-opentelemetry-genai, phases/14-agent-engineering/23-otel-genai-conventions]
manuals: []
practice: []
cheatsheet: [genai-observability]
related: [production-mlops/read-this-span, production-mlops/trace-context-over-stdio]
updated: 2026-11-03
---

به یک agent قابلیت tracing اضافه می‌کنید. در یک اجرا، این agent دو بار یک API مدل را فراخوانی می‌کند، دو ابزار را درون فرایند خودش اجرا می‌کند و یک درخواست به سرور ابزاری روی دستگاه دیگری می‌فرستد. کدام‌یک از این عملیات‌ها span از نوع CLIENT و کدام‌یک span از نوع INTERNAL دریافت می‌کنند و چرا این تمایز اهمیت دارد؟

## Short answer

هر فراخوانی که از فرایند خارج شود، یک span از نوع CLIENT دریافت می‌کند: دو فراخوانی API مدل و درخواست به سرور ابزار راه دور. گام حلقه agent و ابزاری که در همان فرایند اجرا می‌شود، span از نوع INTERNAL دریافت می‌کنند. نوع span جهت هر فراخوانی را به سامانه پشتیبان نشان می‌دهد؛ بنابراین می‌تواند مشخص کند کدام عملیات از فرایند خارج شده‌اند و کدام‌یک نه.

## Full answer

### درخت مربوط به این اجرا

```text
invoke_agent            INTERNAL
 ├── chat               CLIENT
 ├── execute_tool       INTERNAL
 │    └── remote call   CLIENT
 ├── execute_tool       INTERNAL
 └── chat               CLIENT
```

تمام spanها یک trace id مشترک دارند. هر span فرزند، شناسه span والد خود را نگه می‌دارد. همین ویژگی باعث می‌شود اجرای موردنظر یک درخت واحد باشد، نه شش رکورد پراکنده.

### قاعده

CLIENT نشان‌دهنده فراخوانی‌ای است که از مرز یک فرایند عبور می‌کند: یک ارائه‌دهنده مدل، یک سرور ابزار یا یک سرویس agent میزبانی‌شده. INTERNAL نشان‌دهنده گام‌های حلقه داخلی agent و هر ابزاری است که در همان فرایند اجرا می‌شود. این قراردادها همین قاعده را درباره خود span مربوط به agent نیز اعمال می‌کنند: agentی که به‌صورت یک سرویس راه دور اجرا می‌شود، از دید فراخواننده CLIENT است و یک چارچوب agent که درون همان فرایند اجرا می‌شود، INTERNAL است.

### ویژگی‌هایی که با هر نوع span همراه هستند

| Span | ویژگی‌ها |
|---|---|
| فراخوانی مدل | `gen_ai.operation.name`, `gen_ai.provider.name`, `gen_ai.request.model`, `gen_ai.response.model`, `gen_ai.usage.input_tokens`, `gen_ai.usage.output_tokens`, `gen_ai.response.id` |
| فراخوانی ابزار | `gen_ai.tool.name`, `gen_ai.tool.call.id` |
| اجرای agent | `gen_ai.agent.name`, `gen_ai.agent.id` |

### چرا مهم است

سامانه‌های پشتیبان با استفاده از نوع spanها و پیوندهای والد، یک نمودار آبشاری ترسیم می‌کنند. اگر یک span از نوع CLIENT فاقد شناسه پاسخ باشد، نمی‌توان آن را با گزارش ارائه‌دهنده تطبیق داد. یک span ابزار بدون والد، یتیم محسوب می‌شود و دیگر نمی‌توانید ببینید کدام گام agent باعث فراخوانی آن شده است.

## Follow-ups

- **Level 1:** چه چیزی spanها را به یک درخت واحد متصل می‌کند؟ Expected: یک trace id مشترک و یک شناسه span والد برای هر span فرزند.
- **Level 2:** agent به‌جای یک سرویس محلی، یک سرویس agent میزبانی‌شده را فراخوانی می‌کند. نوع این span چیست؟ Expected: CLIENT، زیرا agent در فرایندی دیگر اجرا می‌شود.
- **Level 2:** کدام ویژگی به داشبورد امکان می‌دهد هزینه را بر اساس ارائه‌دهنده تفکیک کند؟ Expected: `gen_ai.provider.name`؛ داشبوردهای چندارائه‌دهنده‌ای در صورت نبود این ویژگی دچار مشکل می‌شوند.
- **Level 3:** یک زیرعامل در همان فرایند اجرا می‌شود. آیا trace جدیدی آغاز می‌کند؟ Expected: خیر. این زیرعامل یک span فرزند در زیر span والد agent است؛ بنابراین کل اجرا در یک trace باقی می‌ماند.

## Wrong answers

- "هر فراخوانی ابزار یک span از نوع CLIENT است." ابزاری که درون فرایند شما اجرا می‌شود، INTERNAL است. فقط فراخوانی‌ای که از فرایند خارج می‌شود CLIENT است.
- "نوع span صرفاً جنبه تزئینی دارد." سامانه‌های پشتیبان نوع span را برای نمایش جهت فراخوانی می‌خوانند و قراردادها این نوع را برای هر دسته از spanها تعیین می‌کنند.
- "برای جداسازی، به‌ازای هر فراخوانی ابزار یک trace جدید آغاز کنید." traceهای جداگانه پیوند والد را از بین می‌برند؛ بنابراین دیگر نمی‌توانید تشخیص دهید کدام گام باعث فراخوانی شده است.

## Taught in

[درس OpenTelemetry GenAI](/learn/tools-and-protocols/opentelemetry-genai) سلسله‌مراتب spanها را ترسیم می‌کند و [درس قراردادهای OpenTelemetry](/learn/agent-engineering/otel-genai-conventions) دسته‌بندی spanها و نوع هرکدام را مشخص می‌کند.
