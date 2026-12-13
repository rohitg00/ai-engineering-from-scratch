# OpenAI Agents SDK: Handoff, Guardrail และ Tracing (OpenAI Agents SDK: Handoffs, Guardrails, Tracing)

> OpenAI Agents SDK คือ multi-agent framework ที่เบาและสร้างบน Responses API มีแนวคิดหลักห้าอย่าง ได้แก่ Agent, Handoff, Guardrail, Session และ Tracing Handoff คือ tool ที่มีชื่อว่า `transfer_to_<agent>` Guardrail ทำงานกับ input หรือ output Tracing เปิดใช้งานเป็นค่าเริ่มต้น

**Type:** Learn + Build
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 14 · 01 (Agent Loop), Phase 14 · 06 (Tool Use)
**Time:** ~75 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- ระบุแนวคิดหลักทั้งห้าของ OpenAI Agents SDK
- อธิบาย handoff: ทำไมจึงถูกจำลองเป็น tool, รูปแบบชื่อที่โมเดลเห็น และ context ถูกส่งต่อได้อย่างไร
- แยกความแตกต่างระหว่าง input guardrail, output guardrail และ tool guardrail และอธิบาย `run_in_parallel` เทียบกับ blocking mode
- เขียน runtime ด้วย stdlib ที่รองรับ handoff + guardrail + tracing แบบ span

## ปัญหา (The Problem)

เอเจนต์ที่มอบหมายงานต่อได้ไม่ดีมักจบด้วยการยัดทุกอย่างลงใน prompt เดียว เอเจนต์ที่ไม่มี guardrail อาจส่ง PII หรือ output ที่ละเมิดนโยบายออกไป หรือวนลูปไม่รู้จบ SDK ของ OpenAI รวบรวมแนวคิดหลักสามอย่างที่ทำให้ multi-agent ใช้งานได้จริง

## แนวคิดหลัก (The Concept)

### แนวคิดหลักทั้งห้า

1. **Agent.** LLM + คำสั่ง + tools + handoffs
2. **Handoff.** การมอบหมายงานให้ agent อื่น โมเดลเห็นเป็น tool ชื่อ `transfer_to_<agent_name>`
3. **Guardrail.** การตรวจสอบ input (เฉพาะ agent แรก), output (เฉพาะ agent สุดท้าย) หรือการเรียกใช้ tool (ต่อ function tool แต่ละตัว)
4. **Session.** ประวัติการสนทนาที่บันทึกให้อัตโนมัติข้ามแต่ละรอบ
5. **Tracing.** span ในตัวสำหรับการสร้างของ LLM, การเรียก tool, handoff และ guardrail

### Handoff ในรูปแบบ tool

โมเดลจะเห็น `transfer_to_billing_agent` อยู่ในรายการ tool ของมัน เมื่อเรียกใช้ จะส่งสัญญาณให้ runtime ทำดังนี้:

1. คัดลอก context ของการสนทนา (หรือย่อรวมด้วย `nest_handoff_history` beta)
2. เริ่มต้น agent ปลายทางด้วยคำสั่งของมัน
3. รันต่อด้วย agent ปลายทาง

นี่คือรูปแบบ supervisor (บทเรียนที่ 13 / บทเรียนที่ 28) ที่นำมาทำเป็นผลิตภัณฑ์

### Guardrail

มีสามรูปแบบ:

- **Input guardrail.** ทำงานกับ input ของ agent แรก ปฏิเสธคำขอที่ไม่ปลอดภัยหรือนอกขอบเขตก่อนที่จะมีการเรียก LLM ใด ๆ
- **Output guardrail.** ทำงานกับ output ของ agent สุดท้าย ตรวจจับการรั่วไหลของ PII การละเมิดนโยบาย และการตอบกลับที่รูปแบบผิด
- **Tool guardrail.** ทำงานต่อ function tool แต่ละตัว ตรวจสอบ argument ตรวจสิทธิ์ และตรวจสอบการทำงาน

โหมด:

- **Parallel** (ค่าเริ่มต้น) LLM ของ guardrail ทำงานคู่ขนานกับ LLM หลัก ทำให้ latency ส่วนท้ายต่ำลง หากถูก trip งานของ LLM หลักจะถูกทิ้ง (สิ้นเปลือง token)
- **Blocking** (`run_in_parallel=False`) LLM ของ guardrail ทำงานก่อน หากถูก trip จะไม่มี token ถูกใช้ไปกับการเรียก LLM หลัก

Tripwire จะ raise `InputGuardrailTripwireTriggered` / `OutputGuardrailTripwireTriggered`

### Tracing

เปิดใช้งานเป็นค่าเริ่มต้น ทุกการสร้างของ LLM, การเรียก tool, handoff และ guardrail จะปล่อย span ออกมา `OPENAI_AGENTS_DISABLE_TRACING=1` ใช้สำหรับปิดการทำงาน `add_trace_processor(processor)` ส่ง span ไปยัง backend ของคุณเองควบคู่กับของ OpenAI

### Session

`Session` จัดเก็บประวัติการสนทนาไว้ใน backend (SQLite, Redis หรือแบบกำหนดเอง) `Runner.run(agent, input, session=session)` โหลดและต่อท้ายให้อัตโนมัติ

### จุดที่รูปแบบนี้มักผิดพลาด

