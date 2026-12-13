# Word Embeddings — Word2Vec ตั้งแต่ศูนย์ (Word Embeddings — Word2Vec from Scratch)

> คำคือสิ่งที่มันอยู่ร่วมกับ เทรนเน็ตเวิร์กตื้นๆ บนแนวคิดนี้ แล้วโครงสร้างเรขาคณิตจะปรากฏขึ้นมาเอง

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 5 · 02 (BoW + TF-IDF), Phase 3 · 03 (Backpropagation from Scratch)
**Time:** ~75 minutes

## ปัญหา (The Problem)

TF-IDF รู้ว่า `dog` กับ `puppy` เป็นคนละคำ แต่ไม่รู้ว่ามันมีความหมายใกล้เคียงกันมาก คลาสซิไฟเออร์ที่เทรนบน `dog` จะ generalize ไปยังรีวิวเกี่ยวกับ `puppy` ไม่ได้ คุณอาจปิดช่องโหว่นี้ด้วยการไล่ลิสต์คำพ้องความหมาย แต่วิธีนี้พังกับคำที่พบน้อย ศัพท์เฉพาะโดเมน และทุกภาษาที่คุณไม่ได้คาดการณ์ไว้

คุณต้องการ representation ที่ทำให้ `dog` กับ `puppy` อยู่ใกล้กันใน space ที่ `king - man + woman` อยู่ใกล้ `queen` และที่โมเดลซึ่งเทรนบน `dog` ถ่ายทอดสัญญาณบางส่วนไปยัง `puppy` ได้โดยไม่ต้องลงแรงเพิ่ม

Word2Vec ให้ space แบบนั้นแก่เรา เป็น neural network สองเลเยอร์ ที่เทรนด้วยการรันบนโทเค็นหลายพันล้านตัว เผยแพร่ในปี 2013 สถาปัตยกรรมของมันเรียบง่ายจนน่าอาย แต่ผลลัพธ์เปลี่ยนวงการ NLP ไปตลอดทศวรรษ

## แนวคิด (The Concept)

**Distributional hypothesis** (Firth, 1957): "คุณจะรู้จักคำได้จากสิ่งที่มันอยู่ร่วมด้วย" ถ้าสองคำปรากฏในบริบทที่คล้ายกัน มันก็น่าจะมีความหมายใกล้เคียงกัน

Word2Vec มีสองรูปแบบ ซึ่งทั้งคู่ใช้ประโยชน์จากแนวคิดนี้

- **Skip-gram.** รับคำกลาง ทำนายคำรอบข้าง `cat -> (the, sat, on)` โดยมี window size 2
- **CBOW (continuous bag of words).** รับคำรอบข้าง ทำนายคำกลาง `(the, sat, on) -> cat`

Skip-gram เทรนช้ากว่า แต่จัดการคำที่พบน้อยได้ดีกว่า จึงกลายเป็นค่าเริ่มต้น

เน็ตเวิร์กมีหนึ่ง hidden layer โดยไม่มี nonlinearity อินพุตเป็น one-hot vector เหนือ vocabulary เอาต์พุตเป็น softmax เหนือ vocabulary หลังเทรนเสร็จ คุณทิ้ง output layer ไป น้ำหนักของ hidden layer คือ embedding

```
one-hot(center) ── W ──▶ hidden (d-dim) ── W' ──▶ softmax(vocab)
                          ^
                          this is the embedding
```

เคล็ดลับคือ softmax เหนือ 100k คำมีราคาแพงเกินไป Word2Vec จึงใช้ **negative sampling** เพื่อเปลี่ยนมันให้เป็นงาน binary classification โดยทำนายว่า "คำบริบทนี้ปรากฏใกล้คำกลางนี้หรือไม่ ใช่หรือไม่ใช่" แทนที่จะคำนวณ softmax เหนือ vocabulary ทั้งหมด ให้สุ่ม negative (คำที่ไม่ได้ co-occur) จำนวนหนึ่งต่อคู่การเทรน

```figure
word-vector-arithmetic
```

## สร้างเอง (Build It)

### ขั้นที่ 1: training pairs จาก corpus

```python
def skipgram_pairs(docs, window=2):
    pairs = []
    for doc in docs:
        for i, center in enumerate(doc):
            for j in range(max(0, i - window), min(len(doc), i + window + 1)):
                if i == j:
                    continue
                pairs.append((center, doc[j]))
    return pairs
```

