# การสกัดความสัมพันธ์ (Relation Extraction) และการสร้าง Knowledge Graph (Relation Extraction & Knowledge Graph Construction)

> NER หา entity เจอแล้ว Entity linking ผูก entity เหล่านั้นเข้ากับฐานความรู้แล้ว ส่วน Relation extraction จะหา edge ที่เชื่อมระหว่าง entity เหล่านั้น Knowledge graph คือผลรวมของ node, edge และที่มาของข้อมูลทั้งหมด

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 5 · 06 (NER), Phase 5 · 25 (Entity Linking)
**Time:** ~60 minutes

## ปัญหา (The Problem)

นักวิเคราะห์อ่านประโยคว่า "Tim Cook became CEO of Apple in 2011." ได้ข้อเท็จจริงสี่ข้อ:

- `(Tim Cook, role, CEO)`
- `(Tim Cook, employer, Apple)`
- `(Tim Cook, start_date, 2011)`
- `(Apple, type, Organization)`

Relation Extraction (RE) แปลงข้อความอิสระให้เป็น triple แบบมีโครงสร้าง `(subject, relation, object)` เมื่อรวมผลทั้ง corpus คุณจะได้ knowledge graph และเมื่อรวมผลแล้วนำมา query ก็จะได้พื้นฐานสำหรับการให้เหตุผลใน RAG, การวิเคราะห์ข้อมูล หรือการตรวจสอบด้านการปฏิบัติตามกฎระเบียบ

ปัญหาในปี 2026 คือ LLM สกัดความสัมพันธ์อย่างกระตือรือร้นเกินไป พวกมันสร้าง triple ที่ข้อความต้นฉบับไม่ได้รองรับขึ้นมาเอง (hallucinate) ถ้าไม่มี provenance คุณจะแยกไม่ออกว่า triple ไหนจริง และไหนเป็นเรื่องแต่งที่ฟังดูสมเหตุสมผล คำตอบของปี 2026 คือ pipeline แบบ anchor-and-verify ในสไตล์ AEVS

## แนวคิด (The Concept)

![Text → triples → knowledge graph](../assets/relation-extraction.svg)

**รูปแบบของ triple** `(subject_entity, relation_type, object_entity)` ความสัมพันธ์มาจาก ontology แบบปิด (Wikidata properties, FIBO, UMLS) หรือชุดแบบเปิด (สไตล์ OpenIE ซึ่งอะไรก็ได้)

**แนวทางการสกัดสามแบบ**

1. **อิงกฎ / pattern** Hearst pattern: "X such as Y" → `(Y, isA, X)` รวมถึง regex ที่เขียนเอง เปราะบาง แต่แม่นยำและอธิบายได้
2. **Supervised classifier** เมื่อมี mention ของ entity สองตัวในประโยค ให้ทำนายความสัมพันธ์จากชุดที่กำหนดไว้ เทรนบน TACRED, ACE, KBP เป็นมาตรฐานช่วงปี 2015–2022
3. **Generative LLM** ใช้ prompt สั่งให้โมเดลสร้าง triple ออกมา ใช้งานได้ทันที แต่ต้องมี provenance ไม่เช่นนั้นจะ hallucinate ผลลัพธ์ที่ดูเหมือนจริงแต่ใช้ไม่ได้

**AEVS (Anchor-Extraction-Verification-Supplement, 2026)** framework ลด hallucination ที่ใช้อยู่ในปัจจุบัน:

- **Anchor** ระบุ span ของทุก entity และ span ของวลีความสัมพันธ์พร้อมตำแหน่งที่แน่นอน
- **Extract** สร้าง triple ที่เชื่อมโยงกับ anchor span
- **Verify** จับคู่ทุกองค์ประกอบของ triple กลับไปยังข้อความต้นฉบับ และปฏิเสธทุกอย่างที่ไม่มีหลักฐานรองรับ
- **Supplement** รอบตรวจ coverage เพื่อให้แน่ใจว่าไม่มี anchor span ใดตกหล่น

Hallucination ลดลงอย่างมาก ใช้ compute มากขึ้น แต่ตรวจสอบย้อนหลังได้

