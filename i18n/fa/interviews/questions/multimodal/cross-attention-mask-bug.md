---
id: cross-attention-mask-bug
title: A caption decoder with its masks swapped
card: multimodal
kind: code-reading
level: 2
roles: [applied-ai-engineer]
rounds: [coding, debugging]
tags: [cross-attention, causal-mask, kv-cache, code-reading]
minutes: 12
lessons: [phases/19-capstone-projects/61-cross-attention-fusion, phases/12-multimodal-ai/04-flamingo-gated-cross-attention]
manuals: []
practice: []
cheatsheet: [vlm-from-scratch]
related: [multimodal/perceiver-fixed-tokens]
updated: 2026-11-03
---

دیکودر بینایی‌ـ‌زبانِ یکی از هم‌تیمی‌ها خوب آموزش می‌بیند، اما هنگام inference کپشن‌ها از توکن دوم به بعد اشتباه‌اند و آزمایشی با تصویری دارای 197 توکن با خطای shape از کار می‌افتد. بلوک و حلقهٔ decode را بررسی کنید و اشکال‌ها را پیدا کنید.

```python
def causal_mask(n):
    return torch.tril(torch.ones(n, n, dtype=torch.bool))


class DecoderBlock(nn.Module):
    def forward(self, text, image, mask):
        text = text + self.self_attn(self.ln1(text), mask=None)
        text = text + self.cross_attn(self.ln2(text), image, mask=mask)
        text = text + self.ffn(self.ln3(text))
        return text


def generate(model, image, prompt_ids, steps):
    ids = prompt_ids
    for _ in range(steps):
        memory = model.encode_image(image)
        mask = causal_mask(ids.shape[1])
        logits = model.decode(ids, memory, mask)
        ids = torch.cat([ids, logits[:, -1].argmax(-1, keepdim=True)], dim=1)
    return ids
```

## Short answer

ماسک‌ها جابه‌جا شده‌اند. Self-attention روی متن بدون ماسک اجرا می‌شود، بنابراین هنگام آموزش هر موقعیت آینده را می‌بیند و مدل به‌جای پیش‌بینی توکن بعدی، یاد می‌گیرد آن را کپی کند؛ این کار به‌محض تولید متن، مدل را به مشکل می‌اندازد. برای cross-attention از ماسک علّی متن استفاده شده است؛ ماسکی مربعی با طول متن که روی scoreهایی که طول متن و تصویر را پوشش می‌دهند قابل‌اعمال نیست؛ در نتیجه با 197 توکن تصویر خطای shape رخ می‌دهد. حلقهٔ decode هم در هر گام تصویر را دوباره encode می‌کند؛ تصویر را یک‌بار encode کنید، کلیدها و مقدارهای تصویر را cache کنید و دوباره به‌کار ببرید.

## Full answer

### اصول کار با ماسک

| Attention | پرس‌وجو | کلید | ماسک |
|---|---|---|---|
| Self-attention روی متن | متن، طول Nt | متن، طول Nt | علّی، مثلث پایینی Nt در Nt |
| Cross-attention روی تصویر | متن، طول Nt | تصویر، طول Nv | هیچ‌کدام |

در autoregression متن نباید به موقعیت‌های آینده نگاه کند. تصویر پیش از تولید هر متنی به‌طور کامل در دسترس است و patchهای آن ترتیب ندارند؛ بنابراین هر موقعیت متنی می‌تواند به همهٔ patchها توجه کند.

### اشکال 1: نبود ماسک روی self-attention

با `mask=None`، موقعیت i به موقعیت‌های بعد از خودش توجه می‌کند. در teacher forcing، هدف موقعیت i توکنی است که در i به‌علاوهٔ یک قرار دارد و حالا قابل‌مشاهده است؛ بنابراین loss سریع پایین می‌آید و مدل یاد می‌گیرد جواب را از روی ورودی پیدا کند. هنگام inference، آینده وجود ندارد و از توکن دوم به بعد کپشن‌ها از هم می‌پاشند. این همان نشانه‌ای است که در گزارش آمده.

### اشکال 2: ماسک علّی روی cross-attention

