# การระบุ coreference (Coreference Resolution)

> "เธอโทรหาเขา เขาไม่รับสาย หมอกำลังทานข้าวเที่ยงอยู่" มีการอ้างถึงสามครั้งแต่มีคนแค่สองคน และไม่มีใครถูกเรียกชื่อเลย coreference resolution คือการหาว่าใครคือใคร

**Type:** Learn
**Languages:** Python, TypeScript
**Prerequisites:** Phase 5 · 06 (NER), Phase 5 · 07 (POS & Parsing)
**Time:** ~60 minutes

## ปัญหา (The Problem)

ดึง mention ของ Apple Inc. ทุกตัวออกจากบทความ 300 คำ ทำได้ง่ายเมื่อบทความเขียนว่า "Apple" แต่จะยากเมื่อเขียนว่า "the company" "they" "บริษัทยักษ์ใหญ่ด้านเทคโนโลยีจาก Cupertino" หรือ "บริษัทของ Jobs" ถ้าไม่แก้ mention เหล่านี้ให้ชี้ไปยัง entity เดียวกัน pipeline NER ของคุณจะพลาดไปประมาณ 60-80% ของ mention

coreference resolution เชื่อมทุกนิพจน์ที่อ้างถึง entity ในโลกจริงเดียวกันให้อยู่ใน cluster เดียว มันเป็นตัวเชื่อมระหว่าง NLP ระดับผิวหน้า (NER, parsing) กับงานด้านความหมายที่อยู่ปลายทาง (IE, QA, summarization, KG)

ทำไมเรื่องนี้จึงสำคัญในปี 2026:

- Summarization: "The CEO announced..." เทียบกับ "Tim Cook announced..." บทสรุปควรระบุชื่อ CEO
- Question answering: "Who did she call?" ต้องแก้ "she" ให้ได้ก่อน
- Information extraction: knowledge graph ที่มี "PER1 founded Apple" กับ "Jobs founded Apple" เป็นสองรายการแยกกันถือว่าผิด
- Multi-document IE: การรวม mention ข้ามบทความที่พูดถึงเหตุการณ์เดียวกันคือ cross-document coreference

## แนวคิด (The Concept)

![Coreference clustering: mentions → entities](../assets/coref.svg)

**งาน** Input: เอกสาร Output: การจัด cluster ของ mention (span) โดยที่แต่ละ cluster อ้างถึง entity หนึ่งตัว

**ประเภทของ mention**

- **Named entity.** "Tim Cook"
- **Nominal.** "the CEO", "the company"
- **Pronominal.** "he", "she", "they", "it"
- **Appositive.** "Tim Cook, Apple's CEO,"

**สถาปัตยกรรม**

1. **Rule-based (Hobbs, 1978).** การแก้ pronoun บนโครงสร้างต้นไม้ไวยากรณ์ด้วยกฎทางไวยากรณ์ เป็น baseline ที่ดี และยังยากอย่างน่าแปลกใจที่จะเอาชนะบน pronoun
2. **Mention-pair classifier.** สำหรับทุกคู่ mention $(m_i, m_j)$ ทำนายว่าทั้งสองอ้างถึงสิ่งเดียวกันหรือไม่ แล้วจัด cluster ด้วย transitive closure เป็นวิธีมาตรฐานก่อนปี 2016
3. **Mention-ranking.** สำหรับแต่ละ mention ให้จัดอันดับ antecedent ตัวเลือก (รวมถึง "ไม่มี antecedent") แล้วเลือกตัวที่ดีที่สุด
4. **Span-based end-to-end (Lee et al., 2017).** ใช้ transformer encoder ไล่ enumerate span ตัวเลือกทั้งหมดที่ไม่เกินความยาวที่กำหนด ทำนาย mention score และ antecedent-probability ของแต่ละ span แล้วจัด cluster แบบ greedy นี่คือค่าเริ่มต้นสมัยใหม่
5. **Generative (2024+).** ให้ LLM ทำงานด้วย prompt เช่น "List every pronoun in this text and its antecedent." วิธีนี้ทำได้ดีกับกรณีง่าย แต่ยังลำบากกับเอกสารยาวและ referent ที่พบไม่บ่อย

**metric สำหรับการประเมิน** มีห้า metric มาตรฐาน (MUC, B³, CEAF, BLANC, LEA) เพราะไม่มี metric ตัวเดียวที่บอกคุณภาพของ clustering ได้ครบ ให้รายงานค่าเฉลี่ยของสามตัวแรกเป็น CoNLL F1 ผลลัพธ์ระดับ state-of-the-art ในปี 2026 บน CoNLL-2012 อยู่ที่ประมาณ 83 F1

