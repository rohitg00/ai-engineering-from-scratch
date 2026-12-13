# การสร้างข้อความก่อนยุค Transformer — โมเดลภาษา N-gram (Text Generation Before Transformers — N-gram Language Models)

> ถ้าคำไหนคาดไม่ถึง แปลว่าโมเดลยังไม่ดี Perplexity ทำให้ความคาดไม่ถึงกลายเป็นตัวเลข Smoothing ทำให้ค่านั้นมีขอบเขตจำกัด

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 5 · 01 (Text Processing), Phase 2 · 14 (Naive Bayes)
**Time:** ~45 minutes

## ปัญหา (The Problem)

ก่อนยุค transformer ก่อน RNN ก่อน word embedding โมเดลภาษาทำนายคำถัดไปด้วยการนับว่าคำหนึ่งตามหลังคำก่อนหน้า `n-1` คำบ่อยแค่ไหน ลองนับ "the cat" → "sat" ได้ 47 ครั้ง, "the cat" → "jumped" ได้ 12 ครั้ง, "the cat" → "refrigerator" ได้ 0 ครั้ง แล้วนอร์มัลไลซ์เพื่อให้ได้ probability distribution

นี่คือโมเดลภาษา n-gram มันขับเคลื่อนทุก speech recognizer, ทุก spell checker และทุกระบบ machine translation แบบ phrase-based ตั้งแต่ปี 1980 ถึง 2015 และยังใช้อยู่ทุกวันนี้เมื่อคุณต้องการทำ language modeling บนอุปกรณ์ที่ประหยัดทรัพยากร

ปัญหาที่น่าสนใจคือต้องจัดการกับ n-gram ที่ไม่เคยเห็นอย่างไร โมเดลที่นับจำนวนดิบจะให้ probability เป็นศูนย์กับทุกอย่างที่ไม่เคยเห็น ซึ่งร้ายแรงมาก เพราะประโยคยาวๆ เกือบทุกประโยคมีลำดับคำที่ไม่เคยเห็นอย่างน้อยหนึ่งชุด งานวิจัย smoothing ตลอดห้าสิบปีแก้ปัญหานี้ Kneser-Ney smoothing คือผลลัพธ์ของงานนั้น และวิธีการเชิงประจักษ์ของ deep learning สมัยใหม่ก็สืบทอดมาจากแนวทางนี้

## แนวคิด (The Concept)

![N-gram model: count, smooth, generate](../assets/ngram.svg)

### เกมทำนาย

ก่อนที่กลไกทั้งหมดนี้จะมี มีการทดลองหนึ่งที่นิยามว่าโมเดลภาษาคืออะไร ให้ปิดตัวอักษรถัดไปของประโยคภาษาอังกฤษ แล้วให้คนทายทีละครั้งจนกว่าจะทายถูก จดจำนวนครั้งที่ทายไว้ แล้วทำซ้ำกับตัวอักษรหลายร้อยตัว

จำนวนครั้งที่ทายนี้ไม่ใช่ความรู้รอบตัวไร้สาระ มันคือการเข้ารหัสข้อความใหม่แบบไม่สูญเสียข้อมูล ถ้าส่งลำดับจำนวนครั้งที่ทายให้ผู้ทายคนที่สองซึ่งเหมือนกันทุกอย่าง เขาก็สร้างตัวอักษรทุกตัวกลับมาได้ เพราะในแต่ละตำแหน่งเขารู้อยู่แล้วว่าการทายครั้งไหนมาก่อน ข้อความที่เข้ารหัสใหม่ด้วยสัญลักษณ์น้อยลงได้ แปลว่าแต่ละสัญลักษณ์มีข้อมูลน้อยลง สถิติจำนวนครั้งที่ทายจึงกำหนดเพดานของ entropy ของภาษาอังกฤษ

Shannon ทดลองนี้ในปี 1951 และได้ตัวเลขที่ยังใช้กำกับสาขานี้มาจนถึงทุกวัน ตัวอักษร 27 ตัว (26 ตัวอักษรบวกช่องว่าง) บรรจุข้อมูลได้ `log2(27) ≈ 4.75` bits ต่อตัวอักษร ผู้ทายที่เป็นมนุษย์ซึ่งมีบริบท 100 ตัวอักษรได้ค่าอยู่ระหว่าง 0.6 ถึง 1.3 bits ต่อตัวอักษร ภาษาอังกฤษราวสามในสี่เป็นการเดินหมากที่ถูกบังคับไว้แล้ว โครงสร้างที่โมเดลต้องเรียนรู้ถูกวัดได้ก่อนที่โมเดลใดจะเรียนรู้ได้เสียอีก

