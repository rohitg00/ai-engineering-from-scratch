# การติดตามสถานะบทสนทนา (Dialogue State Tracking)

> "ฉันอยากได้ร้านอาหารราคาถูกทางเหนือ... จริงๆ ขอเปลี่ยนเป็นราคาปานกลาง... และเพิ่มอิตาเลียน" สามเทิร์น สามครั้งที่สถานะต้องอัปเดต DST ทำให้ dictionary ของ slot-value ตรงกันอยู่เสมอ การจองจึงทำงานได้

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 5 · 17 (Chatbots), Phase 5 · 20 (Structured Outputs)
**Time:** ~75 minutes

## ปัญหา (The Problem)

ในระบบ task-oriented dialogue เป้าหมายของผู้ใช้ถูกเข้ารหัสเป็นชุดของ slot-value pairs: `{cuisine: italian, area: north, price: moderate}` ทุกเทิร์นของผู้ใช้สามารถเพิ่ม เปลี่ยน หรือลบ slot ได้ ระบบต้องอ่านบทสนทนาทั้งหมดและ output สถานะปัจจุบันให้ถูกต้อง

หากพลาดแค่ slot เดียว ระบบอาจจองร้านผิด จองเที่ยวบินผิด หรือตัดบัตรผิดใบ DST คือจุดเชื่อมระหว่างสิ่งที่ผู้ใช้พูดกับสิ่งที่ backend ทำจริง

ทำไมเรื่องนี้ยังสำคัญในปี 2026 แม้จะมี LLM:

- โดเมนที่ต้องคำนึงถึงการปฏิบัติตามกฎ (ธนาคาร สุขภาพ การจองตั๋วเครื่องบิน) ต้องใช้ค่า slot ที่กำหนดแน่นอน ไม่ใช่การสร้างแบบอิสระ
- Agent ที่ใช้เครื่องมือยังต้องแก้ slot ให้เสร็จก่อนเรียก API
- การแก้ไขข้ามหลายเทิร์นยากกว่าที่คิด: "จริงๆ ไม่ใช่ ขอเป็นวันพฤหัสบดี"

Pipeline สมัยใหม่คือ แนวคิด DST แบบคลาสสิก + LLM extractor + guardrail สำหรับ structured output

## แนวคิด (The Concept)

![DST: dialog history → slot-value state](../assets/dst.svg)

**โครงสร้างงาน.** Schema กำหนด domain (restaurant, hotel, taxi) และ slot ของแต่ละ domain (cuisine, area, price, people) แต่ละ slot อาจว่างเปล่า มีค่าที่เลือกจากชุดปิด (price: {cheap, moderate, expensive}) หรือเป็นค่าอิสระ (name: "The Copper Kettle")

**สองรูปแบบของ DST.**

- **Classification.** สำหรับแต่ละคู่ (slot, candidate_value) ทำนายว่าใช่/ไม่ใช่ ใช้ได้กับ slot ที่มี vocabulary ปิด เป็นแนวทางมาตรฐานก่อนปี 2020
- **Generation.** จากบทสนทนา สร้างค่า slot เป็นข้อความอิสระ ใช้ได้กับ slot ที่มี vocabulary เปิด เป็นค่าเริ่มต้นสมัยใหม่

**Metric.** Joint Goal Accuracy (JGA) — สัดส่วนของเทิร์นที่ *ทุก* slot ถูกต้อง เป็นแบบทั้งหมดหรือไม่มีเลย ผลลัพธ์บนลีดเดอร์บอร์ด MultiWOZ 2.4 อยู่ราว 83% ในปี 2026

**สถาปัตยกรรม.**

