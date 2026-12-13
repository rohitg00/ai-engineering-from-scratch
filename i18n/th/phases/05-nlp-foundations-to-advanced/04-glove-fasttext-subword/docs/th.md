# GloVe, FastText และ Subword Embeddings (GloVe, FastText, and Subword Embeddings)

> Word2Vec เทรน embedding หนึ่งตัวต่อหนึ่งคำ GloVe แยกตัวประกอบ co-occurrence matrix FastText embed ส่วนย่อยของคำ BPE เชื่อมไปสู่ transformer

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 5 · 03 (Word2Vec from Scratch)
**Time:** ~45 minutes

## ปัญหา (The Problem)

Word2Vec ทิ้งคำถามเปิดไว้สองข้อ

ข้อแรก มีงานวิจัยอีกสายหนึ่งที่แยกตัวประกอบ co-occurrence matrix โดยตรง (LSA, HAL) แทนที่จะทำ online skip-gram update วิธีแบบวนซ้ำของ Word2Vec ดีกว่าโดยพื้นฐาน หรือความต่างนั้นเป็นผลจากวิธีที่สองวิธีจัดการกับจำนวนนับ **GloVe** ตอบคำถามนี้: การแยกตัวประกอบเมทริกซ์ด้วย loss ที่เลือกมาอย่างดีให้ผลเท่าหรือดีกว่า Word2Vec และใช้ต้นทุนในการเทรนน้อยกว่า

ข้อที่สอง ทั้งสองวิธีไม่มีวิธีจัดการกับคำที่ไม่เคยเห็นมาก่อน `Zoomer-approved`, `dogecoin` ชื่อเฉพาะใดก็ตามที่เพิ่งถูกคิดขึ้นเมื่อสัปดาห์ก่อน และรูปที่ผันแล้วของรากศัพท์ที่หายาก **FastText** แก้ปัญหานี้โดย embed character n-gram: คำหนึ่งคือผลรวมของส่วนประกอบของมัน รวมถึง morpheme ด้วย ดังนั้นแม้คำที่อยู่นอก vocabulary ก็ยังได้ vector ที่สมเหตุสมผล

ข้อที่สาม เมื่อ transformer มาถึง คำถามก็เปลี่ยนไปอีกครั้ง vocabulary ระดับคำมักหยุดอยู่ที่ราวหนึ่งล้านรายการ ขณะที่ภาษาจริงเปิดกว้างกว่านั้น **Byte-pair encoding (BPE)** และวิธีที่เกี่ยวข้องแก้ปัญหานี้ด้วยการเรียนรู้ vocabulary ของหน่วย subword ที่พบบ่อยซึ่งครอบคลุมทุกอย่าง Tokenizer สมัยใหม่ทุกตัวของ LLM สมัยใหม่ทุกตัวคือ subword tokenizer

บทเรียนนี้จะพาดูทั้งสามวิธี แล้วอธิบายว่าควรเลือกใช้วิธีไหนเมื่อไร

## แนวคิด (The Concept)

**GloVe (Global Vectors)** สร้าง word-word co-occurrence matrix `X` โดยที่ `X[i][j]` คือความถี่ที่คำ `j` ปรากฏในบริบทของคำ `i` เทรน vector ให้ได้ `v_i · v_j + b_i + b_j ≈ log(X[i][j])` ถ่วงน้ำหนัก loss เพื่อไม่ให้คู่ที่พบบ่อยครอบงำ เสร็จ

**FastText** คำหนึ่งคือผลรวมของ character n-gram ของมันบวกตัวคำเอง `where` กลายเป็น `<wh, whe, her, ere, re>, <where>` vector ของคำคือผลรวมของ vector ส่วนประกอบเหล่านั้น เทรนเหมือน Word2Vec ประโยชน์คือคำที่ไม่เคยเห็น (`whereupon`) ประกอบขึ้นจาก n-gram ที่รู้จักได้

**BPE (Byte-Pair Encoding)** เริ่มจาก vocabulary ของ byte แต่ละตัว (หรือ character) นับทุกคู่ที่อยู่ติดกันในคอร์ปัส รวมคู่ที่พบบ่อยที่สุดเป็น token ใหม่ ทำซ้ำ `k` รอบ ผลลัพธ์คือ vocabulary ของสัญลักษณ์พื้นฐานบวกกับ `k` การรวม (`k + 256` token เมื่อเริ่มจาก byte) โดยลำดับที่พบบ่อย (`ing`, `tion`, `the`) เป็น token เดียว และคำที่หายากจะถูกแบ่งเป็นชิ้นที่คุ้นเคย ทุกประโยคถูก tokenize ได้เสมอ

