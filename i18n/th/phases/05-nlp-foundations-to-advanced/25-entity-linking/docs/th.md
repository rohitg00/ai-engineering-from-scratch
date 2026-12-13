# Entity Linking และ Disambiguation (Entity Linking & Disambiguation)

> NER พบคำว่า "Paris" Entity linking จะตัดสินว่า: Paris ประเทศฝรั่งเศส? Paris Hilton? Paris รัฐเท็กซัส? Paris (เจ้าชายแห่งทรอย)? หากไม่มี linking knowledge graph ของคุณจะยังคลุมเครืออยู่
 
**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 5 · 06 (NER), Phase 5 · 24 (Coreference Resolution)
**Time:** ~60 minutes

## ปัญหา (The Problem)

ลองดูประโยคนี้: "Jordan beat the press." NER ของคุณระบุ "Jordan" เป็น PERSON ซึ่งถูกต้อง แต่ *Jordan คนไหน*?

- Michael Jordan (บาสเกตบอล)?
- Michael B. Jordan (นักแสดง)?
- Michael I. Jordan (อาจารย์ ML ที่ Berkeley ใช่ ความสับสนนี้เกิดขึ้นจริงในงานวิจัย ML)?
- Jordan (ประเทศจอร์แดน)?
- Jordan (ชื่อจริงภาษาฮีบรู)?

Entity linking (EL) คือการจับคู่แต่ละ mention กับ entry ที่ไม่ซ้ำกันใน knowledge base เช่น Wikidata, Wikipedia, DBpedia หรือ domain KB ของคุณ มี subtask สองส่วน:

1. **Candidate generation** เมื่อได้คำว่า "Jordan" KB entry ใดบ้างที่เป็นไปได้?
2. **Disambiguation** เมื่อดูจากบริบท candidate ไหนคือตัวที่ถูกต้อง?

ทั้งสองขั้นตอนเรียนรู้ได้ และทั้งคู่มีการวัด benchmark pipeline รวมนี้นิ่งมาเกือบทศวรรษแล้ว สิ่งที่เปลี่ยนไปคือคุณภาพของ disambiguator

## แนวคิด (The Concept)

![Entity linking pipeline: mention → candidates → disambiguated entity](../assets/entity-linking.svg)

**Candidate generation** เมื่อได้ surface form ของ mention ("Jordan") ให้ค้นหา candidate ใน alias index พจนานุกรม alias ของ Wikipedia ครอบคลุม named entity ส่วนใหญ่ เช่น "JFK" → John F. Kennedy, Jacqueline Kennedy, JFK airport, JFK (movie) index ทั่วไปจะคืน candidate 10-30 ตัวต่อ mention

**Disambiguation: สามแนวทาง**

1. **Prior + context (Milne & Witten, 2008)** `P(entity | mention) × context-similarity(entity, text)` ใช้งานได้ดี เร็ว และไม่ต้องเทรน
2. **Embedding-based (ESS / REL / Blink)** encode mention + context encode คำอธิบายของแต่ละ candidate เลือก cosine สูงสุด เป็นค่าเริ่มต้นในช่วงปี 2020-2024
3. **Generative (GENRE, 2021; LLM-based, 2023+)** decode ชื่อมาตรฐานของ entity ทีละ token มีการจำกัดด้วย trie ของชื่อ entity ที่ถูกต้อง เพื่อให้ output เป็น KB id ที่ถูกต้องแน่นอน

**End-to-end กับ pipeline** โมเดลสมัยใหม่ (ELQ, BLINK, ExtEnD, GENRE) รัน NER + candidate generation + disambiguation ในรอบเดียว แต่ระบบแบบ pipeline ยังครองการใช้งานจริงอยู่ เพราะคุณสามารถเปลี่ยนส่วนประกอบได้

### การวัดผลสองค่า

- **Mention recall (candidate gen)** สัดส่วนของ gold mention ที่ KB entry ที่ถูกต้องปรากฏอยู่ในรายการ candidate เป็นขีดจำกัดต่ำสุดของทั้ง pipeline
- **Disambiguation accuracy / F1** เมื่อมี candidate ที่ถูกต้อง top-1 ถูกบ่อยแค่ไหน

รายงานทั้งสองค่าเสมอ ระบบที่มี disambiguation 99% แต่ candidate recall 80% คือ pipeline ที่ได้ 80%

