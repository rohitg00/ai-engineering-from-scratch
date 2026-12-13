# การประสานงานกราฟแบบมีสถานะ — Durable Execution และ Checkpoint (Stateful Graph Orchestration — Durable Execution and Checkpoints)

> Agent คือ state machine; node คือฟังก์ชัน; edge คือการเปลี่ยนผ่าน; state ถูก checkpoint หลังแต่ละ node กู้คืนจาก checkpoint ล่าสุดที่สำเร็จเมื่อเกิดความล้มเหลว LangGraph คือมาตรฐานอ้างอิงปี 2026 สำหรับโมเดลการประสานงานระดับต่ำแบบมีสถานะนี้

**Type:** Learn + Build
**Languages:** Python (stdlib)
**Prerequisites:** Phase 14 · 01 (Agent Loop), Phase 14 · 12 (Workflow Patterns)
**Time:** ~75 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- อธิบายโมเดลหลักของ LangGraph: state machine ที่มี typed state, function node, conditional edge และ checkpoint หลัง node
- ระบุความสามารถทั้งสี่ที่เอกสารเน้น: durable execution, streaming, human-in-the-loop และ memory ที่ครอบคลุม
- อธิบายโทโพโลยีการประสานงานสามแบบที่ LangGraph รองรับ: supervisor, peer-to-peer (swarm), hierarchical (subgraph ซ้อนกัน)
- เขียน state graph ด้วย stdlib ที่มี typed state, conditional edge และวงจร checkpoint/resume

## ปัญหา (The Problem)

Agent และ workflow มีปัญหาร่วมกัน: เมื่อการรัน 40 ขั้นล้มเหลวที่ขั้นที่ 38 คุณต้องการ resume จากขั้นที่ 38 ไม่ใช่เริ่มใหม่ โมเดล state ระดับรองทำให้ผู้ปฏิบัติการต้องแฮ็ก retry รอบ ๆ library ที่สมมติว่าทุกการรันเป็นการรันใหม่

คำตอบด้านการออกแบบของ LangGraph: state เป็น typed object ระดับหนึ่ง การเปลี่ยนแปลงต้องระบุชัดเจน และ checkpoint ถูกบันทึกหลังทุก node การ resume คือการเรียก `load_state(session_id)` หนึ่งครั้ง

## แนวคิด (The Concept)

### กราฟ

กราฟถูกกำหนดโดย:

- **ประเภทของ State** typed dict (หรือโมเดล Pydantic) ที่ทุก node อ่านและแก้ไข
- **Node** คือ pure function `(state) -> state_update` การอัปเดตจะถูกรวมเข้ากับ state หลังจาก return
- **Edge** คือการเปลี่ยนผ่านระหว่าง node ทั้งแบบมีเงื่อนไขหรือแบบตรง
- **Entry และ exit** node `START` และ `END` ซึ่งเป็น sentinel node ใช้ระบุขอบเขต

ตัวอย่าง: agent ที่มี node `classify`, `refund`, `bug`, `sales`, `done` — เป็น routing workflow ที่แสดงเป็นกราฟ

### Durable Execution

หลังจากแต่ละ node return runtime จะ serialize state และเขียนลง checkpointer (SQLite, Postgres, Redis หรือ custom) เมื่อเกิดความล้มเหลวที่ขั้น N runtime สามารถ `resume(session_id)` และเริ่มต่อจากขั้น N+1 ด้วย state ที่ตรงทุกประการ

เอกสารของ LangGraph ระบุชัดเจนถึงผู้ใช้งานระดับ production ที่เรื่องนี้สำคัญ ได้แก่ Klarna, Uber และ J.P. Morgan ประเด็นไม่ได้อยู่ที่รูปร่างของกราฟ แต่อยู่ที่การที่รูปร่างกราฟรวมกับ checkpoint ทำให้การกู้คืนมีต้นทุนต่ำ

### Streaming

ทุก node สามารถส่ง output บางส่วนออกมาได้ กราฟจะสตรีมเหตุการณ์ delta ของแต่ละ node ไปยังผู้เรียก เพื่อให้ UI อัปเดตไปพร้อมกับการทำงานของกราฟ

### Human-in-the-loop

ตรวจสอบและแก้ไข state ระหว่าง node วิธีทำ: หยุดชั่วคราวก่อน node ที่สำคัญ แสดง state ให้มนุษย์ดู รับการแก้ไข แล้ว resume checkpointer ทำให้เรื่องนี้ง่ายขึ้นเพราะ state ถูก serialize ไว้แล้ว

### Memory

Short-term (ภายในการรันหนึ่งครั้ง — ประวัติการสนทนาใน state) และ long-term (ข้ามการรัน — เก็บถาวรผ่าน checkpointer บวกกับ long-term store แยกต่างหาก) LangGraph เชื่อมต่อกับระบบ memory ภายนอก (Mem0, custom) ผ่าน tool

### โทโพโลยีสามแบบ

1. **Supervisor** LLM router กลางกระจายงานไปยัง subagent ที่เชี่ยวชาญ `create_supervisor()` ใน `langgraph-supervisor` (แม้ทีม LangChain ในปี 2026 จะแนะนำให้ทำผ่าน tool call โดยตรงเพื่อควบคุม context ได้ดีกว่า)
2. **Swarm / peer-to-peer** Agent ส่งต่องานให้กันโดยตรงผ่านชุด tool ร่วม ไม่มี router กลาง
3. **Hierarchical** Supervisor ที่จัดการ sub-supervisor โดยเขียนเป็น subgraph ซ้อนกัน

### จุดที่รูปแบบนี้มักผิดพลาด