```python
>>> skipgram_pairs([["the", "cat", "sat", "on", "mat"]], window=2)
[('the', 'cat'), ('the', 'sat'),
 ('cat', 'the'), ('cat', 'sat'), ('cat', 'on'),
 ('sat', 'the'), ('sat', 'cat'), ('sat', 'on'), ('sat', 'mat'),
 ...]
```

ทุกคู่ (center, context) ภายใน window คือ training example เชิงบวก

### ขั้นที่ 2: embedding tables

เมทริกซ์สองตัว `W` คือ embedding table ของคำกลาง (ตัวที่คุณเก็บไว้) `W'` คือ table ของคำบริบท (มักถูกทิ้ง บางครั้งถูกเฉลี่ยกับ `W`)

```python
import numpy as np


def init_embeddings(vocab_size, dim, seed=0):
    rng = np.random.default_rng(seed)
    W = rng.normal(0, 0.1, size=(vocab_size, dim))
    W_prime = rng.normal(0, 0.1, size=(vocab_size, dim))
    return W, W_prime
```

ค่าเริ่มต้นเป็นค่าสุ่มขนาดเล็ก vocab size 10k และ dim 100 เป็นขนาดที่สมจริง สำหรับการสอน vocab 50 คำ x dim 16 ก็เพียงพอที่จะเห็นโครงสร้างเรขาคณิต

### ขั้นที่ 3: วัตถุประสงค์ negative sampling

สำหรับแต่ละคู่บวก `(center, context)` ให้สุ่มคำจาก vocabulary จำนวน `k` คำเป็น negative เทรนโมเดลให้ dot product `W[center] · W'[context]` สูงสำหรับคู่บวก และต่ำสำหรับคู่ negative

```python
def sigmoid(x):
    return 1.0 / (1.0 + np.exp(-np.clip(x, -20, 20)))


def train_pair(W, W_prime, center_idx, context_idx, negative_indices, lr):
    v_c = W[center_idx]
    u_pos = W_prime[context_idx]
    u_negs = W_prime[negative_indices]

    pos_score = sigmoid(v_c @ u_pos)
    neg_scores = sigmoid(u_negs @ v_c)

    grad_center = (pos_score - 1) * u_pos
    for i, u in enumerate(u_negs):
        grad_center += neg_scores[i] * u

    W[context_idx] = W[context_idx]
    W_prime[context_idx] -= lr * (pos_score - 1) * v_c
    for i, neg_idx in enumerate(negative_indices):
        W_prime[neg_idx] -= lr * neg_scores[i] * v_c
    W[center_idx] -= lr * grad_center
```

สูตรสำคัญคือ logistic loss บนคู่บวก (ต้องการให้ sigmoid ใกล้ 1) บวกกับ logistic loss บนคู่ negative (ต้องการให้ sigmoid ใกล้ 0) gradient ไหลไปยังทั้งสอง table การหาอนุพันธ์เต็มรูปแบบอยู่ในเปเปอร์ต้นฉบับ ลองไล่ทีละขั้นด้วยดินสอและกระดาษหนึ่งรอบ ถ้าคุณอยากให้มันติดตัว

### ขั้นที่ 4: เทรนบน toy corpus

```python
def train(docs, dim=16, window=2, k_neg=5, epochs=100, lr=0.05, seed=0):
    vocab = build_vocab(docs)
    vocab_size = len(vocab)
    rng = np.random.default_rng(seed)
    W, W_prime = init_embeddings(vocab_size, dim, seed=seed)
    pairs = skipgram_pairs(docs, window=window)

    for epoch in range(epochs):
        rng.shuffle(pairs)
        for center, context in pairs:
            c_idx = vocab[center]
            ctx_idx = vocab[context]
            negs = rng.integers(0, vocab_size, size=k_neg)
            negs = [n for n in negs if n != ctx_idx and n != c_idx]
            train_pair(W, W_prime, c_idx, ctx_idx, negs, lr)
    return vocab, W
```

หลังผ่านหลาย epoch บน corpus ขนาดใหญ่ คำที่ใช้บริบทร่วมกันจะมี center embedding ที่คล้ายกัน บน toy corpus คุณจะเห็นผลนี้จางๆ บนหลายพันล้านโทเค็น คุณจะเห็นมันชัดเจนมาก

### ขั้นที่ 5: เทคนิค analogy