```figure
n5-subword-merge
```

## สร้างเอง (Build It)

### GloVe: แยกตัวประกอบ co-occurrence matrix

```python
import numpy as np
from collections import Counter


def build_cooccurrence(docs, window=5):
    pair_counts = Counter()
    vocab = {}
    for doc in docs:
        for token in doc:
            if token not in vocab:
                vocab[token] = len(vocab)
    for doc in docs:
        indexed = [vocab[t] for t in doc]
        for i, center in enumerate(indexed):
            for j in range(max(0, i - window), min(len(indexed), i + window + 1)):
                if i != j:
                    distance = abs(i - j)
                    pair_counts[(center, indexed[j])] += 1.0 / distance
    return vocab, pair_counts


def glove_train(vocab, pair_counts, dim=16, epochs=100, lr=0.05, x_max=100, alpha=0.75, seed=0):
    n = len(vocab)
    rng = np.random.default_rng(seed)
    W = rng.normal(0, 0.1, size=(n, dim))
    W_tilde = rng.normal(0, 0.1, size=(n, dim))
    b = np.zeros(n)
    b_tilde = np.zeros(n)

    for epoch in range(epochs):
        for (i, j), x_ij in pair_counts.items():
            weight = (x_ij / x_max) ** alpha if x_ij < x_max else 1.0
            diff = W[i] @ W_tilde[j] + b[i] + b_tilde[j] - np.log(x_ij)
            coef = weight * diff

            grad_W_i = coef * W_tilde[j]
            grad_W_tilde_j = coef * W[i]
            W[i] -= lr * grad_W_i
            W_tilde[j] -= lr * grad_W_tilde_j
            b[i] -= lr * coef
            b_tilde[j] -= lr * coef

    return W + W_tilde
```

มีสองส่วนที่ควรเอ่ยถึง ฟังก์ชันถ่วงน้ำหนัก `f(x) = (x/x_max)^alpha` ลดน้ำหนักคู่ที่พบบ่อยมาก (เช่น `(the, and)`) เพื่อไม่ให้มันครอบงำ loss embedding สุดท้ายคือผลรวมของตาราง `W` (center) และ `W_tilde` (context) การบวกทั้งสองเข้าด้วยกันเป็นเทคนิคที่มีการเผยแพร่และมักให้ผลดีกว่าการใช้เพียงตารางเดียว

### FastText: embedding ที่รับรู้ subword

```python
def char_ngrams(word, n_min=3, n_max=6):
    wrapped = f"<{word}>"
    grams = {wrapped}
    for n in range(n_min, n_max + 1):
        for i in range(len(wrapped) - n + 1):
            grams.add(wrapped[i:i + n])
    return grams
```

```python
>>> char_ngrams("where")
{'<where>', '<wh', 'whe', 'her', 'ere', 're>', '<whe', 'wher', 'here', 'ere>', '<wher', 'where', 'here>'}
```

แต่ละคำถูกแทนด้วยเซ็ต n-gram ของมัน (โดยทั่วไป 3 ถึง 6 character) embedding ของคำคือผลรวมของ embedding n-gram ของมัน สำหรับการเทรนแบบ skip-gram ให้ใส่สิ่งนี้แทนที่ตรงที่ Word2Vec ใช้ vector เดี่ยว

```python
def fasttext_vector(word, ngram_table):
    grams = char_ngrams(word)
    vecs = [ngram_table[g] for g in grams if g in ngram_table]
    if not vecs:
        return None
    return np.sum(vecs, axis=0)
```

สำหรับคำที่ไม่เคยเห็น คุณยังได้ vector อยู่ ตราบใดที่ n-gram บางตัวของมันเป็นที่รู้จัก `whereupon` ใช้ `<wh`, `her`, `ere` และ `<where` ร่วมกับ `where` ดังนั้นทั้งสองคำจึงไปอยู่ใกล้กัน

### BPE: vocabulary subword ที่เรียนรู้มา