- **Checkpoint เล็กเกินไป** การ checkpoint เฉพาะรอบการสนทนาทำให้ tool state และการเขียน memory กู้คืนไม่ได้ ต้อง serialize state ทั้งหมด
- **Node ที่ไม่กำหนดผลแน่นอน (non-deterministic)** การ resume สมมติว่า input ของ node จะให้การอัปเดต state เหมือนเดิม ต้องบันทึก random seed, เวลาจริง และ external API ไว้ด้วย
- **ใช้ conditional edge มากเกินไป** กราฟที่ทุก edge มีเงื่อนไขคือ state machine ที่ตรวจสอบเหตุผลได้ยาก ควรใช้ chain เชิงเส้นที่มี branch เป็นครั้งคราว

```figure
langgraph-state
```

## สร้างเอง (Build It)

`code/main.py` เขียน stateful graph ด้วย stdlib:

- `State` — typed dict ที่มี `messages`, `step`, `route`, `output`, `human_approval`
- `Node` — callable ที่รับ state และ return dict ของการอัปเดต
- `StateGraph` — node + edge + conditional edge + run + resume
- `SQLiteCheckpointer` (fake ใน memory) — serialize state หลังทุก node; `load(session_id)` กู้คืน
- กราฟตัวอย่าง: classify -> branch(refund / bug / sales) -> human gate -> send

รันโค้ด:

```
python3 code/main.py
```

trace แสดงว่าการรันแรกล้มเหลวที่ human gate จากนั้นบันทึกข้อมูลไว้ แล้ว resume จนได้ output สุดท้าย

## การนำไปใช้ (Use It)

- **LangGraph** — มาตรฐานอ้างอิงที่พร้อมใช้งานใน production ใช้ `create_react_agent` (เลิกใช้ตั้งแต่ LangGraph 1.0 และแทนที่ด้วย `langchain.agents.create_agent`), `create_supervisor` หรือสร้างกราฟของคุณเอง
- **AutoGen v0.4** (บทที่ 14) — ทางเลือกแบบ actor model สำหรับสถานการณ์ concurrency สูง
- **Claude Agent SDK** (บทที่ 17) — harness ที่จัดการให้พร้อม session store ในตัว
- **Custom** — เมื่อคุณต้องการควบคุมรูปร่างของ state หรือ backend ของ checkpointer อย่างแม่นยำ

## นำขึ้นใช้งาน (Ship It)

`outputs/skill-state-graph.md` สร้าง state graph รูปแบบ LangGraph บน runtime เป้าหมายใดก็ได้ พร้อมเชื่อม checkpoint และ resume ไว้แล้ว

## แบบฝึกหัด (Exercises)

1. เพิ่ม conditional edge จาก `classify` ไปยัง `end` เมื่อค่าความมั่นใจของการจำแนกต่ำกว่าเกณฑ์ที่กำหนด แล้ว resume การรันหลังจากที่มนุษย์ตั้งค่า `route` ด้วยตนเอง
2. เปลี่ยน fake ที่คล้าย SQLite ให้เป็น SQLite checkpointer จริง แล้ววัดค่า overhead ของการ serialize ในแต่ละขั้น
3. เขียน parallel edge: สอง node ทำงานพร้อมกัน แล้วรวมผลด้วย reducer ที่กำหนดเอง state ที่ immutable ให้ประโยชน์อะไรในกรณีนี้
4. อ่าน reference `langgraph-supervisor` พอร์ตตัวอย่างเล็ก ๆ ไปยัง `create_supervisor` แล้วเปรียบเทียบรูปร่างของ trace
5. เพิ่ม streaming: แต่ละ node ส่ง state บางส่วนออกมาขณะกำลังทำงาน พิมพ์ delta ตามลำดับที่ได้รับ

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายที่แท้จริง |
|------|----------------|------------------------|
| State graph | "Agent คือ state machine" | Typed state + node + edge + reducer |
| Checkpointer | "ตัวเก็บข้อมูลถาวร" | Serialize state หลังทุก node และทำให้ resume ได้ |
| Reducer | "ตัวรวม state" | ฟังก์ชันที่รวม state ปัจจุบันเข้ากับการอัปเดตของ node |
| Conditional edge | "Branch" | Edge ที่เลือกด้วยฟังก์ชันของ state |
| Subgraph | "กราฟซ้อน" | กราฟที่ถูกใช้เป็น node อยู่ภายในกราฟอื่น |
| Durable execution | "Resume เมื่อล้มเหลว" | เริ่มใหม่ที่ node สำเร็จล่าสุดด้วย state ที่ตรงทุกประการ |
| Supervisor | "Router LLM" | ตัวกระจายงานกลางสำหรับ subagent ที่เชี่ยวชาญ |
| Swarm | "Agent แบบ P2P" | Agent ส่งต่องานผ่าน tool ร่วม ไม่มี router กลาง |

## อ่านเพิ่มเติม (Further Reading)

- [LangGraph overview](https://docs.langchain.com/oss/python/langgraph/overview) — เอกสารอ้างอิงหลัก
- [langgraph-supervisor reference](https://reference.langchain.com/python/langgraph/supervisor/) — API ของรูปแบบ supervisor
- [AutoGen v0.4, Microsoft Research](https://www.microsoft.com/en-us/research/articles/autogen-v0-4-reimagining-the-foundation-of-agentic-ai-for-scale-extensibility-and-robustness/) — ทางเลือกแบบ actor model
- [ภาพรวม Claude Agent SDK](https://platform.claude.com/docs/en/agent-sdk/overview) — session store และ subagent
