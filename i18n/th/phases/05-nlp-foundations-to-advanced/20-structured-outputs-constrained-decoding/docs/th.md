# Structured Outputs & Constrained Decoding

> ขอให้ LLM ส่ง JSON กลับมา ส่วนใหญ่แล้วจะได้ JSON แต่ในระบบจริง "ส่วนใหญ่" คือปัญหา Constrained decoding เปลี่ยน "ส่วนใหญ่" ให้เป็น "ทุกครั้ง" ด้วยการแก้ logits ก่อนทำ sampling

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 5 · 17 (Chatbots), Phase 5 · 19 (Subword Tokenization)
**Time:** ~60 minutes

## ปัญหา (The Problem)

classifier สั่ง LLM ว่า "ส่งกลับมาหนึ่งในค่าต่อไปนี้ {positive, negative, neutral}" โมเดลตอบกลับมาว่า "The sentiment is positive — this review is overwhelmingly favorable because the customer explicitly states that they ..." parser ของคุณพัง และค่า F1 ของ classifier เป็น 0.0

การ generate แบบอิสระไม่ใช่สัญญา มันเป็นแค่คำแนะนำ ระบบที่ใช้งานจริงต้องมีสัญญา

ในปี 2026 มีสามระดับ

1. **Prompting.** ขอดีๆ เช่น "Return only the JSON object" วิธีนี้ใช้ได้ประมาณ 80% กับโมเดล frontier แต่กับโมเดลขนาดเล็กจะได้น้อยกว่านั้น
2. **Native structured output APIs.** OpenAI `response_format`, Anthropic tool use, Gemini JSON mode เชื่อถือได้กับ schema ที่รองรับ แต่ผูกติดกับ vendor
3. **Constrained decoding.** แก้ logits ในทุกขั้นของการ generate เพื่อให้โมเดล *ไม่สามารถ* ส่ง token ที่ไม่ถูกต้องออกมาได้ ถูกต้อง 100% ตั้งแต่ตอนสร้าง ใช้ได้กับโมเดล local ทุกตัว

บทเรียนนี้จะสร้างความเข้าใจให้ทั้งสามระดับ และบอกว่าควรเลือกใช้อันไหนเมื่อไร

## แนวคิด (The Concept)

![Constrained decoding masking invalid tokens at each step](../assets/constrained-decoding.svg)

**Constrained decoding ทำงานอย่างไร** ในแต่ละขั้นของการ generate LLM จะให้ logit vector สำหรับ vocabulary ทั้งหมด (~100k token) *logit processor* อยู่ระหว่างโมเดลกับ sampler มันคำนวณว่า token ไหนถูกต้องตามตำแหน่งปัจจุบันใน grammar เป้าหมาย ไม่ว่าจะเป็น JSON Schema, regex หรือ context-free grammar แล้วตั้งค่า logits ของ token ที่ไม่ถูกต้องทั้งหมดเป็น negative infinity softmax ที่คำนวณจาก logits ที่เหลือจะกระจายความน่าจะเป็นไปยังการต่อที่ถูกต้องเท่านั้น

การใช้งานในปี 2026 มีดังนี้

- **Outlines.** แปลง JSON Schema หรือ regex ให้เป็น finite-state machine ทุก token จะมีการค้นหา $O(1)$ valid-next-token FSM จึงต้องทำ recursive schema ให้แบนก่อน
- **XGrammar / llguidance.** engine สำหรับ context-free grammar รองรับ recursive JSON Schema และ overhead ตอน decoding แทบเป็นศูนย์ OpenAI ให้เครดิต llguidance ในการพัฒนา structured output ปี 2025 ของพวกเขา
- **vLLM guided decoding.** มี `guided_json`, `guided_regex`, `guided_choice`, `guided_grammar` ในตัว ผ่าน backend ของ Outlines, XGrammar หรือ lm-format-enforcer
- **Instructor.** wrapper ที่ใช้ Pydantic กับ LLM ตัวไหนก็ได้ retry เมื่อ validation ไม่ผ่าน ใช้ได้กับหลาย provider แต่ไม่ได้แก้ logits มันอาศัย retry และ prompt ที่รู้เรื่อง structured output

### ผลลัพธ์ที่ขัดกับสัญชาตญาณ

Constrained decoding มักเร็วกว่าการ generate แบบไม่มีข้อจำกัด มีสองเหตุผล ข้อแรก มันลดพื้นที่ค้นหา token ถัดไป ข้อที่สอง การ implement ที่ดีจะข้ามการ generate token สำหรับ token ที่ถูกบังคับ (โครงสร้างอย่าง `{"name": "` ที่ทุก byte ถูกกำหนดไว้แล้ว)

### ข้อผิดพลาดที่ทำให้คุณเสียหาย

ลำดับของ field สำคัญ ถ้าใส่ `answer` ไว้ก่อน `reasoning` โมเดลจะตัดสินคำตอบก่อนที่จะคิด JSON ถูกต้อง แต่คำตอบผิด และไม่มี validation ใดจับได้

