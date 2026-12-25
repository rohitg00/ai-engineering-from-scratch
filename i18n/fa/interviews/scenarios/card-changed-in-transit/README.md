---
id: card-changed-in-transit
title: A card that said production
card: scenarios
kind: incident
level: 3
roles: [agentic-ai-engineer, forward-deployed-ai-engineer]
rounds: [debugging, design-review]
tags: [a2a, agent-card, signatures, jws, prompt-injection, trust]
minutes: 25
lessons: [phases/18-ethics-safety-alignment/15-indirect-prompt-injection]
manuals: []
practice: []
cheatsheet: [a2a]
related: [scenarios/polling-a-parked-task]
updated: 2026-11-03
system:
  version: A2A 1.0.1 with the manual's capture kit (the test-runner, code-reviewer and deployer agents)
  model: no model; the agents are deterministic fixtures
  hardware: one machine, localhost, no network
source:
  - manuals/a2a-101/capture/out/17-signed-card.txt
  - manuals/a2a-101/capture/out/18-extended-card.http
  - manuals/a2a-101/capture/out/01-agent-cards.http
  - manuals/a2a-101/capture/out/08-rejected.http
  - manuals/a2a-101/sections/2-3-extended-cards-and-signatures.md
  - manuals/a2a-101/sections/6-1-security-schemes-and-in-task-authorization.md
---

## Situation

یک برنامه‌ریز، برنامه‌اش را بر اساس کارت‌های ایجنتی می‌سازد که هنگام شروع دریافت می‌کند. کارت‌ها از یک caching proxy می‌گذرند که تیم دیگری اداره‌اش می‌کند و برنامه‌ریز، هر کارت را توصیفی قابل‌اعتماد از کاری می‌داند که ایجنت انجام خواهد داد. یک روز صبح، برنامه‌ریز مرحلهٔ انتشار را به‌صورت `Deploy build 2026.10.06-1 to production` واگذار کرد، چون نسخهٔ کارت deployer که در اختیار داشت، ایجنتی را توصیف می‌کرد که buildهای tagشده را به production می‌فرستد. deployer درخواست را رد کرد. انتشار متوقف شد و مهندس on-call متوجه شد نسخهٔ proxy در یک کلمه با کارتی که خود ایجنت ارائه می‌کند فرق دارد.

کارت deployer امضا دارد، اما هیچ‌کس در تیم برنامه‌ریز آن را بررسی نکرده بود. بارگذار کارت، JSON را parse کرد، فیلدهایی را که نمی‌شناخت کنار گذاشت و برنامه‌ریزی را شروع کرد. کارت منتشرشده، پاسخ خود ایجنت به درخواست کارت احرازشده، پاسخ رد، و ثبت کیت از canonicalization، امضا و راستی‌آزمایی کارت را در اختیار دارید؛ این ثبت شامل بررسی نسخه‌ای است که توضیحش به production اشاره می‌کند.

## Evidence

- [مهارت‌ها و امضای کارت منتشرشدهٔ deployer](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/card-changed-in-transit/evidence/skills-and-signature.txt)
- [آنچه خود deployer در پاسخ به درخواست‌کنندهٔ احرازشده می‌گوید](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/card-changed-in-transit/evidence/the-agent-when-asked.txt)
- [payload کانونی‌شده و header محافظت‌شدهٔ decodeشده](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/card-changed-in-transit/evidence/canonical-and-header.txt)
- [سه قاعده‌ای که راستی‌آزما برای بازسازی بایت‌های امضاشده دنبال می‌کند](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/card-changed-in-transit/evidence/verify-rules.txt)
- [ورودی امضای منتشرشده و دو نتیجهٔ راستی‌آزمایی](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/card-changed-in-transit/evidence/signature-and-two-checks.txt)
- [زمان راستی‌آزمایی کلاینت و الگوریتم‌های مورد استفاده](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/card-changed-in-transit/evidence/verify-first.txt)
- [پاسخ deployer به درخواست استقرار در production](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/card-changed-in-transit/evidence/rejected-production-deploy.txt)

## Questions

