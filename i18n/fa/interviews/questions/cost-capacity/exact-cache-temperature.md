---
id: exact-cache-temperature
title: Read the exact-match cache before it ships
card: cost-capacity
kind: code-reading
level: 2
roles: [applied-ai-engineer, ai-data-engineer, inference-engineer]
rounds: [coding, debugging]
tags: [exact-cache, hashing, eviction, temperature]
minutes: 10
lessons: [phases/11-llm-engineering/11-caching-cost]
manuals: []
practice: []
cheatsheet: [llm-cost-caching]
related: [cost-capacity/two-cache-layers]
updated: 2026-11-03
---

این کش exact-match را از درس کش بخوانید. چرا هر درخواستی را که temperature آن بیشتر از صفر است رد می‌کند، چه چیزهایی وارد کلید می‌شوند و چرا، و پیش از اجرای آن در محیط عملیاتی چه تغییراتی می‌دهید؟

```python
class ExactCache:
    def __init__(self, max_size=1000, ttl_seconds=3600):
        self.cache = {}
        self.max_size = max_size
        self.ttl = ttl_seconds
        self.hits = 0
        self.misses = 0

    def _hash(self, model, messages, temperature):
        key_data = json.dumps({"model": model, "messages": messages, "temperature": temperature}, sort_keys=True)
        return hashlib.sha256(key_data.encode()).hexdigest()

    def get(self, model, messages, temperature=0.0):
        if temperature > 0:
            self.misses += 1
            return None
        key = self._hash(model, messages, temperature)
        if key in self.cache:
            entry = self.cache[key]
            if time.time() - entry["timestamp"] < self.ttl:
                self.hits += 1
                entry["access_count"] += 1
                return entry["response"]
            del self.cache[key]
        self.misses += 1
        return None

    def put(self, model, messages, temperature, response):
        if temperature > 0:
            return
        if len(self.cache) >= self.max_size:
            oldest_key = min(self.cache, key=lambda k: self.cache[k]["timestamp"])
            del self.cache[oldest_key]
        key = self._hash(model, messages, temperature)
        self.cache[key] = {"response": response, "timestamp": time.time(), "access_count": 1}
```

## Short answer

کش فقط به فراخوانی‌های قطعی پاسخ می‌دهد. temperature مثبت یعنی نمونه‌گیری و تنوع؛ بازپخش یک پاسخ قبلی این تنوع را بدون اطلاع تماس‌گیرنده حذف می‌کند. بنابراین کش این درخواست‌ها را cache miss می‌داند و هرگز ذخیره‌شان نمی‌کند. کلید، hash مدل، فهرست کامل پیام‌ها و temperature است که با کلیدهای مرتب‌شده serialize می‌شود تا درخواست یکسان همیشه بایت‌های یکسانی تولید کند. پیش از محیط عملیاتی، کلید باید شامل هر فیلد دیگری هم باشد که پاسخ را تغییر می‌دهد؛ برای جایگزینی اسکن کامل و یافتن قدیمی‌ترین ورودی، eviction باید از سیاست least-recently-used استفاده کند و انقضا هم باید پاک‌سازی دوره‌ای داشته باشد، چون ورودی منقضی‌شده فقط وقتی حذف می‌شود که کسی آن را بخواند.

## Full answer

### بررسی temperature

هم `get` و هم `put` وقتی مقدار از صفر بیشتر باشد، زود برمی‌گردند. قاعدهٔ درس این است که کش دقیق برای فراخوانی‌های قطعی کار می‌کند: همان مدل، همان prompt و temperature برابر با صفر. ارائهٔ نمونهٔ ذخیره‌شده به تماس‌گیرنده‌ای که تنوع خواسته، رفتار را بی‌سروصدا تغییر می‌دهد؛ این بدتر از cache miss است.

### کلید چه چیزهایی را دارد و چه چیزهایی را جا می‌اندازد

کلید مدل را در بر می‌گیرد، چون همان prompt روی مدل دیگری پاسخ دیگری می‌دهد؛ فهرست کامل پیام‌ها را، چون prompt سیستم و context بخشی از درخواست هستند؛ و temperature را. `sort_keys=True` باعث می‌شود serialization پایدار باشد؛ بنابراین دو تماس‌گیرنده که یک dictionary یکسان را با ترتیب متفاوت می‌سازند، باز هم hash یکسان می‌گیرند. کلید شامل فیلدهای دیگری نیست که پاسخ را تغییر می‌دهند: پارامترهای نمونه‌گیری غیر از temperature، محدودیت خروجی، تعریف ابزارها و قالب پاسخ. آن‌ها را اضافه کنید، وگرنه کش پاسخی را برمی‌گرداند که با تنظیمات دیگری تولید شده است.

