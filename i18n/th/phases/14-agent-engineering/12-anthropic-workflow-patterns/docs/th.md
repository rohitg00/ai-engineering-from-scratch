# รูปแบบ Workflow ของ Anthropic: เรียบง่ายดีกว่าซับซ้อน (Anthropic's Workflow Patterns: Simple Over Complex)

> Schluntz และ Zhang (Anthropic, ธ.ค. 2024) แยกความต่างระหว่าง workflow (เส้นทางที่กำหนดไว้ล่วงหน้า) กับ agent (การใช้ tool แบบไดนามิก) รูปแบบ workflow ห้าแบบครอบคลุมกรณีส่วนใหญ่ เริ่มจากการเรียก API ตรง ๆ เพิ่ม agent เฉพาะเมื่อไม่สามารถคาดการณ์ขั้นตอนได้

**Type:** Learn + Build
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 14 · 01 (Agent Loop)
**Time:** ~60 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- ระบุรูปแบบ workflow ทั้งห้าของ Anthropic: prompt chaining, routing, parallelization, orchestrator-workers, evaluator-optimizer
- อธิบายความแตกต่างระหว่าง agent กับ workflow และต้นทุนทางวิศวกรรมของแต่ละแบบ
- ระบุว่าเมื่อใดควรเลือก workflow แทน agent (และในทางกลับกัน)
- เขียนทั้งห้ารูปแบบด้วย stdlib โดยเทียบกับ scripted LLM

## ปัญหา (The Problem)

ทีมมักหยิบ multi-agent framework มาใช้กับปัญหาที่แค่ function call เดียวก็พอ ต้นทุนนั้นมีจริง: framework เพิ่มชั้นที่บดบัง prompt ซ่อน control flow และชักนำให้ซับซ้อนก่อนเวลา โพสต์ของ Schluntz และ Zhang เมื่อ ธ.ค. 2024 เป็นการคัดค้านในอุตสาหกรรมที่ถูกอ้างอิงมากที่สุด: เริ่มจากสิ่งที่เรียบง่าย เพิ่มความซับซ้อนเฉพาะเมื่อมันคุ้มค่ากับต้นทุน

## แนวคิด (The Concept)

### Workflow กับ agent

- **Workflow.** LLM และ tool ถูกจัดการผ่านเส้นทางโค้ดที่กำหนดไว้ล่วงหน้า วิศวกรเป็นเจ้าของกราฟ
- **Agent.** LLM กำหนดการใช้ tool และขั้นตอนของตัวเองแบบไดนามิก โมเดลเป็นเจ้าของกราฟ

ทั้งสองแบบมีที่ทางของมัน Workflow ถูกกว่า เร็วกว่า และดีบักง่ายกว่า Agent ปลดล็อกปัญหาปลายเปิดได้ แต่ทำให้การให้เหตุผลเกี่ยวกับรูปแบบความล้มเหลวยากขึ้น

### augmented LLM

รากฐานของทั้งห้ารูปแบบคือ LLM หนึ่งตัวที่เชื่อมความสามารถสามอย่างเข้าไป ได้แก่ search (การดึงข้อมูล), tools (การลงมือทำ) และ memory (การเก็บข้อมูลต่อเนื่อง) การเรียก API ใดก็ได้สามารถใช้สิ่งเหล่านี้ได้

### ทั้งห้ารูปแบบ

1. **Prompt chaining.** output ของการเรียกที่ 1 เป็น input ของการเรียกที่ 2 ใช้เมื่อ task มีการแยกย่อยแบบเส้นตรงที่ชัดเจน มี programmatic gate ระหว่างขั้นตอนได้ตามต้องการ

2. **Routing.** LLM ตัวจำแนกเลือกว่าจะเรียก LLM หรือ tool ตัวไหนต่อ ใช้เมื่อ input ต่างกันเชิงหมวดหมู่และต้องการการจัดการที่ต่างกัน (ซัพพอร์ตระดับ 1 vs การคืนเงิน vs บั๊ก vs ฝ่ายขาย)

