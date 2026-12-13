# Reviewer Agent: แยกผู้สร้างออกจากผู้ตรวจ (Reviewer Agent: Separate Builder from Marker)

> agent ที่เขียนโค้ดไม่สามารถให้คะแนนงานของตัวเองได้ reviewer คือ loop ที่สอง ซึ่งมี system prompt ต่างออกไป มีเป้าหมายต่างออกไป และมีสิทธิ์อ่านอย่างเดียวกับทุกสิ่งที่ builder สร้างขึ้น ช่องว่างระหว่าง builder กับ reviewer คือจุดที่ความน่าเชื่อถือส่วนใหญ่เกิดขึ้น

**Type:** Build
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 14 · 38 (Verification Gate)
**Time:** ~55 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- อธิบายได้ว่าทำไม agent ตัวเดียวกันจึงไม่สามารถตรวจงานของตัวเองได้อย่างน่าเชื่อถือ
- เขียน reviewer agent loop ที่รับ artifact จาก builder และสร้างรายงานรีวิวแบบมีโครงสร้าง
- เขียน reviewer rubric ที่ให้คะแนนตามมิติที่เฉพาะเจาะจง ไม่ใช่ตามความรู้สึก
- เชื่อม reviewer เข้ากับ workbench เพื่อให้ขั้นตอนรีวิวโดยมนุษย์เริ่มจาก artifact จริง

## ปัญหา (The Problem)

คุณสั่งให้ agent แก้บั๊ก มันแก้สี่ไฟล์ รัน test แล้วรายงานว่าเสร็จ verification gate (Phase 14 · 38) ยืนยันว่า acceptance ถูกรันและ scope ไม่เกินขอบเขต gate บอกว่า `passed: true` คุณจึง merge สองวันต่อมาคุณพบว่าการแก้ไขนั้นแก้บั๊กไปแค่ครึ่งที่ผิด

acceptance จำเป็น แต่ไม่เพียงพอ reviewer ถามคำถามที่ acceptance ถามไม่ได้ เช่น การเปลี่ยนแปลงนี้แก้ปัญหาที่ถูกต้องหรือไม่ มีการขยาย scope โดยไม่แจ้งหรือไม่ มีการบันทึกสมมติฐานที่ควรถูกตั้งคำถามไว้หรือไม่ และทิ้ง workbench ไว้ในสภาพที่ session ถัดไปรับช่วงต่อได้หรือไม่

## แนวคิด (The Concept)

```mermaid
flowchart LR
  Builder[Builder Agent] --> Artifacts[diff + state + feedback + verdict]
  Artifacts --> Reviewer[Reviewer Agent]
  Reviewer --> Rubric[reviewer_checklist.md]
  Reviewer --> Report[review_report.json]
  Report --> Human[Human Sign-Off]
```

### Reviewer rubric

มีห้ามิติ แต่ละมิติให้คะแนน 0 ถึง 2

| มิติ | คำถาม |
|-----------|----------|
| Problem fit | การเปลี่ยนแปลงนี้แก้ task ตามที่ระบุไว้ ไม่ใช่ task ที่อยู่ใกล้เคียงใช่หรือไม่ |
| Scope discipline | การแก้ไขอยู่ภายใน contract หรือมีการขยาย contract อย่างตั้งใจ |
| Assumptions | สมมติฐานที่ซ่อนอยู่ทั้งหมดถูกเขียนไว้ในที่ที่ตรวจสอบได้หรือไม่ |
| Verification quality | คำสั่ง acceptance พิสูจน์เป้าหมายได้จริงหรือพิสูจน์ได้แค่เวอร์ชันที่อ่อนกว่า |
| Handoff readiness | session ถัดไปรับช่วงต่อจากสถานะปัจจุบันได้อย่างราบรื่นหรือไม่ |

คะแนนรวมเต็ม 10 การรันที่ได้ต่ำกว่า 7 คือ soft fail ส่วนการรันที่ได้ต่ำกว่า 5 หรือมีมิติใดได้ 0 คือ hard fail

### reviewer เป็นบทบาทที่แยกกัน ไม่ใช่โมเดลที่แยกกัน