1. **Rule-based (slot regex + keyword).** ใช้เป็น baseline ที่แข็งแรงสำหรับโดเมนแคบ ดีบักได้ง่าย
2. **TripPy / BERT-DST.** Copy-based generation ที่ใช้ BERT encode เป็นมาตรฐานก่อนยุค LLM
3. **LDST (LLaMA + LoRA).** LLM ที่ปรับด้วย instruction พร้อม domain-slot prompting ได้คุณภาพระดับ ChatGPT บน MultiWOZ 2.4
4. **Ontology-free (2024–26).** ข้าม schema ไปเลย สร้างชื่อ slot และค่าโดยตรง รองรับโดเมนเปิด
5. **Prompt + structured output (2024–26).** LLM ที่ใช้ Pydantic schema + constrained decoding เขียนแค่ 5 บรรทัด พร้อมใช้งานจริง

### ความผิดพลาดแบบคลาสสิก

- **Co-reference across turns.** "Let's stay with the first option." ต้องระบุให้ได้ว่าหมายถึงตัวเลือกไหน
- **Over-write vs append.** ผู้ใช้พูดว่า "add Italian" คุณจะแทนที่ cuisine หรือต่อท้าย
- **Implicit confirmations.** "OK cool" — นั่นหมายถึงยอมรับการจองที่เสนอไปหรือเปล่า
- **Correction.** "Actually make it 7 pm." ต้องอัปเดตเวลาโดยไม่ลบ slot อื่น
- **Coreference to previous system utterance.** "Yes, that one." "that" คืออะไร

```figure
n5-slot-tracker
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: slot extractor แบบ rule-based

ดู `code/main.py` Regex และพจนานุกรมคำพ้องครอบคลุมประโยคมาตรฐานได้ 70% ในโดเมนแคบ:

```python
CUISINE_SYNONYMS = {
    "italian": ["italian", "pasta", "pizza", "italy"],
    "chinese": ["chinese", "chow mein", "noodles"],
}


def extract_cuisine(utterance):
    for canonical, synonyms in CUISINE_SYNONYMS.items():
        if any(syn in utterance.lower() for syn in synonyms):
            return canonical
    return None
```

เปราะบางเมื่อออกนอก vocabulary มาตรฐาน แต่ใช้ได้ดีกับการยืนยัน slot ที่กำหนดแน่นอน

### ขั้นที่ 2: loop อัปเดตสถานะ

```python
def update_state(state, utterance):
    new_state = dict(state)
    for slot, extractor in SLOT_EXTRACTORS.items():
        value = extractor(utterance)
        if value is not None:
            new_state[slot] = value
    for slot in NEGATION_CLEARS:
        if is_negated(utterance, slot):
            new_state[slot] = None
    return new_state
```

สามข้อที่ต้องเป็นจริงเสมอ:

- ห้ามรีเซ็ต slot ที่ผู้ใช้ไม่ได้แตะต้อง
- การปฏิเสธอย่างชัดเจน ("ไม่เอาอาหารแล้ว") ต้องล้างค่า
- การแก้ไขของผู้ใช้ ("จริงๆ...") ต้องเขียนทับ ไม่ใช่ต่อท้าย

### ขั้นที่ 3: DST ที่ขับเคลื่อนด้วย LLM พร้อม structured output

```python
from pydantic import BaseModel
from typing import Literal, Optional
import instructor

class RestaurantState(BaseModel):
    cuisine: Optional[Literal["italian", "chinese", "indian", "thai", "any"]] = None
    area: Optional[Literal["north", "south", "east", "west", "center"]] = None
    price: Optional[Literal["cheap", "moderate", "expensive"]] = None
    people: Optional[int] = None
    day: Optional[str] = None


def llm_dst(history, llm):
    prompt = f"""You track the slot values of a restaurant booking across turns.
Dialogue so far:
{render(history)}

Update the state based on the latest user turn. Output only the JSON state."""
    return llm(prompt, response_model=RestaurantState)