```python
def learn_bpe(corpus, k_merges):
    vocab = Counter()
    for word, freq in corpus.items():
        tokens = tuple(word) + ("</w>",)
        vocab[tokens] = freq

    merges = []
    for _ in range(k_merges):
        pair_freq = Counter()
        for tokens, freq in vocab.items():
            for a, b in zip(tokens, tokens[1:]):
                pair_freq[(a, b)] += freq
        if not pair_freq:
            break
        best = pair_freq.most_common(1)[0][0]
        merges.append(best)

        new_vocab = Counter()
        for tokens, freq in vocab.items():
            new_tokens = []
            i = 0
            while i < len(tokens):
                if i + 1 < len(tokens) and (tokens[i], tokens[i + 1]) == best:
                    new_tokens.append(tokens[i] + tokens[i + 1])
                    i += 2
                else:
                    new_tokens.append(tokens[i])
                    i += 1
            new_vocab[tuple(new_tokens)] = freq
        vocab = new_vocab
    return merges


def apply_bpe(word, merges):
    tokens = list(word) + ["</w>"]
    for a, b in merges:
        new_tokens = []
        i = 0
        while i < len(tokens):
            if i + 1 < len(tokens) and tokens[i] == a and tokens[i + 1] == b:
                new_tokens.append(a + b)
                i += 2
            else:
                new_tokens.append(tokens[i])
                i += 1
        tokens = new_tokens
    return tokens
```

```python
>>> corpus = Counter({"low": 5, "lower": 2, "newest": 6, "widest": 3})
>>> merges = learn_bpe(corpus, k_merges=10)
>>> apply_bpe("lowest", merges)
['low', 'est</w>']
```

การวนรอบแรกรวมคู่ที่อยู่ติดกันซึ่งพบบ่อยที่สุด หลังทำซ้ำพอสมควร substring ที่พบบ่อย (`low`, `est`, `tion`) จะกลายเป็น token เดียว และคำที่หายากจะถูกแบ่งอย่างสะอาด

tokenizer ของ GPT / BERT / T5 ตัวจริงเรียนรู้การรวม 30k-100k ครั้ง ผลคือ ข้อความใดก็ตามถูก tokenize เป็นลำดับ ID ที่รู้จักและมีความยาวจำกัด ไม่มี OOV เลย

## ใช้งาน (Use It)

ในทางปฏิบัติ คุณแทบไม่ต้องเทรนวิธีเหล่านี้เอง คุณโหลด checkpoint ที่ผ่านการเทรนไว้แล้ว

```python
import fasttext.util
fasttext.util.download_model("en", if_exists="ignore")
ft = fasttext.load_model("cc.en.300.bin")
print(ft.get_word_vector("whereupon").shape)
print(ft.get_word_vector("zoomerapproved").shape)
```

สำหรับการ tokenize แบบ subword สไตล์ BPE ในยุค transformer:

```python
from transformers import AutoTokenizer

tok = AutoTokenizer.from_pretrained("gpt2")
print(tok.tokenize("unbelievably tokenized"))
```

```
['un', 'bel', 'iev', 'ably', 'Ġtoken', 'ized']
```

prefix `Ġ` ใช้ทำเครื่องหมายขอบเขตคำ (เป็นธรรมเนียมของ GPT-2) tokenizer สมัยใหม่ทุกตัวเป็นตัวแปรของ BPE, WordPiece (BERT) หรือ SentencePiece (T5, LLaMA)

### เลือกใช้เมื่อไร

| สถานการณ์ | เลือก |
|-----------|------|
| word vector สำเร็จรูปแบบทั่วไป ไม่ต้องรองรับ OOV | GloVe 300d |
| word vector สำเร็จรูปแบบทั่วไป ต้องรับมือคำผิด / คำใหม่ / ภาษาที่มีการผันคำมาก | FastText |
| สิ่งใดก็ตามที่จะเข้า transformer (ทั้งการเทรนและ inference) | tokenizer ที่โมเดลมาพร้อมกับตัวมันเอง ห้ามสลับ |
| เทรน language model ของคุณเองตั้งแต่ศูนย์ | เทรน tokenizer แบบ BPE หรือ SentencePiece บนคอร์ปัสของคุณก่อน |
| text classification ระดับ production ด้วยโมเดลเชิงเส้น | ยังคงใช้ TF-IDF ดู Lesson 02 |

