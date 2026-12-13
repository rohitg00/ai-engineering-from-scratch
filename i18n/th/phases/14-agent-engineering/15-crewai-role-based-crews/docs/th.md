# ทีม Agent แบบอิงบทบาท — บทบาท, Task, Process (Role-Based Agent Teams — Roles, Tasks, Processes)

> สี่ primitive: Agent, Task, Crew, Process โครงสร้างระดับบนสุดมีสองรูปแบบ ได้แก่ Crew (การทำงานร่วมกันแบบอิงบทบาทที่เป็นอิสระ) และ Flow (ขับเคลื่อนด้วย event และให้ผลลัพธ์แน่นอน) CrewAI คือ reference implementation ของปี 2026 และเอกสารของมันพูดตรง ๆ ว่า "สำหรับแอปพลิเคชันใดก็ตามที่พร้อมขึ้น production ให้เริ่มด้วย Flow"

**Type:** Learn + Build
**Languages:** Python (with numpy)
**Prerequisites:** Phase 14 · 12 (Workflow Patterns), Phase 14 · 14 (Actor Model)
**Time:** ~75 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- ระบุ primitive ทั้งสี่ของ CrewAI (Agent, Task, Crew, Process) และหน้าที่ของแต่ละตัว
- แยกความต่างระหว่าง Sequential, Hierarchical และ Consensus ที่วางแผนไว้ และเลือกหนึ่งแบบต่อ workload
- แยก Crew (อิสระ อิงบทบาท) ออกจาก Flow (ขับเคลื่อนด้วย event แน่นอน) และอธิบายคำแนะนำของเอกสารสำหรับ production
- เชื่อม tool ด้วย decorator `@tool` และ subclass `BaseTool` และให้เหตุผลถึงข้อดีข้อเสียของ structured output เทียบกับข้อความอิสระ
- ระบุ memory ทั้งสี่ประเภทของ CrewAI และเมื่อไรแต่ละแบบจะคุ้มค่า
- เขียน crew ที่มี agent สามตัว (researcher, writer, editor) ด้วย Python ธรรมดาเพื่อผลิต brief
- จับ failure mode สี่แบบของ CrewAI ได้: prompt-bloat, manager-LLM tax, brittle handoffs, Crew-as-prod

## ปัญหา (The Problem)

ทีมที่นำ framework แบบ multi-agent มาใช้มักชนกำแพงเดียวกัน "การทำงานร่วมกันแบบอัตโนมัติ" ฟังดูยอดเยี่ยมในเดโม แต่พอลูกค้าแจ้ง bug คุณต้องการ replay ที่ให้ผลลัพธ์แน่นอน หรือฝ่ายการเงินถามว่า crew ที่ LLM เป็นตัวจัดเส้นทางมีค่าใช้จ่ายต่อการรันเท่าไร หรือทีม on-call ต้องรู้ว่า agent ตัวไหนค้างตอนตีสาม

Crew แบบ free-form ที่ LLM เป็นตัวจัดเส้นทางตอบคำถามเหล่านี้ได้ไม่ชัดเจนเลย ส่วน DAG ล้วน ๆ ตอบได้ทั้งหมด แต่เสียรูปแบบการสำรวจที่ agent สำหรับระดมสมองต้องการไป

การแบ่งของ CrewAI ตรงไปตรงมาเกี่ยวกับ trade-off นี้ Crew สำหรับงานร่วมมือ อิงบทบาท และสำรวจ Flow สำหรับ production ที่ขับเคลื่อนด้วย event โค้ดเป็นเจ้าของ และตรวจสอบได้ framework เดียวกัน สองรูปแบบ เลือกตามพื้นที่งาน

## แนวคิดหลัก (The Concept)

### Primitive ทั้งสี่

API ของ CrewAI มีขนาดเล็ก ท่องจำส่วนนี้ให้ได้ ที่เหลือก็แค่ config