```figure
gx-entity-linking
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: สร้าง alias index จาก redirect ของ Wikipedia

```python
alias_to_entities = {
    "jordan": ["Q41421 (Michael Jordan)", "Q810 (Jordan, country)", "Q254110 (Michael B. Jordan)"],
    "paris":  ["Q90 (Paris, France)", "Q663094 (Paris, Texas)", "Q55411 (Paris Hilton)"],
    "apple":  ["Q312 (Apple Inc.)", "Q89 (apple, fruit)"],
}
```

ข้อมูล alias ของ Wikipedia มีประมาณ 18M คู่ (alias, entity) ดาวน์โหลดจาก Wikidata dumps แล้วเก็บเป็น inverted index

### ขั้นที่ 2: disambiguation ด้วยบริบท

```python
def disambiguate(mention, context, alias_index, entity_desc):
    candidates = alias_index.get(mention.lower(), [])
    if not candidates:
        return None, 0.0
    context_words = set(tokenize(context))
    best, best_score = None, -1
    for entity_id in candidates:
        desc_words = set(tokenize(entity_desc[entity_id]))
        union = len(context_words | desc_words)
        score = len(context_words & desc_words) / union if union else 0.0
        if score > best_score:
            best, best_score = entity_id, score
    return best, best_score
```

Jaccard overlap เป็นแค่ของเล่น ให้เปลี่ยนเป็น cosine similarity บน embedding (ดูเวอร์ชัน transformer ได้ที่ `code/main.py` ขั้นที่ 2)

### ขั้นที่ 3: embedding-based (แบบ BLINK)

```python
from sentence_transformers import SentenceTransformer
encoder = SentenceTransformer("sentence-transformers/all-MiniLM-L6-v2")

def embed_mention(text, mention_span):
    start, end = mention_span
    marked = f"{text[:start]} [MENTION] {text[start:end]} [/MENTION] {text[end:]}"
    return encoder.encode([marked], normalize_embeddings=True)[0]

def embed_entity(entity_id, description):
    return encoder.encode([f"{entity_id}: {description}"], normalize_embeddings=True)[0]
```

ตอนสร้าง index ให้ embed KB entity ทุกตัวครั้งเดียว ตอน query ให้ embed mention + บริบทหนึ่งครั้ง แล้วทำ dot product กับ candidate pool และเลือกค่าสูงสุด

### ขั้นที่ 4: generative entity linking (แนวคิด)

GENRE decode ชื่อบทความ Wikipedia ของ entity ทีละตัวอักษร constrained decoding (ดูบทที่ 20) ทำให้ output เป็นได้เฉพาะชื่อที่ถูกต้อง ผสานกับ trie ที่ backed ด้วย KB อย่างแน่นหนา ทายาทสมัยใหม่คือ REL-GEN และ EL ที่ prompt ด้วย LLM พร้อม structured output

```python
prompt = f"""Text: {text}
Mention: {mention}
List the best Wikipedia title for this mention.
Respond with JSON: {{"title": "..."}}"""
```

เมื่อรวมกับ whitelist (Outlines `choice`) นี่คือ EL pipeline ที่ง่ายที่สุดที่จะนำขึ้นใช้งานในปี 2026

### ขั้นที่ 5: ประเมินผลบน AIDA-CoNLL

AIDA-CoNLL คือ benchmark มาตรฐานของ EL ประกอบด้วยบทความ Reuters 1,393 บทความ, 34k mention และ entity จาก Wikipedia รายงาน in-KB accuracy (`P@1`) และอัตราการตรวจจับ NIL แบบ out-of-KB

## ข้อผิดพลาดที่ควรระวัง (Pitfalls)

- **การจัดการ NIL** mention บางตัวไม่อยู่ใน KB (entity ใหม่ หรือบุคคลที่ไม่ค่อยเป็นที่รู้จัก) ระบบต้อง predict NIL แทนที่จะเดาเป็น entity ที่ผิด และต้องวัดแยกต่างหาก
- **Mention boundary errors** NER ต้นทางพลาดช่วงข้อความบางส่วน (เช่น "Bank of America" ถูก tag แค่ "Bank") ทำให้ EL recall ลดลง
- **Popularity bias** ระบบที่เทรนแล้วมักทำนาย entity ที่พบบ่อยมากเกินไป mention "Michael I. Jordan" ในงานวิจัย ML มักถูกเชื่อมไปยัง Jordan นักบาสเกตบอล
- **Cross-lingual EL** การแมป mention ในข้อความภาษาจีนไปยัง entity ของ Wikipedia ภาษาอังกฤษ ต้องใช้ multilingual encoder หรือขั้นตอนแปลภาษา
- **KB staleness** บริษัท เหตุการณ์ และบุคคลใหม่ ไม่อยู่ใน Wikipedia dump ของปีที่แล้ว pipeline ที่ใช้งานจริงต้องมี refresh loop

## การนำไปใช้ (Use It)

stack ของปี 2026:

| สถานการณ์ | เลือก |
|-----------|------|
| ภาษาอังกฤษทั่วไป + Wikipedia | BLINK หรือ REL |
| Cross-lingual, KB = Wikipedia | mGENRE |
| เหมาะกับ LLM, mention ไม่กี่ตัวต่อวัน | Prompt Claude/GPT-4 พร้อมรายการ candidate + JSON ที่จำกัด |
| KB เฉพาะโดเมน (การแพทย์, กฎหมาย) | BERT แบบกำหนดเองที่มี KB-aware retrieval + fine-tune บนชุดข้อมูลแบบ AIDA ของโดเมน |
| latency ต่ำมาก | ใช้ exact-match prior อย่างเดียว (baseline ของ Milne-Witten) |
| SOTA เชิงวิจัย | GENRE / ExtEnD / generative LLM-EL |

รูปแบบที่ใช้งานจริงในปี 2026: NER → coref → EL กับแต่ละ mention → รวม cluster ให้เหลือ canonical entity หนึ่งตัวต่อ cluster output คือ KB id หนึ่งตัวต่อ entity ในเอกสาร ไม่ใช่หนึ่งตัวต่อ mention

## นำขึ้นใช้งาน (Ship It)

บันทึกเป็น `outputs/skill-entity-linker.md`:

```markdown
---
name: entity-linker
description: Design an entity linking pipeline — KB, candidate generator, disambiguator, evaluation.
version: 1.0.0
phase: 5
lesson: 25
tags: [nlp, entity-linking, knowledge-graph]
---

