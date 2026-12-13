# การอนุมานภาษาธรรมชาติ — การเป็นนัยของข้อความ (Natural Language Inference — Textual Entailment)

> "t entails h" หมายความว่า มนุษย์ที่อ่าน t แล้วจะสรุปว่า h เป็นจริง NLI คืองานทำนายว่าเป็น entailment / contradiction / neutral ฟังดูน่าเบื่อ แต่สำคัญมากในระบบจริง

**Type:** Learn
**Languages:** Python, TypeScript
**Prerequisites:** Phase 5 · 05 (Sentiment Analysis), Phase 5 · 13 (Question Answering)
**Time:** ~60 minutes

## ปัญหา (The Problem)

คุณสร้างตัวสรุปข้อความขึ้นมา มันสร้างบทสรุปออกมา แล้วคุณจะรู้ได้อย่างไรว่าบทสรุปนั้นไม่มี hallucination

คุณสร้างแชตบอต มันตอบว่า "yes" แล้วคุณจะรู้ได้อย่างไรว่าคำตอบนั้นมีหลักฐานรองรับจากข้อความที่ดึงมา

คุณต้องจัดหมวดหมู่บทความข่าว 10,000 ชิ้นตามหัวข้อ แต่ไม่มี label สำหรับการเทรน คุณนำโมเดลเดิมมาใช้ซ้ำได้ไหม

ทั้งสามปัญหาลดรูปลงเป็น Natural Language Inference ได้ NLI ถามว่า เมื่อกำหนด premise `t` และ hypothesis `h` แล้ว `h` ถูก entailed โดย `t` หรือถูก contradicted หรือเป็น neutral (ไม่เกี่ยวข้องกัน)

- **การตรวจ hallucination:** `t` = เอกสารต้นทาง, `h` = ข้อความอ้างในบทสรุป ถ้าไม่ใช่ entailment ถือว่าเป็น hallucination
- **Grounded QA:** `t` = ข้อความที่ดึงมา, `h` = คำตอบที่สร้างขึ้น ถ้าไม่ใช่ entailment ถือว่าเป็นการแต่งเติมข้อมูล
- **Zero-shot classification:** `t` = เอกสาร, `h` = label ที่แปลงเป็นประโยค ("This is about sports") Entailment = label ที่ทำนาย

งานเดียว ใช้งานจริงได้สามแบบ นี่คือเหตุผลที่ framework สำหรับประเมิน RAG ทุกตัวมีโมเดล NLI อยู่เบื้องหลัง

## แนวคิด (The Concept)

![NLI: three-way classification, premise vs hypothesis](../assets/nli.svg)

**label ทั้งสามแบบ**

- **Entailment.** `t` → `h` ประโยค "แมวอยู่บนเสื่อ" เป็นนัยถึง "มีแมวอยู่"
- **Contradiction.** `t` → ¬`h` ประโยค "แมวอยู่บนเสื่อ" ขัดแย้งกับ "ไม่มีแมวอยู่"
- **Neutral.** ไม่มีการอนุมานทั้งสองทาง ประโยค "แมวอยู่บนเสื่อ" เป็น neutral กับ "แมวหิวแล้ว"

**ไม่ใช่ logical entailment.** NLI คือ *natural* language inference คือสิ่งที่ผู้อ่านทั่วไปจะอนุมาน ไม่ใช่ตรรกศาสตร์เข้มงวด "John walked his dog" เป็นนัยถึง "John has a dog" ใน NLI แต่ตรรกศาสตร์ลำดับหนึ่งแบบเข้มงวดจะยอมรับก็ต่อเมื่อคุณกำหนดความเป็นเจ้าของเป็นสัจพจน์ก่อน

**ชุดข้อมูล**

- **SNLI** (2015) มี 570k คู่ที่คนเป็นผู้ติด label ใช้คำบรรยายภาพเป็น premise โดเมนแคบ
- **MultiNLI** (2017) มี 433k คู่ ครอบคลุม 10 genre เป็นคลังข้อมูลสำหรับเทรนมาตรฐานในปี 2026
- **ANLI** (2019) คือ Adversarial NLI มนุษย์เขียนตัวอย่างขึ้นมาโดยเฉพาะเพื่อทำให้โมเดลที่มีอยู่ล้มเหลว ยากกว่าเดิม
- **DocNLI, ConTRoL** (2020–21) premise มีความยาวระดับเอกสาร ใช้ทดสอบการอนุมานแบบ multi-hop และระยะไกล

**สถาปัตยกรรม** transformer encoder (BERT, RoBERTa, DeBERTa) อ่าน `[CLS] premise [SEP] hypothesis [SEP]` representation `[CLS]` ถูกส่งเข้า softmax 3 คลาส เทรนบน MNLI ประเมินบน benchmark ที่แยกไว้ จะได้ความแม่นยำมากกว่า 90% บนคู่ที่อยู่ในการกระจายเดียวกัน (in-distribution)

