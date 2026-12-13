# การประมวลผลภาษาธรรมชาติหลายภาษา (Multilingual NLP)

> โมเดลเดียว รองรับกว่า 100 ภาษา และภาษาส่วนใหญ่แทบไม่มีข้อมูลเทรนเลย การถ่ายโอนข้ามภาษา (cross-lingual transfer) คือปาฏิหาริย์เชิงปฏิบัติของทศวรรษ 2020

**Type:** Learn
**Languages:** Python, TypeScript
**Prerequisites:** Phase 5 · 04 (GloVe, FastText, Subword), Phase 5 · 11 (Machine Translation)
**Time:** ~45 minutes

## ปัญหา (The Problem)

ภาษาอังกฤษมีตัวอย่างที่มีป้ายกำกับเป็นพันล้านรายการ ภาษาอูรดูมีเป็นพัน ส่วนภาษาไมถิลีแทบไม่มีเลย ระบบ NLP ที่ใช้งานได้จริงและให้บริการผู้ใช้ทั่วโลก จำเป็นต้องทำงานได้กับภาษาในกลุ่มหางยาว (long tail) ที่ไม่มีข้อมูลเทรนเฉพาะงาน

โมเดลหลายภาษาแก้ปัญหานี้ด้วยการเทรนโมเดลเดียวจากหลายภาษาพร้อมกัน การแทนค่า (representation) ที่ใช้ร่วมกันทำให้โมเดลถ่ายโอนทักษะที่เรียนรู้จากภาษาที่มีทรัพยากรสูงไปยังภาษาที่มีทรัพยากรต่ำได้ ลองไฟน์ทูนโมเดลด้วยการวิเคราะห์ความรู้สึกจากภาษาอังกฤษ แล้วโมเดลจะให้การทำนายความรู้สึกกับภาษาอูรดูได้ดีอย่างน่าประหลาดใจโดยไม่ต้องปรับอะไรเพิ่ม นี่คือ zero-shot cross-lingual transfer ซึ่งเปลี่ยนวิธีที่ NLP ถูกนำไปใช้กับผู้ใช้ทั่วโลก

บทเรียนนี้จะอธิบายข้อดีข้อเสีย โมเดลมาตรฐาน และการตัดสินใจหนึ่งข้อที่ทีมที่เพิ่งเริ่มทำงานหลายภาษามักพลาด นั่นคือการเลือกภาษาต้นทางสำหรับการถ่ายโอน

## แนวคิด (The Concept)

![Cross-lingual transfer via shared multilingual embedding space](../assets/multilingual.svg)

**คำศัพท์ร่วม (Shared vocabulary).** โมเดลหลายภาษาใช้ tokenizer แบบ SentencePiece หรือ WordPiece ที่เทรนจากข้อความของทุกภาษาเป้าหมาย คำศัพท์นี้ใช้ร่วมกัน หมายความว่าหน่วยย่อยของคำเดียวกันจะแทนหน่วยความหมายเดียวกันในภาษาที่มีความเกี่ยวข้องกัน `anti-` ในภาษาอังกฤษและภาษาอิตาลีจะได้ token เดียวกัน

**การแทนค่าร่วม (Shared representation).** Transformer ที่ถูกพรีเทรนด้วย masked language modeling จากหลายภาษา จะเรียนรู้ว่าประโยคที่มีความหมายใกล้เคียงกันในต่างภาษาจะให้ hidden state ที่คล้ายกัน mBERT, XLM-R และ NLLB ล้วนแสดงพฤติกรรมนี้ embedding ของคำว่า "cat" ในภาษาอังกฤษจะรวมกลุ่มอยู่ใกล้กับ "chat" ในภาษาฝรั่งเศสและ "gato" ในภาษาสเปน และ embedding ระดับประโยคก็เป็นเช่นนั้นเช่นกัน

**การถ่ายโอนแบบ zero-shot.** ไฟน์ทูนโมเดลด้วยข้อมูลที่มีป้ายกำกับในภาษาเดียว (มักเป็นภาษาอังกฤษ) ตอนอินเฟอเรนซ์ ให้รันกับภาษาอื่นใดก็ได้ที่โมเดลรองรับ ไม่ต้องใช้ป้ายกำกับของภาษาเป้าหมาย ผลลัพธ์จะดีสำหรับภาษาที่มีโครงสร้างใกล้เคียงกัน และด้อยลงสำหรับภาษาที่ห่างไกลกัน