Given a use case (domain KB, language, volume, latency budget), output:

1. Knowledge base. Wikidata / Wikipedia / custom KB. Version date. Refresh cadence.
2. Candidate generator. Alias-index, embedding, or hybrid. Target mention recall @ K.
3. Disambiguator. Prior + context, embedding-based, generative, or LLM-prompted.
4. NIL strategy. Threshold on top score, classifier, or explicit NIL candidate.
5. Evaluation. Mention recall @ 30, top-1 accuracy, NIL-detection F1 on held-out set.

Refuse any EL pipeline without a mention-recall baseline (you cannot evaluate a disambiguator without knowing candidate gen surfaced the right entity). Refuse any pipeline using LLM-prompted EL without constrained output to valid KB ids. Flag systems where popularity bias affects minority entities (e.g. name-clashes) without domain fine-tuning.
```

## แบบฝึกหัด (Exercises)

1. **Easy.** เขียน prior+context disambiguator ใน `code/main.py` บน 10 mention ที่กำกวม (Paris, Jordan, Apple) ติด label entity ที่ถูกต้องด้วยมือ แล้ววัด accuracy
2. **Medium.** encode mention ที่กำกวม 50 ตัวด้วย sentence transformer embed คำอธิบายของแต่ละ candidate เปรียบเทียบ embedding-based disambiguation กับ Jaccard context overlap
3. **Hard.** สร้าง domain KB ขนาด 1k entity (เช่น พนักงานและสินค้าในบริษัทของคุณ) เขียน NER + EL แบบ end-to-end วัด precision และ recall บน 100 ประโยคที่ซ่อนไว้ (held-out)

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริง |
|------|-----------------|-----------------------|
| Entity linking (EL) | เชื่อมกับ Wikipedia | จับคู่ mention กับ KB entry ที่ไม่ซ้ำกัน |
| Candidate generation | มันอาจเป็นใครได้บ้าง? | คืนรายการสั้นของ KB entry ที่เป็นไปได้สำหรับ mention |
| Disambiguation | เลือกตัวที่ถูก | ให้คะแนน candidate จากบริบท แล้วเลือกตัวที่ชนะ |
| Alias index | ตารางค้นหา | แมปจาก surface form → candidate entity |
| NIL | ไม่อยู่ใน KB | การทำนายอย่างชัดเจนว่าไม่มี KB entry ไหนตรงกัน |
| KB | Knowledge base | Wikidata, Wikipedia, DBpedia หรือ domain KB ของคุณ |
| AIDA-CoNLL | benchmark | บทความ Reuters 1,393 บทความพร้อม gold entity link |

## อ่านเพิ่มเติม (Further Reading)

- [Milne, Witten (2008). Learning to Link with Wikipedia](https://researchcommons.waikato.ac.nz/entities/publication/b9a0b520-abc5-47c5-a86a-da6c579893ab) — แนวทาง prior+context ที่เป็นพื้นฐาน
- [Wu et al. (2020). Zero-shot Entity Linking with Dense Entity Retrieval (BLINK)](https://arxiv.org/abs/1911.03814) — ตัวหลักที่ใช้งานกันทั่วไปแบบ embedding-based
- [De Cao et al. (2021). Autoregressive Entity Retrieval (GENRE)](https://arxiv.org/abs/2010.00904) — generative EL ที่มี constrained decoding
- [Hoffart et al. (2011). Robust Disambiguation of Named Entities in Text (AIDA)](https://www.aclweb.org/anthology/D11-1072.pdf) — เปเปอร์ benchmark
- [REL: An Entity Linker Standing on the Shoulders of Giants (2020)](https://arxiv.org/abs/2006.01969) — stack ที่ใช้งานจริงและเปิดให้ใช้ฟรี
