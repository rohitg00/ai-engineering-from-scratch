# ข้อตกลงเชิงความหมายของ GenAI ใน OpenTelemetry (OpenTelemetry GenAI Semantic Conventions)

> GenAI SIG ของ OpenTelemetry (เปิดตัวเมื่อเดือนเมษายน 2024) กำหนด schema มาตรฐานสำหรับ telemetry ของ agent ชื่อ span, attribute และกฎการเก็บเนื้อหาจะลงตัวตรงกันข้ามผู้ขายแต่ละราย ทำให้ trace ของ agent มีความหมายเดียวกันทั้งใน Datadog, Grafana, Jaeger และ Honeycomb

**Type:** Learn + Build
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 14 · 13 (LangGraph), Phase 14 · 24 (Observability Platforms)
**Time:** ~60 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- ระบุประเภท span ของ GenAI: model/client, agent, tool
- แยกความแตกต่างระหว่าง `invoke_agent` span ชนิด CLIENT กับ INTERNAL และเมื่อไหร่แต่ละชนิดถูกใช้
- ไล่รายการ attribute ระดับบนสุดของ GenAI: provider name, request model, data-source ID
- อธิบายข้อตกลงการเก็บเนื้อหา: opt-in, `OTEL_SEMCONV_STABILITY_OPT_IN`, คำแนะนำให้อ้างอิงภายนอก

## ปัญหา (The Problem)

ผู้ขายแต่ละรายคิดชื่อ span ของตัวเองขึ้นมา ทีม ops จึงต้องสร้าง dashboard แยกตามแต่ละ framework GenAI SIG ของ OpenTelemetry แก้ปัญหานี้ด้วยการกำหนดมาตรฐานเดียวที่ทั้ง ecosystem ยึดเป็นเป้าหมาย

## แนวคิด (The Concept)

### ประเภทของ span

1. **Model / client spans.** ครอบคลุมการเรียก LLM ดิบ ถูกปล่อยออกมาโดย provider SDK (Anthropic, OpenAI, Bedrock) และ model adapter ของ framework
2. **Agent spans.** `create_agent` (ตอนที่ agent ถูกสร้าง) และ `invoke_agent` (ตอนที่มันทำงาน)
3. **Tool spans.** หนึ่ง span ต่อการเรียก tool หนึ่งครั้ง เชื่อมกับ agent span ด้วยความสัมพันธ์ parent-child

### การตั้งชื่อ agent span

- ชื่อ span: `invoke_agent {gen_ai.agent.name}` ถ้ามีการตั้งชื่อ ถ้าไม่มีให้ fallback เป็น `invoke_agent`
- Span kind:
  - **CLIENT** — สำหรับ remote agent service (OpenAI Assistants API, Bedrock Agents)
  - **INTERNAL** — สำหรับ agent framework ที่รันในโปรเซสเดียวกัน (LangChain, CrewAI, local ReAct)

### Attribute สำคัญ

- `gen_ai.provider.name` — `anthropic`, `openai`, `aws.bedrock`, `google.vertex`
- `gen_ai.request.model` — model ID
- `gen_ai.response.model` — resolved model (อาจต่างจาก request เพราะ routing)
- `gen_ai.agent.name` — ตัวระบุ agent
- `gen_ai.operation.name` — `chat`, `completion`, `invoke_agent`, `tool_call`
- `gen_ai.data_source.id` — สำหรับ RAG: corpus หรือ store ไหนที่ถูกเรียกใช้

มีข้อตกลงเฉพาะเทคโนโลยีสำหรับ Anthropic, Azure AI Inference, AWS Bedrock และ OpenAI

### การเก็บเนื้อหา

กฎเริ่มต้นคือ instrumentation ไม่ควร (SHOULD NOT) เก็บ input/output โดยค่าเริ่มต้น การเก็บเป็นแบบ opt-in ผ่าน:

- `gen_ai.system_instructions`
- `gen_ai.input.messages`
- `gen_ai.output.messages`

รูปแบบที่แนะนำสำหรับ production: เก็บเนื้อหาไว้ภายนอก (S3, log store ของคุณ) แล้วบันทึกเฉพาะ reference บน span (pointer ID ไม่ใช่ข้อความเต็ม) นี่คือการป้องกัน content-poisoning จากบทเรียนที่ 27 ที่ถูกเชื่อมเข้ากับ observability

### ความเสถียร

ข้อตกลงส่วนใหญ่ยังเป็น experimental ณ เดือนมีนาคม 2026 เลือก opt in เข้าสู่ stable preview ด้วย:

```
OTEL_SEMCONV_STABILITY_OPT_IN=gen_ai_latest_experimental
```

Datadog v1.37+ แมป attribute ของ GenAI เข้ากับ schema LLM Observability ของตัวเองโดยตรง backend อื่น (Grafana, Honeycomb, Jaeger) รองรับ attribute ดิบ

### จุดที่รูปแบบนี้มักผิดพลาด