### انقضا تنبلانه انجام می‌شود

مدت اعتبار هنگام خواندن بررسی می‌شود. ورودی‌ای که از مدت اعتبارش گذشته تا وقتی خوانده یا با eviction حذف نشود، در حافظه می‌ماند. پاک‌سازی دوره‌ای یا بررسی انقضا هنگام `put` کمک می‌کند وضعیت حافظه دقیق بماند.

### Eviction با اسکن کامل انجام می‌شود؛ قدیمی‌ترین ورودی اول حذف می‌شود

وقتی کش پر است، `put` همهٔ ورودی‌ها را اسکن می‌کند تا قدیمی‌ترین timestamp را پیدا کند. پس از پرشدن کش، هر insert به کاری خطی نیاز دارد و حذف بر اساس زمان درج انجام می‌شود؛ بنابراین ورودی محبوبی که زودتر درج شده، اول حذف می‌شود. اولین تمرین درس، eviction از نوع least-recently-used را بر اساس آخرین زمان دسترسی می‌خواهد؛ فیلد `access_count` به آن اشاره دارد اما آن را پیاده‌سازی نمی‌کند.

### ثابت کنید که کش واقعاً صرفه‌جویی می‌کند

کش تعداد hitها و missها را می‌شمارد. ردیاب هزینهٔ درس وضعیت کش را برای هر فراخوانی ثبت می‌کند و با استفاده از جدول قیمت‌گذاری، هزینهٔ صرفه‌جویی‌شده از hitها را محاسبه می‌کند. پیش از استناد به نرخ hit، این بخش را به هم وصل کنید.

## Follow-ups

- **Level 2:** چرا کلیدها را با ترتیب مرتب‌شده serialize کنیم؟ Expected: ترتیب dictionary ممکن است بین تماس‌گیرنده‌ها فرق کند و ترتیب بایتی متفاوت برای یک درخواست یکسان hash متفاوتی می‌دهد.
- **Level 3:** چه فیلدهایی از درخواست در کلید جا افتاده‌اند؟ Expected: هر فیلد دیگری که پاسخ را عوض کند؛ مثلاً پارامترهای دیگر نمونه‌گیری، محدودیت خروجی، تعریف ابزارها و قالب پاسخ.
- **Level 3:** در ظرفیت کامل، eviction چه می‌کند و تمرین به‌جای آن چه می‌خواهد؟ Expected: همهٔ ورودی‌ها را برای یافتن قدیمی‌ترین timestamp اسکن می‌کند و همان را حذف می‌کند. تمرین، eviction از نوع least-recently-used را بر اساس آخرین زمان دسترسی می‌خواهد.
- **Level 4:** چطور نشان می‌دهید که این کش هزینهٔ خودش را جبران می‌کند؟ Expected: وضعیت کش را برای هر فراخوانی ثبت کنید و با جدول قیمت‌گذاری، هزینهٔ صرفه‌جویی‌شده از hitها را محاسبه کنید؛ همان‌طور که ردیاب هزینهٔ درس انجام می‌دهد.

## Wrong answers

- "بررسی temperature بی‌فایده است؛ پاسخ کش‌شده که پاسخ خوبی است." temperature مثبت یعنی تماس‌گیرنده تنوع می‌خواهد. بازپخش پاسخ آن را بدون اطلاع کسی حذف می‌کند.
- "فقط پیام کاربر را hash کنید." پرسش یکسان با prompt سیستم، مدل یا مجموعه‌ابزار متفاوت، پاسخ درست متفاوتی دارد.
- "مدت اعتبار، ورودی‌های منقضی‌شده را حذف می‌کند." فقط هنگام خواندن آن‌ها را پنهان می‌کند. ورودی تا زمانی که با خواندن یا eviction حذف نشود، در حافظه می‌ماند.

## Taught in

[درس کش و هزینه](/learn/llm-engineering/caching-cost) کش دقیق را می‌سازد و اولین تمرین آن سیاست eviction را جایگزین می‌کند.