**กรณียากที่รู้กันดี**

- definite description ที่อ้างถึง entity ซึ่งถูกแนะนำไปแล้วหลายหน้า
- bridging anaphora ("the wheels" อ้างถึงรถที่เอ่ยถึงก่อนหน้า)
- zero anaphora ในภาษาอย่างจีนและญี่ปุ่น
- cataphora (สรรพนามมาก่อนสิ่งที่ถูกอ้างถึง): "เมื่อ **เธอ** เดินเข้ามา Mary ก็ยิ้ม"

```figure
coref-links
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: pretrained neural coreference (AllenNLP / spaCy-experimental)

```python
import spacy
nlp = spacy.load("en_coreference_web_trf")   # experimental model
doc = nlp("Apple announced new products. The company said it would ship them soon.")
for cluster in doc._.coref_clusters:
    print(cluster, "->", [m.text for m in cluster])
```

เมื่อใช้กับเอกสารที่ยาวขึ้น คุณจะได้ผลลัพธ์ประมาณนี้:
- Cluster 1: [Apple, The company, it]
- Cluster 2: [new products, them]

### ขั้นที่ 2: rule-based pronoun resolver (สำหรับการสอน)

ดู `code/main.py` สำหรับการเขียนด้วย stdlib อย่างเดียว:

1. ดึง mention ออกมา ได้แก่ named entity (span ที่ขึ้นต้นด้วยตัวพิมพ์ใหญ่), pronoun (ค้นจาก dict) และ definite description ("the X")
2. สำหรับแต่ละ pronoun ให้ดู mention K ตัวก่อนหน้า แล้วให้คะแนนตาม:
   - ความสอดคล้องของเพศ/จำนวน (heuristic)
   - ความใกล้ (ตัวที่ใกล้กว่าชนะ)
   - บทบาททางไวยากรณ์ (ให้ความสำคัญกับ subject)
3. เชื่อม antecedent ที่ได้คะแนนสูงสุด

วิธีนี้ไม่สามารถแข่งกับโมเดล neural ได้ แต่แสดงให้เห็นพื้นที่การค้นหาและการตัดสินใจที่ end-to-end model ต้องทำ

### ขั้นที่ 3: ใช้ LLM กับ coreference

```python
prompt = f"""Text: {text}

List every pronoun and noun phrase that refers to a person or company.
Cluster them by what they refer to. Output JSON:
[{{"entity": "Apple", "mentions": ["Apple", "the company", "it"]}}, ...]
"""
```

มีสองรูปแบบความล้มเหลวที่ต้องระวัง อย่างแรก LLM มักรวม entity เข้าด้วยกันเกินไป (เช่น "him" กับ "her" ที่อ้างถึงคนสองคนต่างกัน) อย่างที่สอง LLM มักทำ mention หายไปเงียบๆ ในเอกสารยาว ให้ตรวจด้วย span-offset เสมอ

### ขั้นที่ 4: evaluation

สคริปต์ conll-2012 มาตรฐานคำนวณ MUC, B³, CEAF-φ4 แล้วรายงานค่าเฉลี่ย สำหรับ eval ภายในองค์กร ให้เริ่มจาก span-level precision และ recall บน test set ที่ annotate ไว้ แล้วค่อยเพิ่ม mention-linking F1

## ข้อควรระวัง (Pitfalls)

- **Singleton explosion.** บางระบบรายงานทุก mention เป็น cluster ของตัวเอง B³ ผ่อนปรนกับเรื่องนี้ ส่วน MUC ลงโทษหนัก ให้ตรวจทั้งสาม metric เสมอ
- **Pronouns in long context.** ประสิทธิภาพลดลงประมาณ 15 F1 เมื่อเอกสารเกิน 2,000 token แบ่ง chunk อย่างระมัดระวัง
- **Gender assumptions.** กฎเพศที่ hard-code ไว้จะพังกับ referent ที่ไม่ใช่ไบนารี องค์กร และสัตว์ ให้ใช้โมเดลที่เรียนรู้จากข้อมูลหรือการให้คะแนนแบบเป็นกลางแทน
- **LLM drift on long docs.** การเรียก API ครั้งเดียวไม่สามารถ cluster mention ข้ามกว่า 50 ย่อหน้าได้อย่างน่าเชื่อถือ ให้ใช้ sliding-window แล้ว merge ผลลัพธ์

## นำไปใช้ (Use It)

| สถานการณ์ | ตัวเลือก |
|-----------|------|
| ภาษาอังกฤษ เอกสารเดียว | `en_coreference_web_trf` (spaCy-experimental) หรือ AllenNLP neural coref |
| หลายภาษา | SpanBERT / XLM-R ที่เทรนบน OntoNotes หรือ Multilingual CoNLL |
| cross-document event coref | โมเดล end-to-end เฉพาะทาง (SOTA 2025–26) |
| LLM baseline แบบเร็ว | GPT-4o / Claude กับ prompt coref แบบ structured-output |
| ระบบ dialog ใน production | rule-based fallback + neural เป็นหลัก + ตรวจด้วยมือสำหรับ slot ที่สำคัญ |

รูปแบบการเชื่อมต่อที่ใช้จริงในปี 2026 คือ รัน NER ก่อน แล้วรัน coref จากนั้นรวม coref cluster เข้ากับ NER entity งานปลายทางจะเห็น entity หนึ่งตัวต่อ cluster แทนที่จะเป็นหนึ่งตัวต่อ mention

## ส่งมอบ (Ship It)

บันทึกเป็น `outputs/skill-coref-picker.md`:

```markdown
---
name: coref-picker
description: Pick a coreference approach, evaluation plan, and integration strategy.
version: 1.0.0
phase: 5
lesson: 24
tags: [nlp, coref, information-extraction]
---