## ส่งมอบ (Ship It)

บันทึกเป็น `outputs/skill-embeddings-picker.md`:

```markdown
---
name: tokenizer-picker
description: Pick a tokenization approach for a new language model or text pipeline.
version: 1.0.0
phase: 5
lesson: 04
tags: [nlp, tokenization, embeddings]
---

Given a task and dataset description, you output:

1. Tokenization strategy (word-level, BPE, WordPiece, SentencePiece, byte-level). One-sentence reason.
2. Vocabulary size target (e.g., 32k for an English-only LM, 64k-100k for multilingual).
3. Library call with the exact training command. Name the library. Quote the arguments.
4. One reproducibility pitfall. Tokenizer-model mismatch is the single most common silent production bug; call out which pair must be used together.

Refuse to recommend training a custom tokenizer when the user is fine-tuning a pretrained LLM. Refuse to recommend word-level tokenization for any model targeting production inference. Flag non-English / multi-script corpora as needing SentencePiece with byte fallback.
```

## แบบฝึกหัด (Exercises)

1. **ง่าย** รัน `char_ngrams("playing")` และ `char_ngrams("played")` คำนวณ Jaccard overlap ของเซ็ต n-gram ทั้งสอง คุณควรเห็นชิ้นส่วนที่ใช้ร่วมกันจำนวนมาก (`pla`, `lay`, `play`) ซึ่งเป็นเหตุผลที่ FastText ถ่ายโอนได้ดีข้ามรูปแบบทางสัณฐานวิทยา
2. **ปานกลาง** ขยาย `learn_bpe` ให้ติดตามการเติบโตของ vocabulary พล็อต tokens-per-corpus-character เทียบกับจำนวนการรวม คุณควรเห็นการบีบอัดอย่างรวดเร็วในตอนแรก แล้วค่อย ๆ คงที่ที่ประมาณ ~2-3 character ต่อ token
3. **ยาก** เทรน BPE ที่มี 1k การรวมบนผลงานสมบูรณ์ของเชกสเปียร์ เปรียบเทียบการ tokenize ของคำทั่วไปกับชื่อเฉพาะที่หายาก วัดจำนวน token เฉลี่ยต่อคำก่อนและหลังการรวม เขียนสรุปว่าอะไรที่ทำให้คุณประหลาดใจ

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริง |
|---------|-------------|-------------|
| Co-occurrence matrix | ตารางความถี่คำคู่ | `X[i][j]` = ความถี่ที่คำ `j` ปรากฏในหน้าต่างรอบคำ `i` |
| Subword | ชิ้นส่วนของคำ | character n-gram (FastText) หรือ token ที่เรียนรู้มา (BPE/WordPiece/SentencePiece) |
| BPE | Byte-pair encoding | การรวมคู่ที่อยู่ติดกันและพบบ่อยที่สุดซ้ำ ๆ จนกว่า vocabulary จะถึงขนาดเป้าหมาย |
| OOV | Out of vocabulary | คำที่โมเดลไม่เคยเห็น Word2Vec/GloVe ล้มเหลว FastText และ BPE จัดการได้ |
| Byte-level BPE | BPE บน byte ดิบ | โครงสร้างของ GPT-2 vocabulary เริ่มจาก 256 byte จึงไม่มีคำใดเป็น OOV เลย |

## การอ่านเพิ่มเติม (Further Reading)

- [Pennington, Socher, Manning (2014). GloVe: Global Vectors for Word Representation](https://nlp.stanford.edu/pubs/glove.pdf) — paper ของ GloVe ยาวเจ็ดหน้า ยังคงเป็นการอนุมาน loss ที่ดีที่สุด
- [Bojanowski et al. (2017). Enriching Word Vectors with Subword Information](https://arxiv.org/abs/1607.04606) — FastText
- [Sennrich, Haddow, Birch (2016). Neural Machine Translation of Rare Words with Subword Units](https://arxiv.org/abs/1508.07909) — paper ที่นำ BPE เข้าสู่ NLP สมัยใหม่
- [Hugging Face tokenizer summary](https://huggingface.co/docs/transformers/tokenizer_summary) — BPE, WordPiece และ SentencePiece แตกต่างกันอย่างไรในทางปฏิบัติ