โมเดลภาษาทุกตัวหลังจากนั้นเป็นผู้เล่นเกมนี้แบบกลไก และตัวเลขการประเมินทุกตัวในบทเรียนนี้คือคะแนนของเกมนี้

- **Cross-entropy loss** คือจำนวน bits เฉลี่ยที่โมเดลต้องใช้ต่อหนึ่งสัญลักษณ์ การเทรน LM ก็คือการลดคะแนนของมันในเกมทำนายนี้นั่นเอง
- **Perplexity** คือ `2^bits` (หรือ `e^nats`): branching factor ที่โมเดลยังเผชิญอยู่หลังจากการเดาของมัน การเดาแบบสุ่มเท่าๆ กันจากตัวอักษร 27 ตัวได้ perplexity เท่ากับ 27 ส่วนผู้เล่นที่ใช้ 1 bit ต่อตัวอักษรได้ perplexity เท่ากับ 2
- **ความยาวของบริบทคือความจำของผู้เล่น** trigram model เล่นด้วยความจำสองโทเคน ส่วน transformer เล่นเกมเดียวกันด้วย 100K โทเคน กติกาไม่เคยเปลี่ยน ผู้เล่นแค่เก่งขึ้น

มีการเปลี่ยนหน่วยหนึ่งที่ต้องจำไว้ เกมนี้ให้คะแนนเป็น bits ต่อตัวอักษร (`log2`) ส่วนสูตร n-gram ด้านล่างให้คะแนนเป็น nats ต่อโทเคนคำ (natural log) และเนื่องจาก perplexity `e^H` ในหน่วย nats เท่ากับ `2^H` ในหน่วย bits สองมุมมองนี้จึงเป็นการวัดเดียวกันในหน่วยที่ต่างกัน

```figure
prediction-game
```

**N-gram probability:** `P(w_i | w_{i-n+1}, ..., w_{i-1})` กำหนด `n` (โดยทั่วไปคือ 3 สำหรับ trigram, 4 สำหรับ 4-gram) คำนวณจากจำนวนที่นับได้:

```math
P(w \mid \text{context}) = \frac{\mathop{\mathrm{count}}(\text{context}, w)}{\mathop{\mathrm{count}}(\text{context})}
```

**ปัญหา zero-count** n-gram ใดที่ไม่เคยปรากฏในข้อมูลเทรนจะได้ probability เป็นศูนย์ งานวิจัยปี 2007 บน Brown corpus พบว่าแม้แต่โมเดล 4-gram ก็ยังมี 4-gram ของชุดทดสอบ (held-out) ถึง 30% ที่ไม่เคยปรากฏในข้อมูลเทรน ถ้าไม่ทำ smoothing คุณประเมินผลกับข้อความจริงใดๆ ไม่ได้เลย

**วิธี smoothing เรียงตามความซับซ้อน:**

1. **Laplace (add-one)** บวก 1 เข้ากับทุกจำนวน เรียบง่ายแต่แย่กับเหตุการณ์ที่พบน้อย
2. **Good-Turing** จัดสรร probability mass ใหม่จากเหตุการณ์ที่เกิดบ่อยไปยังเหตุการณ์ที่ไม่เคยเห็น โดยอิงจาก frequency-of-frequencies
3. **Interpolation** รวมค่าประมาณของ n-gram, (n-1)-gram และอื่นๆ เข้าด้วยกันด้วยน้ำหนักที่ปรับได้
4. **Backoff** ถ้า n-gram มีจำนวนศูนย์ ให้ถอยไปใช้ (n-1)-gram Katz backoff ทำให้วิธีนี้เป็นทางการด้วยการ normalize
5. **Absolute discounting** ลบค่า discount คงที่ `D` จากทุกจำนวน แล้วกระจายส่วนที่ได้ไปยังเหตุการณ์ที่ไม่เคยเห็น
6. **Kneser-Ney** คือ absolute discounting บวกกับการเลือกอย่างชาญฉลาดสำหรับโมเดลลำดับต่ำ โดยใช้ *continuation probability* (คำหนึ่งปรากฏในกี่ context) แทนความถี่ดิบ