Given a use case (single-doc / multi-doc, domain, language), output:

1. Approach. Rule-based / neural span-based / LLM-prompted / hybrid. One-sentence reason.
2. Model. Named checkpoint if neural.
3. Integration. Order of operations: tokenize → NER → coref → downstream task.
4. Evaluation. CoNLL F1 (MUC + B³ + CEAF-φ4 average) on held-out set + manual cluster review on 20 documents.

Refuse LLM-only coref for documents over 2,000 tokens without sliding-window merge. Refuse any pipeline that runs coref without a mention-level precision-recall report. Flag gender-heuristic systems deployed in demographically diverse text.
```

## แบบฝึกหัด (Exercises)

1. **ง่าย.** รัน rule-based resolver ใน `code/main.py` กับ 5 ย่อหน้าที่เขียนขึ้นเอง วัดความแม่นยำของการเชื่อม mention เทียบกับ ground truth
2. **ปานกลาง.** ใช้โมเดล neural coref ที่ pretrain แล้วกับบทความข่าว เทียบ cluster กับการ annotate ด้วยตัวเอง โมเดลพลาดตรงไหนบ้าง
3. **ยาก.** สร้าง pipeline NER ที่เสริมด้วย coref: รัน NER ก่อน แล้วรวมผ่าน coref cluster วัดการเพิ่มขึ้นของ entity coverage เทียบกับ NER อย่างเดียวบน 100 บทความ

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|-----------------|-----------------------|
| Mention | การอ้างถึง | span ของข้อความที่อ้างถึง entity (ชื่อ, สรรพนาม, noun phrase) |
| Antecedent | สิ่งที่ "it" หมายถึง | mention ที่มาก่อนหน้า ซึ่ง mention ถัดมาอ้างถึงร่วมกัน |
| Cluster | mention ทั้งหมดของ entity | เซตของ mention ที่อ้างถึง entity ในโลกจริงเดียวกัน |
| Anaphora | การอ้างถึงย้อนหลัง | mention ที่มาทีหลังอ้างถึงตัวที่มาก่อน ("he" → "John") |
| Cataphora | การอ้างถึงล่วงหน้า | mention ที่มาก่อนอ้างถึงตัวที่มาทีหลัง ("เมื่อเขามาถึง John ...") |
| Bridging | การอ้างถึงโดยนัย | "ฉันซื้อรถมาหนึ่งคัน ล้อของมันแย่มาก" (ล้อของรถคันนั้น) |
| CoNLL F1 | ตัวเลขบน leaderboard | ค่าเฉลี่ยของคะแนน F1 ของ MUC, B³, CEAF-φ4 |

## อ่านเพิ่มเติม (Further Reading)

- [Jurafsky & Martin, SLP3 บทที่ 26 — Coreference Resolution and Entity Linking](https://web.stanford.edu/~jurafsky/slp3/26.pdf) — บทในตำราหลักที่เป็นมาตรฐาน
- [Lee et al. (2017). End-to-end Neural Coreference Resolution](https://arxiv.org/abs/1707.07045) — แนวทาง span-based end-to-end
- [Joshi et al. (2020). SpanBERT](https://arxiv.org/abs/1907.10529) — การ pretrain ที่ช่วยให้ coref ดีขึ้น
- [Pradhan et al. (2012). CoNLL-2012 Shared Task](https://aclanthology.org/W12-4501/) — benchmark มาตรฐาน
- [Hobbs (1978). Resolving Pronoun References](https://www.sciencedirect.com/science/article/pii/0024384178900064) — งานคลาสสิกของแนวทาง rule-based