คุณรัน reviewer ด้วยโมเดลเดียวกับ builder ได้ สิ่งสำคัญคือวินัยในการแยกบทบาท ได้แก่ system prompt ต่างกัน input ต่างกัน และไม่มีสิทธิ์เขียนลงใน diff การเปลี่ยนท่าทีนี้เองที่ทำให้สัญญาณต่างออกไป

### reviewer แก้ diff ไม่ได้

reviewer อ่าน diff, state, feedback และ verdict แล้วเขียนรายงาน มันไม่แก้ diff ถ้ารายงานบอกว่า "แก้ตรงนี้" builder ในรอบถัดไปจะเป็นผู้แก้ ส่วน reviewer กลับไปทำหน้าที่รีวิว การปนบทบาทกันทำให้ช่องว่างนี้หมดความหมาย

### Reviewer rubric เทียบกับ verification gate

gate ตรวจข้อเท็จจริงที่กำหนดแน่นอนได้ เช่น acceptance ถูกรันหรือไม่ rule ผ่านหรือไม่ scope อยู่ในขอบเขตหรือไม่ ส่วน reviewer ตัดสินเชิงคุณภาพ เช่น งานนี้ถูกต้องหรือไม่ มีการบันทึกไว้หรือไม่ และ handoff ใช้งานได้หรือไม่ ต้องมีทั้งสองอย่าง

```figure
wb-builder-marker
```

## เขียนเอง (Build It)

`code/main.py` เขียนสิ่งต่อไปนี้:

- dataclass `ReviewerInputs` ที่รวม artifact ซึ่ง reviewer อ่าน
- ตัวให้คะแนน rubric ที่มีหนึ่งฟังก์ชันต่อหนึ่งมิติ แต่ละฟังก์ชันให้ผลแน่นอนและเป็นแบบ stub พอสำหรับบทเรียนนี้ ส่วนการเขียนจริงจะเรียก LLM
- ตัวเขียน `review_report.json` ที่มีคะแนนห้ามิติ คะแนนรวม และ verdict (`pass`, `soft_fail`, `hard_fail`)
- กรณีสาธิตสองกรณี: การเปลี่ยนแปลงที่ถูกต้องสมบูรณ์ และการเปลี่ยนแปลงแบบ "test ถูก แต่แก้ผิดปัญหา"

รันด้วยคำสั่ง:

```
python3 code/main.py
npx tsx code/main.ts
```

Output: รายงานรีวิวสองฉบับที่เขียนลงดิสก์ และตารางคะแนนรายมิติบน console

## รูปแบบที่ใช้จริงใน production (Production patterns in the wild)

ตัวเลขจริง: ระบบ AI Code Review ของ Cloudflare ในเดือนเมษายน 2026 รันรีวิว 131,246 ครั้ง ครอบคลุม 48,095 merge request ใน 5,169 repo ภายใน 30 วัน รีวิวใช้เวลามัธยฐาน 3 นาที 39 วินาที specialist reviewer สูงสุดเจ็ดตัว (security, performance, code quality, docs, release management, compliance, Engineering Codex) ทำงานขนานกันภายใต้ Review Coordinator ซึ่งทำหน้าที่ตัดผลที่ซ้ำกันและตัดสินระดับความรุนแรง โมเดลระดับสูงสุดถูกสงวนไว้ให้ coordinator เท่านั้น ส่วน specialist ใช้โมเดลระดับที่ถูกกว่า

มีสี่รูปแบบที่ทำให้ระบบนี้ทำงานได้ในระดับใหญ่

**ใช้ specialist pool ไม่ใช่ reviewer ตัวใหญ่ตัวเดียว** reviewer ตัวเดียวที่ใช้ rubric ห้ามิติเหมาะกับ repo ที่ทำคนเดียว เมื่อ codebase มีส่วนที่ security-critical, performance-critical และส่วน docs ให้แยกเป็น specialist ที่มี prompt เล็กลง coordinator ทำหน้าที่ตัดผลซ้ำ ส่วน specialist ไม่ต้องรัน rubric ทั้งชุด การแยกระดับโมเดลจึงเกิดขึ้นตามธรรมชาติ คือ specialist ราคาถูก coordinator ราคาแพง