- **เก็บ prompt เต็มไว้ใน span.** ข้อมูล PII, secret และข้อมูลลูกค้าจะไปอยู่ใน trace ที่ ops อ่านได้ ควรเก็บไว้ภายนอก
- **ไม่มี `gen_ai.provider.name`.** dashboard แบบหลาย provider จะพังเมื่อขาดการระบุที่มา (attribution)
- **Span ที่ไม่มี parent link.** tool span กลายเป็นกำพร้า ต้อง propagate context เสมอ
- **ไม่ตั้งค่า stability opt-in.** attribute อาจถูกเปลี่ยนชื่อเมื่อ backend อัปเกรด

```figure
ae-genai-span-tree
```

## สร้างเอง (Build It)

`code/main.py` เขียน span emitter ด้วย stdlib ที่ตรงกับข้อตกลง GenAI:

- `Span` พร้อม schema attribute ของ GenAI
- `Tracer` พร้อม `start_span` และ nested context
- การรัน agent แบบ scripted ที่ปล่อย: `create_agent`, `invoke_agent` (INTERNAL), tool span แยกตามแต่ละ tool และ `chat` span สำหรับการเรียก LLM
- โหมด content-capture ที่เก็บ prompt ไว้ภายนอกและบันทึก ID บน span

รันด้วยคำสั่ง:

```
python3 code/main.py
npx tsx code/main.ts
```

Output: span tree ที่มี GenAI attribute ครบทุกตัวที่ต้องมี และ "external store" ที่แสดง reference เนื้อหาแบบ opt-in

## การนำไปใช้ (Use It)

- **Datadog LLM Observability** (v1.37+) แมป attribute โดยตรง
- **Langfuse / Phoenix / Opik** (บทเรียนที่ 24) — auto-instrument ecosystem
- **Jaeger / Honeycomb / Grafana Tempo** — OTel trace ดิบ สร้าง dashboard จาก attribute ของ GenAI
- **Self-hosted** — รัน OTel Collector พร้อม GenAI processor

## นำขึ้นระบบจริง (Ship It)

`outputs/skill-otel-genai.md` เชื่อม OTel GenAI span เข้ากับ agent ที่มีอยู่ พร้อมค่าเริ่มต้นของ content-capture และการเก็บ external-reference

## แบบฝึกหัด (Exercises)

1. นำ ReAct loop จากบทเรียนที่ 01 มาใส่ `invoke_agent` (INTERNAL) + tool span แยกตามแต่ละ tool ส่งไปยัง Jaeger instance
2. เพิ่ม content capture ในโหมด "references only": เก็บ prompt ลง SQLite ให้ span attribute เก็บเฉพาะ row ID
3. อ่านสเปกของ `gen_ai.data_source.id` แล้วเชื่อมเข้ากับการค้นหา Mem0 ในบทเรียนที่ 09 ของคุณ
4. ตั้งค่า `OTEL_SEMCONV_STABILITY_OPT_IN=gen_ai_latest_experimental` และตรวจสอบว่า attribute ของคุณไม่ถูกเปลี่ยนชื่อโดย collector
5. สร้าง dashboard: "tool error ตัวไหนสัมพันธ์กับโมเดลตัวไหน" จาก GenAI attribute เท่านั้น

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|----------------|------------------------|
| GenAI SIG | "กลุ่ม OpenTelemetry GenAI" | working group ของ OTel ที่กำหนด schema |
| invoke_agent | "Agent span" | ชื่อของ span ที่แทนการรัน agent หนึ่งครั้ง |
| CLIENT span | "Remote call" | span สำหรับการเรียก remote agent service |
| INTERNAL span | "In-process" | span สำหรับการรัน agent ในโปรเซสเดียวกัน |
| gen_ai.provider.name | "Provider" | anthropic / openai / aws.bedrock / google.vertex |
| gen_ai.data_source.id | "RAG source" | corpus/store ไหนที่ retrieval hit มาจาก |
| Content capture | "Prompt logging" | การเก็บ message แบบ opt-in เก็บไว้ภายนอกใน production |
| Stability opt-in | "Preview mode" | env var สำหรับ pin ข้อตกลงที่เป็น experimental |

## อ่านเพิ่มเติม (Further Reading)

- [OpenTelemetry GenAI semantic conventions](https://opentelemetry.io/docs/specs/semconv/gen-ai/) — สเปก
- [OpenAI Agents SDK](https://openai.github.io/openai-agents-python/) — GenAI span เปิดให้โดยค่าเริ่มต้น
- [AutoGen v0.4 (Microsoft Research)](https://www.microsoft.com/en-us/research/articles/autogen-v0-4-reimagining-the-foundation-of-agentic-ai-for-scale-extensibility-and-robustness/) — OTel span มีมาให้ในตัว
- [Claude Agent SDK](https://platform.claude.com/docs/en/agent-sdk/overview) — การ propagate W3C trace context