แนวคิดของ Kneser-Ney ลึกซึ้งมาก "San Francisco" เป็น bigram ที่พบบ่อย คำ unigram "Francisco" ส่วนใหญ่ปรากฏหลัง "San" ถ้าใช้ absolute discounting แบบง่ายๆ "Francisco" จะได้ unigram probability สูง (เพราะจำนวนสูง) Kneser-Ney สังเกตว่า "Francisco" ปรากฏใน context เดียวเท่านั้น จึงลด continuation probability ของมันลงตามนั้น ผลคือ bigram ใหม่ที่ลงท้ายด้วย "Francisco" ได้ probability ต่ำที่เหมาะสม

**การประเมินผล: perplexity** คือเลขชี้กำลังของค่าเฉลี่ยของ negative log-likelihood ต่อคำบน test set ที่ไม่ได้ใช้เทรน ค่ายิ่งต่ำยิ่งดี perplexity 100 หมายความว่าโมเดลสับสนพอๆ กับการเลือกแบบสุ่มเท่าๆ กันจาก 100 คำ

```math
\text{perplexity} = \exp\left(-\frac{1}{N} \sum_i \log P(w_i \mid \text{context}_i)\right)
```

```figure
ngram-backoff
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: นับ trigram

```python
from collections import Counter, defaultdict


def train_ngram(corpus_tokens, n=3):
    ngrams = Counter()
    contexts = Counter()
    for sentence in corpus_tokens:
        padded = ["<s>"] * (n - 1) + sentence + ["</s>"]
        for i in range(len(padded) - n + 1):
            ctx = tuple(padded[i:i + n - 1])
            word = padded[i + n - 1]
            ngrams[ctx + (word,)] += 1
            contexts[ctx] += 1
    return ngrams, contexts


def raw_probability(ngrams, contexts, context, word):
    ctx = tuple(context)
    if contexts.get(ctx, 0) == 0:
        return 0.0
    return ngrams.get(ctx + (word,), 0) / contexts[ctx]
```

input คือลิสต์ของประโยคที่ tokenize แล้ว output คือจำนวน n-gram และจำนวน context `<s>` และ `</s>` คือขอบเขตของประโยค

### ขั้นที่ 2: Laplace smoothing

```python
def laplace_probability(ngrams, contexts, vocab_size, context, word):
    ctx = tuple(context)
    numerator = ngrams.get(ctx + (word,), 0) + 1
    denominator = contexts.get(ctx, 0) + vocab_size
    return numerator / denominator
```

บวก 1 เข้ากับทุกจำนวน วิธีนี้ทำให้เรียบขึ้น แต่จัดสรร mass มากเกินไปให้เหตุการณ์ที่ไม่เคยเห็น ซึ่งทำร้ายเหตุการณ์ที่รู้จักแต่พบน้อยด้วย

### ขั้นที่ 3: Kneser-Ney (bigram, interpolated)

```python
def kneser_ney_bigram_model(corpus_tokens, discount=0.75):
    unigrams = Counter()
    bigrams = Counter()
    unigram_contexts = defaultdict(set)

    for sentence in corpus_tokens:
        padded = ["<s>"] + sentence + ["</s>"]
        for i, w in enumerate(padded):
            unigrams[w] += 1
            if i > 0:
                prev = padded[i - 1]
                bigrams[(prev, w)] += 1
                unigram_contexts[w].add(prev)

    total_unique_bigrams = sum(len(ctx_set) for ctx_set in unigram_contexts.values())
    continuation_prob = {
        w: len(ctx_set) / total_unique_bigrams for w, ctx_set in unigram_contexts.items()
    }

    context_totals = Counter()
    for (prev, w), count in bigrams.items():
        context_totals[prev] += count

    unique_follow = defaultdict(set)
    for (prev, w) in bigrams:
        unique_follow[prev].add(w)

    def prob(prev, w):
        count = bigrams.get((prev, w), 0)
        denom = context_totals.get(prev, 0)
        if denom == 0:
            return continuation_prob.get(w, 1e-9)
        first_term = max(count - discount, 0) / denom
        lambda_prev = discount * len(unique_follow[prev]) / denom
        return first_term + lambda_prev * continuation_prob.get(w, 1e-9)

    return prob