شکل scoreهای cross-attention برابر Nt در Nv است. ماسک علّی با شکل Nt در Nt فقط وقتی جور درمی‌آید که Nv برابر Nt باشد؛ آن هم بی‌سروصدا بخشی از تصویر را از توکن‌های ابتدایی متن پنهان می‌کند. با حافظهٔ تصویری 197توکنی و متنی کوتاه‌تر، شکل‌ها قابل‌broadcast نیستند و forward pass خطا می‌دهد. پروژهٔ capstone یک تابع اعتبارسنجی shape اضافه می‌کند تا این اشتباه به‌جای خراب‌کردن منحنی loss، خطای روشنی ایجاد کند.

### مشاهدهٔ 3: نبود cache برای key و value

تصویر هنگام decode تغییر نمی‌کند. اگر در هر گام دوباره encode شود و key و value آن دوباره projection شوند، هزینهٔ encoder سنگین به تعداد توکن‌های تولیدشده ضرب می‌شود. یک‌بار encode و projection انجام دهید، keyها و valueها را ذخیره کنید و در هر گام به آن‌ها بدهید. پروژهٔ capstone بررسی می‌کند که مسیر cacheدار و بدون cache، logitهای یکسانی تولید کنند.

### بلوک اصلاح‌شده

```python
def forward(self, text, image_kv, text_mask):
    text = text + self.self_attn(self.ln1(text), mask=text_mask)
    text = text + self.cross_attn(self.ln2(text), image_kv, mask=None)
    text = text + self.ffn(self.ln3(text))
    return text
```

## Follow-ups

- **Level 2:** چرا با وجود اشکال اول، loss آموزش خوب به نظر می‌رسد؟ Expected: teacher forcing توکن هدف را یک موقعیت جلوتر در ورودی قرار می‌دهد و attention بدون ماسک می‌تواند آن را بخواند؛ بنابراین loss به‌جای پیش‌بینی، پیدا کردن جواب از روی ورودی را اندازه می‌گیرد.
- **Level 2:** cross-attention چه زمانی به ماسک نیاز دارد؟ Expected: وقتی چند تصویر و بخش‌های متن درهم‌آمیخته باشند و هر بخش فقط بتواند تصویرهای پیش از خودش را ببیند؛ برای یک تصویر و یک کپشن نیازی نیست.
- **Level 3:** گیتِ برگرفته از طراحی Flamingo چه چیزی به این بلوک اضافه می‌کند و چرا؟ Expected: یک اسکالرِ یادگرفتنی از طریق تابع تانژانت هیپربولیک روی باقیماندهٔ cross-attention اعمال می‌شود و مقدارش در ابتدا صفر است؛ بنابراین مدل زبانیِ فریز‌شده در زمان مقداردهی اولیه رفتار متنی‌اش را حفظ می‌کند و تصویر را به‌تدریج وارد ترکیب می‌کند.
- **Level 3:** مسیر cache را چطور تست می‌کنید؟ Expected: همان پرامپت را یک‌بار با cache و یک‌بار بدون آن اجرا کنید و assert کنید که logitsها در محدودهٔ خطای ممیز شناور با هم تطابق دارند؛ پروژهٔ پایانی این تست را دارد.

## Wrong answers

- "برای اطمینان، روی هر دو attention از ماسک علّی استفاده کنید." امتیازهای cross-attention از متن به تصویر هستند؛ بنابراین ماسک مربعیِ متن یا خطا می‌دهد یا بخشی از تصویر را پنهان می‌کند. تصویر به ماسک نیاز ندارد.
- "کپشن‌ها اشتباه‌اند چون انکودر تصویر ضعیف است." مدلی که توکن اول را درست پیش‌بینی می‌کند اما از توکن دوم به بعد اشتباه می‌کند، هنگام آموزش به اطلاعات آینده دسترسی داشته؛ علت، ماسک است.
- "محاسبهٔ دوبارهٔ تصویر در هر گام اشکالی ندارد؛ انکودر کوچک است." انکودر در هر فراخوانی سنگین‌ترین بخش است و تصویر هم تغییر نمی‌کند؛ cache است که کپشن‌سازی را سریع می‌کند.

## Taught in

[پروژهٔ پایانیِ ادغام با cross-attention](/learn/capstone-projects/cross-attention-fusion) شکل ماسک‌ها و cache مربوط به key و value را مشخص می‌کند و [درس Flamingo](/learn/multimodal-ai/flamingo-gated-cross-attention) گیت و ماسک درهم‌تنیده را اضافه می‌کند.
