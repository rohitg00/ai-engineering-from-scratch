---
id: parent-child-dedupe
title: Read the parent-document retrieval function
card: rag
kind: code-reading
level: 2
roles: [applied-ai-engineer, ai-data-engineer]
rounds: [coding, ml-depth]
tags: [chunking, parent-child, code-reading, context-budget]
minutes: 8
lessons: [phases/05-nlp-foundations-to-advanced/23-chunking-strategies-rag, phases/11-llm-engineering/07-advanced-rag]
manuals: []
practice: []
cheatsheet: [rag]
related: [rag/chunk-size-by-query-type, rag/cosine-is-the-default]
updated: 2026-11-03
---

این تابع retrieval را از درس chunking بخوانید. چیدمان دولایه چه مشکلی را حل می‌کند، مجموعهٔ `seen` چه کاری انجام می‌دهد و تابع چند parent می‌تواند برگرداند؟

```python
def retrieve_parent(child_query, mapping, encoder, top_k=3):
    child_embs = encoder.encode([m["child"] for m in mapping], normalize_embeddings=True)
    q_emb = encoder.encode([child_query], normalize_embeddings=True)[0]
    scores = child_embs @ q_emb
    top = np.argsort(-scores)[:top_k]
    seen, parents = set(), []
    for i in top:
        if mapping[i]["parent_idx"] not in seen:
            parents.append(mapping[i]["parent"])
            seen.add(mapping[i]["parent_idx"])
    return parents
```

## Short answer

برای تطبیق دقیق، chunkهای کوچک فرزند index می‌شوند و برای داشتن بافت، parent بزرگ‌تر برگردانده می‌شود؛ به این ترتیب، بده‌بستان بین تطبیق دقیق و داشتن متن پیرامونی کافی از بین می‌رود. مجموعهٔ `seen` اگر چند فرزند برتر به یک parent برسند، آن parent را تکراری حساب می‌کند تا prompt یک متن را دوبار دریافت نکند. اگر mapping خالی نباشد و `top_k` مثبت باشد، تابع بین یک تا `top_k` parent برمی‌گرداند؛ اگر چند فرزند parent مشترک داشته باشند، تعداد کمتر می‌شود. mapping خالی یا `top_k` برابر با صفر، خروجی‌ای برنمی‌گرداند.

## Full answer

### چیدمان

chunking معمولی شما را وادار به انتخاب می‌کند: chunkهای کوچک دقیق تطبیق پیدا می‌کنند اما بافت کافی ندارند؛ chunkهای بزرگ بافت دارند اما موضوعات زیادی را پوشش می‌دهند. در چیدمان دولایه، فرزندهای کوچک index می‌شوند و مشخص است هر فرزند از کدام parent آمده است. درس chunking به‌طور پیش‌فرض parentها را به 2048 و فرزندها را به 256 توکن تقسیم می‌کند؛ درس RAG پیشرفته هم یک parent 512 توکنی با چهار فرزند 128 توکنی را ترسیم می‌کند. query دربارهٔ یک جزئیات مشخص، دقیقاً با یک فرزند تطبیق پیدا می‌کند و prompt کل parent، ازجمله خط‌های اطراف آن جزئیات را دریافت می‌کند.

### تابع را مرحله‌به‌مرحله دنبال کنید

1. هر فرزند و query را با فعال‌بودن normalization کدگذاری کنید تا حاصل‌ضرب ماتریسی برابر cosine شود.
2. فرزندها را بر اساس امتیاز مرتب کنید و اندیس‌های k مورد برتر را نگه دارید.
3. برای هر فرزند برتر، اندیس parent آن را پیدا کنید؛ اگر آن parent قبلاً دیده نشده، متنش را اضافه و علامت‌گذاری کنید.
4. parentها را بر اساس ترتیب بهترین فرزندشان برگردانید.

### چرا موارد تکراری را حذف می‌کنیم؟

چند فرزند از یک parent اغلب با یک query تطبیق پیدا می‌کنند، چون در یک بخش قرار دارند. بدون این مجموعه، prompt همان parent را دوبار یا سه‌بار می‌گرفت و بخشی از بودجهٔ context هدر می‌رفت. درس، این نکته را بینش کلیدی این الگو می‌داند.

### در محیط production چه چیزهایی تغییر می‌کند؟

این تابع در هر فراخوانی، همهٔ فرزندها را دوباره encode می‌کند. یک index واقعی، بردارهای فرزندها را یک‌بار ذخیره می‌کند و فقط query را embed می‌کند. چیدمان دولایه در حالت تطبیق ضعیف هم افتی تدریجی دارد: حتی تطبیق نه‌چندان خوب یک فرزند نیز parent معقولی برمی‌گرداند.

## Follow-ups

- **Level 2:** چرا فرزند را index می‌کنیم، نه parent را؟ Expected: chunk کوچک، برای پرسشی مشخص تطبیق دقیقی دارد؛ درحالی‌که chunk بزرگ موضوعات زیادی را پوشش می‌دهد و embedding آن به موضوع خاصی اشاره نمی‌کند.
- **Level 2:** چرا فقط از حاصل‌ضرب ماتریسی استفاده می‌شود و cosine جداگانه نداریم؟ Expected: بردارها هنگام encode نرمال‌سازی می‌شوند، پس حاصل‌ضرب داخلی برابر cosine است.
- **Level 3:** این تابع در هر فراخوانی چه کاری انجام می‌دهد که کد production نباید انجام دهد؟ Expected: همهٔ فرزندها را دوباره encode می‌کند؛ بردارهای فرزند را یک‌بار در زمان ساخت index ذخیره کنید و فقط query را embed کنید.
- **Level 3:** دو parent هرکدام یک فرزند تطبیق‌یافته دارند و یک parent سوم هم سه فرزند تطبیق‌یافته، اما با امتیاز پایین‌تر از آستانه، دارد. تابع چه چیزی را از دست می‌دهد؟ Expected: رتبه‌بندی فقط بر پایهٔ بهترین فرزند انجام می‌شود؛ parentی که چند فرزند خوب دارد امتیاز اضافه نمی‌گیرد، مگر این‌که امتیاز فرزندها را برای هر parent تجمیع کنید.

## Wrong answers

- "parent هر فرزند برتر را، با احتساب موارد تکراری، برگردانید." چند فرزند به یک parent می‌رسند و متن تکراری از بودجهٔ context هدر می‌دهد.
- "اندازهٔ فرزند را با parent برابر کنید." در این صورت دیگر افزایش دقتی ندارید؛ ایده این است که واحد تطبیق کوچک و واحد بافت بزرگ باشد.
- "تابع همیشه دقیقاً top_k parent برمی‌گرداند." اگر چند فرزند parent مشترک داشته باشند، تعداد کمتری برمی‌گرداند.

## Taught in

درس [راهبردهای chunking](/learn/nlp-foundations-to-advanced/chunking-strategies-rag) این تابع و نکتهٔ حذف موارد تکراری را ارائه می‌دهد؛ درس [RAG پیشرفته](/learn/llm-engineering/advanced-rag) هم چیدمان parent و فرزند را ترسیم می‌کند.
