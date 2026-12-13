# Bag of Words, TF-IDF และการแทนค่าข้อความ (Bag of Words, TF-IDF, and Text Representation)

> นับก่อน แล้วค่อยคิดทีหลัง ในปี 2026 TF-IDF ยังชนะ embedding ในงานที่กำหนดไว้ชัดเจน

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 5 · 01 (Text Processing), Phase 2 · 02 (Linear Regression from Scratch)
**Time:** ~75 minutes

## ปัญหา (The Problem)

โมเดลต้องการตัวเลข แต่สิ่งที่คุณมีคือสตริง

ทุก pipeline ของ NLP ต้องตอบคำถามเดียวกัน คือจะแปลงลำดับของ token ที่มีความยาวไม่คงที่ให้เป็นเวกเตอร์ขนาดคงที่ที่ classifier นำไปใช้ได้อย่างไร คำตอบแรกที่วงการนี้ได้มาคือวิธีที่โง่ที่สุดแต่ยังใช้ได้ คือนับคำ แล้วสร้างเวกเตอร์

เวกเตอร์นี้ขับเคลื่อน NLP ในระบบจริงมากกว่าโมเดล embedding ใดๆ ไม่ว่าจะเป็น spam filter, topic classifier, การตรวจจับความผิดปกติใน log, search ranking (ก่อนยุค BM25), sentiment analysis ยุคแรก และ benchmark ทางวิชาการของ NLP ตลอดทศวรรษแรก ในปี 2026 ผู้ปฏิบัติงานยังคงเลือกใช้วิธีนี้เป็นอันดับแรกกับงาน classification ที่เฉพาะเจาะจง มันเร็ว อธิบายได้ และมักให้ผลไม่ต่างจากโมเดล embedding ขนาด 400M พารามิเตอร์ในงานที่การมีอยู่ของคำคือสิ่งที่สำคัญ

บทเรียนนี้เขียน bag of words และ TF-IDF ตั้งแต่ศูนย์ จากนั้นแสดงให้เห็นว่า scikit-learn ทำสิ่งเดียวกันได้ในสามบรรทัด แล้วระบุจุดที่ล้มเหลวซึ่งทำให้คุณต้องหันไปใช้ embedding

## แนวคิด (The Concept)

**Bag of Words (BoW)** ทิ้งลำดับของคำไป สำหรับแต่ละเอกสาร ให้นับว่าคำแต่ละคำใน vocabulary ปรากฏกี่ครั้ง ความยาวของเวกเตอร์เท่ากับขนาดของ vocabulary ตำแหน่ง `i` คือจำนวนครั้งของคำ `i`

**TF-IDF** ปรับน้ำหนักของ BoW ใหม่ คำที่ปรากฏในทุกเอกสารไม่ให้ข้อมูลอะไร จึงลดค่าลง ส่วนคำที่หายากทั่วทั้ง corpus แต่ปรากฏบ่อยในเอกสารเดียว คือสัญญาณที่มีประโยชน์ จึงเพิ่มค่าให้

```math
\begin{aligned}
\text{TF-IDF}(w, d) &= \text{TF}(w, d) \cdot \text{IDF}(w) \\
&= \frac{\mathop{\mathrm{count}}(w \text{ in } d)}{|d|} \cdot \log\frac{N}{\mathop{\mathrm{df}}(w)}
\end{aligned}
```

โดยที่ `TF` คือ term frequency ในเอกสาร `df` คือ document frequency (มีกี่เอกสารที่มีคำนี้) `N` คือจำนวนเอกสารทั้งหมด `log` ทำให้น้ำหนักของคำที่พบได้ทั่วไปมีขอบเขตจำกัด

คุณสมบัติสำคัญคือ ทั้งสองวิธีให้เวกเตอร์แบบ sparse ที่แกนของมันตีความได้ คุณสามารถดูน้ำหนักของ classifier ที่เทรนแล้วและอ่านได้ว่าคำใดดันเอกสารไปยังแต่ละคลาส ซึ่งทำไม่ได้กับ BERT embedding ขนาด 768 มิติ

