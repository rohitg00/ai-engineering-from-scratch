# การจดจำชื่อเฉพาะ (NER) (Named Entity Recognition)

> ดึงชื่อออกมา ฟังดูง่าย จนกระทั่งคุณต้องจัดการกับขอบเขตที่กำกวม เอนทิตีที่ซ้อนกัน และศัพท์เฉพาะโดเมน

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 5 · 02 (BoW + TF-IDF), Phase 5 · 03 (Word Embeddings)
**Time:** ~75 minutes

## ปัญหา (The Problem)

"Apple ฟ้อง Google เรื่องข้อตกลงการค้นหาบน iPhone ของตนในประเทศ US" มีห้าเอนทิตี: Apple (ORG), Google (ORG), iPhone (PRODUCT), search deal (อาจเป็น), US (GPE) ระบบ NER ที่ดีจะดึงออกมาได้ครบทั้งหมดพร้อมประเภทที่ถูกต้อง ระบบที่แย่จะพลาด iPhone, สับสนระหว่าง Apple ผลไม้กับบริษัท Apple และติดป้าย "US" เป็น PERSON

NER คือส่วนสำคัญที่อยู่เบื้องหลังทุกไปป์ไลน์การดึงข้อมูลเชิงโครงสร้าง ไม่ว่าจะเป็นการแยกวิเคราะห์เรซูเม่ การสแกนล็อกเพื่อการปฏิบัติตามกฎระเบียบ การทำ anonymization ของเวชระเบียน การทำความเข้าใจ search query การ grounding คำตอบของ chatbot หรือการดึงข้อมูลจากสัญญากฎหมาย คุณแทบไม่เคยเห็นมัน แต่คุณต้องพึ่งพามันเสมอ

บทเรียนนี้จะพาไปตามเส้นทางแบบคลาสสิก (rule-based, HMM, CRF) ไปสู่แนวทางสมัยใหม่ (BiLSTM-CRF แล้วต่อด้วย transformer) แต่ละขั้นแก้ข้อจำกัดเฉพาะของขั้นก่อนหน้า รูปแบบนี้คือเนื้อหาของบทเรียน

## แนวคิด (The Concept)

**BIO tagging** (หรือ BILOU) เปลี่ยนการดึงเอนทิตีให้เป็นปัญหา sequence labeling โดยติดป้ายแต่ละ token ด้วย `B-TYPE` (จุดเริ่มต้นของเอนทิตี), `I-TYPE` (อยู่ภายในเอนทิตี) หรือ `O` (อยู่นอกเอนทิตีใด ๆ)

```
Apple    B-ORG
sued     O
Google   B-ORG
over     O
its      O
iPhone   B-PRODUCT
search   O
deal     O
in       O
the      O
US       B-GPE
.        O
```

เอนทิตีที่มีหลาย token จะต่อกันเป็นลำดับ: `New B-GPE`, `York I-GPE`, `City I-GPE` โมเดลที่เข้าใจ BIO สามารถดึง span ใดก็ได้

ลำดับของสถาปัตยกรรม:

- **Rule-based** ใช้ regex และการค้นหาจาก gazetteer ให้ precision สูงกับเอนทิตีที่รู้จัก แต่ไม่ครอบคลุมเอนทิตีใหม่เลย
- **HMM** คือ Hidden Markov Model ใช้ emission probability ของ token เมื่อกำหนด tag และ transition probability ระหว่าง tag กับ tag ถอดรหัสด้วย Viterbi เทรนจากข้อมูลที่ติดป้ายแล้ว
- **CRF** คือ Conditional Random Field ทำงานคล้าย HMM แต่เป็น discriminative จึงผสมฟีเจอร์แบบใดก็ได้ (รูปร่างคำ การใช้ตัวพิมพ์ใหญ่ คำข้างเคียง) ยังคงเป็นตัวทำงานหลักแบบคลาสสิกในงาน production ปี 2026 สำหรับระบบที่มีทรัพยากรจำกัด
- **BiLSTM-CRF** ใช้ neural features แทนฟีเจอร์ที่สร้างเอง LSTM อ่านประโยคทั้งสองทิศทาง ส่วน CRF layer ที่อยู่ด้านบนบังคับให้ลำดับ tag สอดคล้องกัน
- **Transformer-based** นำ BERT มา fine-tune พร้อม token-classification head ให้ความแม่นยำสูงสุด แต่ใช้การคำนวณมากที่สุด

