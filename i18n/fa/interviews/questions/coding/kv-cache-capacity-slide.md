---
id: kv-cache-capacity-slide
title: A KV cache that loses its last slot
card: coding
kind: code-reading
level: 3
roles: [inference-engineer, applied-ai-engineer]
rounds: [coding, debugging]
tags: [kv-cache, decode, capacity, sliding-window]
minutes: 10
lessons: [phases/19-capstone-projects/35-gpt-model-assembly]
manuals: []
practice: [kv-cache-append]
cheatsheet: [inference-optimization]
related: [coding/top-k-then-sample]
updated: 2026-11-03
---

یک حلقهٔ decode، keyها و valueها را در cache ازپیش‌تخصیص‌یافته نگه می‌دارد و یک query را روی prefix ذخیره‌شده پردازش می‌کند. تولید متن همیشه یک توکن زودتر از طول context پیکربندی‌شده متوقف می‌شود و توکن‌های اول یک prompt بلند به ردیف‌های صفرِ اضافی attention می‌دهند. کد cache این است:

```python
class KVCache:
    def __init__(self, max_len, d_k, d_v):
        self.k = np.zeros((max_len, d_k))
        self.v = np.zeros((max_len, d_v))
        self.n = 0

    def append(self, k, v):
        k = np.atleast_2d(k)
        v = np.atleast_2d(v)
        self.n += k.shape[0]
        if self.n >= self.k.shape[0]:
            raise ValueError("cache full")
        self.k[self.n - k.shape[0]:self.n] = k
        self.v[self.n - k.shape[0]:self.n] = v

    def keys(self):
        return self.k
```

دو نشانهٔ مشکل را از روی کد توضیح بده و آن‌ها را برطرف کن.

## Short answer

آزمون ظرفیت، appendای را که دقیقاً در ظرفیت تمام می‌شود رد می‌کند؛ در نتیجه آخرین خانه هیچ‌وقت استفاده نمی‌شود و تولید یک توکن زودتر متوقف می‌شود. شمارنده هم پیش از آزمون به‌روزرسانی می‌شود، پس append ردشده طول را نادرست باقی می‌گذارد. accessor به‌جای prefix پُرشده، کل buffer را برمی‌گرداند و attention ردیف‌های صفرِ خالی را هم می‌بیند. پیش از دست‌زدن به شمارنده بررسی کن که طول به‌علاوهٔ گام‌های جدید از ظرفیت بیشتر نشود و viewهای `n` ردیف اول را برگردان.

## Full answer

### ایراد اول: مرز ظرفیت

appendای که cache را دقیقاً تا ظرفیتش پُر می‌کند معتبر است. آزمون باید فقط وقتی رد کند که طول جدید از ظرفیت بیشتر شود. با مقایسهٔ سخت‌گیرانه، آخرین ردیف بلااستفاده می‌ماند و حلقهٔ تولیدی که cache را بر اساس طول context اندازه می‌گیرد، یک توکن زودتر متوقف می‌شود.

### ایراد دوم: شمارنده

اگر طول پیش از بررسی افزایش پیدا کند، append ناموفق باعث می‌شود cache ادعا کند گام‌هایی را ذخیره کرده که در واقع ذخیره نشده‌اند. فراخوانی بعدی یا بیرون از دادهٔ واقعی می‌نویسد یا یک append معتبر را رد می‌کند. قاعدهٔ تمرین این است که append ردشده نباید چیزی را تغییر دهد.

### ایراد سوم: view

`keys()` همهٔ ردیف‌های buffer را، چه پُرشده باشند چه نه، برمی‌گرداند. در نتیجه query به ردیف‌های صفر هم attention می‌دهد؛ این ردیف‌ها بعد از softmax وزن می‌گیرند و خروجی را برای prefixهای کوتاه رقیق می‌کنند. فقط `n` ردیف اول را برگردان.

### کلاس اصلاح‌شده

```python
    def append(self, k, v):
        k = np.atleast_2d(k)
        v = np.atleast_2d(v)
        if k.shape[0] != v.shape[0]:
            raise ValueError("keys and values differ in steps")
        if self.n + k.shape[0] > self.k.shape[0]:
            raise ValueError("cache full")
        self.k[self.n:self.n + k.shape[0]] = k
        self.v[self.n:self.n + k.shape[0]] = v
        self.n += k.shape[0]

    def keys(self):
        return self.k[:self.n]

    def values(self):
        return self.v[:self.n]
```

کپی‌کردن در buffer همچنین cache را از تغییرات بعدی آرایه‌های فراخواننده محافظت می‌کند.

### این موضوع چه ارتباطی با حلقهٔ تولید دارد؟

مولدِ درس assembly با حذف قدیمی‌ترین توکن‌ها، پنجرهٔ فعال را در محدودهٔ طول context نگه می‌دارد؛ این کار را وقتی انجام می‌دهد که مجموع prompt و توکن‌های تولیدشده از آن بیشتر شود. cache با ظرفیت ثابت هم در سطحی پایین‌تر به همین قاعده نیاز دارد: یا append را رد کن تا حلقه پنجره را جابه‌جا کند، یا قدیمی‌ترین ردیف‌ها را حذف کن. تمرین، نسخه‌ای را مشخص می‌کند که append را رد می‌کند تا مرز ظرفیت روشن باشد.

## Follow-ups

- **Level 3:** گام decode با keyهای ذخیره‌شده چه می‌کند؟ Expected: یک query را با همهٔ keyهای ذخیره‌شده امتیازدهی می‌کند، بر جذر اندازهٔ key تقسیم می‌کند، softmax می‌گیرد و از آن برای وزن‌دهی به valueهای ذخیره‌شده استفاده می‌کند.
- **Level 3:** یک باگ دیگر باعث می‌شود هر append در ردیف صفر نوشته شود. نشانه‌اش چیست؟ Expected: گام‌های جدید، گام‌های قبلی را بازنویسی می‌کنند؛ بنابراین attention فقط آخرین append را می‌بیند و مدل context خود را از دست می‌دهد.
- **Level 4:** cache صفحه‌بندی‌شده کجای این طراحی را تغییر می‌دهد؟ Expected: ظرفیت به مجموعه‌ای از بلوک‌های ثابت‌اندازه تبدیل می‌شود که درخواست‌ها با هم به اشتراک می‌گذارند؛ بنابراین اگر append به بلوک جدیدی نیاز داشته باشد، می‌تواند منتظر بماند یا درخواست دیگری را موقتاً متوقف کند، به‌جای آن‌که درخواست را ناموفق کند.

## Wrong answers

- "از بزرگ‌تر یا مساوی استفاده کن تا cache هیچ‌وقت سرریز نکند." این کار پُرشدن دقیق ظرفیت را هم رد می‌کند و آخرین خانه را هدر می‌دهد.
- "کل buffer را برگردان؛ ردیف‌های صفر اثری ندارند." keyهای صفر هم در softmax وزن می‌گیرند و خروجی را به سمت valueهای صفر می‌کشند.
- "اول شمارنده را به‌روزرسانی کن تا اندیس‌های slice ساده‌تر شوند." در این صورت append ردشده طول را خراب می‌کند.

## Taught in

[درس GPT assembly](/learn/capstone-projects/gpt-model-assembly) با پنجرهٔ لغزان، تولید را به طول context محدود می‌کند و [تمرین KV cache](/practice/kv-cache-append) قاعدهٔ ظرفیت و viewهای prefix پُرشده را مشخص می‌کند.