```figure
bow-tfidf
```

## สร้างเอง (Build It)

### ขั้นที่ 1: สร้าง vocabulary

```python
def build_vocab(docs):
    vocab = {}
    for doc in docs:
        for token in doc:
            if token not in vocab:
                vocab[token] = len(vocab)
    return vocab
```

Input: ลิสต์ของเอกสารที่ผ่านการ tokenize แล้ว (tokenizer ระดับคำแบบใดก็ได้ ส่วน `code/main.py` ในบทเรียนนี้ใช้รูปแบบตัวพิมพ์เล็กที่ลดความซับซ้อนลง) Output: dict `{word: index}` การเรียงลำดับการแทรกที่คงที่หมายความว่า index ของคำที่ 0 คือคำแรกที่พบในเอกสารแรก แนวปฏิบัติแตกต่างกันไป scikit-learn จะเรียงตามตัวอักษร

### ขั้นที่ 2: bag of words

```python
def bag_of_words(docs, vocab):
    matrix = [[0] * len(vocab) for _ in docs]
    for i, doc in enumerate(docs):
        for token in doc:
            if token in vocab:
                matrix[i][vocab[token]] += 1
    return matrix
```

```python
>>> docs = [["cat", "sat", "on", "mat"], ["cat", "cat", "ran"]]
>>> vocab = build_vocab(docs)
>>> bag_of_words(docs, vocab)
[[1, 1, 1, 1, 0], [2, 0, 0, 0, 1]]
```

แถวคือเอกสาร คอลัมน์คือ index ของ vocabulary ค่าในช่อง `[i][j]` คือ "คำ `j` ปรากฏในเอกสาร `i` กี่ครั้ง" เอกสาร 1 มี `cat` เท่ากับ 2 เพราะคำนั้นปรากฏ 2 ครั้งจริง เอกสาร 0 มี `ran` เท่ากับ 0 เพราะคำนั้นไม่ปรากฏ

### ขั้นที่ 3: term frequency และ document frequency

```python
import math


def term_frequency(doc_bow, doc_length):
    return [c / doc_length if doc_length else 0 for c in doc_bow]


def document_frequency(bow_matrix):
    df = [0] * len(bow_matrix[0])
    for row in bow_matrix:
        for j, count in enumerate(row):
            if count > 0:
                df[j] += 1
    return df


def inverse_document_frequency(df, n_docs):
    return [math.log((n_docs + 1) / (d + 1)) + 1 for d in df]
```

มีเทคนิค smoothing สองอย่างที่ควรเอ่ยถึง `(n+1)/(d+1)` ช่วยกันไม่ให้เกิด `log(x/0)` ส่วน `+1` ที่ต่อท้ายทำให้คำที่อยู่ในทุกเอกสารยังมี IDF เท่ากับ 1 (ไม่ใช่ 0) ซึ่งตรงกับค่าเริ่มต้นของ scikit-learn การ implement อื่นใช้ `log(N/df)` แบบดิบ ทั้งสองแบบใช้ได้ แต่เวอร์ชันที่ทำ smoothing จะเป็นมิตรกับการใช้งานมากกว่า

### ขั้นที่ 4: TF-IDF

```python
def tfidf(bow_matrix):
    n_docs = len(bow_matrix)
    df = document_frequency(bow_matrix)
    idf = inverse_document_frequency(df, n_docs)
    out = []
    for row in bow_matrix:
        length = sum(row)
        tf = term_frequency(row, length)
        out.append([tf_j * idf_j for tf_j, idf_j in zip(tf, idf)])
    return out
```

```python
>>> docs = [
...     ["the", "cat", "sat"],
...     ["the", "dog", "sat"],
...     ["the", "cat", "ran"],
... ]
>>> vocab = build_vocab(docs)
>>> bow = bag_of_words(docs, vocab)
>>> tfidf(bow)
```

