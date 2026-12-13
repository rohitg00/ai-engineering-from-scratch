# การใช้ tool และ Function Calling (Tool Use and Function Calling)

> Toolformer (Schick et al., 2023) เป็นจุดเริ่มต้นของการ annotate tool แบบ self-supervised Berkeley Function Calling Leaderboard V4 (Patil et al., 2025) กำหนดมาตรฐานของปี 2026 ไว้ที่ 40% agentic, 30% multi-turn, 10% live, 10% non-live และ 10% hallucination Single-turn ถูกแก้ได้แล้ว แต่ memory, การตัดสินใจแบบ dynamic และ tool chain แบบ long-horizon ยังไม่ถูกแก้

**Type:** Build
**Languages:** Python (stdlib)
**Prerequisites:** Phase 14 · 01 (Agent Loop), Phase 13 · 01 (Function Calling Deep Dive)
**Time:** ~60 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- อธิบาย training signal แบบ self-supervised ของ Toolformer: เก็บ tool annotation ไว้ก็ต่อเมื่อการรัน tool ทำให้ next-token loss ลดลง
- ระบุห้า evaluation category ของ BFCL V4 และสิ่งที่แต่ละหมวดวัด
- เขียน tool registry ด้วย stdlib ที่มี schema validation, argument coercion และ execution sandboxing
- วิเคราะห์โจทย์เปิดสามข้อของปี 2026: การต่อ tool chain แบบ long-horizon, การตัดสินใจแบบ dynamic และ memory

## ปัญหา (The Problem)

การใช้ tool ยุคแรกถามว่า โมเดลทำนาย function call ที่ถูกต้องได้หรือไม่ การใช้ tool ยุคใหม่ถามว่า โมเดลต่อ tool ได้ถึง 40 ขั้นตอนหรือไม่ มี memory ไหม ทำงานกับข้อมูลที่เห็นไม่ครบได้ไหม กู้คืนจาก tool ที่ล้มเหลวได้ไหม และไม่ hallucinate tool ที่ไม่มีอยู่จริงหรือเปล่า

Toolformer วางฐานว่า โมเดลเรียนรู้ได้ว่าเมื่อไรควรเรียก tool โดยใช้ self-supervision BFCL V4 กำหนดเป้าหมายการประเมินของปี 2026 ช่องว่างระหว่างสองอย่างนี้คือพื้นที่ที่ production agent ทำงานอยู่

## แนวคิด (The Concept)

### Toolformer (Schick et al., NeurIPS 2023)

ไอเดียคือ ให้โมเดล annotate pretraining corpus ของตัวเองด้วย API call ที่เป็นไปได้ สำหรับแต่ละ candidate ให้รันจริง แล้วเก็บ annotation ไว้เฉพาะตอนที่การใส่ผลลัพธ์จาก tool ทำให้ loss ของ next token ลดลง จากนั้น fine-tune บน corpus ที่กรองแล้ว

Tool ที่ครอบคลุมได้แก่ calculator, QA system, search engine, translator และ calendar สัญญาณ self-supervision เกี่ยวกับว่า tool ช่วยทำนายข้อความได้หรือไม่เท่านั้น ไม่ต้องใช้ human label

ผลการ scale คือ การใช้ tool เกิดขึ้นเมื่อโมเดลใหญ่ขึ้น โมเดลขนาดเล็กได้รับผลเสียจาก tool annotation ส่วนโมเดลขนาดใหญ่ได้ประโยชน์ นี่คือเหตุผลที่โมเดล frontier ปี 2026 มีความสามารถใช้ tool ฝังมาอยู่แล้ว ขณะที่โมเดล 7B ส่วนใหญ่ต้อง fine-tune การใช้ tool อย่างชัดเจนจึงจะเชื่อถือได้

### Berkeley Function Calling Leaderboard V4 (Patil et al., ICML 2025)

BFCL คือ evaluation มาตรฐานโดยพฤตินัยของปี 2026 องค์ประกอบของ V4 มีดังนี้

- **Agentic (40%)** — agent trajectory ทั้งหมด: memory, multi-turn, การตัดสินใจแบบ dynamic
- **Multi-Turn (30%)** — บทสนทนาแบบโต้ตอบที่มี tool chain
- **Live (10%)** — prompt จริงที่ผู้ใช้ส่งเข้ามา (distribution ที่ยากกว่า)
- **Non-Live (10%)** — test case แบบ synthetic
- **Hallucination (10%)** — ตรวจว่าเมื่อไม่ควรเรียก tool ใดเลย

