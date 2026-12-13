# รูปแบบการ Orchestration: Supervisor, Swarm, Hierarchical (Orchestration Patterns: Supervisor, Swarm, Hierarchical)

> มี orchestration pattern สี่แบบที่ปรากฏซ้ำในเฟรมเวิร์กปี 2026: supervisor-worker, swarm / peer-to-peer, hierarchical และ debate คำแนะนำของ Anthropic คือ "สำคัญที่การสร้างระบบที่เหมาะกับความต้องการของคุณ" เริ่มจากสิ่งที่ง่ายก่อน และเพิ่ม topology เมื่อ agent เดี่ยวพร้อม workflow pattern ห้าแบบยังไม่เพียงพอเท่านั้น

**Type:** Learn + Build
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 14 · 12 (Workflow Patterns), Phase 14 · 25 (Multi-Agent Debate)
**Time:** ~60 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- ระบุ orchestration pattern ทั้งสี่แบบที่ปรากฏซ้ำ และบอกว่าแต่ละแบบเหมาะกับสถานการณ์ใด
- อธิบายคำแนะนำของ LangChain ปี 2026 เรื่องการทำ supervision ผ่าน tool call เทียบกับ supervisor library
- อธิบายกฎ "สร้างระบบที่เหมาะสม" ของ Anthropic และวิธีที่กฎนี้ควบคุมการเลือก topology
- เขียนทั้งสี่แบบด้วย stdlib โดยใช้ LLM จำลองแบบ scripted ตัวเดียวกัน

## ปัญหา (The Problem)

ทีมมักหยิบ "multi-agent" มาใช้ก่อนที่จะจำเป็น มี pattern สี่แบบที่ปรากฏซ้ำข้ามเฟรมเวิร์ก เมื่อคุณเรียกชื่อแต่ละแบบได้แล้ว คุณก็เลือกแบบที่ถูกต้องได้ หรือจะข้าม topology ไปเลยก็ได้

## แนวคิด (The Concept)

### Supervisor-worker

- LLM ตัวกลางทำหน้าที่ routing จะส่งงานไปยัง specialist agent
- ตัดสินใจว่าจะวนกลับมาที่ตัวเอง ส่งต่อให้ specialist หรือจบการทำงาน
- Specialist ไม่คุยกันเอง การ routing ทั้งหมดผ่าน supervisor

เฟรมเวิร์ก: LangGraph `create_supervisor`, Anthropic orchestrator-workers, CrewAI Hierarchical Process

**คำแนะนำของ LangChain ปี 2026:** ทำ supervision ผ่าน direct tool call แทนที่จะใช้ `create_supervisor` วิธีนี้ให้การควบคุม context engineering ที่ละเอียดกว่า คุณเป็นผู้กำหนดเองว่า specialist แต่ละตัวจะเห็นอะไรบ้าง

### Swarm / peer-to-peer

- Agent ส่งต่องานให้กันโดยตรงผ่าน tool surface ที่ใช้ร่วมกัน
- ไม่มี router ตัวกลาง
- Latency ต่ำกว่า supervisor (จำนวน hop น้อยกว่า)
- ทำความเข้าใจยากกว่า (ไม่มีจุดควบคุมศูนย์กลางจุดเดียว)

เฟรมเวิร์ก: LangGraph swarm topology, OpenAI Agents SDK handoffs (เมื่อทุก agent ส่งต่องานให้กันและกันได้)

### Hierarchical

- Supervisor ที่คุมทั้ง sub-supervisor และ worker อีกที
- ทำได้ด้วย nested subgraph ใน LangGraph และ nested crew ใน CrewAI
- ขยายไปยังประชากร agent จำนวนมากได้ แต่แลกกับความซับซ้อนในการดำเนินงาน

ควรใช้เมื่อ: context budget ของ supervisor เดี่ยวไม่สามารถเก็บคำอธิบายของ specialist ทั้งหมดได้

### Debate

- Proposer หลายตัวทำงานขนานกัน และมีการ cross-critique ซ้ำๆ (บทที่ 25)
- จริงๆ แล้วไม่ใช่ orchestration มากกว่าการตรวจสอบ แต่ปรากฏเป็นตัวเลือก topology ในเฟรมเวิร์กต่างๆ

### Autonomous crew กับ deterministic flow

CrewAI แยกโหมดการ deploy ออกเป็นสองแบบ:

- **Flow** สำหรับระบบอัตโนมัติแบบ deterministic ที่ขับเคลื่อนด้วยเหตุการณ์ (จุดเริ่มต้นที่แนะนำสำหรับ production)
- **Crew** สำหรับการทำงานร่วมกันแบบอัตโนมัติที่แบ่งตามบทบาท

ส่วนนี้ไม่ได้เกี่ยวข้องกับ pattern สี่แบบข้างต้นโดยตรง แต่แมปกับ topology ได้ Flow มักเป็น supervisor หรือ hierarchical ส่วน Crew มักเป็น supervisor ที่มี LLM router

### คำแนะนำของ Anthropic

"ความสำเร็จในวงการ LLM ไม่ได้อยู่ที่การสร้างระบบที่ซับซ้อนที่สุด แต่อยู่ที่การสร้างระบบที่เหมาะกับความต้องการของคุณ"