```figure
ner-bio-tagging
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: ฟังก์ชันช่วยสำหรับ BIO tagging

```python
def spans_to_bio(tokens, spans):
    labels = ["O"] * len(tokens)
    for start, end, label in spans:
        labels[start] = f"B-{label}"
        for i in range(start + 1, end):
            labels[i] = f"I-{label}"
    return labels


def bio_to_spans(tokens, labels):
    spans = []
    current = None
    for i, label in enumerate(labels):
        if label.startswith("B-"):
            if current:
                spans.append(current)
            current = (i, i + 1, label[2:])
        elif label.startswith("I-") and current and current[2] == label[2:]:
            current = (current[0], i + 1, current[2])
        else:
            if current:
                spans.append(current)
                current = None
    if current:
        spans.append(current)
    return spans
```

```python
>>> tokens = ["Apple", "sued", "Google", "over", "iPhone", "sales", "."]
>>> labels = ["B-ORG", "O", "B-ORG", "O", "B-PRODUCT", "O", "O"]
>>> bio_to_spans(tokens, labels)
[(0, 1, 'ORG'), (2, 3, 'ORG'), (4, 5, 'PRODUCT')]
```

### ขั้นที่ 2: ฟีเจอร์ที่สร้างเอง

สำหรับ NER แบบคลาสสิก (ที่ไม่ใช้ neural) ฟีเจอร์คือหัวใจสำคัญ ฟีเจอร์ที่มีประโยชน์ได้แก่:

```python
def token_features(token, prev_token, next_token):
    return {
        "lower": token.lower(),
        "is_upper": token.isupper(),
        "is_title": token.istitle(),
        "has_digit": any(c.isdigit() for c in token),
        "suffix_3": token[-3:].lower(),
        "shape": word_shape(token),
        "prev_lower": prev_token.lower() if prev_token else "<BOS>",
        "next_lower": next_token.lower() if next_token else "<EOS>",
    }


def word_shape(word):
    out = []
    for c in word:
        if c.isupper():
            out.append("X")
        elif c.islower():
            out.append("x")
        elif c.isdigit():
            out.append("d")
        else:
            out.append(c)
    return "".join(out)
```

`word_shape("iPhone")` คืนค่า `xXxxxx` `word_shape("USA-2024")` คืนค่า `XXX-dddd` รูปแบบการใช้ตัวพิมพ์ใหญ่เป็นสัญญาณที่แรงมากสำหรับชื่อเฉพาะ

### ขั้นที่ 3: baseline แบบ rule-based + dictionary ที่เรียบง่าย

```python
ORG_GAZETTEER = {"Apple", "Google", "Microsoft", "OpenAI", "Meta", "Amazon", "Netflix"}
GPE_GAZETTEER = {"US", "USA", "UK", "India", "Germany", "France"}
PRODUCT_GAZETTEER = {"iPhone", "Android", "Windows", "ChatGPT", "Claude"}


def rule_based_ner(tokens):
    labels = []
    for token in tokens:
        if token in ORG_GAZETTEER:
            labels.append("B-ORG")
        elif token in GPE_GAZETTEER:
            labels.append("B-GPE")
        elif token in PRODUCT_GAZETTEER:
            labels.append("B-PRODUCT")
        else:
            labels.append("O")
    return labels
```

gazetteer ระดับ production มีข้อมูลหลายล้านรายการที่ดึงมาจาก Wikipedia และ DBpedia ความครอบคลุมดี แต่การแยกความหมาย (`Apple` บริษัทกับผลไม้) ทำได้แย่มาก นี่คือเหตุผลที่โมเดลเชิงสถิติชนะ

### ขั้นที่ 4: ขั้นตอน CRF (ร่างแนวคิด ไม่ใช่การ implement เต็ม)

การเขียน CRF ตั้งแต่ศูนย์ใน 50 บรรทัดจะไม่ให้ความเข้าใจอะไรมากนัก หากไม่มีพื้นฐานทฤษฎีความน่าจะเป็น ให้ใช้ `sklearn-crfsuite` แทน:

```python
import sklearn_crfsuite