มีสามเอกสาร และ vocab ห้าคำ (`the`, `cat`, `sat`, `dog`, `ran`) `the` ปรากฏในทั้งสามเอกสาร IDF ของมันจึงต่ำ `dog` ปรากฏในเอกสารเดียว IDF ของมันจึงสูง เมื่อใช้ vocabulary จริงที่มีหลายพันคำ เวกเตอร์เหล่านี้จะเป็น sparse (ส่วนใหญ่เป็นศูนย์) แม้ในตัวอย่างจำลองนี้ คำที่แยกแยะได้ก็เด่นชัดขึ้นมา

### ขั้นที่ 5: ทำ L2-normalize ให้แถว

```python
def l2_normalize(matrix):
    out = []
    for row in matrix:
        norm = math.sqrt(sum(x * x for x in row))
        out.append([x / norm if norm else 0 for x in row])
    return out
```

หากไม่ทำ normalization เอกสารที่ยาวกว่าจะได้เวกเตอร์ที่ใหญ่กว่า และครอบงำคะแนนความคล้ายคลึง การทำ L2 normalization จะทำให้ทุกเอกสารอยู่บน unit hypersphere ตอนนี้ cosine similarity ระหว่างแถวก็เป็นเพียง dot product

## การใช้งาน (Use It)

scikit-learn มีเวอร์ชันใช้งานจริงให้อยู่แล้ว

```python
from sklearn.feature_extraction.text import CountVectorizer, TfidfVectorizer

docs = ["the cat sat on the mat", "the dog sat on the mat", "the cat ran"]

bow_vectorizer = CountVectorizer()
bow = bow_vectorizer.fit_transform(docs)
print(bow_vectorizer.get_feature_names_out())
print(bow.toarray())

tfidf_vectorizer = TfidfVectorizer()
tfidf = tfidf_vectorizer.fit_transform(docs)
print(tfidf.toarray().round(3))
```

`CountVectorizer` ทำการ tokenize, สร้าง vocabulary และ BoW ในการเรียกครั้งเดียว `TfidfVectorizer` เพิ่มการถ่วงน้ำหนัก IDF และ L2 normalization ทั้งสองคืนค่าเป็น sparse matrix สำหรับ 100k เอกสาร เวอร์ชัน dense จะไม่พอดีกับหน่วยความจำ ให้คงเป็น sparse ไว้จนกว่า classifier จะต้องการ dense

ตัวปรับค่าที่เปลี่ยนผลลัพธ์ทั้งหมด:

| อาร์กิวเมนต์ | ผลที่เกิดขึ้น |
|-----|--------|
| `ngram_range=(1, 2)` | รวม bigram ปกติแล้วช่วยเพิ่มประสิทธิภาพของ classification |
| `min_df=2` | ตัดคำที่ปรากฏน้อยกว่า 2 เอกสารทิ้ง ช่วยลดขนาด vocabulary ในข้อมูลที่มี noise |
| `max_df=0.95` | ตัดคำที่ปรากฏในมากกว่า 95% ของเอกสารทิ้ง ใช้แทนการลบ stopword ได้โดยไม่ต้องใช้ลิสต์ที่ fix ไว้ |
| `stop_words="english"` | ลิสต์ stopword ที่มีมาในตัวของ scikit-learn ขึ้นอยู่กับงาน sentiment analysis *ไม่ควร* ตัดคำปฏิเสธออก |
| `sublinear_tf=True` | ใช้ `1 + log(tf)` แทน `tf` แบบดิบ ช่วยได้เมื่อคำหนึ่งซ้ำหลายครั้งในเอกสารเดียว |

### เมื่อไหร่ที่ TF-IDF ยังชนะ (ณ ปี 2026)

- การตรวจจับ spam, การติดป้ายหัวข้อ, การแจ้งเตือนความผิดปกติใน log การมีอยู่ของคำคือสิ่งที่สำคัญ ส่วนความละเอียดเชิงความหมายไม่สำคัญเท่า
- สภาวะที่ข้อมูลน้อย (หลักร้อยตัวอย่างที่มี label) TF-IDF บวก logistic regression ไม่มีต้นทุนการ pretrain
- ทุกที่ที่ latency สำคัญ TF-IDF บวกโมเดลเชิงเส้นตอบกลับในระดับ microsecond การ embed เอกสารผ่าน transformer ใช้เวลา 10-100 ms
- ระบบที่ต้องอธิบายการทำนายของตัวเองได้ ให้ตรวจสอบ coefficient ของ classifier คำที่มีค่าบวกสูงสุดคือเหตุผล