**Zero-shot ผ่าน NLI** เมื่อกำหนดเอกสารและ label ตัวเลือก ให้แปลงแต่ละ label เป็น hypothesis ("This text is about sports") คำนวณความน่าจะเป็นของ entailment สำหรับแต่ละตัว แล้วเลือกค่าสูงสุด นี่คือกลไกเบื้องหลัง pipeline `zero-shot-classification` ของ Hugging Face

```figure
nli-router
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: รันโมเดล NLI ที่เทรนไว้แล้ว

```python
from transformers import pipeline

nli = pipeline("text-classification",
               model="facebook/bart-large-mnli",
               top_k=None)  # return all labels; replaces deprecated return_all_scores=True

premise = "The cat is sleeping on the couch."
hypothesis = "There is a cat in the room."

result = nli({"text": premise, "text_pair": hypothesis})[0]
print(result)
# [{'label': 'entailment', 'score': 0.97},
#  {'label': 'neutral', 'score': 0.02},
#  {'label': 'contradiction', 'score': 0.01}]
```

สำหรับ NLI ในระบบจริง `facebook/bart-large-mnli` และ `MoritzLaurer/DeBERTa-v3-large-mnli-fever-anli-ling-wanli` เป็นค่าเริ่มต้นแบบเปิด DeBERTa-v3 ขึ้นอันดับหนึ่งบน leaderboard

### ขั้นที่ 2: zero-shot classification

```python
zs = pipeline("zero-shot-classification", model="facebook/bart-large-mnli")

text = "The stock market rallied after the central bank cut interest rates."
labels = ["finance", "sports", "politics", "technology"]

result = zs(text, candidate_labels=labels)
print(result)
# {'labels': ['finance', 'politics', 'technology', 'sports'],
#  'scores': [0.92, 0.05, 0.02, 0.01]}
```

เทมเพลตเริ่มต้นคือ "This example is about {label}." ปรับแต่งได้ด้วย `hypothesis_template` ไม่ต้องใช้ข้อมูลสำหรับการเทรน ไม่ต้อง fine-tune ใช้งานได้ทันที

### ขั้นที่ 3: การตรวจ faithfulness สำหรับ RAG

```python
def is_faithful(answer, context, threshold=0.5):
    result = nli({"text": context, "text_pair": answer})[0]
    entail = next(s for s in result if s["label"] == "entailment")
    return entail["score"] > threshold
```

นี่คือแก่นของ faithfulness ใน RAGAS แยกคำตอบที่สร้างขึ้นเป็น atomic claim ตรวจแต่ละ claim เทียบกับ context ที่ดึงมา แล้วรายงานสัดส่วนที่เป็น entailment

### ขั้นที่ 4: NLI classifier ที่เขียนขึ้นเอง (เชิงแนวคิด)

ดู `code/main.py` สำหรับตัวอย่างของเล่นที่ใช้เฉพาะ stdlib: premise และ hypothesis ถูกเปรียบเทียบด้วยการซ้อนทับของคำศัพท์และการตรวจจับการปฏิเสธ ไม่สามารถแข่งกับโมเดล transformer ได้ แต่แสดงให้เห็นรูปร่างของงาน: ข้อความสองชิ้นเข้า label สามคลาสออก loss = cross-entropy บน `{entail, contradict, neutral}`

## ข้อควรระวัง (Pitfalls)

- **Hypothesis-only shortcuts.** โมเดลทำนาย label จาก hypothesis อย่างเดียวได้ที่ประมาณ 60% บน SNLI เพราะคำว่า "not", "nobody", "never" มีความสัมพันธ์กับ contradiction เป็น baseline ที่แข็งแรงสำหรับตรวจการรั่วไหลของ label
- **Lexical overlap heuristic.** heuristic แบบ subsequence ("every subsequence is entailed") ผ่าน SNLI แต่ล้มเหลวบน HANS/ANLI ให้ใช้ adversarial benchmark
- **Document-length degradation.** โมเดล NLI แบบประโยคเดียวค่า F1 ลดลงมากกว่า 20 จุดเมื่อ premise มีความยาวระดับเอกสาร ให้ใช้โมเดลที่เทรนด้วย DocNLI สำหรับบริบทยาว
- **ความอ่อนไหวต่อเทมเพลต zero-shot.** "This example is about {label}" เทียบกับ "{label}" เทียบกับ "The topic is {label}" อาจทำให้ความแม่นยำแกว่งได้มากกว่า 10 จุด ให้ปรับจูนเทมเพลต
- **Domain mismatch.** MNLI เทรนบนภาษาอังกฤษทั่วไป ข้อความด้านกฎหมาย การแพทย์ และวิทยาศาสตร์ต้องใช้โมเดล NLI เฉพาะโดเมน (เช่น SciNLI, MedNLI)

## การนำไปใช้ (Use It)

stack ปี 2026:

| กรณีการใช้งาน | โมเดล |
|---------|-------|
| NLI ทั่วไป | `MoritzLaurer/DeBERTa-v3-large-mnli-fever-anli-ling-wanli` |
| เร็ว / edge | `cross-encoder/nli-deberta-v3-base` |
| Zero-shot classification (น้ำหนักเบา) | `facebook/bart-large-mnli` |
| NLI ระดับเอกสาร | `MoritzLaurer/DeBERTa-v3-large-mnli-fever-anli-ling-wanli` |
| หลายภาษา | `MoritzLaurer/multilingual-MiniLMv2-L6-mnli-xnli` |
| การตรวจ hallucination ใน RAG | เลเยอร์ NLI ภายใน RAGAS / DeepEval |

รูปแบบภาพรวมของปี 2026: NLI คือเทปกาวของการทำความเข้าใจข้อความ เมื่อไหร่ก็ตามที่คุณต้องการถามว่า "A รองรับ B หรือไม่" หรือ "A ขัดแย้งกับ B หรือไม่" ให้ใช้ NLI ก่อนที่จะเรียก LLM อีกครั้ง

## นำขึ้นระบบจริง (Ship It)

บันทึกเป็น `outputs/skill-nli-picker.md`:

```markdown
---
name: nli-picker
description: Pick an NLI model, label template, and evaluation setup for a classification / faithfulness / zero-shot task.
version: 1.0.0
phase: 5
lesson: 21
tags: [nlp, nli, zero-shot]
---