- **Agent.** `role + goal + backstory + tools + (optional) llm` Backstory เป็นส่วนสำคัญ มันกำหนดน้ำเสียง การตัดสินใจ และเวลาที่ agent จะหยุด Tool คือฟังก์ชันที่ agent เรียกใช้ได้ (รายละเอียดด้านล่าง)
- **Task.** `description + expected_output + agent + (optional) context + (optional) output_pydantic` เป็นหน่วยงานที่นำกลับมาใช้ซ้ำได้ `expected_output` คือสัญญา `context` ระบุ task ต้นทางที่ output จะถูกส่งเข้ามา `output_pydantic` บังคับให้มีโครงสร้างที่กำหนดไว้
- **Crew.** ภาชนะ เป็นเจ้าของรายการ `agents` รายการ `tasks` `process` และการตั้งค่าเสริม `memory` + `verbose` + `manager_llm`
- **Process.** กลยุทธ์การรัน Sequential, Hierarchical, Consensus (วางแผนไว้) เป็นตัวกำหนดรูปแบบของการรัน

Agent ไม่เห็นกันโดยตรง Task อ้างอิง agent Crew จัดลำดับ task Process เป็นตัวตัดสินว่าใครจะหยิบ task ถัดไป นี่คือโมเดลทางความคิดทั้งหมด