**ข้อแลกเปลี่ยนระหว่างแบบเปิดกับแบบปิด**

- **Ontology แบบปิด** รายการ property ที่กำหนดไว้ตายตัว (เช่น property กว่า 11,000 รายการของ Wikidata) คาดเดาได้ query ได้ แต่สร้างความสัมพันธ์ใหม่ได้ยาก
- **Open IE** วลีกริยาใดก็ตามกลายเป็นความสัมพันธ์ได้ recall สูง precision ต่ำ และ query ยุ่งยาก

KG ใน production มักผสมทั้งสองแบบ คือใช้ open IE เพื่อค้นหา แล้ว canonicalize ความสัมพันธ์ไปยัง ontology แบบปิดก่อนรวมเข้ากับกราฟหลัก

```figure
relation-triples
```

## เขียนเอง (Build It)

### ขั้นที่ 1: การสกัดแบบอิง pattern

```python
PATTERNS = [
    (r"(?P<s>[A-Z]\w+) (?:is|was) (?:a|an|the) (?P<o>[A-Z]?\w+)", "isA"),
    (r"(?P<s>[A-Z]\w+) (?:is|was) born in (?P<o>\w+)", "bornIn"),
    (r"(?P<s>[A-Z]\w+) works? (?:at|for) (?P<o>[A-Z]\w+)", "worksAt"),
    (r"(?P<s>[A-Z]\w+) founded (?P<o>[A-Z]\w+)", "founded"),
]
```

ดู `code/main.py` สำหรับ extractor ตัวอย่างฉบับเต็ม Hearst pattern ยังคงถูกใช้ใน pipeline เฉพาะโดเมน เพราะ debug ได้

### ขั้นที่ 2: การสกัดความสัมพันธ์ด้วย seq2seq แบบ supervised

```python
from transformers import AutoTokenizer, AutoModelForSeq2SeqLM

tok = AutoTokenizer.from_pretrained("Babelscape/rebel-large")
model = AutoModelForSeq2SeqLM.from_pretrained("Babelscape/rebel-large")

text = "Tim Cook was born in Alabama. He later became CEO of Apple."
encoded = tok(text, return_tensors="pt", truncation=True)
output = model.generate(**encoded, max_length=200)
decoded = tok.batch_decode(output, skip_special_tokens=False)
```

REBEL เป็นตัวสกัดความสัมพันธ์แบบ seq2seq ที่ใช้ BART โดยสร้าง triple ออกมาแทนการจำแนกคู่ entity รับข้อความเข้าไปแล้วได้ triple ออกมา โดยชื่อความสัมพันธ์มาจาก Wikidata properties สตริงที่ decode ออกมายังมีตัวบ่งชี้ `<triplet>`, `<subj>` และ `<obj>` ของ REBEL อยู่ ดังนั้นให้แยกสตริงตามตัวบ่งชี้เหล่านั้น (เหมือนที่ parser ใน model card ทำ) เพื่อให้ได้ record แบบ `(subject, relation, object)` โมเดลนี้ fine-tune บนข้อมูล distant-supervision และเป็น baseline แบบ open-weights มาตรฐาน

### ขั้นที่ 3: การสกัดด้วย LLM ผ่าน prompt พร้อม anchoring

```python
prompt = f"""Extract (subject, relation, object) triples from the text.
For each triple, include the exact character span in the source text.

Text: {text}

Output JSON:
[{{"subject": {{"text": "...", "span": [start, end]}},
   "relation": "...",
   "object": {{"text": "...", "span": [start, end]}}}}, ...]

Only include triples fully supported by the text. No inference beyond what is stated.
"""
```

ตรวจสอบทุก span ที่ได้กลับมากับข้อความต้นฉบับ ปฏิเสธทุกกรณีที่ `text[start:end] != triple_entity` นี่คือขั้น "verify" ของ AEVS ในรูปแบบที่เล็กที่สุด

### ขั้นที่ 4: Canonicalize ไปยัง ontology แบบปิด