def to_features(tokens):
    out = []
    for i, tok in enumerate(tokens):
        prev = tokens[i - 1] if i > 0 else ""
        nxt = tokens[i + 1] if i + 1 < len(tokens) else ""
        out.append({
            "word.lower()": tok.lower(),
            "word.isupper()": tok.isupper(),
            "word.istitle()": tok.istitle(),
            "word.isdigit()": tok.isdigit(),
            "word.suffix3": tok[-3:].lower(),
            "word.shape": word_shape(tok),
            "prev.word.lower()": prev.lower(),
            "next.word.lower()": nxt.lower(),
            "BOS": i == 0,
            "EOS": i == len(tokens) - 1,
        })
    return out


crf = sklearn_crfsuite.CRF(algorithm="lbfgs", c1=0.1, c2=0.1, max_iterations=100, all_possible_transitions=True)
X_train = [to_features(s) for s in sentences_tokenized]
crf.fit(X_train, bio_labels_train)
```

`c1` และ `c2` คือ L1 และ L2 regularization `all_possible_transitions=True` ทำให้โมเดลเรียนรู้ว่าลำดับที่ไม่ถูกต้อง (เช่น `I-ORG` ตามหลัง `O`) มีโอกาสเกิดน้อย ซึ่งเป็นวิธีที่ CRF บังคับความสอดคล้องของ BIO โดยที่คุณไม่ต้องเขียนข้อจำกัดนั้นเอง

### ขั้นที่ 5: สิ่งที่ BiLSTM-CRF เพิ่มเข้ามา

ฟีเจอร์กลายเป็นสิ่งที่เรียนรู้ได้ อินพุตคือ token embeddings (GloVe หรือ fastText) LSTM อ่านจากซ้ายไปขวาและจากขวาไปซ้าย hidden state ที่ต่อกันแล้วจะผ่าน CRF output layer CRF ยังคงบังคับความสอดคล้องของลำดับ tag ส่วน LSTM เข้ามาแทนที่ฟีเจอร์ที่สร้างเองด้วยฟีเจอร์ที่เรียนรู้ได้

```python
import torch
import torch.nn as nn


class BiLSTM_CRF_Head(nn.Module):
    def __init__(self, vocab_size, embed_dim, hidden_dim, n_labels):
        super().__init__()
        self.embed = nn.Embedding(vocab_size, embed_dim)
        self.lstm = nn.LSTM(embed_dim, hidden_dim, bidirectional=True, batch_first=True)
        self.fc = nn.Linear(hidden_dim * 2, n_labels)

    def forward(self, token_ids):
        e = self.embed(token_ids)
        h, _ = self.lstm(e)
        emissions = self.fc(h)
        return emissions
```

สำหรับ CRF layer ให้ใช้ `torchcrf.CRF` (pip install pytorch-crf) ผลที่ได้เมื่อเทียบกับ CRF แบบฟีเจอร์ที่สร้างเองนั้นวัดได้ แต่เล็กกว่าที่คาดไว้ เว้นแต่คุณจะมีประโยคที่ติดป้ายแล้วหลายหมื่นประโยค

## การใช้งาน (Use It)

spaCy มาพร้อม NER ระดับ production ที่ใช้งานได้ทันที

```python
import spacy

nlp = spacy.load("en_core_web_sm")
doc = nlp("Apple sued Google over its iPhone search deal in the US.")
for ent in doc.ents:
    print(f"{ent.text:20s} {ent.label_}")
```

```
Apple                ORG
Google               ORG
iPhone               ORG
US                   GPE
```

สังเกตว่า `iPhone` ถูกติดป้ายเป็น `ORG` แทนที่จะเป็น `PRODUCT` — โมเดลขนาดเล็กของ spaCy มีความครอบคลุมเอนทิตีประเภทผลิตภัณฑ์ที่อ่อน โมเดลขนาดใหญ่ (`en_core_web_lg`) ทำได้ดีกว่า โมเดล transformer (`en_core_web_trf`) ทำได้ดียิ่งขึ้นไปอีก

Hugging Face สำหรับ NER ที่ใช้ BERT:

```python
from transformers import pipeline

ner = pipeline("ner", model="dslim/bert-base-NER", aggregation_strategy="simple")
print(ner("Apple sued Google over its iPhone in the US."))
```

```
[{'entity_group': 'ORG', 'word': 'Apple', ...},
 {'entity_group': 'ORG', 'word': 'Google', ...},
 {'entity_group': 'MISC', 'word': 'iPhone', ...},
 {'entity_group': 'LOC', 'word': 'US', ...}]