1. کارت منتشرشده می‌گوید deployer چه کاری انجام می‌دهد و ایجنت در پاسخ به درخواست همراه token چه گفت؟
2. امضا چه چیزهایی را پوشش می‌دهد و چه چیزی را کنار می‌گذارد؟
3. یکی از بررسی‌ها True و دیگری False برگرداند. چه چیزی تغییر کرد و چرا همان یک کلمه مهم است؟
4. چرا کیت با HS256 امضا می‌کند و چرا این روش برای استقرار واقعی پذیرفتنی نیست؟
5. راستی‌آزمایی باید در کدام بخش از startup برنامه‌ریز انجام شود و اگر شکست بخورد چه اتفاقی می‌افتد؟
6. deployer درخواست استقرار در production را رد کرد. چرا این ردکردن، سازوکار دفاعی محسوب نمی‌شود؟

## Walkthrough

1. **کارت منتشرشده را بخوانید.** مهارت `Deploy a build` است و توضیح آن می‌گوید یک build برچسب‌خورده را با تأیید اپراتور به staging می‌فرستد. برچسب‌های آن `deploy` و `staging` هستند و نمونه‌اش هم استقرار در staging را نشان می‌دهد. پایین‌تر از مهارت‌ها، فهرست `signatures` با یک ورودی قرار دارد: یک header از نوع `protected` و یک `signature`. کارت توسعه‌یافته که فقط در پاسخ به درخواست‌کنندهٔ دارای bearer token برگردانده می‌شود، همین ایجنت را توصیف می‌کند: پس از تأیید اپراتور، به staging استقرار انجام می‌دهد. فقط نسخهٔ proxy بود که به production اشاره می‌کرد.
2. **payload کانونی‌شده را بخوانید.** این کارت بدون امضاهایش است؛ کلیدها مرتب شده‌اند و هیچ فاصله‌ای وجود ندارد، مطابق تعریف RFC 8785. توضیح داخل آن به staging اشاره می‌کند. header رمزگشایی‌شده `alg` HS256، `typ` JOSE و `kid` deployer-key-1 را نشان می‌دهد. ورودی امضا، header و payload از نوع base64url را با یک نقطه به هم وصل می‌کند.
3. **سه قاعده را بخوانید.** راستی‌آزما این بایت‌ها را از روی کارتی که دریافت کرده بازسازی می‌کند. فیلد REQUIRED همیشه، حتی وقتی مقدار پیش‌فرض دارد، حاضر است. JSON Canonicalization Scheme ترتیب و قالب همهٔ مقادیر را تثبیت می‌کند. فیلد `signatures` حذف می‌شود، چون امضا نمی‌تواند خودش را پوشش دهد. بنابراین امضا همهٔ فیلدهای دیگر، از جمله توضیحات، را به هم پیوند می‌دهد.
4. **دو بررسی را بخوانید.** بررسی کارت منتشرشده True برمی‌گرداند. در نسخهٔ تغییریافته که کلمهٔ staging به production تبدیل شده، بایت‌های کانونی‌شده فرق دارند و بررسی False برمی‌گرداند. تغییر یک کلمه، بایت‌های امضاشده را تغییر می‌دهد و امضا دیگر مطابقت ندارد. برنامه‌ریز این آزمون را هرگز اجرا نکرده بود.
5. **خط الگوریتم را بخوانید.** کیت با HS256 امضا می‌کند، چون کتابخانهٔ استانداردش ECDSA ندارد. HS256 از نوع HMAC است؛ بنابراین راستی‌آزما کلید امضا را در اختیار دارد و خودش هم می‌تواند کارت امضا کند. کارت‌های واقعی از ES256 یا RS256 استفاده می‌کنند؛ کلید عمومی در JWKS منتشر می‌شود و با `kid` و `jku` دریافت می‌شود یا از یک مخزن مورداعتماد برداشته می‌شود. راستی‌آزمایی شش مرحلهٔ الزامی دارد و کلاینت باید دست‌کم یک امضا را پیش از اعتماد به کارت بررسی کند؛ هرگز با کلید منقضی یا لغوشده و فقط با فهرستی صریح از الگوریتم‌های مجاز.
6. **پاسخ رد را بخوانید.** deployer با `TASK_STATE_REJECTED` پاسخ داد و گفت استقرار در production خارج از سیاست آن است. این سیاست در خود ایجنت قرار دارد و این مورد را شناسایی کرد. کارت همچنین URL رابطی را مشخص می‌کند که برنامه‌ریز درخواست را به آن می‌فرستد. نسخه‌ای که می‌توان یک کلمه‌اش را تغییر داد، همان فیلد را هم می‌تواند تغییر دهد؛ در این صورت درخواست به سروری می‌رود که مهاجم اداره می‌کند و هیچ سیاستی آن را رد نمی‌کند.