- **Handoff drift.** Agent A ส่งต่อให้ Agent B ซึ่งส่งกลับมาให้ Agent A เพิ่มตัวนับจำนวนการส่งต่อ (hop counter)
- **Guardrail bypass.** Tool guardrail ทำงานเฉพาะกับ function tool เท่านั้น built-in tool (เช่น file reader, web fetch) ต้องใช้นโยบายแยกต่างหาก
- **Over-tracing.** มีเนื้อหาที่ละเอียดอ่อนอยู่ใน span จับคู่กับกฎ content-capture ของ OTel GenAI (บทเรียนที่ 23) — เก็บไว้ภายนอกและอ้างอิงด้วย ID

```figure
ae-agent-handoff
```

## ลงมือสร้าง (Build It)

`code/main.py` เขียนโครงสร้างของ SDK ด้วย stdlib:

- `Agent`, `FunctionTool`, `Handoff` (เป็น function tool ที่มีความหมายของการโอนงาน)
- `Runner` พร้อม input/output/tool guardrail, การกระจาย handoff และ hop counter
- ตัวปล่อย span แบบง่ายเพื่อแสดงรูปร่างของ trace
- triage agent ที่ส่งต่อไปยังฝ่ายบิลลิ่งหรือฝ่ายซัพพอร์ตตามคำถามของผู้ใช้ โดย guardrail จะ trip กับ input หนึ่งรายการ

รันดังนี้:

```
python3 code/main.py
npx tsx code/main.ts
```

trace จะแสดง handoff ที่สำเร็จสองครั้ง input guardrail ที่ trip หนึ่งครั้ง และ span tree ที่สะท้อนสิ่งที่ SDK จริงปล่อยออกมา

## การนำไปใช้ (Use It)

- **OpenAI Agents SDK** สำหรับผลิตภัณฑ์ที่ใช้ OpenAI เป็นหลัก
- **Claude Agent SDK** (บทเรียนที่ 17) สำหรับผลิตภัณฑ์ที่ใช้ Claude เป็นหลัก
- **LangGraph** (บทเรียนที่ 13) เมื่อต้องการ state ที่ชัดเจนและการ resume ที่คงทน
- **กำหนดเอง** เมื่อต้องการควบคุมได้อย่างแม่นยำ (voice, multi-provider, การ deploy แบบ federated)

## การนำขึ้นใช้งานจริง (Ship It)

`outputs/skill-agents-sdk-scaffold.md` สร้างโครงแอป Agents SDK ที่มี triage agent, handoff, input/output/tool guardrail, session store และ trace processor

## แบบฝึกหัด (Exercises)

1. เพิ่มตัวนับจำนวน handoff: ปฏิเสธหลังจากการส่งต่อครบ N ครั้ง แล้ว trace พฤติกรรมนั้น
2. เขียน `nest_handoff_history` เป็นตัวเลือก — ย่อข้อความก่อนหน้าให้เป็นสรุปหนึ่งเดียวก่อนการส่งต่อ
3. เขียน blocking output guardrail เปรียบเทียบ latency ระหว่าง prompt ที่จะ trip กับ prompt ที่ผ่าน
4. เชื่อม `add_trace_processor` เข้ากับ JSON logger span แต่ละอันถูกปล่อยออกมาในรูปแบบใด
5. อ่านเอกสารของ SDK พอร์ต stdlib toy ของคุณไปยัง `openai-agents-python` คุณจำลองอะไรผิดไปบ้าง

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|----------------|------------------------|
| Agent | "LLM + คำสั่ง" | ชนิดของ agent ใน SDK ที่เป็นเจ้าของ tools และ handoffs |
| Handoff | "โอนงาน" | tool ที่โมเดลเรียกเพื่อมอบหมายงานให้ agent อื่น |
| Guardrail | "การตรวจนโยบาย" | การตรวจสอบ input / output / การเรียกใช้ tool |
| Tripwire | "guardrail trip" | exception ที่ถูก raise เมื่อ guardrail ปฏิเสธ |
| Session | "ที่เก็บประวัติ" | หน่วยความจำการสนทนาที่บันทึกไว้ข้ามการรันแต่ละครั้ง |
| Tracing | "Spans" | observability ในตัวสำหรับ LLM + tool + handoff + guardrail |
| Blocking guardrail | "การตรวจแบบลำดับ" | guardrail ทำงานก่อน ไม่มี token ถูกเสียเปล่าเมื่อ trip |
| Parallel guardrail | "การตรวจแบบพร้อมกัน" | guardrail ทำงานคู่ขนาน latency ต่ำกว่า แต่เสีย token เมื่อ trip |

## อ่านเพิ่มเติม (Further Reading)

- [เอกสาร OpenAI Agents SDK](https://openai.github.io/openai-agents-python/) — แนวคิดหลัก, handoff, guardrail, tracing
- [ภาพรวม Claude Agent SDK](https://platform.claude.com/docs/en/agent-sdk/overview) — ฉบับคู่ขนานสำหรับ Claude
- [Anthropic, Building Effective Agents](https://www.anthropic.com/research/building-effective-agents) — เมื่อไรที่ควรใช้ handoff เลย
- [OpenTelemetry GenAI semantic conventions](https://opentelemetry.io/docs/specs/semconv/gen-ai/) — มาตรฐานที่ span ของ Agents SDK ถูกจับคู่ไปยัง
