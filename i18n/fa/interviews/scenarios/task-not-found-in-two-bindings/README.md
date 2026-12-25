---
id: task-not-found-in-two-bindings
title: One error, two status codes
card: scenarios
kind: incident
level: 2
roles: [agentic-ai-engineer, forward-deployed-ai-engineer]
rounds: [debugging, system-design]
tags: [a2a, errors, json-rpc, retries, idempotency]
minutes: 20
lessons: [phases/14-agent-engineering/26-failure-modes-agentic]
manuals: []
practice: []
cheatsheet: [a2a, agent-failure-modes]
related: []
updated: 2026-11-03
system:
  version: A2A 1.0.1 with the manual's capture kit (the test-runner, code-reviewer and deployer agents)
  model: no model; the agents are deterministic fixtures
  hardware: one machine, localhost, no network
source:
  - manuals/a2a-101/capture/out/11-errors.http
  - manuals/a2a-101/capture/out/16-rest-binding.http
  - manuals/a2a-101/sections/5-5-errors.md
  - manuals/a2a-101/sections/5-1-json-rpc.md
  - manuals/a2a-101/sections/5-2-http-json.md
  - manuals/a2a-101/sections/r-4-errors.md
---

## Situation

یک planner اجرای آزمون‌ها را به یک ایجنت `test-runner` راه دور واگذار می‌کند. لایهٔ انتقال آن برای یک سرویس REST ساده نوشته شده بود. پاسخ 2xx یعنی موفقیت. 404 یعنی رکورد هنوز قابل‌مشاهده نیست؛ پس کلاینت صبر می‌کند و دوباره درخواست می‌دهد. برای 5xx هم با backoff دوباره تلاش می‌کند. planner ابتدا از طریق رابط JSON-RPC با ایجنت ارتباط داشت. دیشب شناسهٔ وظیفه‌ای را جست‌وجو کرد که ایجنت پاک کرده بود؛ جست‌وجو را موفق ثبت کرد و بعد با نتیجهٔ خالی از کار افتاد.

امروز صبح یکی از هم‌تیمی‌ها planner را به رابط HTTP+JSON ایجنت منتقل کرد، «تا کدهای وضعیت واقعی بگیریم». حالا همان جست‌وجو 404 برمی‌گرداند و planner یک ساعت است هر دو ثانیه دوباره درخواست می‌دهد. از شما خواسته‌اند کاری کنید که کلاینت در هر دو binding در زمان درست متوقف شود، بدون اینکه برای هر خطا موردی جداگانه تعریف کنید.

## Evidence

- [یک GetTask برای شناسهٔ ناشناخته از طریق JSON-RPC، وضعیت و code](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/task-not-found-in-two-bindings/evidence/jsonrpc-lookup.txt)
- [جزئیات داخل data در همان خطای JSON-RPC](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/task-not-found-in-two-bindings/evidence/jsonrpc-reason.txt)
- [همان جست‌وجو از طریق HTTP+JSON، وضعیت و ابتدای body](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/task-not-found-in-two-bindings/evidence/rest-lookup.txt)
- [جزئیات داخل خطای HTTP+JSON](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/task-not-found-in-two-bindings/evidence/rest-reason.txt)
- [همهٔ خطاهای A2A همراه با code آن‌ها در هر binding](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/task-not-found-in-two-bindings/evidence/error-table.txt)
- [اینکه کلاینت کدام خطاها را می‌تواند دوباره امتحان کند](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/task-not-found-in-two-bindings/evidence/retry-rules.txt)

## Questions

1. در پاسخ JSON-RPC، ناموفق‌بودن جست‌وجو از کجا مشخص است و وضعیت HTTP چه چیزی را به شما می‌گوید؟
2. کدام فیلد در هر دو پاسخ یکسان است و کدام فیلدها تفاوت دارند؟
3. چند مورد از نه خطای A2A وضعیت HTTP یکسانی دارند و این برای سیاستی که فقط بر اساس status تصمیم می‌گیرد چه معنایی دارد؟
4. کلاینت کدام خطاها را می‌تواند دوباره امتحان کند و با وظیفه‌ای که پیدا نمی‌شود چه باید بکند؟
5. planner پس از timeout، یک SendMessage را هم دوباره امتحان می‌کند. چه چیزی را باید ثابت نگه دارد و چرا؟

## Walkthrough

