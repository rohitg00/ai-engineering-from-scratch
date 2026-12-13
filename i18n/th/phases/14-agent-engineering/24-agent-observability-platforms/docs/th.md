# Agent Observability: Langfuse, Phoenix, Opik

> แพลตฟอร์ม agent observability ที่ self-host ได้สามตัวครองตลาดในปี 2026 Langfuse (MIT) — ติดตั้งมากกว่า 6M ครั้งต่อเดือน มี tracing + การจัดการ prompt + evals + session replay Arize Phoenix (Elastic 2.0) — evals เชิงลึกเฉพาะ agent, RAG relevancy, OpenInference auto-instrumentation Comet Opik (Apache 2.0) — การปรับ prompt ให้เหมาะสมอัตโนมัติ, guardrails, การตรวจจับ hallucination ด้วย LLM-judge

**Type:** Learn
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 14 · 23 (OTel GenAI)
**Time:** ~45 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- บอกชื่อแพลตฟอร์ม agent observability ที่ self-host ได้สามอันดับแรกพร้อมไลเซนส์ของแต่ละตัว และบอกได้ว่าไลเซนส์ใดไม่ใช่ open source ตามนิยามของ OSI
- แยกแยะจุดที่แต่ละตัวทำได้ดีที่สุด: Langfuse (การจัดการ prompt + sessions), Phoenix (RAG + auto-instrumentation), Opik (การปรับให้เหมาะสม + guardrails)
- อธิบายว่าทำไมองค์กร 89% จึงรายงานว่ามี agent observability ใช้งานแล้วภายในปี 2026
- เขียน pipeline จาก trace ไปยัง dashboard ด้วย stdlib พร้อมการประเมินด้วย LLM-judge

## ปัญหา (The Problem)

OTel GenAI (บทเรียนที่ 23) ให้ schema แก่คุณ แต่คุณยังต้องมีแพลตฟอร์มที่รับ span, รันการประเมิน, เก็บเวอร์ชันของ prompt และแสดง regression ให้เห็น ตัวเลือกทั้งสามให้น้ำหนักกับส่วนต่าง ๆ ของ lifecycle ไม่เหมือนกัน

## แนวคิด (The Concept)

### Langfuse (MIT)

- ติดตั้ง SDK มากกว่า 6M ครั้งต่อเดือน และมี GitHub stars มากกว่า 19k
- ฟีเจอร์: tracing, การจัดการ prompt พร้อม versioning + playground, การประเมิน (LLM-as-judge, feedback จากผู้ใช้, แบบกำหนดเอง), session replay
- มิถุนายน 2025: โมดูลที่เดิมเป็นเชิงพาณิชย์ (LLM-as-a-judge, annotation queues, prompt experiments, Playground) ถูกเปิดเป็น open source ภายใต้ MIT
- เหมาะที่สุดสำหรับ: observability แบบครบวงจรที่มี loop การจัดการ prompt ที่แน่นหนา

### Arize Phoenix (Elastic License 2.0)

- การประเมินเฉพาะ agent ที่ลึกกว่า: trace clustering, การตรวจจับ anomaly, retrieval relevancy สำหรับ RAG
- มี OpenInference auto-instrumentation ในตัว
- ใช้คู่กับ Arize AX แบบ managed สำหรับ production
- ไม่มี prompt versioning — วางตำแหน่งเป็นเครื่องมือตรวจจับ drift/behavioral regression ที่ใช้ควบคู่กับแพลตฟอร์มที่ครอบคลุมกว่า
- เหมาะที่สุดสำหรับ: RAG relevancy, behavioral drift, การตรวจจับ anomaly

### Comet Opik (Apache 2.0)

- การปรับ prompt ให้เหมาะสมอัตโนมัติผ่านการทดลอง A/B
- Guardrails (การปกปิด PII, ข้อจำกัดด้านหัวข้อ)
- การตรวจจับ hallucination ด้วย LLM-judge
- Benchmark จากการวัดของ Comet เอง: Opik บันทึก log + รัน evals ใน 23.44 วินาที เทียบกับ Langfuse 327.15 วินาที (ต่างกันประมาณ 14 เท่า) — ควรมองว่า benchmark จากผู้ขายเป็นเพียงแนวโน้มคร่าว ๆ
- เหมาะที่สุดสำหรับ: loop การปรับให้เหมาะสม, การทดลองอัตโนมัติ, การบังคับใช้ guardrail

### ข้อมูลจากอุตสาหกรรม

ตามการวิเคราะห์ภาคสนามของ Maxim (2026): องค์กร 89% มี agent observability ใช้งานแล้ว และปัญหาด้านคุณภาพเป็นอุปสรรคอันดับหนึ่งของ production (ผู้ตอบแบบสอบถาม 32% ระบุเรื่องนี้)

### การเลือกใช้

| ความต้องการ | ตัวเลือก |
|------|------|
| ครบวงจรพร้อมการจัดการ prompt | Langfuse |
| การประเมิน RAG เชิงลึก + drift | Phoenix |
| การปรับให้เหมาะสมอัตโนมัติ + guardrails | Opik |
| ไลเซนส์เปิด ไม่เอา ELv2 | Langfuse (MIT) หรือ Opik (Apache 2.0) |
| เชื่อมต่อกับ Datadog / New Relic | ตัวไหนก็ได้ — ทุกตัว export OTel ได้ |