```

Instructor + Pydantic รับประกันว่าได้ state object ที่ถูกต้อง ไม่ต้องใช้ regex ไม่มีปัญหา schema ไม่ตรงกัน และไม่มี slot ที่ LLM สร้างขึ้นเอง

### ขั้นที่ 4: ประเมินผล JGA

```python
def joint_goal_accuracy(predicted_states, gold_states):
    correct = sum(1 for p, g in zip(predicted_states, gold_states) if p == g)
    return correct / len(predicted_states)
```

ปรับเทียบ: ระบบของคุณถูกต้องทุก slot ในสัดส่วนเท่าไรของเทิร์น สำหรับ MultiWOZ 2.4 ระบบชั้นนำในปี 2026 ได้ 80-83% ระบบ in-domain ของคุณควรทำได้มากกว่านั้นบน vocabulary แคบของคุณ ไม่เช่นนั้น baseline ของ LLM จะชนะ

### ขั้นที่ 5: การจัดการการแก้ไข

```python
CORRECTION_CUES = {"actually", "no wait", "on second thought", "change that to"}


def is_correction(utterance):
    return any(cue in utterance.lower() for cue in CORRECTION_CUES)
```

เมื่อตรวจพบการแก้ไข ให้เขียนทับ slot ที่อัปเดตล่าสุดแทนการต่อท้าย การทำให้ถูกต้องทำได้ยากโดยไม่มี LLM ช่วย รูปแบบสมัยใหม่คือให้ LLM สร้าง state ทั้งหมดใหม่จากประวัติเสมอ แทนการอัปเดตทีละส่วน วิธีนี้จัดการการแก้ไขได้โดยธรรมชาติ

## ข้อผิดพลาดที่พบบ่อย (Pitfalls)

- **Full-history regeneration cost.** การให้ LLM สร้าง state ใหม่ทุกเทิร์นทำให้ใช้ $O(n^2)$ token ทั้งหมด จำกัดประวัติหรือสรุปเทิร์นเก่า
- **Schema drift.** การเพิ่ม slot ใหม่ภายหลังทำให้ข้อมูลเทรนเก่าใช้ไม่ได้ ควรกำกับเวอร์ชันของ schema
- **Case sensitivity.** "Italian" "italian" และ "ITALIAN" ต้อง normalize ให้เหมือนกันทุกที่
- **Implicit inheritance.** หากผู้ใช้เคยระบุ "for 4 people" แล้วขอเวลาอื่นในภายหลัง ไม่ควรล้างค่าจำนวนคน ส่งประวัติทั้งหมดเสมอ
- **Free-form vs closed-set.** ชื่อ เวลา และที่อยู่ต้องใช้ slot แบบอิสระ ส่วน cuisine และ area เป็นแบบปิด ให้ใช้ทั้งสองแบบผสมกันใน schema

## การนำไปใช้ (Use It)

Stack ปี 2026:

| สถานการณ์ | แนวทาง |
|-----------|----------|
| โดเมนแคบ (หนึ่งหรือสอง intent) | Rule-based + regex |
| โดเมนกว้าง มีข้อมูลที่ติดป้ายกำกับ | LDST (LLaMA + LoRA บนข้อมูลแบบ MultiWOZ) |
| โดเมนกว้าง ไม่มีป้ายกำกับ พร้อมขึ้น production | LLM + Instructor + Pydantic schema |
| เสียงพูด / voice | ASR + normalizer + LLM-DST |
| flow การจองหลายโดเมน | LLM ที่ชี้นำด้วย schema พร้อม Pydantic model แยกตามโดเมน |
| ต้องคำนึงถึงการปฏิบัติตามกฎ | Rule-based เป็นหลัก มี LLM เป็นทางสำรองพร้อม flow การยืนยัน |

## นำขึ้นใช้งานจริง (Ship It)

บันทึกเป็น `outputs/skill-dst-designer.md`:

```markdown
---
name: dst-designer
description: Design a dialogue state tracker — schema, extractor, update policy, evaluation.
version: 1.0.0
phase: 5
lesson: 29
tags: [nlp, dialogue, task-oriented]
---