**การไฟน์ทูนแบบ few-shot.** เพิ่มตัวอย่างที่มีป้ายกำกับ 100-500 รายการในภาษาเป้าหมาย ความแม่นยำในงาน classification จะเพิ่มขึ้นไปถึง 95-98% ของ baseline ภาษาอังกฤษ นี่คือตัวเลือกที่คุ้มค่าที่สุดเพียงตัวเดียวใน NLP หลายภาษา

## โมเดล (The models)

| โมเดล | ปี | ความครอบคลุม | หมายเหตุ |
|-------|----|--------------|----------|
| mBERT | 2018 | 104 ภาษา | เทรนจาก Wikipedia เป็น LM หลายภาษาตัวแรกที่ใช้งานได้จริง อ่อนในภาษาที่มีทรัพยากรต่ำ |
| XLM-R | 2019 | 100 ภาษา | เทรนจาก CommonCrawl (ใหญ่กว่า Wikipedia มาก) เป็น baseline ข้ามภาษามาตรฐาน Base 270M, Large 550M |
| XLM-V | 2023 | 100 ภาษา | XLM-R ที่ใช้คำศัพท์ 1 ล้าน token (เทียบกับ 250k) ดีขึ้นในภาษาที่มีทรัพยากรต่ำ |
| mT5 | 2020 | 101 ภาษา | สถาปัตยกรรม T5 สำหรับการสร้างข้อความหลายภาษา |
| NLLB-200 | 2022 | 200 ภาษา | โมเดลแปลภาษาของ Meta รวมถึงภาษาที่มีทรัพยากรต่ำ 55 ภาษา |
| BLOOM | 2022 | 46 ภาษา + 13 ภาษาโปรแกรม | LLM 176B แบบเปิด เทรนแบบหลายภาษา |
| Aya-23 | 2024 | 23 ภาษา | LLM หลายภาษาของ Cohere แข็งแกร่งในภาษาอาหรับ ฮินดี และสวาฮีลี |

เลือกตามกรณีการใช้งาน งาน classification ทำงานได้ดีด้วย XLM-R-base เป็นค่าเริ่มต้นที่เหมาะสม งานสร้างข้อความต้องใช้ mT5 หรือ NLLB ขึ้นอยู่กับว่าเป็นการแปลหรือการสร้างข้อความแบบเปิด งานแนว LLM ใช้ Aya-23 หรือ Claude โดยเขียน prompt หลายภาษาอย่างชัดเจน

## การตัดสินใจเรื่องภาษาต้นทาง (งานวิจัยปี 2026) (The source-language decision (2026 research))

ทีมส่วนใหญ่มักใช้ภาษาอังกฤษเป็นต้นทางในการไฟน์ทูนเป็นค่าเริ่มต้น งานวิจัยล่าสุด (2026) แสดงว่าสิ่งนี้มักผิด

ความคล้ายคลึงทางภาษาทำนายคุณภาพการถ่ายโอนได้ดีกว่าขนาดคลังข้อมูลดิบ สำหรับภาษาเป้าหมายในกลุ่มสลาฟ ภาษาเยอรมันหรือรัสเซียมักชนะภาษาอังกฤษ สำหรับภาษาเป้าหมายในกลุ่มอินโด-อารยัน ภาษาฮินดีมักชนะภาษาอังกฤษ metric **qWALS** (2026 อิงจากคุณลักษณะจาก World Atlas of Language Structures) ใช้วัดความคล้ายคลึงนี้ **LANGRANK** (Lin et al., ACL 2019) เป็นวิธีอื่นที่เก่ากว่า จัดอันดับภาษาต้นทางที่เป็นตัวเลือกจากการผสมความคล้ายคลึงทางภาษาศาสตร์ ขนาดคลังข้อมูล และความสัมพันธ์ทางพันธุกรรม

กฎเชิงปฏิบัติ: ถ้าภาษาเป้าหมายของคุณมีญาติที่มีทรัพยากรสูงและอยู่ใกล้กันทางโครงสร้าง ให้ลองไฟน์ทูนกับภาษานั้นก่อน แล้วเปรียบเทียบกับการไฟน์ทูนจากภาษาอังกฤษ

```figure
n5-crosslingual-bridge
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: zero-shot cross-lingual classification

```python
from transformers import AutoTokenizer, AutoModelForSequenceClassification
import torch

tok = AutoTokenizer.from_pretrained("joeddav/xlm-roberta-large-xnli")
model = AutoModelForSequenceClassification.from_pretrained("joeddav/xlm-roberta-large-xnli")


