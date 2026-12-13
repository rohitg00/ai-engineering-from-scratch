# Topic Modeling — LDA และ BERTopic (Topic Modeling — LDA and BERTopic)

> LDA: เอกสารคือการผสมของหัวข้อ และหัวข้อคือการแจกแจงความน่าจะเป็นของคำ BERTopic: เอกสารจะรวมกลุ่มกันใน embedding space และแต่ละกลุ่มคือหัวข้อ เป้าหมายเดียวกัน แต่วิธีแยกส่วนต่างกัน

**Type:** Learn
**Languages:** Python, TypeScript
**Prerequisites:** Phase 5 · 02 (BoW + TF-IDF), Phase 5 · 03 (Word2Vec)
**Time:** ~45 minutes

## ปัญหา (The Problem)

คุณมีตั๋วซัพพอร์ตลูกค้า 10,000 ใบ บทความข่าว 50,000 ชิ้น หรือทวีต 200,000 ข้อความ คุณต้องรู้ว่าคอลเลกชันนี้เกี่ยวกับอะไรโดยไม่ต้องอ่านทั้งหมด คุณไม่มีหมวดหมู่ที่ติดป้ายไว้ และยังไม่รู้ด้วยซ้ำว่ามีหมวดหมู่กี่หมวด

Topic modeling ตอบคำถามนี้โดยไม่ต้องมีการกำกับดูแล (unsupervised) คุณป้อนคอร์ปัสเข้าไป แล้วจะได้ชุดหัวข้อขนาดเล็กที่สอดคล้องกัน และสำหรับแต่ละเอกสาร การแจกแจงความน่าจะเป็นของหัวข้อเหล่านั้น

มีอัลกอริทึมหลักอยู่สองตระกูล LDA (2003) มองแต่ละเอกสารเป็นส่วนผสมของหัวข้อแฝง และมองแต่ละหัวข้อเป็นการแจกแจงของคำ การอนุมานใช้แนวคิดแบบ Bayesian ยังคงถูกใช้งานจริงใน production เมื่อคุณต้องการการกำหนดหัวข้อแบบ mixed-membership และการแจกแจงความน่าจะเป็นระดับคำที่อธิบายได้

BERTopic (2020) เข้ารหัสเอกสารด้วย BERT ลดมิติด้วย UMAP จัดกลุ่มด้วย HDBSCAN และดึงคำของหัวข้อด้วย class-based TF-IDF วิธีนี้เหมาะกับข้อความสั้น โซเชียลมีเดีย และงานที่ความคล้ายคลึงเชิงความหมายสำคัญกว่าการซ้อนทับของคำ เอกสารหนึ่งฉบับได้หนึ่งหัวข้อ ซึ่งเป็นข้อจำกัดสำหรับเนื้อหาแบบยาว

บทเรียนนี้สร้างความเข้าใจเชิงสัญชาตญาณของทั้งสองวิธี และบอกว่าควรเลือกวิธีไหนสำหรับคอร์ปัสแบบใด

## แนวคิด (The Concept)

![LDA mixture model vs BERTopic clustering](../assets/topic-modeling.svg)

**LDA generative story.** แต่ละหัวข้อเป็นการแจกแจงของคำ แต่ละเอกสารเป็นส่วนผสมของหัวข้อ ในการสร้างคำหนึ่งคำในเอกสาร ให้สุ่มหัวข้อจากส่วนผสมของเอกสารก่อน จากนั้นสุ่มคำจากการแจกแจงของหัวข้อนั้น การอนุมานทำย้อนกลับ เมื่อได้คำที่สังเกตแล้ว จะอนุมานการแจกแจงหัวข้อของแต่ละเอกสาร และการแจกแจงคำของแต่ละหัวข้อ Collapsed Gibbs sampling หรือ variational Bayes เป็นตัวที่คำนวณจริง

ผลลัพธ์หลักของ LDA:

- `doc_topic`: เมทริกซ์ `(n_docs, n_topics)` แต่ละแถวรวมกันได้ 1 (ส่วนผสมหัวข้อของเอกสาร)
- `topic_word`: เมทริกซ์ `(n_topics, vocab_size)` แต่ละแถวรวมกันได้ 1 (การแจกแจงคำของหัวข้อ)

**BERTopic pipeline.**

1. เข้ารหัสแต่ละเอกสารด้วย sentence transformer (เช่น `all-MiniLM-L6-v2`) ได้เวกเตอร์ขนาด 384 มิติ
2. ลดมิติด้วย UMAP ให้เหลือประมาณ 5 มิติ เพราะ BERT embeddings มีมิติสูงเกินไปสำหรับการจัดกลุ่ม
3. จัดกลุ่มด้วย HDBSCAN เป็นวิธีแบบ density-based ให้กลุ่มที่มีขนาดไม่เท่ากัน และมี label "outlier"
4. สำหรับแต่ละกลุ่ม คำนวณ class-based TF-IDF บนเอกสารในกลุ่มนั้นเพื่อดึงคำสำคัญ

ผลลัพธ์คือหนึ่งหัวข้อต่อเอกสาร (พร้อม label outlier คือ -1) และเป็นทางเลือกได้ที่จะได้การเป็นสมาชิกแบบ soft จากเวกเตอร์ความน่าจะเป็นของ HDBSCAN

```figure
topic-drift
```

## สร้างเอง (Build It)

### ขั้นที่ 1: LDA ผ่าน scikit-learn

```python
from sklearn.feature_extraction.text import CountVectorizer
from sklearn.decomposition import LatentDirichletAllocation
import numpy as np


def fit_lda(documents, n_topics=5, max_features=1000):
    cv = CountVectorizer(
        max_features=max_features,
        stop_words="english",
        min_df=2,
        max_df=0.9,
    )
    X = cv.fit_transform(documents)
    lda = LatentDirichletAllocation(
        n_components=n_topics,
        random_state=42,
        max_iter=50,
        learning_method="online",
    )
    doc_topic = lda.fit_transform(X)
    feature_names = cv.get_feature_names_out()
    return lda, cv, doc_topic, feature_names


def print_top_words(lda, feature_names, n_top=10):
    for idx, topic in enumerate(lda.components_):
        top_idx = np.argsort(-topic)[:n_top]
        words = [feature_names[i] for i in top_idx]
        print(f"topic {idx}: {' '.join(words)}")
```

สังเกตว่า: ตัด stopwords ออก, min_df และ max_df กรองคำที่หายากและคำที่พบทั่วไปเกินไป, ใช้ CountVectorizer (ไม่ใช่ TfidfVectorizer) เพราะ LDA ต้องการจำนวนนับดิบ (raw counts)

### ขั้นที่ 2: BERTopic (production)

```python
from bertopic import BERTopic

topic_model = BERTopic(
    embedding_model="sentence-transformers/all-MiniLM-L6-v2",
    min_topic_size=15,
    verbose=True,
)

topics, probs = topic_model.fit_transform(documents)
info = topic_model.get_topic_info()
print(info.head(20))
valid_topics = info[info["Topic"] != -1]["Topic"].tolist()
for topic_id in valid_topics[:5]:
    print(f"topic {topic_id}: {topic_model.get_topic(topic_id)[:10]}")
```

ตัวกรองบน `Topic != -1` ตัด outlier bucket ของ BERTopic ออก (คือเอกสารที่ HDBSCAN จัดกลุ่มไม่ได้) `min_topic_size` ควบคุมขนาดกลุ่มขั้นต่ำของ HDBSCAN ค่าเริ่มต้นของไลบรารี BERTopic คือ 10 ตัวอย่างนี้กำหนดเป็น 15 อย่างชัดเจนให้เหมาะกับขนาดของบทเรียน สำหรับคอร์ปัสที่มีเอกสารมากกว่า 10,000 ฉบับ ให้เพิ่มเป็น 50 หรือ 100

### ขั้นที่ 3: การประเมินผล