Given a use case (domain, languages, vocab openness, compliance needs), output:

1. Schema. Domain list, slots per domain, open vs closed vocabulary per slot.
2. Extractor. Rule-based / seq2seq / LLM-with-Pydantic. Reason.
3. Update policy. Regenerate-whole-state / incremental; correction handling; negation handling.
4. Evaluation. Joint Goal Accuracy on a held-out dialogue set, slot-level precision/recall, confusion on the hardest slot.
5. Confirmation flow. When to explicitly ask the user to confirm (destructive actions, low-confidence extractions).

Refuse LLM-only DST for compliance-sensitive slots without a rule-based secondary check. Refuse any DST that cannot roll back a slot on user correction. Flag schemas without version tags.
```

## แบบฝึกหัด (Exercises)

1. **ง่าย.** สร้าง rule-based state tracker ใน `code/main.py` สำหรับ 3 slot (cuisine, area, price) ทดสอบกับบทสนทนาที่เขียนเองจำนวน 10 ชุด วัดค่า JGA
2. **ปานกลาง.** ใช้ชุดข้อมูลเดิมกับ Instructor + Pydantic + LLM ขนาดเล็ก เปรียบเทียบค่า JGA ตรวจดูเทิร์นที่ยากที่สุด
3. **ยาก.** สร้างทั้งสองแบบและ route: ใช้ rule-based เป็นหลัก และใช้ LLM เป็นทางสำรองเมื่อ rule-based ส่งออก slot น้อยกว่า 2 ตัวด้วย confidence วัดค่า JGA รวมและต้นทุน inference ต่อเทิร์น

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูดกัน | ความหมายจริง |
|------|-----------------|-----------------------|
| DST | Dialogue state tracking | รักษา dictionary ของ slot-value ให้คงอยู่ข้ามเทิร์นของบทสนทนา |
| Slot | หน่วยของ intent ของผู้ใช้ | พารามิเตอร์ที่มีชื่อซึ่ง backend ต้องการ (cuisine, date) |
| Domain | ขอบเขตของงาน | Restaurant, hotel, taxi — ชุดของ slot |
| JGA | Joint Goal Accuracy | สัดส่วนของเทิร์นที่ทุก slot ถูกต้อง เป็นแบบทั้งหมดหรือไม่มีเลย |
| MultiWOZ | benchmark | ชุดข้อมูล WOZ หลายโดเมน เป็นมาตรฐานการประเมิน DST |
| Ontology-free DST | ไม่มี schema | สร้างชื่อ slot และค่าโดยตรง ไม่มีรายการคงที่ |
| Correction | "จริงๆ..." | เทิร์นที่เขียนทับ slot ที่เคยถูกกรอกไว้ |

## อ่านเพิ่มเติม (Further Reading)

- [Budzianowski et al. (2018). MultiWOZ — A Large-Scale Multi-Domain Wizard-of-Oz](https://arxiv.org/abs/1810.00278) — เบนช์มาร์กมาตรฐาน
- [Feng et al. (2023). Towards LLM-driven Dialogue State Tracking (LDST)](https://arxiv.org/abs/2310.14970) — การ instruction tuning ด้วย LLaMA + LoRA สำหรับ DST
- [Heck et al. (2020). TripPy — A Triple Copy Strategy for Value Independent Neural Dialog State Tracking](https://arxiv.org/abs/2005.02877) — โมเดล DST แบบ copy-based ที่ใช้งานหลัก
- [King, Flanigan (2024). Unsupervised End-to-End Task-Oriented Dialogue with LLMs](https://arxiv.org/abs/2404.10753) — TOD แบบ unsupervised end-to-end ที่ใช้ EM
- [MultiWOZ leaderboard](https://github.com/budzianowski/multiwoz) — ผลลัพธ์ DST มาตรฐาน