```

มีสามส่วนที่ทำงานร่วมกัน `continuation_prob` ตอบคำถามว่า "คำนี้ปรากฏในกี่ context ที่ต่างกัน" (นวัตกรรมของ Kneser-Ney) `lambda_prev` คือ mass ที่ปลดปล่อยออกมาจาก discount ซึ่งใช้ถ่วงน้ำหนักให้ backoff ผลลัพธ์สุดท้ายของ probability คือเทอมหลักที่ถูก discount บวกกับเทอม continuation ที่ถ่วงน้ำหนักแล้ว

### ขั้นที่ 4: สร้างข้อความด้วยการสุ่มตัวอย่าง

```python
import random


def generate(prob_fn, vocab, prefix, max_len=30, seed=0):
    rng = random.Random(seed)
    tokens = list(prefix)
    for _ in range(max_len):
        candidates = [(w, prob_fn(tokens[-1], w)) for w in vocab]
        total = sum(p for _, p in candidates)
        r = rng.random() * total
        acc = 0.0
        for w, p in candidates:
            acc += p
            if r <= acc:
                tokens.append(w)
                break
        if tokens[-1] == "</s>":
            break
    return tokens
```

การสุ่มตัวอย่างตามสัดส่วนของ probability ได้ผลลัพธ์ต่างกันทุกครั้งที่ใช้ seed ต่างกัน สำหรับผลลัพธ์แบบ beam-search ให้เลือก argmax ในแต่ละขั้น (greedy) แล้วเพิ่มตัวปรับความสุ่มเล็กน้อย (temperature)

### ขั้นที่ 5: perplexity

```python
import math


def perplexity(prob_fn, sentences):
    total_log_prob = 0.0
    total_tokens = 0
    for sentence in sentences:
        padded = ["<s>"] + sentence + ["</s>"]
        for i in range(1, len(padded)):
            p = prob_fn(padded[i - 1], padded[i])
            total_log_prob += math.log(max(p, 1e-12))
            total_tokens += 1
    return math.exp(-total_log_prob / total_tokens)
```

ค่ายิ่งต่ำยิ่งดี สำหรับ Brown corpus โมเดล KN แบบ 4-gram ที่ปรับแต่งดีแล้วได้ perplexity ประมาณ 140 ส่วน LM แบบ transformer ได้ 15-30 บน test set เดียวกัน ช่องว่างนี้ประมาณ 10 เท่า และช่องว่างนี้คือเหตุผลที่วงการก้าวต่อไป

## การนำไปใช้ (Use It)

- **การสอน NLP แบบคลาสสิก** เป็นการสัมผัสกับ smoothing, MLE และ perplexity ที่ชัดเจนที่สุดเท่าที่จะหาได้
- **KenLM** ไลบรารี n-gram สำหรับ production ใช้เป็น rescorer ในระบบ speech และ MT ที่ต้องการ latency ต่ำ
- **Autocomplete บนอุปกรณ์** trigram model ในคีย์บอร์ด ยังใช้อยู่จนถึงทุกวันนี้
- **Baseline** คำนวณ perplexity ของโมเดล n-gram ให้เสมอก่อนจะบอกว่าโมเดลภาษาแบบ neural ของคุณดี ถ้า transformer ของคุณไม่ชนะ KN ด้วยระยะห่างที่มาก แปลว่ามีอะไรผิดปกติ

## นำขึ้นใช้งานจริง (Ship It)

บันทึกเป็น `outputs/prompt-lm-baseline.md`:

```markdown
---
name: lm-baseline
description: Build a reproducible n-gram language model baseline before training a neural LM.
phase: 5
lesson: 16
---

Given a corpus and target use (next-word prediction, rescoring, perplexity baseline), output:

1. N-gram order. Trigram for general English, 4-gram if corpus is large, 5-gram for speech rescoring.
2. Smoothing. Modified Kneser-Ney is the default; Laplace only for teaching.
3. Library. `kenlm` for production, `nltk.lm` for teaching, roll your own only to learn.
4. Evaluation. Held-out perplexity with consistent tokenization between train and test sets.

