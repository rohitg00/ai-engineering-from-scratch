---
id: rollback-without-redeploy
title: Make the next rollback take seconds
card: production-mlops
kind: design
level: 2
roles: [ai-evaluation-reliability-engineer, inference-engineer, applied-ai-engineer]
rounds: [system-design, design-review]
tags: [rollback, feature-flags, model-registry, canary]
minutes: 10
lessons: [phases/17-infrastructure-and-production/20-shadow-canary-progressive]
manuals: []
practice: []
cheatsheet: [progressive-delivery]
related: [production-mlops/canary-gates-above-noise, production-mlops/shadow-mode-is-a-smoke-test]
updated: 2026-11-03
---

فصل پیش انتشار ناموفق یک مدل، سه ساعت طول کشید تا برگردانده شود، چون تنها راه برگشت، deployment جدید بود. حالا مسئول مسیر انتشار هستید. طوری طراحی‌اش کنید که دفعهٔ بعد برگشت فقط چند ثانیه طول بکشد. اجزا را نام ببرید و بگویید هرکدام چه چیزی را نگه می‌دارند.

## Short answer

سیاست را از مدل جدا کنید. تقسیم ترافیک را در feature flag نگه دارید که با یک تغییر پیکربندی عوض می‌شود و مدل را در registry با digest ثابتی ثبت کنید که خودبه‌خود به‌روزرسانی نمی‌شود. در این صورت rollback فقط دو کار دارد: flag را برگردانید و pin را روی digest قبلی بگذارید؛ این کار نسخهٔ prompt و template ثابتی را هم که همراه آن مدل ثبت شده بود بازیابی می‌کند. نه چیزی دوباره build می‌شود و نه deployment جدیدی انجام می‌گیرد.

## Full answer

### در یک انتشار دو چیز تغییر می‌کند

1. **سیاست.** چه سهمی از ترافیک به کدام مدل می‌رود. سیاست در سیستم feature flag نگه‌داری می‌شود و تغییر آن چند ثانیه طول می‌کشد.
2. **مدل.** خود artifact مدل. در registry با content digest نگه‌داری می‌شود. digest ثابت با انتشار build جدید تغییر نمی‌کند.

در deployment این دو به هم گره می‌خورند: برای تغییر سیاست، build جدیدی منتشر می‌کنید. قاعدهٔ درس صریح است: اگر stack شما برای rollback به redeploy نیاز دارد، پیش از هر انتشاری آن را اصلاح کنید.

### Rollback

flag را برگردانید، digest ثابت را روی نسخهٔ قبلی بگذارید و آستانه‌های gate مرتبط با آن را بازیابی کنید. طبق درس، کل این توالی چند ثانیه طول می‌کشد، درحالی‌که redeploy ساعت‌ها زمان می‌برد. در داستان آغاز درس، redeploy سه ساعت طول کشید و تغییر flag فقط 30 ثانیه زمان می‌برد.

### همان flag، canary را هم اجرا می‌کند

سهم canary در همان flag نگه‌داری می‌شود: 1، 10، 25، 50، 75 و بعد 100 درصد. اگر gate نقض شود، سهم به صفر برمی‌گردد. به این ترتیب توقف انتشار و rollback با یک سازوکار انجام می‌شوند؛ پس مسیری که در هر rollout تمرین می‌کنید، همان مسیری است که هنگام incident به کار می‌برید.

### شکل ابزارها

یک progressive delivery controller روی cluster، وزن ترافیک را در service mesh یا ingress تغییر می‌دهد. پلتفرم model-serving هم می‌تواند خودش تقسیم canary را مدیریت کند. یک سرویس feature flag سیاست را نگه می‌دارد. از هرکدام یکی انتخاب کنید و مدل قدیمی را تا وقتی مدل جدید gateها را با 100 درصد ترافیک پشت سر نگذاشته، فعال نگه دارید.

### تمرینش کنید

تمرین درس می‌خواهد rollback را از ابتدا تا انتها در کمتر از 60 ثانیه انجام دهید. در هر انتشار، زمان آن را در staging بگیرید و اگر طولانی‌تر شد، انتشار را متوقف کنید.

## Follow-ups

- **Level 2:** چرا مدل را با digest ثابت می‌کنیم، نه با tag؟ Expected: tag ممکن است به build جدیدی اشاره کند. digest تغییرناپذیر است، پس مقصد rollback دقیقاً همان مدلی است که پیش از آن اجرا می‌شد.
- **Level 2:** همراه مدل چه چیزهای دیگری باید برگردند؟ Expected: آستانه‌های gate و هر نسخهٔ prompt یا template که همراه مدل منتشر شده است.
- **Level 3:** چطور پیش از نیاز، مطمئن می‌شوید مسیر کار می‌کند؟ Expected: در هر انتشار، آن را در staging از ابتدا تا انتها تمرین و زمان‌گیری کنید و مثلاً هدف 60 ثانیه‌ای درس را معیار بگیرید.
- **Level 3:** مدل جدید به engine image جدیدی نیاز دارد. آیا flag همچنان کار می‌کند؟ Expected: بله، اگر هر دو image هم‌زمان اجرا شوند و flag بین آن‌ها انتخاب کند. deployment قدیمی تا وقتی نسخهٔ جدید با 100 درصد ترافیک gateها را پشت سر نگذاشته، فعال می‌ماند.

## Wrong answers

- "با redeploy کردن image قبلی rollback کنید." redeploy ساعت‌ها زمان می‌برد و نکتهٔ اصلی درس این است که rollback را از deployment جدا کنید.
- "یک روز پس از انتشار، مدل قدیمی را حذف کنید." مدل قدیمی باید تا وقتی canary همهٔ gateها را با ترافیک کامل پشت سر نگذاشته، در دسترس بماند.
- "Rollback سریع، gateها را غیرضروری می‌کند." gateها تعیین می‌کنند چه زمانی rollback کنید. مسیر سریع فقط وقتی gateها فعال شدند، میزان آسیب را محدود می‌کند.

## Taught in

[درس progressive delivery](/learn/infrastructure-and-production/shadow-canary-progressive) پرچم‌های سیاست را از pinهای مدل جدا می‌کند و rollback را به تغییر پیکربندی تبدیل می‌کند.