```json
// BAD
{"answer": "yes", "reasoning": "because ..."}

// GOOD
{"reasoning": "... therefore ...", "answer": "yes"}
```

ลำดับ field ใน schema คือเรื่องของตรรกะ ไม่ใช่เรื่องของการจัดรูปแบบ

```figure
constrained-decoder
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: regex-constrained generation ตั้งแต่ศูนย์

ดู `code/main.py` สำหรับการ implement FSM แบบ standalone แนวคิดหลักใน 30 บรรทัด:

```python
def mask_logits(logits, valid_token_ids):
    mask = [float("-inf")] * len(logits)
    for tid in valid_token_ids:
        mask[tid] = logits[tid]
    return mask


def generate_constrained(model, tokenizer, prompt, fsm):
    ids = tokenizer.encode(prompt)
    state = fsm.initial_state
    while not fsm.is_accept(state):
        logits = model.next_token_logits(ids)
        valid = fsm.valid_tokens(state, tokenizer)
        logits = mask_logits(logits, valid)
        tok = sample(logits)
        ids.append(tok)
        state = fsm.transition(state, tok)
    return tokenizer.decode(ids)
```

FSM ติดตามว่าส่วนไหนของ grammar ที่เราทำให้ครบแล้ว `valid_tokens(state, tokenizer)` คำนวณว่า token ใดใน vocabulary ที่สามารถ advance FSM ได้โดยไม่ออกจาก accepting path

### ขั้นที่ 2: Outlines สำหรับ JSON Schema

```python
from pydantic import BaseModel
from typing import Literal
import outlines


class Review(BaseModel):
    sentiment: Literal["positive", "negative", "neutral"]
    confidence: float
    evidence_span: str


model = outlines.models.transformers("meta-llama/Llama-3.2-3B-Instruct")
generator = outlines.generate.json(model, Review)

result = generator("Classify: 'The wait staff was attentive and the food arrived hot.'")
print(result)
# Review(sentiment='positive', confidence=0.93, evidence_span='attentive ... hot')
```

ไม่มี validation error เลย ไม่ว่าเมื่อไร FSM ทำให้ output ที่ไม่ถูกต้องเข้าถึงไม่ได้

### ขั้นที่ 3: Instructor สำหรับ Pydantic ที่ไม่ผูกกับ provider

```python
import instructor
from anthropic import Anthropic
from pydantic import BaseModel, Field


class Invoice(BaseModel):
    vendor: str
    total_usd: float = Field(ge=0)
    line_items: list[str]


client = instructor.from_anthropic(Anthropic())
invoice = client.messages.create(
    model="claude-opus-4-7",
    max_tokens=1024,
    response_model=Invoice,
    messages=[{"role": "user", "content": "Extract from: 'Acme Corp $420. Widget, Gizmo.'"}],
)
```

กลไกต่างออกไป Instructor ไม่แตะ logits มันจัดรูปแบบ schema ลงใน prompt, parse output และ retry เมื่อ validation ไม่ผ่าน (ค่าเริ่มต้น 3 ครั้ง) ใช้ได้กับทุก provider การ retry เพิ่ม latency และค่าใช้จ่าย จุดขายคือการพกพาข้าม provider ได้

### ขั้นที่ 4: native vendor APIs

```python
from openai import OpenAI

client = OpenAI()
response = client.responses.create(
    model="gpt-5",
    input=[{"role": "user", "content": "Classify: 'The food was cold.'"}],
    text={"format": {"type": "json_schema", "name": "sentiment",
          "schema": {"type": "object", "required": ["sentiment"],
                     "properties": {"sentiment": {"type": "string",
                                                  "enum": ["positive", "negative", "neutral"]}}}}},
)
print(response.output_parsed)
```

เป็น constrained decoding ที่ทำงานฝั่ง server ความเชื่อถือได้เทียบเท่า Outlines สำหรับ schema ที่รองรับ ไม่ต้องจัดการโมเดล local แต่ผูกคุณไว้กับ vendor

## ข้อควรระวัง (Pitfalls)

- **Recursive schema.** Outlines จะแบน recursion ให้เป็นความลึกคงที่ output แบบ tree (คอมเมนต์ซ้อนกัน, AST) ต้องใช้ XGrammar หรือ llguidance (ที่ใช้ CFG)
- **Enum ขนาดใหญ่.** enum ที่มี 10,000 ตัวเลือกจะคอมไพล์ช้าหรือ timeout ให้เปลี่ยนไปใช้ retriever คือทำนาย top-k candidate ก่อน แล้วค่อย constrain ให้อยู่ในตัวเลือกเหล่านั้น
- **Grammar เข้มงวดเกินไป.** ถ้าบังคับ `date: "YYYY-MM-DD"` ด้วย regex โมเดลจะส่ง `"unknown"` สำหรับวันที่ที่หายไปไม่ได้ โมเดลจะแก้ปัญหาด้วยการแต่งวันที่ขึ้นมา ให้อนุญาต `null` หรือ sentinel แทน
- **การตัดสินใจก่อนเวลา.** ดูข้อผิดพลาดเรื่องลำดับ field ด้านบน ให้ใส่การให้เหตุผลไว้ก่อนเสมอ
- **JSON mode ของ vendor โดยไม่มี schema.** JSON mode แบบเดิมรับประกันแค่ว่า JSON ถูกต้อง ไม่ได้รับประกันว่าถูกต้อง *สำหรับงานของคุณ* ให้ระบุ schema เต็มรูปแบบเสมอ

## การนำไปใช้ (Use It)

stack ปี 2026:

| สถานการณ์ | เลือก |
|-----------|------|
| โมเดลของ OpenAI/Anthropic/Google, schema ง่าย | Native vendor structured output |
| ทุก provider, workflow แบบ Pydantic, รับ retry ได้ | Instructor |
| โมเดล local, ต้องการความถูกต้อง 100%, schema แบบแบน | Outlines (FSM) |
| โมเดล local, schema แบบ recursive | XGrammar หรือ llguidance |
| inference server ที่โฮสต์เอง | vLLM guided decoding |
| batch processing ที่รับ retry ได้ | Instructor + โมเดลที่ถูกที่สุด |

## นำไปใช้งานจริง (Ship It)

บันทึกเป็น `outputs/skill-structured-output-picker.md`:

```markdown
---
name: structured-output-picker
description: Choose a structured output approach, schema design, and validation plan.
version: 1.0.0
phase: 5
lesson: 20
tags: [nlp, llm, structured-output]
---