### รูปแบบนี้พลาดได้ตรงไหน

- **ไม่มีกลยุทธ์ด้าน eval** การทำ tracing โดยไม่มีการประเมินก็เป็นแค่การเก็บ log ที่แพงขึ้น
- **สร้าง LLM-judge เองโดยไม่มี grounding** รูปแบบ CRITIC (บทเรียนที่ 05) ใช้ได้ที่นี่ — judge ต้องมีเครื่องมือภายนอกไว้ตรวจสอบข้อเท็จจริง
- **เวอร์ชันของ prompt ไม่ผูกกับ trace** เมื่อ prod เกิด regression คุณจะ bisect หา prompt ที่เป็นสาเหตุไม่ได้

```figure
wb-trace-ingest
```

## สร้างเอง (Build It)

`code/main.py` เขียน trace collector และ LLM-judge evaluator ด้วย stdlib:

- รับ span ที่อยู่ในรูปแบบ GenAI
- จัดกลุ่มตาม session และแท็กการรันที่ล้มเหลว (guardrail ถูกกระตุ้น, eval ที่มี confidence ต่ำ)
- LLM-judge แบบสคริปต์ที่ให้คะแนนคำตอบของ agent ตาม rubric
- สรุปแบบ dashboard: อัตราความล้มเหลว, สาเหตุความล้มเหลวอันดับต้น ๆ, การกระจายของคะแนน eval

รันดังนี้:

```
python3 code/main.py
npx tsx code/main.ts
```

Output: คะแนน eval รายต่อ session และการจัดหมวดหมู่ความล้มเหลว ซึ่งตรงกับสิ่งที่ Langfuse/Phoenix/Opik จะแสดง

## ใช้งานจริง (Use It)

- **Langfuse** self-host หรือใช้บน cloud เชื่อมต่อผ่าน OTel หรือ SDK ของตัวเอง
- **Arize Phoenix** self-host ใช้ OpenInference auto-instrument
- **Comet Opik** self-host หรือใช้บน cloud มี loop การปรับให้เหมาะสมอัตโนมัติ
- **Datadog LLM Observability** สำหรับทีมแบบผสมระหว่าง ops และ ML ที่ใช้ Datadog อยู่แล้ว

## ส่งมอบ (Ship It)

`outputs/skill-obs-platform-wiring.md` เลือกแพลตฟอร์มและเชื่อม traces + evals + เวอร์ชันของ prompt เข้ากับ agent ที่มีอยู่

## แบบฝึกหัด (Exercises)

1. Export OTel traces ย้อนหลังหนึ่งสัปดาห์ไปยัง Langfuse cloud (free tier) session ไหนล้มเหลว เพราะอะไร
2. เขียน rubric สำหรับ LLM-judge ที่เหมาะกับโดเมนของคุณ (ความถูกต้องของข้อเท็จจริง, น้ำเสียง, การอยู่ในขอบเขต) ทดสอบกับ 50 traces
3. เปรียบเทียบ prompt versioning ของ Langfuse กับ trace clustering ของ Phoenix อย่างไหนบอกได้เร็วกว่าว่าอะไรพัง
4. อ่านเอกสาร guardrail ของ Opik แล้วเชื่อม guardrail สำหรับปกปิด PII เข้ากับการรัน agent ของคุณหนึ่งรายการ
5. Benchmark ทั้งสามตัวกับ corpus ของคุณ ไม่ต้องสนใจตัวเลขที่ผู้ขายเผยแพร่ ให้วัดด้วยตัวเอง

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|----------------|------------------------|
| Tracing | "ตัวเก็บ span" | รับ span จาก OTel / SDK และทำ index ตาม session |
| Prompt management | "Prompt CMS" | prompt ที่มี versioning และผูกกับ trace |
| LLM-as-judge | "การประเมินอัตโนมัติ" | LLM อีกตัวให้คะแนน output ของ agent ตาม rubric |
| Session replay | "การเล่นซ้ำ trace" | ไล่ดูการรันที่ผ่านมาทีละขั้นเพื่อ debug |
| RAG relevancy | "คุณภาพของการ retrieve" | context ที่ดึงมาตรงกับ query หรือไม่ |
| Trace clustering | "การจัดกลุ่มพฤติกรรม" | จัดกลุ่มการรันที่คล้ายกันเพื่อตรวจจับ drift |
| Guardrail enforcement | "นโยบายตอนบันทึก log" | ตรวจ PII/ความเป็นพิษ/ขอบเขต กับเนื้อหาที่ถูกบันทึก |

## อ่านเพิ่มเติม (Further Reading)

- [Langfuse docs](https://langfuse.com/) — tracing, evals, การจัดการ prompt
- [Arize Phoenix docs](https://docs.arize.com/phoenix) — auto-instrumentation, drift
- [Comet Opik](https://www.comet.com/site/products/opik/) — การปรับให้เหมาะสม + guardrails
- [OpenTelemetry GenAI semantic conventions](https://opentelemetry.io/docs/specs/semconv/gen-ai/) — schema ที่ทั้งสามตัวใช้