> **ตรวจสอบกับ** CrewAI 0.86 (2026-05) เวอร์ชันใหม่อาจเปลี่ยนชื่อหรือรวมประเภท process ได้ ให้ตรวจ [CrewAI Processes docs](https://docs.crewai.com/concepts/processes) ก่อนพึ่งพารูปแบบใดรูปแบบหนึ่ง

### Sequential เทียบกับ Hierarchical เทียบกับ Consensus

- **Sequential.** Task รันตามลำดับที่ประกาศไว้ output ของ task ที่ N จะถูกเข้าถึงในฐานะ `context` สำหรับ task ที่ N+1 ต้นทุนต่ำที่สุด คาดเดาได้มากที่สุด ใช้เมื่อลำดับตายตัว
- **Hierarchical.** Manager Agent (การเรียก LLM แยกต่างหาก) เป็นตัวจัดเส้นทางระหว่างผู้เชี่ยวชาญ CrewAI สร้าง manager จาก config `manager_llm` ของคุณ หรือใช้ค่าเริ่มต้น Manager เลือก task ถัดไปในแต่ละรอบ และสามารถปฏิเสธหรือจัดเส้นทางใหม่ได้ ใช้เมื่อมีผู้เชี่ยวชาญสี่ตัวขึ้นไป และลำดับขึ้นอยู่กับ output ก่อนหน้าจริง ๆ
- **Consensus.** วางแผนไว้ ยังไม่ได้ implement ใน public API เอกสารสงวนชื่อนี้ไว้สำหรับ process แบบโหวตในอนาคต อย่าพึ่งพามันในวันนี้

Hierarchical เพิ่มการเรียก LLM (manager) ในทุกรอบ ซ้อนทับทุกการเรียกผู้เชี่ยวชาญ ค่า token อาจเพิ่มเป็นสามเท่าในการรันห้าขั้นตอน จ่ายค่านี้เฉพาะเมื่อคุณต้องการการจัดเส้นทางจริง ๆ

### Crew เทียบกับ Flow

นี่คือกรอบแนวคิดที่เอกสารใช้เป็นหลักในปี 2026

- **Crew.** ความเป็นอิสระที่ขับเคลื่อนด้วย LLM framework เลือกรูปแบบตอนรันไทม์ เหมาะกับ research, ระดมสมอง, ร่างแรก และทุกที่ที่เส้นทางเป็นส่วนหนึ่งของคำตอบ Replay ยาก ทดสอบยาก แต่ทำ prototype ได้ถูก
- **Flow.** กราฟที่ขับเคลื่อนด้วย event ซึ่งคุณเป็นเจ้าของ `@start` ทำเครื่องหมายจุดเริ่มต้น `@listen(topic)` ทำเครื่องหมายขั้นตอนที่จะทำงานเมื่อขั้นตอนอื่นส่ง topic นั้นออกมา แต่ละขั้นตอนเป็น Python ธรรมดา (เรียก Crew ภายในได้) เหมาะกับ production สังเกตได้ ทดสอบได้ และให้ผลลัพธ์แน่นอน

คำแนะนำของเอกสารสำหรับ production ในปี 2026 คือ เริ่มจาก Flow เมื่อความเป็นอิสระคุ้มค่ากับต้นทุน ให้ใส่ Crew เข้าไปเป็นการเรียก `Crew.kickoff()` จากภายในขั้นตอนของ Flow Flow ให้ audit trail ส่วน Crew ให้การสำรวจ ประกอบรวมกัน ไม่ต้องเลือกข้างเดียว

### การเชื่อม Tool

มีสามวิธีในการให้ Agent ใช้ tool เลือกวิธีที่ง่ายที่สุดที่เหมาะสม

1. **`@tool` decorator.** ฟังก์ชันธรรมดาจะกลายเป็น tool ลายเซ็นคือ schema ส่วน docstring คือคำอธิบายที่ LLM เห็น เหมาะกับตัวช่วยที่ใช้ครั้งเดียว

   ```python
   from crewai.tools import tool

   @tool("Search the web")
   def search(query: str) -> str:
       """Return top results for the query."""
       return run_search(query)
   ```

2. **`BaseTool` subclass.** Tool แบบ class ที่มี args schema ชัดเจน รองรับ async และ retry ใช้เมื่อ tool มี state (เช่น client หรือ cache) หรือต้องการ args ที่มีโครงสร้าง

   ```python
   from crewai.tools import BaseTool
   from pydantic import BaseModel

   class SearchArgs(BaseModel):
       query: str
       limit: int = 10

   class SearchTool(BaseTool):
       name = "web_search"
       description = "Search the web and return top results."
       args_schema = SearchArgs

       def _run(self, query: str, limit: int = 10) -> str:
           return self.client.search(query, limit=limit)
   ```

3. **Built-in toolkits.** CrewAI มี adapter ของตัวเองมาให้: `SerperDevTool`, `FileReadTool`, `DirectoryReadTool`, `CodeInterpreterTool`, `RagTool`, `WebsiteSearchTool` เชื่อมต่อด้วย import เพียงบรรทัดเดียว

Structured output ใช้ Pydantic ส่ง `output_pydantic=MyModel` ใน Task CrewAI ตรวจสอบ response ของ LLM กับโมเดลนั้น แล้วจะแปลงค่าหรือ retry จับคู่กับ string `expected_output` ที่กระชับ ข้อความอิสระใช้ได้ดีสำหรับร่าง ส่วน structured output คือสิ่งที่ Flow ปลายทางนำไปใช้ต่อได้

### Hook สำหรับ Memory

CrewAI มี memory สี่ประเภทให้ใช้ทันที และประกอบรวมกันได้ Crew สามารถเปิดใช้ทั้งสี่ประเภทพร้อมกัน

> **ตรวจสอบกับ** CrewAI 0.86 (2026-05) รีลีสล่าสุดส่งทุกอย่างผ่านระบบ `Memory` แบบรวมที่ครอบ store ทั้งสี่นี้ โมเดลแนวคิดด้านล่างยังใช้ได้อยู่ แต่ public class surface อาจยุบเหลือ entry point เดียวชื่อ `Memory` ในเวอร์ชันใหม่ ให้ตรวจ [CrewAI memory docs](https://docs.crewai.com/concepts/memory) สำหรับ API ปัจจุบัน

- **Short-term.** บัฟเฟอร์บทสนทนาภายในการรันเดียว ถูกล้างเมื่อจบการรัน
- **Long-term.** เก็บถาวรข้ามการรัน จัดเก็บใน vector DB (ค่าเริ่มต้นคือ Chroma เปลี่ยนได้) ดึงข้อมูลตามความคล้ายกับ task ปัจจุบัน
- **Entity.** ข้อเท็จจริงรายเอนทิตี เช่น "Customer X อยู่ในแพ็กเกจ enterprise" ใช้ entity เป็นคีย์ ไม่ใช่ความคล้าย คงอยู่ข้ามการรัน
- **Contextual.** ดึงข้อมูลตอนประกอบ context ดึง memory ที่เกี่ยวข้องในจังหวะที่ Agent ต้องใช้ ไม่ได้โหลดไว้ล่วงหน้า

เปิดใช้บน Crew ด้วย `memory=True` หรือ config รายประเภท ทำงานบน embeddings provider ที่คุณตั้งค่าไว้ (ค่าเริ่มต้นคือ OpenAI เปลี่ยนเป็น local ได้) Memory เป็นจุดหนึ่งที่ CrewAI คุ้มค่าเมื่อเทียบกับ framework ที่เบากว่า ส่วน LangGraph ล้วน ๆ ต้องให้คุณเชื่อมแต่ละอย่างเองทั้งหมด

### เมื่อไรทีมอิงบทบาทจึงเหมาะ

- Agent สามถึงหกตัวที่มีบทบาทชัดเจนและ workflow แบบร่วมมือ เช่น ร่าง รีวิว วางแผน ระดมสมอง
- การจัดเส้นทางที่การตัดสินใจของ LLM เกี่ยวกับขั้นตอนถัดไปเป็นส่วนหนึ่งของคุณค่า (Hierarchical)
- ทุกที่ที่ทีมอ่าน `role + goal + backstory` ได้สบายใจกว่าการอ่านนิยามกราฟ

### เมื่อไรที่ไม่เหมาะ

- DAG แบบ deterministic ที่มีลำดับเข้มงวด ให้ใช้ LangGraph (บทที่ 13) รูปทรงกราฟคือ abstraction ที่เหมาะสม ส่วนกรอบบทบาทของ CrewAI จะเป็นอุปสรรค
- งบ latency ระดับต่ำกว่าหนึ่งวินาที Hierarchical เพิ่ม round trip แม้แต่ Sequential ก็ต้องส่ง prompt ที่มี backstory และ output ก่อนหน้าแบบต่อกันไปทีละตัว
- Loop ของ agent ตัวเดียว ไม่ต้องใช้ framework เพราะ agent loop (บทที่ 1) บวกกับ tool registry จะสั้นกว่า

บทที่ 28 (Orchestration Patterns) เปรียบเทียบโครงสร้างทั้งหมดเคียงกัน สรุปสั้น ๆ คือ CrewAI อยู่ในมุม "collaborative role-based"

### รูปแบบ dependency

ไม่ขึ้นกับ LangChain รองรับ Python 3.10 ถึง 3.13 ใช้ `uv` จำนวนดาว: ดูที่ [crewAIInc/crewAI](https://github.com/crewAIInc/crewAI) (สแนปชอตณ 2026-05) มีเอกสารการเชื่อมต่อ AWS Bedrock benchmark ของผู้ขายรายงานว่าเร็วขึ้นอย่างมากเมื่อเทียบกับ LangGraph ใน workload ด้าน QA แต่วิธีการ (dataset, ฮาร์ดแวร์, metric การประเมิน) ไม่ได้เผยแพร่ ดังนั้นให้ถือตัวเลขจากผู้ขาย framework เป็นเพียงทิศทางเท่านั้น

### รูปแบบนี้พังตรงไหนบ้าง

- **Prompt-bloat จาก backstory.** Backstory 2000 คำต่อ agent กับ crew ห้า agent จะใช้ context budget หมดก่อนการเรียก tool ครั้งแรก ให้ backstory ไม่เกิน 200 คำ ใช้วลีซ้ำข้าม agent ได้ อย่าใส่สไตล์การเขียนขององค์กรซ้ำห้าครั้ง
- **Manager-LLM token tax.** Process แบบ Hierarchical เพิ่มการเรียก LLM ของ manager ก่อนทุกการเรียกผู้เชี่ยวชาญ ใน crew ห้า task นั่นคือการเรียก LLM สิบครั้งแทนที่จะเป็นห้าครั้ง และการเรียก manager ต้องแบกรายการ task ทั้งหมดรวมกับ output ก่อนหน้า ให้เปลี่ยนไปใช้ Sequential เว้นแต่การจัดเส้นทางจะขึ้นอยู่กับ output
- **Brittle handoffs.** `expected_output` ของ Task N คือ "โครงร่าง" Task N+1 อ่านมันเป็น `context` และพยายาม parse สามส่วน แต่ LLM สร้างมาสี่ส่วน Agent ปลายทางจึงต้องแต่งเติมเอง แก้ได้ด้วย `output_pydantic` บน Task N เพื่อให้ Task N+1 อ่านเป็น typed object ไม่ใช่ข้อความอิสระ
- **Crew-as-prod.** Crew แบบ free-form ที่ถูกปล่อยขึ้น production โดยไม่มี Flow ครอบ ความแปรผันของ output สูง replay ทำไม่ได้ ทีม on-call เปรียบเทียบการรันที่ผิดพลาดกับการรันที่ถูกต้องไม่ได้ ให้ครอบด้วย Flow

```figure
ae-crew-vs-flow
```
## สร้างมันขึ้นมา (Build It)

`code/main.py` เขียนเวอร์ชัน Python ธรรมดาของทั้งสองรูปแบบ พร้อม crew ที่มี Agent สามตัว ไลบรารีเดียวนอกเหนือจาก standard library คือ numpy ที่ใช้สำหรับการจำลอง similarity

รูปร่างโครงสร้าง:

- `Agent`, `Task` เป็น dataclass ที่มีอินเทอร์เฟซตรงกับ CrewAI
- `SequentialCrew.kickoff(inputs)` รัน task ตามลำดับที่ประกาศไว้ และส่ง output ต่อกันเป็น `context`
- `HierarchicalCrew.kickoff(topic)` เพิ่ม manager Agent ที่เลือก specialist ตัวถัดไปในแต่ละรอบ และหยุดเมื่อได้ "done"
- `Flow` พร้อม decorator `@start` และ `@listen(topic)` event loop ขนาดเล็ก และ trace
- decorator `tool(name)` ที่มีรูปร่างเหมือน `@tool` ของ CrewAI
- `Memory` พร้อมที่เก็บ `short_term`, `long_term`, `entity` การจำลอง similarity ใช้ numpy
- คำตอบจำลองของ LLM เป็นสตริงที่ฝังไว้ตายตัว อ้างอิงจาก role รวมกับ prefix ของ input ไม่ต้องใช้เครือข่าย และให้ผลลัพธ์แน่นอนเสมอ

ตัวอย่างการสาธิตจริง: crew ที่มี researcher, writer และ editor ร่วมกันสร้างบทสรุปเรื่อง "agent engineering 2026" Researcher ดึงแหล่งข้อมูลจำลอง Writer ร่างเนื้อหา Editor เรียบเรียงให้กระชับ crew เดียวกันนี้ยังรันผ่าน Flow เพื่อแสดงรูปร่างที่กำหนดผลได้แน่นอน

รันโปรแกรม:

```bash
python3 code/main.py
```

trace ครอบคลุม: crew แบบ sequential ที่ส่ง output ต่อกันผ่าน `context`, crew แบบ hierarchical ที่ manager เลือก (researcher, writer, editor แล้วตามด้วย "done"), flow ที่รันสามขั้นตอนเดิมด้วย topic ที่ระบุชัดเจน (`researched`, `drafted`, `edited`), การเรียก tool ที่ถูกส่งผ่าน `@tool` และ long-term memory ที่คงอยู่ข้ามสองครั้งของ kickoff

trace ของ Crew ไม่ตายตัว เพราะ manager อาจเรียงลำดับใหม่ได้ ส่วน trace ของ Flow ตายตัว การเลือกแบบนี้คือบทเรียนสำคัญ

## การใช้งาน (Use It)

- **CrewAI Flow** สำหรับ production แม้ Flow จะมีขั้นตอนเดียวที่เรียก `Crew.kickoff()` Flow ก็ให้ขอบเขตสำหรับการตรวจสอบ (audit boundary)
- **CrewAI Crew (Sequential)** สำหรับงานทำร่วมกันที่ลำดับชัดเจน โดยเฉพาะการร่างฉบับแรกและรอบการรีวิว
- **CrewAI Crew (Hierarchical)** เมื่อการ routing ขึ้นอยู่กับ output และมี specialist สี่ตัวขึ้นไป
- **LangGraph** (บทที่ 13) สำหรับ state machine ที่ชัดเจน การ resume ที่ทนทาน และการเรียงลำดับที่เข้มงวด
- **AutoGen v0.4** (บทที่ 14) สำหรับการทำงานพร้อมกันแบบ actor-model และการแยกความล้มเหลว
- **OpenAI Agents SDK** (บทที่ 16) สำหรับผลิตภัณฑ์ที่เน้น OpenAI เป็นหลัก พร้อม handoff และ guardrail
- **Claude Agent SDK** (บทที่ 17) สำหรับผลิตภัณฑ์ที่เน้น Claude เป็นหลัก พร้อม subagent และ session store

## การนำขึ้นใช้งานจริง (Ship It)

`outputs/skill-crew-or-flow.md` เลือกระหว่าง Crew กับ Flow สำหรับงานหนึ่ง และสร้างโค้ดขั้นต่ำให้ จะปฏิเสธทันทีในกรณี Crew ที่ไม่มี backstory, Flow ที่ไม่มี topic ที่ระบุชัดเจน และ Hierarchical ที่มี specialist น้อยกว่าสามตัว

## ข้อผิดพลาดที่พบบ่อย (Pitfalls)

- **Backstory ในฐานะเครื่องปรุงรส** มันกำหนดรูปแบบของ output ทดสอบสามเวอร์ชันต่อ Agent เพราะความแปรปรวนมีจริง เลือกหนึ่งเวอร์ชันแล้วล็อกไว้
- **ข้าม `expected_output`** หากไม่มี contract ต่อ task task ถัดไปจะรับทุกอย่างที่ LLM สร้างขึ้นมา Crew รันได้ แต่การตรวจสอบจะล้มเหลว
- **เปิด memory ตลอดเวลา** การเขียน long-term เกิดขึ้นทุกรอบ vector DB โตขึ้นเรื่อย ๆ การ retrieval เริ่มมีสัญญาณรบกวน จำกัดการเขียนให้เฉพาะ task ที่ข้อเท็จจริงนั้นคงอยู่ถาวร
- **Prompt ของ manager เปลี่ยนไปเรื่อย ๆ** prompt ของ manager ใน Hierarchical เป็นแบบ implicit หากการ routing ผิดปกติ ให้ dump ออกมาใน verbose mode แล้วอ่าน
- **Side effect ของ tool ใน Crew** Crew อาจเรียก tool มากกว่าที่คาดไว้ การ POST, DELETE และการชำระเงินควรอยู่ในขั้นตอนของ Flow ไม่ควรเป็น tool ของ Crew เด็ดขาด

## แบบฝึกหัด (Exercises)

1. แปลง crew แบบ Sequential ให้เป็น Flow นับจุดสัมผัสที่ความแปรปรวนลดลง และจดไว้ว่าจุดใดที่ความอ่านง่ายลดลง
2. เพิ่ม entity memory ให้กับ crew โดยข้อเท็จจริงเกี่ยวกับลูกค้าคงอยู่ข้าม kickoff แต่ละรอบ ตรวจสอบว่าการ retrieval ดึง entity ที่ถูกต้องออกมา
3. เขียน process แบบ Hierarchical ที่ manager จะไม่ route ไปยัง editor จนกว่า output ของ writer จะมีอย่างน้อยสามย่อหน้า แล้ว trace การ retry
4. เชื่อม subclass ของ `BaseTool` สำหรับการค้นหาเว็บ (จำลอง) เปรียบเทียบรูปร่างของ trace กับเวอร์ชัน decorator `@tool`
5. เพิ่ม `output_pydantic=Brief` ให้กับ task ของ editor โดย `Brief` มี `title`, `summary`, `sections` ทำให้ output ของ task writer เป็น JSON ที่ผิดรูปแบบหนึ่งครั้ง แล้วตรวจสอบพฤติกรรม retry ของ CrewAI ใน trace
6. อ่านบทนำเอกสารของ CrewAI พอร์ตตัวอย่างนี้ไปยัง API `crewai` จริง เวอร์ชัน stdlib ข้ามการรับประกันอะไรไปบ้าง
7. เชื่อม AgentOps หรือ Langfuse (บทที่ 24) เข้ากับการรันจริง มี trace ใดบ้างที่เวอร์ชัน stdlib ไม่ได้บันทึก

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|----------------|------------------------|
| Agent | "ตัวละคร" | บทบาท + เป้าหมาย + backstory + tools |
| Task | "หน่วยงาน" | คำอธิบาย + expected output + ผู้รับผิดชอบ + structured output ที่เลือกได้ |
| Crew | "ทีม Agent" | ภาชนะบรรจุ Agent + Task + Process |
| Process | "กลยุทธ์การรัน" | Sequential / Hierarchical / Consensus (วางแผนไว้) |
| Flow | "workflow ที่กำหนดผลได้แน่นอน" | ขับเคลื่อนด้วย event, โค้ดเป็นผู้ควบคุม, ทดสอบได้ |
| Backstory | "prompt บุคลิก" | การกำหนดน้ำเสียงและการตัดสินใจให้ Agent |
| `@tool` | "tool แบบฟังก์ชัน" | decorator ที่เปลี่ยนฟังก์ชันให้เป็น tool ที่ Agent เรียกใช้ได้ |
| `BaseTool` | "tool แบบคลาส" | tool แบบคลาสที่มี args schema, retry และรองรับ async |
| Entity memory | "ข้อเท็จจริงรายเอนทิตี" | memory ที่จำกัดขอบเขตไว้กับลูกค้า / บัญชี / ปัญหา |
| Long-term memory | "memory ระยะยาว" | vector-backed memory ที่คงอยู่ข้าม kickoff |
| Contextual memory | "memory ตามบริบท" | memory ที่ดึงออกมาในช่วงเวลาที่ Agent ต้องการ |
| Manager LLM | "LLM ผู้จัดการ" | LLM เพิ่มเติมใน process แบบ Hierarchical ที่เลือก task ถัดไป |
| `expected_output` | "สัญญาของ task" | สตริงที่บอก Agent (และระบบตรวจสอบ) ว่าต้องคืนค่าในรูปแบบใด |

## อ่านเพิ่มเติม (Further Reading)

- [บทนำเอกสาร CrewAI](https://docs.crewai.com/en/introduction): แนวคิดหลักและแนวทาง production ที่แนะนำ
- [คู่มือ CrewAI Flows](https://docs.crewai.com/en/concepts/flows): รูปร่างแบบขับเคลื่อนด้วย event, `@start`, `@listen`
- [เอกสารอ้างอิง tools ของ CrewAI](https://docs.crewai.com/en/concepts/tools): `@tool`, `BaseTool`, ชุดเครื่องมือในตัว
- [memory ของ CrewAI](https://docs.crewai.com/en/concepts/memory): ระยะสั้น, ระยะยาว, entity, ตามบริบท
- [Anthropic, Building Effective Agents](https://www.anthropic.com/research/building-effective-agents): เมื่อไรที่ multi-agent ช่วยได้ และเมื่อไรที่ไม่ช่วย
- [ภาพรวม LangGraph](https://docs.langchain.com/oss/python/langgraph/overview): ทางเลือกแบบ state machine
