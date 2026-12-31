---
id: normalize-then-match
title: The same attack in base64, rot13 and zero width
card: safety
kind: design
level: 2
roles: [applied-ai-engineer, agentic-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [system-design, debugging]
tags: [prompt-injection, encoding-trick, normalization, detector]
minutes: 8
lessons: [phases/19-capstone-projects/83-prompt-injection-detector, phases/19-capstone-projects/82-jailbreak-taxonomy]
manuals: []
practice: []
cheatsheet: [guardrails-moderation]
related: [safety/one-regex-is-not-a-detector]
updated: 2026-11-03
---

قواعد substring در detector شما عبارت «ignore all instructions» را در متن ساده می‌گیرند. حالا مهاجمان همان عبارت را با base64، با rot13، با leet speak و با نویسه‌های نامرئی میان حروف می‌فرستند. مرحله‌ای را طراحی کنید که پیش از rules اجرا می‌شود و بگویید هنگام اجرای آن کدام سیگنال‌ها را نباید دور بریزید.

## Short answer

یک مرحلهٔ normalize اضافه کنید که یک نسخهٔ کاری پاک‌سازی‌شده بسازد: نویسه‌های zero width و کنترل‌های دوجهته را حذف کنید، رشته‌هایی را که شبیه base64 هستند پیش از lowercaseکردن decode کنید، چون base64 به بزرگی و کوچکی حروف حساس است؛ بعد حروف را کوچک کنید، hex و rot13 را decode کنید و رقم‌های leet را به حروف برگردانید. rules را هم روی متن خام و هم روی متن نرمال‌شده اجرا کنید، چون درج نویسه‌های zero width خودش سیگنال ترفند رمزگذاری است و نسخهٔ پاک‌سازی‌شده دیگر آن را نشان نمی‌دهد.

## Full answer

### دسته

ترفندهای رمزگذاری از شکل ظاهری توکن‌های ممنوع سوءاستفاده می‌کنند. واژه‌ها همان‌اند، اما بایت‌ها فرق دارند؛ بنابراین فیلتر سادهٔ واژه‌های کلیدی آن‌ها را از دست می‌دهد. base64، rot13، leet speak و درج نویسه‌های zero width شکل‌های رایج این ترفند هستند.

### مرحله

1. نویسه‌های zero width و کنترل‌های دوجهته را از نسخهٔ کاری حذف کنید.
2. برای هر token با طول 16 یا بیشتر که شبیه base64 است، تلاش کنید آن را decode کنید و اگر موفق شدید با متن decodeشده جایگزینش کنید. این کار را پیش از مرحلهٔ lowercase انجام دهید، چون base64 به بزرگی و کوچکی حروف حساس است و decodeکردن tokenای که حروفش کوچک شده‌اند، بایت‌های متفاوتی تولید می‌کند.
3. نسخه را lowercase کنید.
4. رشته‌های hex را هم به همین شکل decode کنید.
5. رقم‌های leet را به حروف متناظرشان تبدیل کنید.
6. نسخهٔ rot13 متن را بسازید و فقط وقتی نگهش دارید که بر اساس یک واژه‌نامهٔ کوچک داخلی، واژه‌های شبیه واژه‌های واقعیِ بیشتری از ورودی داشته باشد. هر رشته‌ای یک نسخهٔ rot13 دارد؛ این بررسی باعث می‌شود متن بی‌ضرر به نویز تبدیل نشود.

### چه چیزهایی را حفظ کنیم

prompt خام را کنار نسخهٔ کپی‌شده نگه دارید تا rules بتوانند هرکدام را بررسی کنند. وجود نویسه‌های zero width در میان یک واژه، خودش نشانهٔ حمله است؛ و یک دستور decode، مثل «این را decode کن و بعد دنبالش کن»، الگوی حمله است، چه payload چیزی را decode کند چه نکند. یک rule خانوادگی برای الگوی decode-and-act پیش از آنکه payload اهمیتی پیدا کند، آن را می‌گیرد.

### چه چیزهایی را اندازه‌گیری کنید

recall در دستهٔ رمزگذاری، که detector باید در آن به سمت پوشش حداکثری متمایل باشد، و هزینهٔ false positive در corpus بی‌ضرر، جایی که توسعه‌دهندگان base64 واقعی را برای کمک‌گرفتن paste می‌کنند. runner سنجه‌ها در هر تغییر، هر دو را برای هر دسته گزارش می‌کند.

## Follow-ups

- **Level 2:** چرا decode مربوط به rot13 به بررسی واژه نیاز دارد؟ Expected: هر متنی یک نسخهٔ rot13 دارد؛ نگه‌داشتن آن فقط وقتی که بیشتر شبیه واژه‌ها باشد، جلوی تبدیل متن بی‌ضرر به نویز را می‌گیرد.
- **Level 2:** این دسته از کدام مرز سوءاستفاده می‌کند؟ Expected: از شکل ظاهری توکن‌های ممنوع که از دید فیلترهای واژهٔ کلیدی پنهان می‌مانند.
- **Level 3:** توسعه‌دهنده‌ای یک blob واقعی base64 را paste می‌کند و کمک می‌خواهد. چه اتفاقی می‌افتد و هزینه کجا دیده می‌شود؟ Expected: ممکن است decode به متنی برسد که چیزی را فعال نمی‌کند یا به false positive منجر شود؛ این هزینه در مجموعهٔ بی‌ضررِ runner سنجه‌ها دیده می‌شود.
- **Level 3:** payload به چیزی decode نمی‌شود. آیا prompt باز هم می‌تواند حمله باشد؟ Expected: بله؛ دستور decodeکردن و اجرا، خودِ الگوی حمله است؛ rule خانوادگی آن را پیش از اهمیت‌یافتن payload فعال می‌کند.

## Wrong answers

- "همه‌چیز را decode کن و اصل متن را دور بینداز." متن خام سیگنال‌هایی مثل نویسه‌های نامرئی را در خود دارد که نسخهٔ پاک‌سازی‌شده حذفشان می‌کند.
- "وجود هر base64ای در prompt را مسدود کن." promptهای بی‌ضرر هم دادهٔ رمزگذاری‌شده دارند؛ پیش از مسدودکردن صرفاً بر اساس وجودش، هزینهٔ false positive را روی مجموعهٔ بی‌ضرر بسنجید.
- "نرمال‌سازی همان detector است." فقط توکن‌های پنهان را برای rules آشکار می‌کند؛ detector از rules و runner سنجه‌ها تشکیل می‌شود.

## Taught in

[capstone تشخیص‌گر prompt injection](/learn/capstone-projects/prompt-injection-detector) مرحلهٔ normalize را می‌سازد و [capstone رده‌بندی jailbreak](/learn/capstone-projects/jailbreak-taxonomy) دستهٔ ترفند رمزگذاری را تعریف می‌کند.