```python
def nearest(vocab, W, target_vec, topk=5, exclude=None):
    exclude = exclude or set()
    inv_vocab = {i: w for w, i in vocab.items()}
    norms = np.linalg.norm(W, axis=1, keepdims=True) + 1e-9
    W_norm = W / norms
    target = target_vec / (np.linalg.norm(target_vec) + 1e-9)
    sims = W_norm @ target
    order = np.argsort(-sims)
    out = []
    for i in order:
        if i in exclude:
            continue
        out.append((inv_vocab[i], float(sims[i])))
        if len(out) == topk:
            break
    return out


def analogy(vocab, W, a, b, c, topk=5):
    v = W[vocab[b]] - W[vocab[a]] + W[vocab[c]]
    return nearest(vocab, W, v, topk=topk, exclude={vocab[a], vocab[b], vocab[c]})
```

บน Google News vectors แบบ 300d ที่เทรนไว้แล้ว:

```python
>>> analogy(vocab, W, "man", "king", "woman")
[('queen', 0.71), ('monarch', 0.62), ('princess', 0.59), ...]
```

`king - man + woman = queen` ไม่ใช่เพราะโมเดลรู้ว่าราชวงศ์คืออะไร แต่เพราะ vector `(king - man)` จับบางอย่างคล้าย "royal" และการบวกมันเข้ากับ `woman` จะได้ผลลัพธ์ใกล้บริเวณของผู้หญิงในราชวงศ์

## ใช้งานจริง (Use It)

การเขียน Word2Vec ตั้งแต่ศูนย์เป็นการเรียนรู้ ส่วน NLP ระดับ production ใช้ `gensim`

```python
from gensim.models import Word2Vec

sentences = [
    ["the", "cat", "sat", "on", "the", "mat"],
    ["the", "dog", "ran", "across", "the", "room"],
]

model = Word2Vec(
    sentences,
    vector_size=100,
    window=5,
    min_count=1,
    sg=1,
    negative=5,
    workers=4,
    epochs=30,
)

print(model.wv["cat"])
print(model.wv.most_similar("cat", topn=3))
```

ในงานจริง คุณแทบไม่เคยเทรน Word2Vec เอง คุณจะดาวน์โหลด vector ที่เทรนไว้แล้ว

- **GloVe** — แนวทาง matrix factorization ของ co-occurrence matrix จาก Stanford มี checkpoint ขนาด 50d, 100d, 200d, 300d ครอบคลุมทั่วไปได้ดี บทที่ 04 ครอบคลุม GloVe โดยเฉพาะ
- **fastText** — ส่วนขยายของ Word2Vec จาก Facebook ที่ embed character n-gram จัดการคำนอก vocabulary ด้วยการประกอบ subword บทที่ 04
- **Pretrained Word2Vec บน Google News** — 300d, vocabulary 3 ล้านคำ เผยแพร่ในปี 2013 ยังคงถูกดาวน์โหลดทุกวัน

### เมื่อไหร่ที่ Word2Vec ยังชนะในปี 2026

- Retrieval เฉพาะโดเมนแบบเบา เทรนบน medical abstract ในหนึ่งชั่วโมงบนแล็ปท็อป ได้ vector เฉพาะทางที่โมเดลทั่วไปไม่มี
- Feature engineering แบบ analogy `gender_vector = mean(man - woman pairs)` ลบมันออกจากคำอื่นเพื่อได้แกนที่เป็นกลางทางเพศ ยังถูกใช้ในงานวิจัย fairness
- Interpretability 100d มีขนาดเล็กพอที่จะพล็อตด้วย PCA หรือ t-SNE และเห็นกลุ่มก้อนก่อตัวขึ้นจริง
- ทุกที่ที่ inference ต้องรันบนอุปกรณ์โดยไม่มี GPU การค้นหา Word2Vec คือการดึง row เดียว

### Word2Vec ล้มเหลวตรงไหน

กำแพง polysemy `bank` มี vector เดียว `river bank` และ `financial bank` ใช้ร่วมกัน `table` (spreadsheet กับ furniture) ก็ใช้ร่วมกันเช่นกัน คลาสซิไฟเออร์ปลายทางไม่สามารถแยกความหมายแต่ละแบบจาก vector ได้

Contextual embedding (ELMo, BERT, ทุก transformer หลังจากนั้น) แก้ปัญหานี้โดยสร้าง vector ที่ต่างกันสำหรับแต่ละการปรากฏของคำ ตามคำที่อยู่รอบข้าง นี่คือการก้าวกระโดดจาก Word2Vec ไปยัง BERT คือจาก static ไปเป็น contextual ⁠Phase 7 ครอบคลุมครึ่งหลังของ transformer