3. **Parallelization.** รัน LLM N ครั้งพร้อมกันแล้วรวมผลลัพธ์ มีสองรูปแบบ: sectioning (แบ่งเป็นส่วนต่าง ๆ) และ voting (prompt เดียวกัน รัน N ครั้ง แล้วเลือกตามเสียงข้างมากหรือสังเคราะห์)

4. **Orchestrator-workers.** LLM orchestrator ตัดสินใจแบบไดนามิกว่าจะรัน worker (ซึ่งก็เป็น LLM) ตัวไหนบ้าง แล้วสังเคราะห์ output ของพวกมัน คล้ายกับ agent loop แต่ orchestrator ไม่วนลูปไปเรื่อย ๆ

5. **Evaluator-optimizer.** LLM ตัวหนึ่งเสนอคำตอบ อีกตัวประเมิน ทำซ้ำจนกว่า evaluator จะผ่าน นี่คือ Self-Refine (บทเรียนที่ 05) ที่ถูกทำให้เป็นภาพรวม

### workflow ชนะ agent ตรงไหน

- **Task ที่คาดการณ์ได้.** ถ้าคุณระบุขั้นตอนได้ คุณควรทำเช่นนั้น
- **Task ที่ถูกจำกัดด้วยต้นทุน.** Workflow มีจำนวนขั้นตอนที่จำกัด ส่วน agent อาจควบคุมไม่อยู่
- **Task ที่ถูกจำกัดด้วยการปฏิบัติตามกฎ.** ผู้ตรวจสอบต้องการอ่านกราฟ ไม่ใช่ต้องอนุมานจาก trajectory

### agent ชนะ workflow ตรงไหน

- **การวิจัยปลายเปิด.** เมื่อขั้นต่อไปขึ้นอยู่กับสิ่งที่ขั้นก่อนหน้าคืนมา
- **Task ที่มีความยาวไม่แน่นอน.** งานที่ใช้เวลาตั้งแต่นาทีถึงชั่วโมง โดยไม่รู้จำนวนขั้นตอนล่วงหน้า
- **โดเมนใหม่.** เมื่อยังไม่รู้ว่า workflow ที่ถูกต้องคืออะไร ให้สำรวจก่อน แล้วค่อยจัดเป็นระบบทีหลัง

### งานคู่กันด้าน context engineering

"Effective context engineering for AI agents" (Anthropic 2025) ทำให้วินัยที่อยู่ติดกันเป็นทางการ: หน้าต่าง 200k คืองบประมาณ ไม่ใช่ภาชนะ ต้องตัดสินใจว่าจะใส่อะไร เมื่อไหร่ควร compact และเมื่อไหร่ควรปล่อยให้ context โตขึ้น มีรายละเอียดในบทเรียน Phase 14 เรื่อง context compression (บทเรียนก่อนหน้า 06 ของ Phase 14 ในหลักสูตรนี้ ก่อนการจัดลำดับใหม่)

```figure
workflow-chain
```

## ลงมือสร้าง (Build It)

`code/main.py` เขียนทั้งห้ารูปแบบ workflow ด้วย `ScriptedLLM`:

- `prompt_chain(input, steps)` — ตามลำดับ
- `route(input, classifier, handlers)` — การจำแนกและส่งต่อ
- `parallel_vote(prompt, n, aggregator)` — รัน N ครั้ง แล้วรวมผล
- `orchestrator_workers(task, workers)` — orchestrator เลือก worker
- `evaluator_optimizer(task, proposer, evaluator, max_iter)` — วนซ้ำจนกว่าจะผ่าน

รัน:

```
python3 code/main.py
npx tsx code/main.ts
```

แต่ละรูปแบบจะพิมพ์ trace ของตัวเองออกมา จำนวนบรรทัดโค้ดต่อรูปแบบอยู่ที่ประมาณ 10-15 บรรทัด ส่วนต้นทุนของ framework นับเป็นพันบรรทัด

## การใช้งานจริง (Use It)