ลำดับการตัดสินใจ:

1. Single agent + workflow pattern (บทที่ 12) — เริ่มที่นี่
2. Supervisor-worker — เมื่อมี specialist 2-4 ตัว
3. Swarm — เมื่อ latency สำคัญกว่าความชัดเจนของการให้เหตุผล
4. Hierarchical — เฉพาะเมื่อ context budget ของ supervisor ไม่เพียงพอ
5. Debate — เมื่อความแม่นยำสำคัญกว่าค่าใช้จ่าย

### จุดที่ pattern นี้มักผิดพลาด

- **คิดจาก topology ก่อน** "เราต้องการ multi-agent" โดยยังไม่ได้ระบุว่า multi-agent จะแก้ปัญหาอะไร
- **Handoff เด้งไปมาใน swarm** A -> B -> A -> B ควรใช้ตัวนับ hop
- **Hierarchy ปลอม** สามชั้นเพียงเพราะ "องค์กรขนาดใหญ่" ทั้งที่มีทีมจริงแค่สองทีม ให้ยุบลง

```figure
orchestration-pattern
```

## ลงมือสร้าง (Build It)

`code/main.py` เขียนทั้งสี่ pattern ด้วย stdlib โดยใช้ LLM จำลองแบบ scripted:

- `Supervisor` — router ตัวกลาง
- `Swarm` — peer-to-peer ที่มี handoff โดยตรง
- `Hierarchical` — supervisor ของ supervisor
- `Debate` — proposer ขนานหลายตัวและ critique

แต่ละ pattern จัดการงานเดียวกันที่มีสามเจตนา (refund / bug / sales) รูปแบบของ trace จะต่างกัน

รันด้วยคำสั่ง:

```
python3 code/main.py
npx tsx code/main.ts
```

Output: trace ของแต่ละ pattern และจำนวน op Supervisor สะอาดที่สุด swarm สั้นที่สุด hierarchical ลึกที่สุด และ debate แพงที่สุด

## การนำไปใช้ (Use It)

- **LangGraph** สำหรับ supervisor และ hierarchical (nested subgraph)
- **OpenAI Agents SDK** สำหรับ handoff-as-tool (มีรูปแบบคล้าย supervisor)
- **CrewAI Flow** สำหรับงาน deterministic ใน production
- **Custom** สำหรับ debate หรือเมื่อคุณต้องการควบคุมได้อย่างแม่นยำ

## การนำขึ้นใช้งานจริง (Ship It)

`outputs/skill-orchestration-picker.md` เลือก topology และเขียนขึ้นมา

## แบบฝึกหัด (Exercises)

1. แปลง supervisor-worker ให้เป็น swarm โดยตัด router ออก อะไรพัง และอะไรดีขึ้น
2. เพิ่มตัวนับ hop ให้ swarm โดยปฏิเสธงานหลังจาก handoff ครบ 3 ครั้ง ตัวนับนี้จับการเด้งไปมาแบบ A->B->A ได้หรือไม่
3. สร้างระบบ hierarchical สองระดับสำหรับโดเมนที่มี specialist 12 ตัว context budget จะพังตรงไหนหากไม่ใช้ nesting
4. วัดประสิทธิภาพทั้งสี่ pattern กับงานปริมาณแบบ production แบบไหนชนะในเมตริกใด (latency, cost, accuracy, debuggability)
5. อ่านโพสต์ "Building Effective Agents" ของ Anthropic แมปแต่ละ production flow ของคุณเข้ากับหนึ่งใน pattern ทั้งสี่ มีตัวไหนที่แมปไม่ลงตัวบ้างหรือไม่

## คำศัพท์สำคัญ (Key Terms)

| Term | What people say | What it actually means |
|------|----------------|------------------------|
| Supervisor-worker | "Router + specialists" | LLM ตัวกลางส่งงานไปยัง specialist; specialist ไม่คุยกันเอง |
| Swarm | "Peer-to-peer" | Handoff โดยตรงผ่าน shared tool; ไม่มี router ตัวกลาง |
| Hierarchical | "Supervisors of supervisors" | Nested subgraph สำหรับประชากร agent จำนวนมาก |
| Debate | "Proposer + critique" | Proposer ทำงานขนาน และมีการ cross-critique (บทที่ 25) |
| Tool-call-based supervision | "Supervisor without a library" | ทำ supervisor เป็น direct tool call เพื่อควบคุม context |
| Crew | "Autonomous team" | โหมดการทำงานร่วมกันแบบแบ่งบทบาทของ CrewAI |
| Flow | "Deterministic workflow" | โหมด production ที่ขับเคลื่อนด้วยเหตุการณ์ของ CrewAI |

## อ่านเพิ่มเติม (Further Reading)

- [Anthropic, Building Effective Agents](https://www.anthropic.com/research/building-effective-agents) — ห้า pattern + ความต่างระหว่าง agent กับ workflow
- [LangGraph overview](https://docs.langchain.com/oss/python/langgraph/overview) — supervisor, swarm, hierarchical
- [CrewAI docs](https://docs.crewai.com/en/introduction) — Crew กับ Flow
- [Du et al., Society of Minds (arXiv:2305.14325)](https://arxiv.org/abs/2305.14325) — debate pattern