```

`aggregation_strategy="simple"` รวม token ที่ต่อเนื่องกันอย่าง B-X, I-X ให้เป็น span หากไม่มีมัน คุณจะได้ label ระดับ token และต้องรวมเองทั้งหมด

### NER ที่ใช้ LLM (ตัวเลือกปี 2026)

NER ด้วย LLM แบบ zero-shot และ few-shot ตอนนี้สู้โมเดลที่ fine-tune แล้วได้ในหลายโดเมน และดีขึ้นอย่างมากเมื่อข้อมูลที่ติดป้ายมีน้อย

- **Zero-shot prompting** ให้ LLM รายการประเภทเอนทิตีและ schema ตัวอย่าง แล้วขอ output เป็น JSON ใช้งานได้ทันที ความแม่นยำอยู่ในระดับปานกลางกับโดเมนใหม่
- **Prompting แบบ ZeroTuneBio** แบ่งงานเป็น candidate extraction → การอธิบายความหมาย → การตัดสิน → การตรวจซ้ำ prompt แบบหลายขั้น (ไม่ใช่ one-shot) ช่วยเพิ่มความแม่นยำได้มากกับ biomedical NER รูปแบบเดียวกันนี้ใช้ได้กับโดเมนกฎหมาย การเงิน และวิทยาศาสตร์
- **Dynamic prompting ด้วย RAG** ดึงตัวอย่างที่ติดป้ายแล้วและคล้ายที่สุดจากชุด seed ที่ annotate ไว้เล็ก ๆ ในทุก inference call แล้วสร้าง few-shot prompt ณ ขณะนั้น ใน benchmark ปี 2026 วิธีนี้เพิ่ม F1 ของ NER ทางชีวการแพทย์บน GPT-4 ได้ 11-12% เมื่อเทียบกับ static prompting
- **Per-entity-type decomposition** สำหรับเอกสารยาว การเรียกครั้งเดียวที่ดึงทุกประเภทเอนทิตีพร้อมกันจะเสีย recall เมื่อความยาวเพิ่มขึ้น ให้รันการดึงหนึ่งรอบต่อหนึ่งประเภทเอนทิตี ค่า inference สูงขึ้น แต่ความแม่นยำสูงขึ้นมาก นี่คือรูปแบบมาตรฐานสำหรับเวชระเบียนและสัญญากฎหมาย

คำแนะนำสำหรับ production ณ ปี 2026: เริ่มจาก baseline แบบ LLM zero-shot ก่อนที่จะเก็บข้อมูลสำหรับเทรน หลายครั้ง F1 ก็ดีพอที่คุณไม่ต้อง fine-tune เลย

### กรณีที่ NER แบบคลาสสิกยังชนะ

แม้จะมี LLM ให้ใช้ NER แบบคลาสสิกก็ยังชนะเมื่อ:

- งบ latency ต่ำกว่า 50ms
- คุณมีตัวอย่างที่ติดป้ายหลายพันรายการและต้องการ F1 98% ขึ้นไป
- โดเมนมี ontology ที่เสถียร ซึ่ง CRF หรือ BiLSTM ที่ pretrained แล้วถ่ายโอนได้ดี
- ข้อกำหนดทางกฎระเบียบต้องการโมเดลที่รันบน on-prem และไม่ใช่ generative

### จุดที่มันล้มเหลว

- **Domain shift** NER ที่เทรนบน CoNLL เมื่อใช้กับสัญญากฎหมายจะทำงานแย่กว่า gazetteer ให้ fine-tune บนโดเมนของคุณ
- **Nested entities** "Bank of America Tower" เป็นทั้ง ORG และ FACILITY ในเวลาเดียวกัน BIO มาตรฐานไม่สามารถแทน span ที่ทับซ้อนกันได้ คุณต้องใช้ nested NER (แบบ multi-pass หรือโมเดลแบบ span-based)
- **Long entities** "United States Federal Deposit Insurance Corporation" โมเดลระดับ token บางครั้งจะแยกมันออก ให้ใช้ `aggregation_strategy` หรือทำ post-processing
- **Sparse types** label ของ medical NER เช่น DRUG_BRAND, ADVERSE_EVENT, DOSE โมเดลประสงค์ทั่วไปไม่รู้จักเลย Scispacy และ BioBERT คือจุดเริ่มต้นที่เหมาะในกรณีนี้

## นำขึ้นใช้งานจริง (Ship It)

บันทึกเป็น `outputs/skill-ner-picker.md`:

```markdown
---
name: ner-picker
description: Pick the right NER approach for a given extraction task.
version: 1.0.0
phase: 5
lesson: 06
tags: [nlp, ner, extraction]
---