```python
RELATION_MAP = {
    "is the CEO of": "P169",       # "chief executive officer"
    "was born in":   "P19",         # "place of birth"
    "founded":        "P112",       # "founded by" (inverted subject/object)
    "works at":       "P108",       # "employer"
}


def canonicalize(relation):
    rel_low = relation.lower().strip()
    if rel_low in RELATION_MAP:
        return RELATION_MAP[rel_low]
    return None   # drop unmapped open relations or route to manual review
```

Canonicalization มักกินงานวิศวกรรมถึง 60-80% จึงควรเผื่อเวลาและทรัพยากรไว้

### ขั้นที่ 5: สร้างกราฟขนาดเล็กและ query

```python
triples = extract(text)
graph = {}
for s, r, o in triples:
    graph.setdefault(s, []).append((r, o))


def neighbors(node, relation=None):
    return [(r, o) for r, o in graph.get(node, []) if relation is None or r == relation]


print(neighbors("Tim Cook", relation="P108"))    # -> [(P108, Apple)]
```

นี่คือหน่วยพื้นฐานของระบบ RAG-over-KG ทุกระบบ คุณขยายขนาดได้ด้วย RDF triple store (Blazegraph, Virtuoso), property graph (Neo4j) หรือ graph store ที่เสริมด้วย vector

## ข้อควรระวัง (Pitfalls)

- **ทำ coreference ก่อน RE** ในประโยค "He founded Apple" RE ต้องรู้ว่า "he" คือใคร ให้รัน coref ก่อน (บทที่ 24)
- **Entity canonicalization** "Apple Inc" กับ "Apple" ต้อง resolve ไปที่ node เดียวกัน ทำ entity linking ก่อน (บทที่ 25)
- **Triple ที่ hallucinate** LLM สร้าง triple ที่ข้อความไม่ได้รองรับ ต้องบังคับให้ตรวจสอบ span
- **Relation canonicalization drift** ความสัมพันธ์จาก Open IE ไม่สม่ำเสมอ ("was born in," "came from," "is a native of") ต้องรวมให้เป็น canonical id ไม่เช่นนั้นกราฟจะ query ไม่ได้
- **ข้อผิดพลาดด้านเวลา** "Tim Cook is CEO of Apple" ตอนนี้จริง แต่ในปี 2005 เป็นเท็จ ความสัมพันธ์จำนวนมากมีขอบเขตเวลา ให้ใช้ qualifier (`P580` เวลาเริ่มต้น, `P582` เวลาสิ้นสุดใน Wikidata)
- **โดเมนไม่ตรงกัน** REBEL เทรนบน Wikipedia ข้อความด้านกฎหมาย การแพทย์ และวิทยาศาสตร์มักต้องใช้โมเดล RE ที่ fine-tune ตามโดเมน

## ใช้งานจริง (Use It)

stack ของปี 2026:

| สถานการณ์ | ตัวเลือก |
|-----------|------|
| Production ที่ต้องเร็ว โดเมนทั่วไป | REBEL หรือ LlamaPred พร้อม Wikidata canonicalization |
| เฉพาะโดเมน (ชีวการแพทย์, กฎหมาย) | fine-tune ตามโดเมนในสไตล์ SciREX + ontology ที่กำหนดเอง |
| ใช้ LLM ผ่าน prompt และต้องตรวจสอบ output ได้ | AEVS pipeline: anchor → extract → verify → supplement |
| IE ข่าวปริมาณมาก | แบบผสมระหว่างอิง pattern กับ supervised |
| สร้าง KG ตั้งแต่ศูนย์ | Open IE + ขั้นตอน canonicalization ด้วยมือ |
| KG ที่มีมิติเวลา | สกัดพร้อม qualifier (เวลาเริ่ม/สิ้นสุด, point in time) |

รูปแบบการเชื่อมต่อ: NER → coref → entity linking → relation extraction → ontology mapping → โหลดเข้ากราฟ ทุกขั้นตอนเป็นจุดตรวจคุณภาพได้

## นำไปใช้งาน (Ship It)

บันทึกเป็น `outputs/skill-re-designer.md`:

```markdown
---
name: re-designer
description: Design a relation extraction pipeline with provenance and canonicalization.
version: 1.0.0
phase: 5
lesson: 26
tags: [nlp, relation-extraction, knowledge-graph]
---

Given a corpus (domain, language, volume) and downstream use (KG-RAG, analytics, compliance), output:

1. Extractor. Pattern-based / supervised / LLM / AEVS hybrid. Reason tied to precision vs recall target.
2. Ontology. Closed property list (Wikidata / domain) or open IE with canonicalization pass.
3. Provenance. Every triple carries source char-span + doc id. Non-negotiable for audit.
4. Merge strategy. Canonical entity id + relation id + temporal qualifiers; dedup policy.
5. Evaluation. Precision / recall on 200 hand-labelled triples + hallucination-rate on LLM-extracted sample.

Refuse any LLM-based RE pipeline without span verification (source provenance). Refuse open-IE output flowing into a production graph without canonicalization. Flag pipelines with no temporal qualifier on time-bounded relations (employer, spouse, position).
```

## แบบฝึกหัด (Exercises)

1. **ง่าย** รัน pattern extractor ใน `code/main.py` กับประโยคจากข่าว 5 ประโยค แล้วตรวจ precision ด้วยมือ
2. **กลาง** ใช้ REBEL (หรือ LLM ขนาดเล็ก) กับประโยคชุดเดียวกัน เปรียบเทียบ triple ที่ได้ extractor ตัวไหนมี precision สูงกว่า และตัวไหนมี recall สูงกว่า
3. **ยาก** เขียน AEVS pipeline: สกัดด้วย LLM แล้วตรวจสอบ span กับข้อความต้นฉบับ วัดอัตรา hallucination ก่อนและหลังขั้น verify บนประโยคสไตล์ Wikipedia 50 ประโยค

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนทั่วไปเรียกว่า | ความหมายจริง |
|------|-----------------|-----------------------|
| Triple | Subject-relation-object | `(s, r, o)` tuple ที่เป็นหน่วยพื้นฐานของ KG |
| Open IE | สกัดทุกอย่าง | วลีความสัมพันธ์แบบ open-vocabulary recall สูง precision ต่ำ |
| Closed ontology | schema ตายตัว | ชุดประเภทความสัมพันธ์ที่มีขอบเขตแน่นอน (Wikidata, UMLS, FIBO) |
| Canonicalization | ทำให้ทุกอย่างเป็นมาตรฐานเดียวกัน | แปลงชื่อและความสัมพันธ์ที่ปรากฏในข้อความให้เป็น canonical id |
| AEVS | การสกัดที่อิงหลักฐาน | pipeline แบบ Anchor-Extraction-Verification-Supplement (2026) |
| Provenance | ลิงก์ไปยังแหล่งข้อมูลต้นทาง | ทุก triple มี doc id + char-span ที่ชี้ไปยังต้นฉบับ |
| Distant supervision | label ราคาถูก | จัดแนวข้อความกับ KG ที่มีอยู่เพื่อสร้างข้อมูลสำหรับเทรน |

## อ่านเพิ่มเติม (Further Reading)

- [Mintz et al. (2009). Distant supervision for relation extraction without labeled data](https://www.aclweb.org/anthology/P09-1113.pdf) — งานวิจัยเรื่อง distant supervision
- [Huguet Cabot, Navigli (2021). REBEL: Relation Extraction By End-to-end Language generation](https://aclanthology.org/2021.findings-emnlp.204.pdf) — โมเดล RE แบบ seq2seq ที่ใช้งานหลัก
- [Wadden et al. (2019). Entity, Relation, and Event Extraction with Contextualized Span Representations (DyGIE++)](https://arxiv.org/abs/1909.03546) — joint IE
- [AEVS — Anchor-Extraction-Verification-Supplement framework](https://www.mdpi.com/2073-431X/15/3/178) — แนวทางลด hallucination ของปี 2026
- [Wikidata SPARQL tutorial](https://www.wikidata.org/wiki/Wikidata:SPARQL_tutorial) — การ query กราฟแบบมาตรฐาน