- ส่วนใหญ่ของ task ใช้การเรียก API ตรง ๆ
- ใช้ framework เฉพาะเมื่อรูปแบบนั้นต้องการสถานะที่คงทนจริง ๆ (LangGraph) การทำงานพร้อมกันแบบ actor-model (AutoGen v0.4) หรือการทำ role template (CrewAI)
- หยิบ Claude Agent SDK มาใช้เมื่อต้องการโครงสร้างแบบ Claude Code harness โดยไม่ต้องสร้างใหม่เอง

## นำขึ้นใช้งานจริง (Ship It)

`outputs/skill-workflow-picker.md` เลือกรูปแบบที่เหมาะสมจาก task description ที่กำหนด รวมถึงเหตุผลในการตัดสินใจ และเส้นทางการ refactor ไปสู่ agent หาก workflow ไม่เพียงพอ

## แบบฝึกหัด (Exercises)

1. เขียน routing พร้อม confidence threshold ต่ำกว่าค่านี้ให้ส่งต่อให้มนุษย์ threshold ควรอยู่ที่ใดสำหรับ use case ซัพพอร์ตระดับ 1
2. เพิ่ม timeout ให้กับ `parallel_vote` จะเกิดอะไรขึ้นเมื่อการเรียกหนึ่งค้าง และคุณจะรวมผลโหวตที่ขาดหายไปอย่างไร
3. เปลี่ยน `evaluator_optimizer` ให้เป็น bandit: เก็บ output สองอันดับแรกข้ามรอบการทำซ้ำ เพื่อไม่ให้ผลลัพธ์ดีที่มาช้าถูกเขียนทับด้วยผลลัพธ์แย่ที่มาช้า
4. รวม prompt chaining กับ routing: router เลือกหนึ่งในสาม chain วัดต้นทุน token เทียบกับทางเลือกเป็น prompt ก้อนใหญ่ก้อนเดียว
5. เลือกฟีเจอร์ production หนึ่งอย่างของคุณ วาดกราฟ workflow นับจำนวนขั้นตอน agent จะดีกว่าจริงหรือไม่สำหรับกรณีนี้

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายที่แท้จริง |
|------|----------------|------------------------|
| Workflow | "flow ที่กำหนดไว้ล่วงหน้า" | กราฟการเรียก LLM และ tool ที่วิศวกรเป็นเจ้าของ |
| Agent | "AI อัตโนมัติ" | กราฟที่โมเดลเป็นเจ้าของ การกำหนดทิศทางการใช้ tool แบบไดนามิก |
| Augmented LLM | "LLM ที่มี tools" | LLM + search + tools + memory; หน่วยพื้นฐานที่แยกย่อยไม่ได้ |
| Prompt chaining | "การเรียกตามลำดับ" | output ของการเรียกที่ N คือ input ของการเรียกที่ N+1 |
| Routing | "การส่งต่อด้วยตัวจำแนก" | เลือกว่า chain หรือโมเดลใดจะจัดการ input |
| Parallelization | "กระจายงาน" | การเรียก N ครั้งพร้อมกัน รวมผลด้วยการแบ่งส่วนหรือการโหวต |
| Orchestrator-workers | "agent ตัวส่งงาน" | LLM orchestrator เลือก LLM ผู้เชี่ยวชาญแบบไดนามิก |
| Evaluator-optimizer | "ผู้เสนอ + ผู้ตัดสิน" | ทำซ้ำจนกว่า evaluator จะผ่าน; Self-Refine ที่ถูกทำให้เป็นภาพรวม |

## อ่านเพิ่มเติม (Further Reading)

- [Anthropic, Building Effective Agents (ธ.ค. 2024)](https://www.anthropic.com/research/building-effective-agents) — รูปแบบ workflow ทั้งห้า
- [Anthropic, Effective context engineering for AI agents](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents) — วินัยที่อยู่ติดกัน
- [LangGraph overview](https://docs.langchain.com/oss/python/langgraph/overview) — เมื่อไหร่กราฟที่มีสถานะคุ้มค่ากับต้นทุน
- [OpenAI Agents SDK](https://openai.github.io/openai-agents-python/) — รูปแบบ orchestrator-workers ที่ถูกทำเป็นผลิตภัณฑ์แล้ว
