---
id: read-this-span
title: Review one span from a new instrumentation branch
card: production-mlops
kind: code-reading
level: 3
roles: [ai-evaluation-reliability-engineer, inference-engineer, ai-data-engineer]
rounds: [coding, design-review]
tags: [opentelemetry, genai-conventions, pii, tracing]
minutes: 12
lessons: [phases/13-tools-and-protocols/20-opentelemetry-genai, phases/14-agent-engineering/23-otel-genai-conventions, phases/19-capstone-projects/28-observability-otel-traces]
manuals: []
practice: []
cheatsheet: [genai-observability]
related: [production-mlops/span-kind-client-or-internal, production-mlops/prompts-in-span-attributes]
updated: 2026-11-03
---

همکارتان یک بازبینی باز می‌کند که ردیابی را به ایجنت اضافه می‌کند. این شاخه برای هر فراخوانی مدل چنین spanای می‌فرستد. پیش از تأیید، همهٔ مشکلاتی را که پیدا می‌کنید فهرست کنید.

```json
{
  "traceId": "abcdefabcdefabcdefabcdefabcdefab",
  "spanId": "abcdefabcdefabcd",
  "parentSpanId": "",
  "name": "chat",
  "kind": "INTERNAL",
  "attributes": {
    "gen_ai.operation.name": "chat",
    "gen_ai.request.model": "our_smart_model",
    "gen_ai.usage.prompt_tokens": 500,
    "gen_ai.content.prompt": "You are a support agent. The customer's card number is ..."
  }
}
```

## Short answer

این span یک فراخوانی مدل را INTERNAL علامت می‌زند، والد ندارد و برای توکن‌های ورودی از نام ویژگی قدیمی استفاده می‌کند. ارائه‌دهنده، توکن‌های خروجی، مدل پاسخ و شناسهٔ پاسخ را نیاورده و متن prompt را، که شمارهٔ کارت هم در آن است، داخل trace می‌نویسد. نوع span و پیوند والد را اصلاح کنید، از نام‌های فعلی ویژگی‌ها استفاده کنید، ویژگی‌های جاافتاده را اضافه کنید و محتوا را از span بیرون ببرید.

## Full answer

### مشکلات، به‌ترتیب میزان آسیب

| خط | مشکل | راه‌حل |
|---|---|---|
| `parentSpanId: ""` | span بدون والد؛ هیچ backendای نمی‌تواند نشان دهد کدام گام از ایجنت این فراخوانی را انجام داده است | context والد را از span `invoke_agent` عبور دهید |
| `kind: INTERNAL` | فراخوانی مدل از مرز فرایند می‌گذرد | `CLIENT` |
| `gen_ai.content.prompt` | متن prompt دارای دادهٔ مشتری در مخزنی که اپراتورها می‌خوانند | ثبت محتوا به‌طور پیش‌فرض خاموش باشد؛ محتوا را بیرون ذخیره کنید و شناسهٔ مرجع را روی span بگذارید |
| `gen_ai.usage.prompt_tokens` | نام ویژگی عوض شده است؛ backendها `gen_ai.usage.input_tokens` را می‌خوانند | از نام فعلی استفاده کنید و `gen_ai.usage.output_tokens` را اضافه کنید |
| `gen_ai.provider.name` وجود ندارد | داشبوردهای هزینه و خطا نمی‌توانند داده‌ها را بر اساس ارائه‌دهنده تفکیک کنند | آن را روی هر span مدل تنظیم کنید |
| `gen_ai.response.model` وجود ندارد | با مسیریابی، مدل سرو‌شده ممکن است با نام مستعار درخواستی فرق داشته باشد | آنچه ارائه‌دهنده برگردانده ثبت کنید |
| `gen_ai.response.id` وجود ندارد | راهی برای تطبیق span با لاگ خود ارائه‌دهنده نیست | شناسهٔ پاسخ را ثبت کنید |

### چرا باید حتماً روی خط مربوط به محتوا پافشاری کرد

طبق قراردادها، instrumentها نباید ورودی‌ها و خروجی‌ها را به‌طور پیش‌فرض ثبت کنند. ثبت محتوا از طریق متغیر محیطی اختیاری است و الگوی محیط عملیاتی، محتوا را در مخزن لاگ خودتان ذخیره می‌کند و یک ارجاع در span ثبت می‌کند. promptی که شمارهٔ کارت دارد و در سامانهٔ ردیابی ذخیره شده، نشت داده‌ای است با سیاست نگه‌داری‌ای که شما انتخاب نکرده‌اید.

### چرا نام ویژگیِ تغییرکرده دوباره دردسرساز می‌شود

قراردادهای GenAI هنوز در حال توسعه‌اند و نام ویژگی‌ها قبلاً هم تغییر کرده است. نسخهٔ قراردادهایی را که ارسال می‌کنید pin کنید، opt-in پایداری را تنظیم کنید و نام ویژگی‌های spanهای ارسال‌شده را آزمایش کنید؛ وگرنه ارتقای بعدی SDK این بازبینی را دوباره به جریان می‌اندازد.

## Follow-ups

- **Level 3:** چرا والدِ خالی از نوع اشتباه مهم‌تر است؟ Expected: بدون والد، span یتیم است، trace دیگر درخت نیست و نمی‌توانید ببینید کدام گام فراخوانی را انجام داده است.
- **Level 3:** تیم برای رفع اشکال به متن prompt نیاز دارد. چه پیشنهادی می‌دهید؟ Expected: promptها را در مخزنی جداگانه با کنترل دسترسی ذخیره کنید و شناسهٔ مرجع را روی span بگذارید؛ این همان الگویی است که قراردادها برای محیط عملیاتی توصیه می‌کنند.
- **Level 4:** چطور مانع می‌شوید نام قدیمی ویژگی بعد از ارتقا برگردد؟ Expected: نسخهٔ قراردادها را pin کنید، متغیر opt-in پایداری را تنظیم کنید و آزمایشی اضافه کنید که نام ویژگی‌های spanهای ارسال‌شده را بررسی کند.

## Wrong answers

- "trace id و نام مدل را دارد؛ پس درست است." trace id به‌تنهایی span را به والدش پیوند نمی‌دهد و نام مدل بدون نام ارائه‌دهنده مشخص نمی‌کند انتسابش به کدام ارائه‌دهنده است.
- "prompt را در span نگه دارید؛ مفید است." promptها داده‌های شخصی و رازها را وارد مخزنی می‌کنند که اپراتورها می‌خوانند. حالت پیش‌فرض خاموش است و در محیط عملیاتی محتوا بیرون از span ذخیره می‌شود.
- "دو نام توکن هم‌معنی‌اند." backendها نام فعلی را می‌خوانند. نام قدیمی در یک ویژگی ناشناخته قرار می‌گیرد و داشبورد توکن چیزی نشان نمی‌دهد.

## Taught in

درس [OpenTelemetry برای GenAI](/learn/tools-and-protocols/opentelemetry-genai) ویژگی‌های لازم را فهرست می‌کند، درس [قراردادها](/learn/agent-engineering/otel-genai-conventions) قاعدهٔ ثبت محتوا را توضیح می‌دهد و درس [traceهای capstone](/learn/capstone-projects/observability-otel-traces) به تغییر نام ویژگی توکن اشاره می‌کند.