Given a task description (domain, label set, language, latency, data volume), output:

1. Approach. Rule-based + gazetteer, CRF, BiLSTM-CRF, or transformer fine-tune.
2. Starting model. Name it (spaCy model ID, Hugging Face checkpoint ID, or "custom, trained from scratch").
3. Labeling strategy. BIO, BILOU, or span-based. Justify in one sentence.
4. Evaluation. Use `seqeval`. Always report entity-level F1 (not token-level).

Refuse to recommend fine-tuning a transformer for under 500 labeled examples unless the user already has a pretrained domain model. Flag nested entities as needing span-based or multi-pass models. Require a gazetteer audit if the user mentions "production scale" and labels are unchanged from CoNLL-2003.
```

## แบบฝึกหัด (Exercises)

1. **Easy.** เขียน `bio_to_spans` (ผกผันของ `spans_to_bio`) และตรวจสอบความสอดคล้องแบบ round-trip กับ 10 ประโยค
2. **Medium.** เทรน CRF ด้วย sklearn-crfsuite ที่กล่าวถึงข้างต้นบน dataset CoNLL-2003 English NER รายงาน F1 ราย entity โดยใช้ `seqeval` ผลลัพธ์ทั่วไปอยู่ที่ประมาณ 84 F1
3. **Hard.** Fine-tune `distilbert-base-cased` บน dataset NER เฉพาะโดเมน (การแพทย์ กฎหมาย หรือการเงิน) เปรียบเทียบกับโมเดลขนาดเล็กของ spaCy บันทึกการตรวจสอบ data leakage และเขียนสรุปสิ่งที่ทำให้คุณประหลาดใจ

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|-----------------|-----------------------|
| NER | ดึงชื่อออกมา | ติดป้าย token span ด้วยประเภท (PERSON, ORG, GPE, DATE, ...) |
| BIO | รูปแบบการติดแท็ก | `B-X` ขึ้นต้น, `I-X` ต่อเนื่อง, `O` อยู่นอก |
| BILOU | BIO ที่ดีกว่า | เพิ่ม `L-X` (สุดท้าย) และ `U-X` (หน่วยเดียว) เพื่อขอบเขตที่ชัดเจนกว่า |
| CRF | ตัวจำแนกแบบมีโครงสร้าง | โมเดลการเปลี่ยนผ่านระหว่าง label ไม่ใช่แค่ emission บังคับให้ลำดับถูกต้อง |
| Nested NER | เอนทิตีที่ทับซ้อนกัน | span หนึ่งเป็นเอนทิตีที่ต่างจาก sub-span ภายในของมัน BIO ไม่สามารถแสดงสิ่งนี้ได้ |
| Entity-level F1 | เมตริก NER ที่ถูกต้อง | span ที่ทำนายต้องตรงกับ span จริงทุกประการ F1 ระดับ token ประเมินความแม่นยำสูงเกินจริง |

## อ่านเพิ่มเติม (Further Reading)

- [Lample et al. (2016). Neural Architectures for Named Entity Recognition](https://arxiv.org/abs/1603.01360) — งานวิจัย BiLSTM-CRF ฉบับต้นแบบ
- [Devlin et al. (2018). BERT: Pre-training of Deep Bidirectional Transformers](https://arxiv.org/abs/1810.04805) — แนะนำรูปแบบ token-classification ที่กลายเป็นมาตรฐาน
- [spaCy linguistic features — named entities](https://spacy.io/usage/linguistic-features#named-entities) — เอกสารอ้างอิงเชิงปฏิบัติสำหรับทุก attribute ของ `Doc.ents` และ `Span`
- [seqeval](https://github.com/chakki-works/seqeval) — ไลบรารีเมตริกที่ถูกต้อง ใช้เสมอ