Given a use case (faithfulness check, zero-shot classification, document-level inference), output:

1. Model. Named NLI checkpoint. Reason tied to domain, length, language.
2. Template (if zero-shot). Verbalization pattern. Example.
3. Threshold. Entailment cutoff for the decision rule. Reason based on calibration.
4. Evaluation. Accuracy on held-out labeled set, hypothesis-only baseline, adversarial subset.

Refuse to ship zero-shot classification without a 100-example labeled sanity check. Refuse to use a sentence-level NLI model on document-length premises. Flag any claim that NLI solves hallucination — it reduces it; it does not eliminate it.
```

## แบบฝึกหัด (Exercises)

1. **ง่าย.** รัน `facebook/bart-large-mnli` กับ triple (premise, hypothesis, label) ที่เขียนขึ้นเอง 20 ชุด ครอบคลุมทั้งสามคลาส วัดความแม่นยำ เพิ่มกับดัก "subsequence heuristic" แบบ adversarial ("I did not eat the cake" เทียบกับ "I ate the cake") แล้วดูว่ามันพังหรือไม่
2. **ปานกลาง.** เปรียบเทียบเทมเพลต zero-shot `"This text is about {label}"` กับ `"The topic is {label}"` และ `"{label}"` บนพาดหัวข่าว AG News 100 ชิ้น รายงานความต่างของความแม่นยำ
3. **ยาก.** สร้างตัวตรวจ faithfulness ของ RAG: แยก atomic claim + NLI ต่อ claim ประเมินคำตอบที่ RAG สร้างขึ้น 50 ชิ้นพร้อม gold context วัดอัตรา false positive และ false negative เทียบกับ label ที่คนติดไว้

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | หมายความจริงๆ ว่า |
|------|-----------------|-----------------------|
| NLI | Natural Language Inference | การจำแนก 3 คลาสของความสัมพันธ์ระหว่าง premise กับ hypothesis |
| RTE | Recognizing Textual Entailment | ชื่อเก่าของ NLI เป็นงานเดียวกัน |
| Entailment | "t implies h" | ผู้อ่านทั่วไปจะสรุปได้ว่า h เป็นจริงเมื่อกำหนด t |
| Contradiction | "t rules out h" | ผู้อ่านทั่วไปจะสรุปได้ว่า h เป็นเท็จเมื่อกำหนด t |
| Neutral | "undecided" | ไม่มีการอนุมานจาก t ไปยัง h ทั้งสองทาง |
| Zero-shot classification | NLI ในฐานะ classifier | แปลง label เป็น hypothesis แล้วเลือก entailment สูงสุด |
| Faithfulness | คำตอบมีหลักฐานรองรับหรือไม่? | NLI บน (context ที่ดึงมา, คำตอบที่สร้างขึ้น) |

## อ่านเพิ่มเติม (Further Reading)

- [Bowman et al. (2015). A large annotated corpus for learning natural language inference](https://arxiv.org/abs/1508.05326) — SNLI.
- [Williams, Nangia, Bowman (2017). A Broad-Coverage Challenge Corpus for Sentence Understanding through Inference](https://arxiv.org/abs/1704.05426) — MultiNLI.
- [Nie et al. (2019). Adversarial NLI](https://arxiv.org/abs/1910.14599) — benchmark ANLI
- [Yin, Hay, Roth (2019). Benchmarking Zero-shot Text Classification](https://arxiv.org/abs/1909.00161) — NLI ในฐานะ classifier
- [He et al. (2021). DeBERTa: Decoding-enhanced BERT with Disentangled Attention](https://arxiv.org/abs/2006.03654) — โมเดลหลักของ NLI ปี 2026