**ถือการลด bias เป็นข้อกำหนดของการออกแบบ ไม่ใช่การปรับแต่งเพิ่มเติม** LLM judge มี bias ที่เกิดซ้ำสี่แบบ (Adnan Masood, เมษายน 2026) ได้แก่ position bias (GPT-4 ให้ผลไม่สอดคล้องราว 40% เมื่อสลับลำดับ (A,B) กับ (B,A)), verbosity bias (คะแนนสูงเกินจริงราว 15% ให้ output ที่ยาวกว่า), self-preference (judge ชอบ output จากโมเดลตระกูลเดียวกัน) และ authority (judge ให้คะแนนสูงเกินไปกับการอ้างอิงถึงผู้เขียนที่มีชื่อเสียง) วิธีลด bias คือ ประเมินทั้งสองลำดับและนับเฉพาะชัยชนะที่สอดคล้องกัน ใช้ scale 1-4 ที่ให้รางวัลกับความกระชับอย่างชัดเจน สลับ judge ระหว่างโมเดลหลายตระกูล และตัดชื่อผู้เขียนออกก่อนให้คะแนน

**ใช้ calibration set ไม่ใช่ความรู้สึก** ชุด task ในอดีต 10-20 รายการที่รู้ verdict ที่ถูกต้อง รัน reviewer กับชุดนี้ทุกครั้งที่แก้ prompt ถ้าความสอดคล้องกับบันทึกในอดีตต่ำกว่า 80% ต้องแก้ rubric ก่อนปล่อย reviewer ทุกทีมสุดท้ายก็ค้นพบเรื่องนี้ด้วยตัวเอง การเริ่มด้วยวิธีนี้ตั้งแต่แรกดีกว่า

**ใช้ร่วมกับ gate แบบ hybrid** verification gate (Phase 14 · 38) จัดการการตรวจที่กำหนดแน่นอนได้ (acceptance ถูกรันหรือไม่ test ผ่านหรือไม่ scope อยู่ในขอบเขตหรือไม่) ส่วน reviewer จัดการการตรวจเชิงความหมาย (งานนี้ถูกต้องหรือไม่ บันทึกสมมติฐานไว้หรือไม่ handoff ใช้งานได้หรือไม่) คำแนะนำของ Anthropic ในปี 2026 ระบุการแบ่งนี้ไว้ชัดเจนว่า อย่าให้ reviewer ทำซ้ำในสิ่งที่ gate พิสูจน์ไว้แล้ว

## ใช้งานจริง (Use It)

รูปแบบที่ใช้ใน production:

- **Claude Code subagents** reviewer subagent ทำงานหลังจาก builder ปิด task แล้ว มันโพสต์ comment บน PR พร้อมคะแนน rubric
- **OpenAI Agents SDK handoffs** builder ส่งต่อให้ Reviewer เมื่อ task เสร็จ Reviewer ส่งกลับพร้อมรายการ finding หรือส่งต่อขึ้นไปให้มนุษย์ได้
- **การจับคู่สองโมเดล** builder ทำงานบนโมเดลที่เร็วและถูกกว่า ส่วน reviewer ทำงานบนโมเดลที่แข็งแกร่งกว่าและมี context เล็กกว่า โดยเน้นที่การตัดสิน

reviewer คือสายตาคู่ที่สองที่ workbench สร้างขึ้นมา เมื่อมนุษย์ไม่สามารถรีวิวทุกอย่างเองได้

## Ship It

`outputs/skill-reviewer-agent.md` สร้าง reviewer rubric เฉพาะโปรเจกต์ สร้าง stub ของ reviewer agent ที่เชื่อมกับ artifact ของ builder และเชื่อมกับ verification gate เพื่อให้การรีวิวโดยมนุษย์เริ่มจากรายงานที่เขียนไว้แล้ว ไม่ใช่หน้าว่าง

## แบบฝึกหัด (Exercises)