def classify(text, candidate_labels, hypothesis_template="This text is about {}."):
    scores = {}
    for label in candidate_labels:
        hypothesis = hypothesis_template.format(label)
        inputs = tok(text, hypothesis, return_tensors="pt", truncation=True)
        with torch.no_grad():
            logits = model(**inputs).logits[0]
        entail_score = torch.softmax(logits, dim=-1)[2].item()
        scores[label] = entail_score
    return dict(sorted(scores.items(), key=lambda x: -x[1]))


print(classify("I love this product!", ["positive", "negative", "neutral"]))
print(classify("मुझे यह उत्पाद पसंद है!", ["positive", "negative", "neutral"]))
print(classify("J'adore ce produit !", ["positive", "negative", "neutral"]))
```

โมเดลเดียว สามภาษา API เดียวกัน XLM-R ที่เทรนด้วยข้อมูล NLI ถ่ายโอนไปยังงาน classification ได้ดี ผ่านเทคนิค entailment

### ขั้นที่ 2: พื้นที่ embedding หลายภาษา

```python
from sentence_transformers import SentenceTransformer
import numpy as np

model = SentenceTransformer("sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2")

pairs = [
    ("The cat is sleeping.", "Le chat dort."),
    ("The cat is sleeping.", "El gato está durmiendo."),
    ("The cat is sleeping.", "Die Katze schläft."),
    ("The cat is sleeping.", "The dog is barking."),
]

for eng, other in pairs:
    emb_eng = model.encode([eng], normalize_embeddings=True)[0]
    emb_other = model.encode([other], normalize_embeddings=True)[0]
    sim = float(np.dot(emb_eng, emb_other))
    print(f"  {eng!r} <-> {other!r}: cos={sim:.3f}")
```

ข้อความที่แปลแล้วจะอยู่ใกล้กันใน embedding space ประโยคภาษาอังกฤษอีกประโยคจะอยู่ไกลออกไป นี่คือสิ่งที่ทำให้การค้นคืน (retrieval) ข้ามภาษา การจัดกลุ่ม (clustering) และการวัดความคล้ายคลึงทำงานได้

### ขั้นที่ 3: กลยุทธ์การไฟน์ทูนแบบ few-shot

```python
from transformers import TrainingArguments, Trainer
from datasets import Dataset


def few_shot_finetune(base_model, base_tokenizer, examples):
    ds = Dataset.from_list(examples)

    def tokenize_fn(ex):
        out = base_tokenizer(ex["text"], truncation=True, max_length=128)
        out["labels"] = ex["label"]
        return out

    ds = ds.map(tokenize_fn)
    args = TrainingArguments(
        output_dir="out",
        per_device_train_batch_size=8,
        num_train_epochs=5,
        learning_rate=2e-5,
        save_strategy="no",
    )
    trainer = Trainer(model=base_model, args=args, train_dataset=ds)
    trainer.train()
    return base_model