ทั้งสองวิธีให้คำของหัวข้อออกมา คำถามคือคำเหล่านั้นสอดคล้องกันหรือไม่

- **Topic coherence (c_v).** รวม NPMI (normalized pointwise mutual information) ของคู่คำสูงสุดบน sliding-window contexts รวมคะแนนเป็น topic vectors แล้วเปรียบเทียบเวกเตอร์เหล่านั้นด้วย cosine similarity ค่ายิ่งสูงยิ่งดี ใช้ `gensim.models.CoherenceModel` กับ `coherence="c_v"`
- **Topic diversity.** สัดส่วนของคำที่ไม่ซ้ำกันในคำสูงสุดของทุกหัวข้อ ยิ่งสูงยิ่งดี (หมายความว่าหัวข้อไม่ทับซ้อนกัน)
- **Qualitative inspection.** อ่านคำสูงสุดของแต่ละหัวข้อ มันบ่งบอกถึงสิ่งที่เป็นจริงหรือไม่ การตัดสินของมนุษย์ยังคงเป็นด่านสุดท้าย

## เลือกใช้แบบไหนเมื่อไร (When to pick which)

| สถานการณ์ | เลือก |
|-----------|------|
| ข้อความสั้น (ทวีต รีวิว พาดหัว) | BERTopic |
| เอกสารยาวที่มีส่วนผสมของหัวข้อ | LDA |
| ไม่มี GPU / ทรัพยากรจำกัด | LDA หรือ NMF |
| ต้องการการแจกแจงหลายหัวข้อระดับเอกสาร | LDA |
| การผสาน LLM เพื่อตั้งชื่อหัวข้อ | BERTopic (รองรับโดยตรง) |
| การ deploy บนอุปกรณ์ edge ที่ทรัพยากรจำกัด | LDA |
| ความสอดคล้องเชิงความหมายสูงสุด | BERTopic |

ปัจจัยเชิงปฏิบัติที่สำคัญที่สุดคือความยาวของเอกสาร BERT embeddings จะถูกตัดทอน ส่วนการนับคำของ LDA ใช้ได้กับความยาวใดก็ได้ สำหรับเอกสารที่ยาวกว่า context ของ embedding model ให้เลือกแบ่งเป็น chunk แล้วรวมผล หรือใช้ LDA

## การใช้งานจริง (Use It)

สแตกปี 2026:

- **BERTopic.** ค่าเริ่มต้นสำหรับข้อความสั้นและงานที่ความหมายสำคัญ
- **`gensim.models.LdaModel`.** LDA แบบคลาสสิกสำหรับ production เสถียรและผ่านการใช้งานจริงมาอย่างยาวนาน
- **`sklearn.decomposition.LatentDirichletAllocation`.** LDA ที่ใช้งานง่ายสำหรับการทดลอง
- **NMF.** Non-negative matrix factorization ทางเลือกที่เร็วกว่า LDA คุณภาพใกล้เคียงกันบนข้อความสั้น
- **Top2Vec.** มีการออกแบบคล้าย BERTopic ชุมชนเล็กกว่า แต่ให้ผลดีในบาง benchmark
- **FASTopic.** ใหม่กว่า และเร็วกว่า BERTopic บนคอร์ปัสขนาดใหญ่มาก
- **LLM-based labeling.** รันการจัดกลุ่มแบบใดก็ได้ แล้ว prompt โมเดลให้ตั้งชื่อแต่ละกลุ่ม

## นำขึ้นใช้งานจริง (Ship It)

บันทึกเป็น `outputs/skill-topic-picker.md`:

```markdown
---
name: topic-picker
description: Pick LDA or BERTopic for a corpus. Specify library, knobs, evaluation.
version: 1.0.0
phase: 5
lesson: 15
tags: [nlp, topic-modeling]
---

Given a corpus description (document count, avg length, domain, language, compute budget), output:

1. Algorithm. LDA / NMF / BERTopic / Top2Vec / FASTopic. One-sentence reason.
2. Configuration. Number of topics: `recommended = max(5, round(sqrt(n_docs)))`, clamped to 200 for corpora under 40,000 docs; permit >200 only when the corpus is genuinely large (>40k) and note the increased compute cost. `min_df` / `max_df` filters and embedding model for neural approaches also belong here.
3. Evaluation. Topic coherence (c_v) via `gensim.models.CoherenceModel`, topic diversity, and a 20-sample human read.
4. Failure mode to probe. For LDA, "junk topics" absorbing stopwords and frequent terms. For BERTopic, the -1 outlier cluster swallowing ambiguous documents.

Refuse BERTopic on documents longer than the embedding model's context window without a chunking strategy. Refuse LDA on very short text (tweets, reviews under 10 tokens) as coherence collapses. Flag any n_topics choice below 5 as likely wrong; flag >200 on corpora under 40k docs as likely over-splitting.
```

## แบบฝึกหัด (Exercises)

1. **ง่าย.** ฟิต LDA ที่มี 5 หัวข้อบน dataset 20 Newsgroups พิมพ์คำสูงสุด 10 คำของแต่ละหัวข้อ ติดป้ายแต่ละหัวข้อด้วยตัวเอง อัลกอริทึมพบหมวดหมู่จริงหรือไม่
2. **ปานกลาง.** ฟิต BERTopic บน subset เดียวกันของ 20 Newsgroups เปรียบเทียบจำนวนหัวข้อที่พบ คำสูงสุด และความสอดคล้องเชิงคุณภาพกับ LDA วิธีไหนแสดงหมวดหมู่จริงได้ชัดเจนกว่า
3. **ยาก.** คำนวณ c_v coherence ของทั้ง LDA และ BERTopic บนคอร์ปัสของคุณ รันแต่ละวิธีด้วย 5, 10, 20, 50 หัวข้อ พล็อต coherence เทียบกับจำนวนหัวข้อ แล้วรายงานว่าวิธีไหนมีเสถียรภาพมากกว่าเมื่อจำนวนหัวข้อเปลี่ยนไป

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูดกัน | ความหมายที่แท้จริง |
|------|-----------------|-----------------------|
| Topic | สิ่งที่คอร์ปัสเกี่ยวกับ | การแจกแจงความน่าจะเป็นของคำ (LDA) หรือกลุ่มของเอกสารที่คล้ายกัน (BERTopic) |
| Mixed membership | เอกสารหนึ่งอยู่ได้หลายหัวข้อ | LDA กำหนดการแจกแจงเหนือทุกหัวข้อให้แต่ละเอกสาร |
| UMAP | การลดมิติ | อัลกอริทึม manifold learning ที่รักษาโครงสร้างเฉพาะท้องถิ่นไว้ ใช้ใน BERTopic |
| HDBSCAN | การจัดกลุ่มตามความหนาแน่น | หากลุ่มที่มีขนาดไม่เท่ากัน และให้ label "noise" (-1) กับ outlier |
| c_v coherence | ตัวชี้วัดคุณภาพหัวข้อ | NPMI ของคำสูงสุดของหัวข้อบน sliding windows ที่แปลงเป็น context vectors และเปรียบเทียบด้วย cosine similarity |

## อ่านเพิ่มเติม (Further Reading)

- [Blei, Ng, Jordan (2003). Latent Dirichlet Allocation](https://www.jmlr.org/papers/volume3/blei03a/blei03a.pdf) — เปเปอร์ LDA
- [Grootendorst (2022). BERTopic: Neural topic modeling with a class-based TF-IDF procedure](https://arxiv.org/abs/2203.05794) — เปเปอร์ BERTopic
- [Röder, Both, Hinneburg (2015). Exploring the Space of Topic Coherence Measures](https://svn.aksw.org/papers/2015/WSDM_Topic_Evaluation/public.pdf) — เปเปอร์ที่แนะนำ c_v และตัวชี้วัดที่เกี่ยวข้อง
- [BERTopic documentation](https://maartengr.github.io/BERTopic/) — เอกสารอ้างอิงหลักสำหรับ production มีตัวอย่างที่ดีมาก