Refuse to report perplexity computed with different tokenization between systems being compared — perplexity numbers are comparable only under identical tokenization. Flag OOV rate in test set; KN handles OOV poorly unless you reserve a special <UNK> token during training.
```

## แบบฝึกหัด (Exercises)

1. **ง่าย** เทรนโมเดล trigram บน Shakespeare corpus ขนาด 1,000 ประโยค สร้างประโยค 20 ประโยค ประโยคเหล่านั้นจะดูสมเหตุสมผลในระดับท้องถิ่นแต่ไม่สอดคล้องกันในภาพรวม นี่คือเดโมมาตรฐาน
2. **ปานกลาง** ทำ perplexity สำหรับโมเดล KN ของคุณบน held-out split ของ Shakespeare แล้วเปรียบเทียบกับ Laplace คุณควรเห็น KN ให้ perplexity ต่ำกว่า 30-50%
3. **ยาก** เขียน trigram spell corrector: เมื่อได้คำที่สะกดผิดพร้อมบริบท ให้สร้างคำแก้ไขและจัดอันดับตาม context probability ภายใต้ LM ประเมินผลบน Birkbeck spelling corpus (สาธารณะ)

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | จริงๆ แล้วหมายความว่า |
|------|-----------------|-----------------------|
| N-gram | ลำดับคำ | ลำดับของ `n` โทเคนที่ต่อเนื่องกัน |
| Smoothing | หลีกเลี่ยงค่าศูนย์ | การจัดสรร probability mass ใหม่ เพื่อให้เหตุการณ์ที่ไม่เคยเห็นได้ probability ที่ไม่เป็นศูนย์ |
| Perplexity | ตัวชี้วัดคุณภาพ LM | `exp(-average log-prob)` บนข้อมูลที่ไม่ได้ใช้เทรน ค่ายิ่งต่ำยิ่งดี |
| Backoff | ถอยไปใช้บริบทที่สั้นกว่า | ถ้าจำนวน trigram เป็นศูนย์ ให้ใช้ bigram Katz backoff ทำให้แนวคิดนี้เป็นทางการ |
| Kneser-Ney | smoothing ที่ดีที่สุดสำหรับ n-gram | Absolute discounting + continuation probability สำหรับโมเดลลำดับต่ำ |
| Continuation probability | เฉพาะของ KN | `P(w)` ถ่วงน้ำหนักด้วยจำนวน context ที่ `w` ปรากฏ ไม่ใช่ด้วยจำนวนดิบ |
| Entropy ของข้อความ | ข้อมูลต่อสัญลักษณ์ | จำนวน bits เฉลี่ยที่ต้องใช้เข้ารหัสสัญลักษณ์ถัดไปเมื่อมีบริบท ค่าประมาณของ Shannon ปี 1951 สำหรับภาษาอังกฤษที่พิมพ์ โดยใช้บริบทสูงสุด 100 ตัวอักษร: 0.6-1.3 bits ต่อตัวอักษร วัดได้ก่อนที่โมเดลใดจะมีอยู่ |

## อ่านเพิ่มเติม (Further Reading)

- [Shannon (1951). Prediction and Entropy of Printed English](https://www.princeton.edu/~wbialek/rome/refs/shannon_51.pdf) — การทดลองเกมทายที่นิยามเป้าหมายที่โมเดลภาษาทุกตัวยังคงปรับให้ดีขึ้นจนถึงทุกวันนี้
- [Jurafsky and Martin — Speech and Language Processing, Chapter 3 (2026 draft)](https://web.stanford.edu/~jurafsky/slp3/3.pdf) — การอธิบาย LM แบบ n-gram และ smoothing ที่เป็นมาตรฐาน
- [Chen and Goodman (1998). An Empirical Study of Smoothing Techniques for Language Modeling](https://dash.harvard.edu/handle/1/25104739) — งานวิจัยที่ยืนยันว่า Kneser-Ney คือ n-gram smoother ที่ดีที่สุด
- [Kneser and Ney (1995). Improved Backing-off for M-gram Language Modeling](https://ieeexplore.ieee.org/document/479394) — เปเปอร์ต้นฉบับของ KN
- [KenLM](https://kheafield.com/code/kenlm/) — ไลบรารี n-gram LM สำหรับ production ที่รวดเร็ว ยังใช้ในปี 2026 สำหรับแอปพลิเคชันที่ไวต่อ latency