```

สำหรับตัวอย่างภาษาเป้าหมาย 100-500 รายการ `num_train_epochs=5` และ `learning_rate=2e-5` เป็นค่าเริ่มต้นที่ปลอดภัย learning rate ที่สูงขึ้นจะทำให้การจัดแนวหลายภาษาพังลง และคุณจะได้โมเดลที่เข้าใจเฉพาะภาษาอังกฤษ

## การประเมินที่ใช้ได้จริง (Evaluation that actually works)

- **ความแม่นยำต่อภาษาบนชุดทดสอบที่แยกไว้.** ไม่รวมเป็นค่าเดียว เพราะค่ารวมจะซ่อนภาษาในกลุ่มหางยาว
- **เปรียบเทียบกับ baseline แบบภาษาเดียว.** สำหรับภาษาที่มีข้อมูลเพียงพอ โมเดลภาษาเดียวที่เทรนจากศูนย์บางครั้งชนะโมเดลหลายภาษา ต้องทดสอบ
- **การทดสอบระดับ entity.** Named entity ในภาษาเป้าหมาย โมเดลหลายภาษามักมี tokenization ที่อ่อนกับอักษรที่ห่างไกลจากอักษรละติน
- **ความสม่ำเสมอข้ามภาษา.** ความหมายเดียวกันในสองภาษาควรให้การทำนายเดียวกัน วัดช่องว่างนี้

## การใช้งาน (Use It)

stack ปี 2026:

| งาน | แนะนำ |
|-----|-------|
| Classification, 100 ภาษา | XLM-R-base (~270M) ที่ไฟน์ทูนแล้ว |
| Zero-shot text classification | `joeddav/xlm-roberta-large-xnli` |
| Multilingual sentence embeddings | `sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2` |
| การแปล, 200 ภาษา | `facebook/nllb-200-distilled-600M` (ดูบทเรียนที่ 11) |
| การสร้างข้อความหลายภาษา | Claude, GPT-4, Aya-23, mT5-XXL |
| NLP สำหรับภาษาที่มีทรัพยากรต่ำ | XLM-V หรือไฟน์ทูนเฉพาะโดเมนจากภาษาที่มีทรัพยากรสูงที่เกี่ยวข้อง |

ควรเผื่องบสำหรับการไฟน์ทูนด้วยภาษาเป้าหมายเสมอ ถ้าประสิทธิภาพสำคัญ Zero-shot เป็นจุดเริ่มต้น ไม่ใช่คำตอบสุดท้าย

### ภาษีการแบ่ง token (สิ่งที่พังในภาษาที่มีทรัพยากรต่ำ)

โมเดลหลายภาษาใช้ tokenizer ร่วมกันสำหรับทุกภาษา คำศัพท์นั้นเทรนจากคลังข้อมูลที่ถูกครอบงำด้วยภาษาอังกฤษ ฝรั่งเศส สเปน จีน และเยอรมัน สำหรับภาษาที่อยู่นอกกลุ่มหลักนี้ ภาษีสามประเภทจะสะสมอย่างเงียบ ๆ:

- **ภาษีจำนวน token ต่อคำ (Fertility tax).** ข้อความภาษาที่มีทรัพยากรต่ำจะถูกแบ่งเป็น token มากกว่าภาษาอังกฤษต่อคำ ประโยคภาษาฮินดีอาจต้องใช้ token มากกว่าประโยคภาษาอังกฤษที่เทียบเท่ากัน 3-5 เท่า ซึ่งกิน context window ประสิทธิภาพการเทรน และ latency ของคุณ
- **ภาษีการกู้คืนรูปแบบ (Variant recovery tax).** การพิมพ์ผิด ตัวกำกับเสียง ความต่างของ Unicode normalization หรือการเปลี่ยนตัวพิมพ์ ทุกอย่างจะกลายเป็นลำดับที่ไม่เกี่ยวข้องกันแบบ cold-start ใน embedding space โมเดลไม่สามารถเรียนรู้ความสอดคล้องทางการสะกดที่เจ้าของภาษาเห็นว่าชัดเจนได้
- **ภาษีการล้นของความจุ (Capacity spillover tax).** ภาษีข้อ 1 และ 2 กิน context position ความลึกของ layer และมิติของ embedding สิ่งที่เหลือสำหรับการให้เหตุผลจริงจะน้อยกว่าที่ภาษาทรัพยากรสูงได้รับจากโมเดลเดียวกันอย่างเป็นระบบ

อาการที่เห็นได้จริง: โมเดลของคุณเทรนด้วยภาษาฮินดีได้ตามปกติ กราฟ loss ดูถูกต้อง perplexity ตอน eval ดูสมเหตุสมผล แต่ output ตอนใช้งานจริงผิดอย่างแนบเนียน รูปคำผันพังกลางประโยค การผันคำที่หายากกู้คืนไม่ได้ **คุณไม่สามารถแก้ปัญหา tokenizer ที่พังด้วยการเพิ่มข้อมูลได้**

แนวทางบรรเทา: เลือก tokenizer ที่ครอบคลุมภาษาเป้าหมายของคุณได้ดี (คำศัพท์ 1 ล้าน token ของ XLM-V คือการแก้ไขโดยตรง) ตรวจ tokenization fertility บนข้อความเป้าหมายที่แยกไว้ก่อนเทรน ใช้ byte-level fallback (SentencePiece `byte_fallback=True` หรือ byte-level BPE แบบ GPT-2) สำหรับอักษรกลุ่มหางยาวจริง ๆ เพื่อไม่ให้เกิด OOV

## นำไปใช้จริง (Ship It)

บันทึกเป็น `outputs/skill-multilingual-picker.md`:

```markdown
---
name: multilingual-picker
description: Pick source language, target model, and evaluation plan for a multilingual NLP task.
version: 1.0.0
phase: 5
lesson: 18
tags: [nlp, multilingual, cross-lingual]
---

Given requirements (target languages, task type, available labeled data per language), output:

1. Source language for fine-tuning. Default English; check LANGRANK or qWALS if target language has a typologically close high-resource language.
2. Base model. XLM-R (classification), mT5 (generation), NLLB (translation), Aya-23 (generative LLM).
3. Few-shot budget. Start with 100-500 target-language examples if available. Zero-shot only if labeling is infeasible.
4. Evaluation plan. Per-language accuracy (not aggregate), cross-lingual consistency, entity-level F1 on non-Latin scripts.

Refuse to ship a multilingual model without per-language evaluation — aggregate metrics hide long-tail failures. Flag scripts with low tokenization coverage (Amharic, Tigrinya, many African languages) as needing a model with byte-fallback (SentencePiece with byte_fallback=True, or byte-level tokenizer like GPT-2).
```

## แบบฝึกหัด (Exercises)

1. **ง่าย.** รัน pipeline zero-shot classification กับ 10 ประโยคต่อภาษา ใน ภาษาอังกฤษ ฝรั่งเศส ฮินดี และอาหรับ รายงานความแม่นยำของแต่ละภาษา คุณควรเห็นฝรั่งเศสแข็งแกร่ง ฮินดีพอใช้ และอาหรับแปรผัน
2. **ปานกลาง.** ใช้ `paraphrase-multilingual-MiniLM-L12-v2` สร้าง cross-lingual retriever บนคลังเอกสารหลายภาษาขนาดเล็ก ค้นด้วยภาษาอังกฤษ แล้วดึงเอกสารในภาษาใดก็ได้ วัด recall@5
3. **ยาก.** เปรียบเทียบการไฟน์ทูนจากต้นทางภาษาอังกฤษกับต้นทางภาษาฮินดี สำหรับงาน classification ภาษาฮินดี ใช้ตัวอย่างภาษาเป้าหมาย 500 รายการสำหรับการไฟน์ทูนแบบ few-shot ภายใต้ทั้งสองแบบ รายงานว่าต้นทางใดให้ความแม่นยำภาษาฮินดีที่ดีกว่า และต่างกันเท่าไร นี่คือแนวคิดของ LANGRANK ในขนาดย่อ

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริง |
|---------|-------------|--------------|
| Multilingual model | โมเดลเดียว หลายภาษา | คำศัพท์และพารามิเตอร์ที่ใช้ร่วมกันข้ามภาษา |
| Cross-lingual transfer | เทรนด้วยภาษาหนึ่ง รันกับอีกภาษา | ไฟน์ทูนบนต้นทาง ประเมินบนเป้าหมายโดยไม่ใช้ป้ายกำกับภาษาเป้าหมาย |
| Zero-shot | ไม่มีป้ายกำกับภาษาเป้าหมาย | การถ่ายโอนโดยไม่ไฟน์ทูนกับภาษาเป้าหมาย |
| Few-shot | ป้ายกำกับเป้าหมายจำนวนน้อย | ตัวอย่างภาษาเป้าหมาย 100-500 รายการที่ใช้ในการไฟน์ทูน |
| mBERT | LM หลายภาษาตัวแรก | BERT 104 ภาษาที่พรีเทรนจาก Wikipedia |
| XLM-R | baseline ข้ามภาษามาตรฐาน | RoBERTa 100 ภาษาที่พรีเทรนจาก CommonCrawl |
| NLLB | การแปล 200 ภาษาของ Meta | No Language Left Behind รวมภาษาที่มีทรัพยากรต่ำ 55 ภาษา |
## แหล่งข้อมูลเพิ่มเติม (Further Reading)

- [Conneau et al. (2019). Unsupervised Cross-lingual Representation Learning at Scale](https://arxiv.org/abs/1911.02116) — เปเปอร์ XLM-R
- [Pires, Schlinger, Garrette (2019). How Multilingual is Multilingual BERT?](https://arxiv.org/abs/1906.01502) — เปเปอร์วิเคราะห์ที่จุดประกายงานวิจัยด้าน cross-lingual transfer
- [Costa-jussà et al. (2022). No Language Left Behind](https://arxiv.org/abs/2207.04672) — เปเปอร์ NLLB-200
- [Üstün et al. (2024). Aya Model: An Instruction Finetuned Open-Access Multilingual Language Model](https://arxiv.org/abs/2402.07827) — Aya โมเดล LLM หลายภาษาของ Cohere
- [Language Similarity Predicts Cross-Lingual Transfer Learning Performance (2026)](https://www.mdpi.com/2504-4990/8/3/65) — เปเปอร์แหล่งที่มาของ qWALS / LANGRANK ภาษาต้นทาง