### เมื่อไหร่ที่ TF-IDF ล้มเหลว

ความล้มเหลวด้านการไม่เข้าใจความหมาย ลองพิจารณาสองเอกสารนี้:

- หนังเรื่องนี้ไม่ดีเลยสักนิด
- หนังเรื่องนี้ยอดเยี่ยมมาก

อันแรกเป็นรีวิวเชิงลบ อันที่สองเป็นเชิงบวก ค่า overlap ของ TF-IDF ระหว่างทั้งสองคือ `{the, movie, was}` พอดี classifier แบบ bag-of-words ต้องจดจำให้ได้ว่าคำ `not` ที่อยู่ใกล้ `good` จะกลับ label มันเรียนรู้เรื่องนี้ได้ถ้ามีข้อมูลมากพอ แต่จะไม่มีวันทำได้สง่างามเท่าโมเดลที่เข้าใจไวยากรณ์

ความล้มเหลวอีกอย่างคือคำที่ไม่อยู่ใน vocabulary ตอน inference โมเดล BoW ที่เทรนด้วยรีวิวจาก IMDb ไม่รู้เลยว่าจะจัดการกับ `Zoomer-approved` อย่างไร ถ้า token นั้นไม่เคยปรากฏในตอนเทรน Subword embedding (บทที่ 04) จัดการเรื่องนี้ได้ TF-IDF ทำไม่ได้

### แบบผสม: embedding ที่ถ่วงน้ำหนักด้วย TF-IDF

ค่าเริ่มต้นเชิงปฏิบัติของปี 2026 สำหรับ classification ที่มีข้อมูลระดับปานกลาง คือการใช้น้ำหนัก TF-IDF เป็น attention เหนือ word embedding

```python
def tfidf_weighted_embedding(doc, tfidf_scores, embedding_table, dim):
    vec = [0.0] * dim
    total_weight = 0.0
    for token in doc:
        if token not in embedding_table or token not in tfidf_scores:
            continue
        weight = tfidf_scores[token]
        emb = embedding_table[token]
        for i in range(dim):
            vec[i] += weight * emb[i]
        total_weight += weight
    if total_weight == 0:
        return vec
    return [v / total_weight for v in vec]
```

คุณได้ความสามารถเชิงความหมายจาก embedding และการเน้นคำหายากจาก TF-IDF classifier เทรนบน pooled vector วิธีนี้ให้ผลดีกว่าการใช้วิธีใดวิธีหนึ่งเพียงลำพังสำหรับการ classify sentiment, topic และ intent เมื่อมีตัวอย่างที่มี label ต่ำกว่าราว 50k ตัวอย่าง

## นำขึ้นใช้งานจริง (Ship It)

บันทึกเป็น `outputs/prompt-vectorization-picker.md`:

```markdown
---
name: vectorization-picker
description: Given a text-classification task, recommend BoW, TF-IDF, embeddings, or a hybrid.
phase: 5
lesson: 02
---

You recommend a text-vectorization strategy. Given a task description, output:

1. Representation (BoW, TF-IDF, transformer embeddings, or a hybrid). Explain why in one sentence.
2. Specific vectorizer configuration. Name the library. Quote the arguments (`ngram_range`, `min_df`, `max_df`, `sublinear_tf`, `stop_words`).
3. One failure mode to test before shipping.

Refuse to recommend embeddings when the user has under 500 labeled examples unless they show evidence of semantic failure in a TF-IDF baseline. Refuse to remove stopwords for sentiment analysis (negations carry signal). Flag class imbalance as needing more than a vectorizer change.

Example input: "Classifying 30k customer support tickets into 12 categories. Most tickets are 2-3 sentences. English only. Need explainability for audit logs."

Example output:

- Representation: TF-IDF. 30k examples is not small; explainability requirement rules out dense embeddings.
- Config: `TfidfVectorizer(ngram_range=(1, 2), min_df=3, max_df=0.95, sublinear_tf=True, stop_words=None)`. Keep stopwords because category keywords sometimes are stopwords ("not working" vs "working").
- Failure to test: verify `min_df=3` does not drop rare category keywords. Run `get_feature_names_out` filtered by class and eyeball.
```