V3 นำ state-based evaluation เข้ามา: หลังจาก tool sequence ให้ตรวจ state จริงของ API (เช่น "ไฟล์ถูกสร้างแล้วหรือยัง") แทนการเทียบ AST ของ tool call V4 เพิ่มหมวด web search, memory และ format sensitivity

ข้อค้นพบสำคัญของปี 2026 คือ function calling แบบ single-turn แทบแก้ได้แล้ว ความล้มเหลวกระจุกตัวอยู่ที่ memory (การพกบริบทข้ามหลาย turn), การตัดสินใจแบบ dynamic (เลือก tool จากผลลัพธ์ก่อนหน้า), long-horizon chain (เริ่มเบี่ยงเบนหลังกว่า 20 ขั้นตอน) และการตรวจจับ hallucination (ปฏิเสธการเรียกเมื่อไม่มี tool ไหนเหมาะสม)

### Tool schema

ทุก provider มี schema ของตัวเอง รายละเอียดต่างกัน แต่โครงสร้างเหมือนกัน:

```
name: string
description: string (what it does, when to use it)
input_schema: JSON Schema (properties, required, types, enums)
```

Anthropic ใช้ `input_schema` โดยตรง ส่วน OpenAI ใช้ `function.parameters` ทั้งสองรับ JSON Schema description มีบทบาทสำคัญมาก เพราะโมเดลอ่านมันเพื่อเลือก tool ให้ถูก description ที่ไม่ดีคือสาเหตุอันดับหนึ่งของความล้มเหลวจากการเลือก tool ผิด

### Argument validation

อย่าเชื่อ tool call โดยไม่ตรวจ ให้ validate ดังนี้

1. **Type coercion** โมเดลอาจส่งค่าเป็น string "5" ทั้งที่ schema กำหนดเป็น int ให้ coerce ถ้าแปลงได้โดยไม่กำกวม ถ้ากำกวมให้ปฏิเสธ
2. **Enum validation** ถ้า schema กำหนดให้เป็น `status in {"open", "closed"}` แต่โมเดลส่ง `"in_progress"` ให้ปฏิเสธพร้อม error ที่อธิบายได้ชัดเจน
3. **Required fields** ถ้าขาด field ที่จำเป็น ให้ส่ง error observation กลับไปให้โมเดลทันที ไม่ใช่ทำให้ระบบ crash
4. **Format validation** วันที่ อีเมล และ URL ให้ validate ด้วย parser ที่เป็นรูปธรรม ไม่ใช้ regex

ทุกกรณีที่ validation ล้มเหลวควรส่ง observation ที่มีโครงสร้างกลับไป เพื่อให้โมเดลลองใหม่ด้วยรูปแบบที่ถูกต้อง

### Parallel tool calls

provider สมัยใหม่รองรับ parallel tool call ได้ใน assistant turn เดียว ลูปการทำงานเป็นดังนี้

1. โมเดลส่ง tool call สามรายการที่มี `tool_use_id` ต่างกัน
2. runtime รันทั้งหมด (ขนานกันถ้าไม่ขึ้นต่อกัน)
3. ผลลัพธ์แต่ละอันถูกส่งกลับเป็น block `tool_result` ที่ผูกกับ `tool_use_id`

กฎทางวิศวกรรม: ให้ถือว่า correlation ID เป็นส่วนสำคัญของระบบ ถ้าสลับค่ากัน ผลลัพธ์จะถูกส่งไปยัง tool ที่ผิด

### Sandboxing

การรัน tool คือขอบเขต sandbox ดู Phase 13 · 26 สำหรับรายละเอียด สรุปสั้นๆ คือ ทุก tool ควรระบุ read/write surface, การเข้าถึง network, timeout และ memory cap การใช้ `run_shell(cmd)` แบบกว้างๆ คือสัญญาณเตือน ส่วน `git_status()` ที่ระบุเฉพาะเจาะจงปลอดภัยกว่า

```figure
tool-routing
```

## ลงมือสร้าง (Build It)

`code/main.py` เขียน tool registry ในรูปแบบที่ใช้งานจริงใน production:

- JSON Schema subset validator (ใช้ stdlib เท่านั้น)
- การลงทะเบียน tool พร้อม description, input schema, timeout และ executor
- Argument coercion และ enum validation
- การ dispatch tool แบบขนานพร้อม correlation ID
- Error observation ในรูปแบบ structured string