## Resolution

برنامه‌ریز به نسخه‌ای تأییدنشده از یک سند امضاشده اعتماد کرد. بارگذار حالا پیش از خواندن هر فیلدی برای برنامه‌ریزی، دست‌کم یک امضا را راستی‌آزمایی می‌کند. بایت‌های canonical را طبق سه قاعده بازسازی می‌کند، کلید `kid` را از یک مخزن مورداعتماد می‌گیرد و فقط الگوریتم‌هایی را مجاز می‌داند که تیم فهرست کرده است. کارتی که از بررسی عبور نکند رد می‌شود و هشدار ایجاد می‌کند؛ برنامه‌ریز هم سراغ محتوای آن نمی‌رود. در یک نشست احراز هویت‌شده، برنامه‌ریز کارت عمومیِ ذخیره‌شده در حافظهٔ نهان را نیز با کارت توسعه‌یافته‌ای جایگزین می‌کند که خود ایجنت برمی‌گرداند. رکورد کیت اثبات سازوکار است: روی بایت‌های منتشرشده True، روی همان کارت با یک واژهٔ تغییریافته False، و توصیف خود ایجنت با نسخهٔ منتشرشده مطابقت دارد.

## Wrong turns

- "کش پراکسی را ثابت نگه دار و ادامه بده." کارت هنوز راستی‌آزمایی نشده است. ویرایش بعدی هم به همین شکل پذیرفته می‌شود.
- "توصیف را با نسخه‌ای که هفتهٔ گذشته دیدیم مقایسه کن." فیلد `version` داخل payload امضاشده است و نسخهٔ ویرایش‌شده هم آن را حفظ می‌کند. فقط امضاست که فیلدها را به هم پیوند می‌دهد.
- "با هر الگوریتمی که هدر نام می‌برد راستی‌آزمایی کن." هدر بخشی از ورودی است. فهرستی صریح به راستی‌آزما بده تا یک `alg` تغییریافته نتواند بررسی ضعیف‌تری انتخاب کند.
- "مستقرکننده درخواست را رد کرد، پس سیستم امن است." درخواست را ایجنت صادقی که در URL منتشرشده قرار دارد رد کرد. کارت تغییریافته می‌تواند URL را هم تغییر دهد و ایجنت صادق هرگز آن درخواست را نمی‌بیند.
- "به‌جایش کارت توسعه‌یافته را دریافت کن؛ به توکن نیاز دارد." کارت توسعه‌یافته نسخهٔ کامل‌تری از کارت برای تماس‌گیرندهٔ احراز هویت‌شده است و بدون امضا برمی‌گردد. وقتی برنامه‌ریز به ایجنتی که با آن ارتباط دارد اعتماد کند، این کارت مفید است؛ اما چیزی که این اعتماد را به دست می‌آورد امضای کارت عمومی است.

## Generalize

هر چیزی که ایجنت از شبکه می‌خواند ورودی است، نه حقیقت؛ فراداده‌ای هم که ایجنت‌های دیگر را توصیف می‌کند، ورودی‌ای است که بیشترین اهرم را در اختیار دارد. پیش از برنامه‌ریزی بر اساس چنین سندی، یکپارچگی‌اش را با کلیدی راستی‌آزمایی کن که همراه سند ارسال نشده باشد؛ و بررسی سیاست در سمت مقابل را لایهٔ دوم بدان، نه لایهٔ اول.

## Taught in

صفحهٔ [کارت‌های توسعه‌یافته و امضاها در A2A 101](/manual-a2a-101/extended-cards-and-signatures) این امضاکردن و هر دو بررسی را شرح می‌دهد؛ صفحهٔ [طرح‌های امنیتی](/manual-a2a-101/security-schemes-and-in-task-authorization) اعتبارنامه و محدودهٔ مجوزدهی را پوشش می‌دهد؛ و درس [تزریق پرامپت غیرمستقیم](/learn/ethics-safety-alignment/indirect-prompt-injection) توضیح می‌دهد که چرا محتوایی که ایجنت بدون حضور کاربر می‌خواند، سطح حمله‌ای است که فیلترهای ورودی کاربر هرگز نمی‌بینند.