## แบบฝึกหัด (Exercises)

1. **ง่าย.** เขียน `cosine_similarity(doc_vec_a, doc_vec_b)` บนผลลัพธ์ TF-IDF ที่ผ่าน L2-normalization แล้ว ตรวจสอบว่าเอกสารที่เหมือนกันได้คะแนน 1.0 และเอกสารที่ vocabulary ไม่ทับซ้อนกันได้คะแนน 0.0
2. **ปานกลาง.** เพิ่มการรองรับ `n-gram` ให้กับ `bag_of_words` พารามิเตอร์ `n` ให้ผลเป็นการนับของ `n`-gram ทดสอบว่า `n=2` บน `["the", "cat", "sat"]` ให้ผลเป็นการนับ bigram ของ `["the cat", "cat sat"]`
3. **ยาก.** เขียนโมเดลแบบผสม TF-IDF-weighted-embedding ที่อธิบายข้างต้น โดยใช้เวกเตอร์ GloVe 100d (ดาวน์โหลดครั้งเดียวแล้ว cache ไว้) เปรียบเทียบความแม่นยำของ classification กับ TF-IDF ธรรมดา และ mean-pooled embedding ธรรมดา บน dataset 20 Newsgroups รายงานว่าวิธีใดชนะในกรณีใด

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูดกัน | ความหมายที่แท้จริง |
|------|-----------------|-----------------------|
| BoW | เวกเตอร์ความถี่คำ | จำนวนของคำใน vocabulary ในเอกสารหนึ่ง ทิ้งลำดับไป |
| TF | ความถี่ของคำ | จำนวนครั้งของคำในเอกสาร อาจ normalize ด้วยความยาวของเอกสารก็ได้ |
| DF | ความถี่ของเอกสาร | จำนวนเอกสารที่มีคำนั้นอย่างน้อยหนึ่งครั้ง |
| IDF | ความถี่ผกผันของเอกสาร | `log(N / df)` ที่ทำ smoothing แล้ว ลดน้ำหนักของคำที่ปรากฏทุกที่ |
| Sparse vector | ส่วนใหญ่เป็นศูนย์ | โดยทั่วไป vocabulary มี 10k-100k คำ ส่วนใหญ่ไม่ปรากฏในเอกสารใดเอกสารหนึ่ง |
| Cosine similarity | มุมระหว่างเวกเตอร์ | dot product ของเวกเตอร์ที่ผ่าน L2-normalization 1 คือเหมือนกันทุกประการ 0 คือตั้งฉากกัน |

## อ่านเพิ่มเติม (Further Reading)

- [scikit-learn — การดึง feature จากข้อความ](https://scikit-learn.org/stable/modules/feature_extraction.html#text-feature-extraction) — เอกสารอ้างอิง API ฉบับมาตรฐาน พร้อมบันทึกเกี่ยวกับตัวปรับค่าทุกตัว
- [Salton, G., & Buckley, C. (1988). แนวทางการถ่วงน้ำหนักคำในการค้นคืนข้อความอัตโนมัติ](https://www.sciencedirect.com/science/article/pii/0306457388900210) — งานวิจัยที่ทำให้ TF-IDF เป็นค่าเริ่มต้นตลอดทศวรรษ
- ["ทำไม TF-IDF ยังชนะ Embedding" — Ashfaque Thonikkadavan (Medium)](https://medium.com/@cmtwskb/why-tf-idf-still-beats-embeddings-ad85c123e1b2) — มุมมองปี 2026 ว่าวิธีเก่าชนะเมื่อใดและเพราะเหตุใด