Given a use case (provider, latency budget, schema complexity, failure tolerance), output:

1. Mechanism. Native vendor structured output, Instructor retries, Outlines FSM, or XGrammar CFG. One-sentence reason.
2. Schema design. Field order (reasoning first, answer last), nullable fields for "unknown", enum vs regex, required fields.
3. Failure strategy. Max retries, fallback model, graceful `null` handling, out-of-distribution refusal.
4. Validation plan. Schema compliance rate (target 100%), semantic validity (LLM-judge), field-coverage rate, latency p50/p99.

Refuse any design that puts `answer` or `decision` before reasoning fields. Refuse to use bare JSON mode without a schema. Flag recursive schemas behind an FSM-only library.
```

## แบบฝึกหัด (Exercises)

1. **ง่าย.** ใช้ prompt กับโมเดล open-weights ขนาดเล็ก (เช่น Llama-3.2-3B) โดยไม่ใช้ constrained decoding เพื่อ `Review(sentiment, confidence, evidence_span)` วัดสัดส่วนที่ parse เป็น JSON ที่ถูกต้องจาก 100 รีวิว
2. **ปานกลาง.** ใช้ corpus เดิมกับ Outlines JSON mode เปรียบเทียบอัตราการปฏิบัติตาม latency และความถูกต้องเชิงความหมาย
3. **ยาก.** implement regex-constrained decoder ตั้งแต่ศูนย์สำหรับหมายเลขโทรศัพท์ (`\d{3}-\d{3}-\d{4}`) ตรวจสอบว่าได้ output ที่ไม่ถูกต้อง 0 รายการจาก 1000 ตัวอย่าง

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|-----------------|-----------------------|
| Constrained decoding | บังคับให้ output ถูกต้อง | mask logits ของ token ที่ไม่ถูกต้องในทุกขั้นของการ generate |
| Logit processor | ตัวที่คอยจำกัด | ฟังก์ชัน: `(logits, state) -> masked_logits` |
| FSM | Finite-state machine | การแทน grammar ที่คอมไพล์แล้ว; $O(1)$ valid-next-token lookup |
| CFG | Context-free grammar | grammar ที่รองรับ recursion; ช้ากว่าแต่แสดงออกได้มากกว่า FSM |
| ลำดับ field ใน schema | มีผลหรือเปล่า | มีผล — field แรกคือการตัดสินใจ ให้ใส่การให้เหตุผลก่อนคำตอบเสมอ |
| Guided decoding | ชื่อที่ vLLM เรียก | แนวคิดเดียวกัน รวมอยู่ใน inference server |
| JSON mode | เวอร์ชันแรกของ OpenAI | รับประกันไวยากรณ์ JSON; ไม่ได้รับประกันว่าตรงกับ schema |

## อ่านเพิ่มเติม (Further Reading)

- [Willard, Louf (2023). Efficient Guided Generation for LLMs](https://arxiv.org/abs/2307.09702) — paper ของ Outlines
- [XGrammar paper (2024)](https://arxiv.org/abs/2411.15100) — constrained decoding แบบ CFG ที่เร็ว
- [vLLM — Structured Outputs](https://docs.vllm.ai/en/latest/features/structured_outputs.html) — การรวมเข้ากับ inference server
- [OpenAI — Structured Outputs guide](https://platform.openai.com/docs/guides/structured-outputs) — API reference และข้อควรระวัง
- [Instructor library](https://python.useinstructor.com/) — Pydantic + retry ข้าม provider
- [JSONSchemaBench (2025)](https://arxiv.org/abs/2501.10868) — benchmark ของ constrained decoding framework 6 ตัว