1. เพิ่มมิติที่หกที่เฉพาะกับโดเมนผลิตภัณฑ์ของคุณ และอธิบายว่าทำไมห้ามิติเดิมจึงครอบคลุมมิตินี้ไม่ได้
2. รัน reviewer ด้วย system prompt สองแบบ (กระชับ และละเอียด) แบบไหนให้รายงานที่มนุษย์มีแนวโน้มอ่านมากกว่า
3. เพิ่มฟิลด์ `confidence` ต่อมิติ และไม่ปล่อยรายงานเมื่อ confidence ของมิติที่ต่ำที่สุดต่ำกว่า 0.6
4. สร้าง calibration set: การปิด task ในอดีต 10 รายการที่รู้ verdict ที่ถูกต้อง รัน reviewer กับชุดนี้ แล้วดูว่ามันขัดแย้งกับบันทึกในอดีตตรงไหน
5. เพิ่มความสามารถ "ขอหลักฐานเพิ่ม": reviewer ขอให้ builder รัน test เฉพาะอย่างก่อนให้คะแนนได้ การ back-off ที่เหมาะสมเพื่อไม่ให้วนซ้ำไม่รู้จบคืออะไร

## ศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนทั่วไปพูดว่า | ความหมายที่แท้จริง |
|------|----------------|------------------------|
| Reviewer rubric | "Checklist" | การให้คะแนน 0-2 ห้ามิติ โดยมีคำถามที่เขียนไว้ชัดเจนต่อหนึ่งมิติ |
| Soft fail | "ต้องแก้ไข" | คะแนนรวมต่ำกว่า 7 builder ได้รับ finding ไปแก้ไข |
| Hard fail | "ปฏิเสธ" | คะแนนรวมต่ำกว่า 5 หรือมีมิติใดได้ 0 หยุดและส่งต่อให้มนุษย์ |
| Role separation | "prompt ต่างกัน" | โมเดลเดียวกันทำได้ทั้งสองบทบาท สิ่งสำคัญคือ input และท่าทีที่ต่างกัน |
| Confidence floor | "อย่าปล่อยรายงานที่สัญญาณต่ำ" | ไม่ออก verdict เมื่อ rubric ไม่แน่ใจ |

## อ่านเพิ่มเติม (Further Reading)

- [OpenAI Agents SDK handoffs](https://openai.github.io/openai-agents-python/handoffs/)
- [Anthropic Claude Code subagents](https://code.claude.com/docs/en/sub-agents)
- [Cloudflare, Orchestrating AI Code Review at Scale](https://blog.cloudflare.com/ai-code-review/) — สถาปัตยกรรม specialist 7 ตัว + coordinator, 131k รันใน 30 วัน
- [Agent-as-a-Judge: Evaluating Agents with Agents (OpenReview / ICLR)](https://openreview.net/forum?id=DeVm3YUnpj) — DevAI benchmark, ข้อกำหนดของ solution แบบลำดับชั้น 366 ข้อ
- [Adnan Masood, Rubric-Based Evaluations and LLM-as-a-Judge: Methodologies, Biases, Empirical Validation](https://medium.com/@adnanmasood/rubric-based-evals-llm-as-a-judge-methodologies-and-empirical-validation-in-domain-context-71936b989e80) — bias 4 แบบและวิธีลด
- [MLflow, LLM-as-a-Judge Evaluation](https://mlflow.org/llm-as-a-judge) — เครื่องมือระดับ production สำหรับแยก builder/evaluator
- [LangChain, How to Calibrate LLM-as-a-Judge with Human Corrections](https://www.langchain.com/articles/llm-as-a-judge) — workflow ของ calibration set
- [Evidently AI, LLM-as-a-judge: a complete guide](https://www.evidentlyai.com/llm-guide/llm-as-a-judge)
- [Arize, LLM as a Judge — Primer and Pre-Built Evaluators](https://arize.com/llm-as-a-judge/)
- Phase 14 · 05 — Self-Refine และ CRITIC (baseline การรีวิวตัวเองด้วย agent เดียว)
- Phase 14 · 30 — การพัฒนา agent ที่ขับเคลื่อนด้วย eval (ตัวสร้าง calibration set)
- Phase 14 · 38 — verification gate ที่ reviewer อ่าน
- Phase 14 · 40 — handoff packet ที่รายงานของ reviewer ป้อนให้