ความล้มเหลวอีกประการคือปัญหา out-of-vocabulary Word2Vec ไม่เคยเห็น `Zoomer-approved` ถ้ามันไม่อยู่ในข้อมูลเทรน ไม่มี fallback fastText แก้ปัญหานี้ด้วย subword composition (บทที่ 04)

## นำไปใช้ (Ship It)

บันทึกเป็น `outputs/skill-embedding-probe.md`:

```markdown
---
name: embedding-probe
description: Inspect a word2vec model. Run analogies, find neighbors, diagnose quality.
version: 1.0.0
phase: 5
lesson: 03
tags: [nlp, embeddings, debugging]
---

You probe trained word embeddings to verify they are working. Given a `gensim.models.KeyedVectors` object and a vocabulary, you run:

1. Three canonical analogy tests. `king : man :: queen : woman`. `paris : france :: tokyo : japan`. `walking : walked :: swimming : ?`. Report the top-1 result and its cosine.
2. Five nearest-neighbor tests on domain-specific words the user supplies. Print top-5 neighbors with cosines.
3. One symmetry check. `similarity(a, b) == similarity(b, a)` to within float precision.
4. One degenerate check. If any embedding has a norm below 0.01 or above 100, the model has a training bug. Flag it.

Refuse to declare a model good on analogy accuracy alone. Analogy benchmarks are gameable and do not transfer to downstream tasks. Recommend intrinsic + downstream evaluation together.
```

## แบบฝึกหัด (Exercises)

1. **ง่าย.** รัน training loop บน corpus เล็กๆ (20 ประโยคเกี่ยวกับแมวและหมา) หลังผ่าน 200 epoch ตรวจสอบว่า `nearest(vocab, W, W[vocab["cat"]])` คืน `dog` ใน top 3 หรือไม่ ถ้าไม่ ให้เพิ่ม epoch หรือ vocabulary
2. **ปานกลาง.** เพิ่ม subsampling ของคำที่พบบ่อย คำที่มีความถี่สูงกว่า `10^-5` จะถูกตัดออกจาก training pairs ด้วยความน่าจะเป็นที่แปรผันตามความถี่ของมัน วัดผลกระทบต่อความคล้ายคลึงของคำที่พบน้อย
3. **ยาก.** เทรนโมเดลบน corpus 20 Newsgroups คำนวณสอง bias axis คือ `he - she` และ `doctor - nurse` ฉายคำอาชีพลงบนทั้งสองแกน รายงานว่าอาชีพใดมี bias gap มากที่สุด นี่คือการ probe ประเภทที่นักวิจัย fairness ใช้

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริง |
|------|-----------------|-----------------------|
| Word embedding | คำในรูปของ vector | representation แบบ dense และมีมิติต่ำ (โดยทั่วไป 100-300) ที่เรียนรู้จากบริบท |
| Skip-gram | เทคนิคของ Word2Vec | ทำนายคำบริบทจากคำกลาง ช้ากว่า CBOW แต่ดีกว่าสำหรับคำที่พบน้อย |
| Negative sampling | ทางลัดในการเทรน | แทนที่ softmax เหนือ vocabulary ทั้งหมดด้วย binary classification กับ `k` คำที่สุ่มมา |
| Static embedding | หนึ่ง vector ต่อหนึ่งคำ | vector เดียวกันไม่ว่าบริบทจะเป็นอย่างไร ล้มเหลวเมื่อเจอ polysemy |
| Contextual embedding | vector ที่ไวต่อบริบท | vector ที่ต่างกันสำหรับแต่ละการปรากฏ ตามคำที่อยู่รอบข้าง สิ่งที่ transformer สร้างขึ้น |
| OOV | Out of vocabulary | คำที่ไม่เคยเห็นตอนเทรน Word2Vec ไม่สามารถสร้าง vector ให้คำเหล่านี้ได้ |

## อ่านเพิ่มเติม (Further Reading)

- [Mikolov et al. (2013). Distributed Representations of Words and Phrases and their Compositionality](https://arxiv.org/abs/1310.4546) — เปเปอร์ negative sampling สั้นและอ่านง่าย
- [Rong, X. (2014). word2vec Parameter Learning Explained](https://arxiv.org/abs/1411.2738) — การหาอนุพันธ์ของ gradient ที่ชัดที่สุด ถ้าคณิตศาสตร์ในเปเปอร์ต้นฉบับดูหนาแน่นเกินไป
- [gensim Word2Vec tutorial](https://radimrehurek.com/gensim/models/word2vec.html) — การตั้งค่าการเทรนระดับ production ที่ใช้งานได้จริง