รันโค้ด:

```
python3 code/main.py
```

trace จะแสดง mini agent ที่เรียกสาม tool ใน turn เดียว โดยมี tool call ที่ผิดรูปแบบหนึ่งรายการซึ่งถูกปฏิเสธพร้อม error ที่อธิบายได้ชัดเจน โมเดลสามารถนำไปใช้แก้ไขได้

## นำไปใช้งาน (Use It)

ทุก provider มี tool schema ของตัวเอง ไม่ว่าจะเป็น Anthropic, OpenAI, Gemini หรือ Bedrock ถ้าต้องรองรับหลาย provider ให้ใช้ translation layer (OpenAI Agents SDK, Vercel AI SDK หรือ LangChain tool adapter) และถ้าการใช้ tool เป็นหัวใจของผลิตภัณฑ์ ให้รัน BFCL กับ agent ของคุณก่อน ship

## Ship It

`outputs/skill-tool-registry.md` สร้าง tool catalog, schema และ registry สำหรับโดเมนงานที่กำหนด รวมถึงการตรวจคุณภาพของ description (description ของแต่ละ tool บอกโมเดลได้ไหมว่าควรใช้เมื่อไร)

## แบบฝึกหัด (Exercises)

1. เพิ่ม tool "no-op" ที่ให้โมเดลปฏิเสธการใช้ tool อื่นได้อย่างชัดเจน วัดผลด้วยการทดสอบ hallucination แบบ BFCL
2. เขียน argument coercion สำหรับ int ที่เป็น string และ float ที่เป็น string coercion เริ่มซ่อนบั๊กจริงตรงไหน
3. เพิ่ม timeout ต่อ tool และ circuit breaker (ไม่ให้ใช้ tool นั้นเป็นเวลา 60 วินาทีหลังล้มเหลวติดกันสามครั้ง) สิ่งนี้เปลี่ยนวิธีที่โมเดลกู้คืนตัวอย่างไร
4. อ่าน description ของ BFCL V4 เลือกหนึ่งหมวด (เช่น "multi-turn") แล้วรัน prompt ตัวอย่าง 10 รายการผ่าน agent ของคุณ รายงาน pass rate
5. พอร์ต stdlib validator ไปใช้ Pydantic หรือ Zod Pydantic/Zod ตรวจจับอะไรได้บ้างที่ toy validator พลาดไป

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักเรียก | ความหมายจริง |
|------|----------------|------------------------|
| Function calling | "Tool use" | การเรียก tool แบบ structured output ที่ผ่านการ validate ด้วย schema |
| Toolformer | "Self-supervised tool annotation" | งานของ Schick 2023 — เก็บ tool call ที่ผลลัพธ์ทำให้ next-token loss ลดลง |
| BFCL | "Berkeley Function Calling Leaderboard" | benchmark ปี 2026: 40% agentic, 30% multi-turn, 10% live, 10% non-live, 10% hallucination |
| Tool schema | "Function signature สำหรับโมเดล" | name, description, JSON Schema ของ arguments |
| tool_use_id | "Correlation ID" | ผูก tool call เข้ากับผลลัพธ์ จำเป็นสำหรับการ dispatch แบบขนาน |
| Hallucination detection | "รู้ว่าเมื่อไรไม่ควรเรียก" | หมวด V4: ปฏิเสธการเรียกเมื่อไม่มี tool ที่เหมาะสม |
| Argument coercion | "การแก้ string เป็น int" | การแก้ไขเฉพาะจุดสำหรับ schema mismatch ที่คาดเดาได้ ปฏิเสธถ้ากำกวม |
| Sandboxing | "ขอบเขตการรัน tool" | read/write surface, network, timeout และ memory cap ของแต่ละ tool |

## อ่านเพิ่มเติม (Further Reading)

- [Schick และคณะ, Toolformer (arXiv:2302.04761)](https://arxiv.org/abs/2302.04761) — การ annotate tool แบบ self-supervised
- [Berkeley Function Calling Leaderboard (V4)](https://gorilla.cs.berkeley.edu/leaderboard.html) — benchmark การประเมินปี 2026
- [Anthropic, Tool use documentation](https://platform.claude.com/docs/en/agent-sdk/overview) — tool schema สำหรับ production ใน Claude Agent SDK
- [OpenAI Agents SDK docs](https://openai.github.io/openai-agents-python/) — function tool type และ Guardrails