1. **پاسخ JSON-RPC را بخوانید.** خط وضعیت `200 OK` را نشان می‌دهد و body فاقد `result` است. به‌جایش یک عضو `error` با code برابر با -32001 و message برابر با `Task not found` وجود دارد. در این binding همهٔ پاسخ‌ها 200 هستند؛ بنابراین status هیچ اطلاعاتی نمی‌دهد. کلاینت باید body را باز کند و پیش از خواندن `result`، وجود `error` را بررسی کند.
2. **جزئیات `data` را بخوانید.** این فهرستی با یک object است. مقدار `reason` آن `TASK_NOT_FOUND` است، مقدار `domain` آن `a2a-protocol.org` است و `metadata` آن شناسهٔ وظیفه را تکرار می‌کند. reason نام خطاست، بدون پسوند آن. این فیلدی است که کلاینت می‌تواند بر اساسش تصمیم بگیرد.
3. **پاسخ HTTP+JSON را بخوانید.** خط وضعیت `404 Not Found` را نشان می‌دهد. body یک object از نوع Status است که `code` آن 404، `status` آن `NOT_FOUND`، message آن همان مقدار قبلی و `details` آن چیزی است که در JSON-RPC مقدار `data` بود. داخل details همان object جزئیات با همان reason قرار دارد. پوسته عوض شده، اما خطا نه.
4. **جدول را بخوانید.** هفت مورد از نه خطای A2A به HTTP 400 نگاشت می‌شوند و `InvalidParamsError` هم به 400 نگاشت می‌شود. خطاهای parse و request در JSON-RPC، سه موردی هستند که اصلاً وضعیت HTTP ندارند. قانونی که بر اساس status تصمیم بگیرد، نمی‌تواند وظیفه‌ای را که قابل لغو نیست از درخواستی با یک فیلد نامعتبر تشخیص دهد. فقط `TaskNotFoundError` به 404 نگاشت می‌شود؛ پس سیاست RESTای که برای 404 منتظر می‌ماند، منتظر همان خطایی می‌ماند که هرگز برطرف نمی‌شود.
5. **قواعد تلاش دوباره را اعمال کنید.** `-32603`، HTTP 500 یا 503، یا قطع اتصال: با backoff دوباره تلاش کنید و `Retry-After` را رعایت کنید. HTTP 401: اعتبارنامهٔ تازه بگیرید. `-32600`، `-32602`، `-32005` و `-32009`: درخواست را اصلاح کنید. `-32001`: متوقف شوید، چون شناسه اشتباه است، پاک شده یا از دید این فراخواننده پنهان است. `-32002` یا `-32004` برای یک وظیفهٔ نهایی: وظیفهٔ تازه‌ای شروع کنید. `-32003` یا `-32007`: کارت را دوباره بخوانید. سرور نباید وظیفه‌ای را که فراخواننده اجازهٔ دیدنش را ندارد افشا کند؛ بنابراین «پیدا نشد» می‌تواند به معنی «مال تو نیست» هم باشد.
6. **تلاش دوبارهٔ دیگر را بررسی کنید.** ممکن است SendMessageای که timeout شده، وظیفه‌ای ایجاد کرده باشد. تشخیص درخواست تکراری بر اساس `messageId` اختیاری است؛ بنابراین ارسال دوباره با یک شناسهٔ تازه می‌تواند وظیفهٔ دومی شروع کند. planner همان بایت‌ها را با همان `messageId` دوباره می‌فرستد تا سرور یک فرصت برای تشخیص تکراری‌بودن داشته باشد.

## Resolution

کلاینت لایهٔ انتقال را decode کرد، اما سراغ پروتکل نرفت. راه‌حل، یک error reader مشترک برای هر دو binding است. ابتدا وضعیت HTTP را بخوانید، بعد عضو `error` یا body از نوع Status را بررسی کنید و سپس `reason` اولین detail را بخوانید. بر اساس reason تصمیم بگیرید: تلاش دوباره، احراز هویت مجدد، اصلاح درخواست یا توقف. برای `TASK_NOT_FOUND`، planner پس از یک پاسخ در هر دو binding متوقف می‌شود؛ این همان چیزی است که capture نشان می‌دهد: یک درخواست و یک پاسخ برای شناسهٔ ناشناخته از طریق JSON-RPC و یک درخواست و یک پاسخ از طریق HTTP+JSON. شناسهٔ `messageId` در ارسال دوباره ثابت می‌ماند. آن یک ساعت جست‌وجوهای تکراری برنمی‌گردد، چون تصمیم دیگر به کد وضعیتی وابسته نیست که یکی از bindingها اصلاً از آن استفاده نمی‌کند.

## Wrong turns

- "همهٔ کلاینت‌ها را به HTTP+JSON منتقل کنید تا کدهای وضعیت واقعی باشند." هفت مورد از نه خطای A2A در آنجا با 400 برمی‌گردند، درست کنار پارامترهای نامعتبر. status هنوز خود خطا را مشخص نمی‌کند.
- "بر اساس متن message تطبیق دهید." message برای انسان نوشته شده است. پیاده‌سازی مرجع برای همان موارد از عبارت‌ها و نام فیلدهای دیگری استفاده می‌کند؛ پس تطبیق متنی با سرور بعدی از کار می‌افتد.
- "با 404 مثل سازگاری نهایی رفتار کنید و polling را ادامه دهید." مشخصات می‌گوید سرور برای شناسهٔ پاک‌شده و برای وظیفه‌ای که فراخواننده اجازهٔ دیدنش را ندارد، پاسخ «پیدا نشد» بدهد. هیچ درخواست بعدی‌ای این پاسخ را تغییر نمی‌دهد.
- "برای اطمینان، با messageId جدید دوباره بفرستید." تشخیص درخواست تکراری اختیاری است و شناسهٔ تازه تنها سرنخی را که سرور دارد از بین می‌برد. آزمون می‌تواند دو بار اجرا شود.

## Generalize

پروتکلی که روی HTTP منتقل می‌شود دو لایهٔ وضعیت دارد. وضعیت انتقال می‌گوید آیا بایت‌ها رسیده‌اند یا نه. خطای خود پروتکل می‌گوید برای درخواست چه اتفاقی افتاده و در بعضی bindingها پشت پاسخ 200 پنهان می‌ماند. بر اساس شاخص خطای پروتکل تصمیم بگیرید، مجموعهٔ خطاهای قابل‌تلاشِ دوباره را کوچک و صریح نگه دارید و برای هر تلاش دوباره یک کلید idempotency بفرستید که سرور بتواند آن را ببیند.

## Taught in

[صفحهٔ خطاهای A2A 101](/manual-a2a-101/errors) این دو پاسخ را بررسی می‌کند و قواعد تلاش دوباره را توضیح می‌دهد؛ [جدول خطاها](/manual-a2a-101/ref-errors) همهٔ خطاها را در هر سه binding نگاشت می‌کند و [درس حالت‌های شکست](/learn/agent-engineering/failure-modes-agentic) زنجیره‌ای را شرح می‌دهد که وقتی کلاینت نتواند شکست را از موفقیت تشخیص دهد، رخ می‌دهد.
