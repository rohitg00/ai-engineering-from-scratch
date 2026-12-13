# ข้อแลกเปลี่ยนของ Agent Framework — การจัดการแบบ Graph, Role และ Actor (Agent Framework Tradeoffs — Graph, Role, and Actor Orchestration)

> ทุก framework โชว์เดโมแบบเดียวกัน (agent วิจัยเขียนรายงาน) และซ่อนบั๊กแบบเดียวกัน (state schema ไปขัดกับ orchestration layer) เลือก framework ที่ abstraction ตรงกับรูปร่างของปัญหาคุณ ส่วนที่เหลือคือ glue code ที่คุณต้องเขียนซ้ำสองรอบ

**Type:** Learn
**Languages:** Python, TypeScript
**Prerequisites:** Phase 11 · 09 (Function Calling), Phase 11 · 16 (LangGraph)
**Time:** ~45 minutes

## ปัญหา (The Problem)

คุณมีงานที่ต้องเรียก LLM มากกว่าหนึ่งครั้ง อาจเป็นเวิร์กโฟลว์การวิจัย (วางแผน ค้นหา สรุป อ้างอิง) อาจเป็น pipeline รีวิวโค้ด (parse diff, วิจารณ์, patch, validate) หรืออาจเป็นผู้ช่วยหลายรอบที่จองเที่ยวบิน เขียนอีเมล และยื่นค่าใช้จ่าย แล้วคุณก็เลือก framework

สามวันต่อมา คุณพบว่า abstraction ของ framework รั่ว CrewAI ให้ role มาแต่จะมีปัญหาเมื่อ "researcher" ต้องส่งแผนที่มีโครงสร้างให้ "writer" AutoGen ให้การแชตระหว่าง agent แต่ไม่มี state ชั้นหนึ่ง ดังนั้น checkpoint ของคุณจึงกลายเป็น pickle ของ log การสนทนา LangGraph ให้ state graph แต่บังคับให้คุณตั้งชื่อทุก transition ก่อนที่จะรู้ว่า agent จะทำอะไร ส่วน Agno ให้ abstraction แบบ single-agent ที่จะร้องโวยวายเมื่อคุณพยายามกระจายงานไปยัง worker สามตัวที่ทำงานพร้อมกัน

ทางแก้ไม่ใช่ "เลือก framework ที่ดีที่สุด" แต่คือจับคู่ core abstraction ของ framework กับรูปร่างของปัญหา บทเรียนนี้วาดแผนที่นั้น

## แนวคิด (The Concept)

![Agent framework matrix: core abstraction vs problem shape](../assets/framework-matrix.svg)

มี framework สี่ตัวที่โดดเด่นในภูมิทัศน์ปี 2026 และ core abstraction ของแต่ละตัวไม่เหมือนกัน

| Framework | Core abstraction | เหมาะที่สุดกับ | ไม่เหมาะที่สุดกับ |
|-----------|------------------|----------|-----------|
| **LangGraph** | `StateGraph` — typed state, nodes, conditional edges, checkpointer | เวิร์กโฟลว์ที่มี state ชัดเจนและ human-in-the-loop interrupt; production agent ที่ต้องการ time-travel debugging | การระดมความคิดแบบหลวม ๆ ที่ขับเคลื่อนด้วย role โดยที่ topology ยังไม่รู้ |
| **CrewAI** | `Crew` — roles (goal, backstory), tasks, process (sequential หรือ hierarchical) | เวิร์กโฟลว์ที่ขับเคลื่อนด้วย role หรือ persona ที่มีแผนแบบเส้นตรง/ลำดับชั้นสั้น ๆ | อะไรก็ตามที่ stateful เกินกว่าประวัติ turn ของ crew; branching ที่ซับซ้อน |
| **AutoGen** | คู่ `ConversableAgent` — agent สองตัวขึ้นไปที่พูดสลับกันจนถึงเงื่อนไขการออก | *บทสนทนา* ระหว่างหลาย agent (ครู-นักเรียน, proposer-critic, actor-reviewer) ที่การคิดเกิดขึ้นจากการแชต | เวิร์กโฟลว์ที่กำหนดแน่นอนด้วย DAG ที่รู้อยู่แล้ว; อะไรก็ตามที่ต้องการ state ที่คงทนข้ามการรีสตาร์ท |
| **Agno** | `Agent` — LLM หนึ่งตัว + tools + memory ที่ประกอบเป็น team ได้ | agent เดี่ยวและ team เบา ๆ ที่สร้างได้เร็ว; รองรับหลาย modality และมี storage driver ในตัว | graph ที่แตกกิ่งชัดเจนและลึก พร้อม reducer แบบกำหนดเอง |

### "abstraction" หมายถึงอะไรจริง ๆ

core abstraction ของ framework คือสิ่งที่คุณวาดบนไวท์บอร์ดตอนนำเสนอสถาปัตยกรรม

- **LangGraph** → คุณวาด graph โหนดคือขั้นตอน edge คือการเปลี่ยนผ่าน และ state object ณ ทุกจุดมี type กำกับ โมเดลในหัวคือ state machine
- **CrewAI** → คุณวาดผังองค์กร แต่ละ role มีคำบรรยายงาน และ manager เป็นคนส่งงาน โมเดลในหัวคือทีมเล็ก ๆ ของผู้เชี่ยวชาญ
- **AutoGen** → คุณวาดแชต DM ใน Slack agent สองตัวส่งข้อความหากัน และตัวที่สามเข้ามาเมื่อต้องใช้ moderator โมเดลในหัวคือการแชต
- **Agno** → คุณวาดกล่องเดียวที่มี tools ห้อยอยู่ วางกล่องเรียงกันเพื่อทำเป็นทีม โมเดลในหัวคือ "agent ที่มาพร้อมของครบ"

### คำถามเรื่อง state

state คือจุดที่การเลือก framework ส่วนใหญ่พังในการใช้งานจริง

- **LangGraph** Typed state (`TypedDict` หรือ Pydantic model), reducer ต่อฟิลด์, checkpointer ในตัว (SQLite/Postgres/Redis) การ resume, interrupt และ time-travel ฟรี *(ดู Phase 11 · 16)*
- **CrewAI** State ไหลเป็น string ระหว่าง task ผ่านฟิลด์ `context` หรือส่งต่อเป็นโครงสร้างผ่าน `output_pydantic` ไม่มี store ต่อ crew ที่คงทนมาให้ในตัว ถ้า crew ต้องรอดจากการรีสตาร์ท คุณต้องต่อเองเพิ่ม
- **AutoGen** State คือประวัติการแชตและ `context` ที่ผู้ใช้กำหนดเอง transcript การสนทนาถูกเก็บไว้ แต่ state ของเวิร์กโฟลว์อื่น ๆ จะไม่ถูกเก็บ เว้นแต่คุณจะเขียน adapter เอง
- **Agno** storage driver ในตัว (SQLite, Postgres, Mongo, Redis, DynamoDB) ที่แนบกับ `Agent` ผ่าน `storage=` ทำให้ session การสนทนาและ user memory ถูกเก็บอัตโนมัติ นี่ไม่ใช่ graph checkpointer เต็มรูปแบบ แต่เป็น session store

### คำถามเรื่องการแตกกิ่ง

agent ที่ไม่เรียบง่ายทุกตัวต้องแตกกิ่ง และการรู้ว่าใครเป็นคนตัดสินใจกิ่งนั้นสำคัญ

- **LangGraph** — คุณเป็นคนตัดสินใจ ผ่าน conditional edge การ routing เป็นฟังก์ชัน Python ที่มีกิ่งที่ตั้งชื่อไว้ กิ่งเป็นส่วนชั้นหนึ่งใน compiled graph และ checkpointer บันทึกว่าเลือกกิ่งใด
- **CrewAI** — manager เป็นคนตัดสินใจในโหมด hierarchical ส่วนในโหมด sequential คุณตัดสินใจตอน build การ routing เป็นนัยอยู่ในลิสต์ task ไม่มี "if" ชั้นหนึ่งนอกเหนือจาก prompt ของ manager
- **AutoGen** — agent เป็นคนตัดสินใจผ่านการแชต การแตกกิ่งเกิดขึ้นเองจากว่าใครพูดต่อไป `GroupChatManager` เลือกผู้พูดคนถัดไป คุณเขียน `speaker_selection_method` ด้วยมือได้ แต่ค่าเริ่มต้นขับเคลื่อนด้วย LLM
- **Agno** — agent เป็นคนตัดสินใจโดยเลือกว่าจะเรียก tool ตัวไหนต่อไป Team มีโหมด coordinator/router/collaborator การแตกกิ่งเกินกว่านั้นเป็นความรับผิดชอบของนักพัฒนา

### คำถามเรื่อง observability

- **LangGraph** — OpenTelemetry ผ่าน LangSmith หรือ OTel exporter ใดก็ได้ ทุกการเปลี่ยน node คือ trace span และ checkpoint ก็ทำหน้าที่เป็น trace ที่ replay ได้ LangSmith เป็นตัวเลือกจากผู้พัฒนาโดยตรง ส่วน Langfuse/Phoenix ก็มี adapter
- **CrewAI** — OpenTelemetry มาให้ตั้งแต่ปลายปี 2025 มี integration กับ Langfuse, Phoenix, Opik, AgentOps
- **AutoGen** — integration กับ OpenTelemetry ผ่าน `autogen-core` AgentOps และ Opik มี connector ความละเอียดของ tracing อยู่ที่ระดับ message ของ agent ไม่ใช่ระดับ node
- **Agno** — flag `monitoring=True` ในตัวบวกกับ OpenTelemetry exporter และการ integrate กับ Langfuse อย่างแน่นสำหรับ session trace

### ต้นทุนและ latency

ทั้งสี่ framework เพิ่ม overhead ต่อการเรียกแต่ละครั้ง (logic ของ framework, validation, serialization) เรียงจากน้อยไปมากโดยประมาณ: Agno ≈ LangGraph < CrewAI ≈ AutoGen ความต่างถูกกำหนดโดยว่า framework ทำ LLM routing เพิ่มมากเพียงใด ลำดับชั้น hierarchical ของ CrewAI ใช้ token ไปกับการตัดสินใจว่าใครจะไปต่อ `GroupChatManager` ของ AutoGen ก็เช่นกัน LangGraph ใช้ token เฉพาะตรงที่คุณเขียน `llm.invoke` ส่วนการรันแบบ single-agent ของ Agno บางมาก

เมื่อต้นทุนต่อการรันสำคัญ ให้เลือก routing แบบชัดเจน (LangGraph edge, AutoGen `speaker_selection_method`) มากกว่า routing ที่ LLM เป็นคนเลือก

### การทำงานร่วมกัน

- **LangGraph** ↔ tools, retriever และ LLM ของ **LangChain** มี MCP adapter ในตัว (import tools เข้ามาในรูปของ MCP server)
- **CrewAI** ↔ tools สืบทอดมาจาก `BaseTool` tools ของ LangChain, LlamaIndex และ MCP เข้ามาได้ทั้งหมด การมอบหมายงานระหว่าง crew ทำผ่าน `allow_delegation=True`
- **AutoGen** → `FunctionTool` ห่อ Python callable ใดก็ได้ มี MCP adapter ให้ใช้ ผูกแน่นกับระบบนิเวศ AG2 สำหรับรูปแบบการคุยระหว่าง agent
- **Agno** → decorator `@tool` หรือ subclass ของ BaseTool มี MCP adapter tools แชร์ระหว่าง agent และ team ได้

## ทักษะ (The Skill)

> คุณอธิบายได้ในประโยคเดียวว่าทำไม framework หนึ่งจึงเหมาะกับปัญหา agent หนึ่ง

Checklist ก่อนเริ่มสร้าง:

1. **วาดรูปร่างก่อน** นี่คือ graph (typed state, transition ที่ตั้งชื่อ)? การเล่นบทบาท (ผู้เชี่ยวชาญส่งงานต่อกัน)? การแชต (agent คุยกันจนเสร็จ)? หรือ agent เดี่ยวที่มี tools?
2. **ตัดสินใจว่าใครเป็นคนแตกกิ่ง** การแตกกิ่งที่นักพัฒนากำหนด → LangGraph การให้ agent manager ตัดสิน → CrewAI แบบ hierarchical การเกิดขึ้นเองจากการแชต → AutoGen การตัดสินจากการเรียก tool → Agno
3. **ตรวจงบ state** คุณต้องการ resume จาก checkpoint, time-travel หรือ human interrupt ระหว่างการรันหรือไม่? ถ้าใช่ LangGraph คือค่าเริ่มต้น ส่วน session ของ Agno ครอบคลุม state ระดับการสนทนา
4. **ตรวจงบต้นทุน** การ routing ที่ LLM เลือกใช้ token เพิ่มในทุก turn ถ้า agent รันหลักพันครั้งต่อวัน ให้เลือก routing แบบชัดเจน
5. **คำนวณ overhead ของ framework** ทุก framework คือ dependency อีกตัว ถ้างานคือการเรียก LLM สองครั้งกับ tool หนึ่งตัว ให้เขียน Python ธรรมดา 30 บรรทัด ไม่มี framework ไหนที่ถูกกว่าการไม่มี framework เลย

อย่าหยิบ framework ก่อนที่คุณจะวาด graph, ผังองค์กร, การแชต หรือกล่อง agent ได้ และอย่าเลือก framework ที่บังคับให้คุณต้องสู้กับ state model ของมันเพื่อสิ่งที่คุณต้องการจริง ๆ

## ตารางตัดสินใจ (The Decision Matrix)

| รูปร่างของปัญหา | Framework ที่แนะนำ | เหตุผล |
|---------------|---------------------|-----|
| งาน DAG ที่มี typed state, การอนุมัติจากคน, ทำงานนาน | LangGraph | state ชั้นหนึ่ง, checkpointer, interrupt, time-travel |
| pipeline วิจัย/เขียน ที่มี role แยกกัน | CrewAI (sequential) หรือ LangGraph subgraph | role-per-task เขียนได้ง่ายใน CrewAI; ขยายด้วย LangGraph เมื่อการแตกกิ่งซับซ้อนขึ้น |
| บทสนทนา proposer-critic หรือ teacher-student | AutoGen | การแชตระหว่างสองเอเจนต์คือรูปแบบดั้งเดิมของมัน |
| agent เดี่ยวที่มี tools, session, memory | Agno | การตั้งค่าบางที่สุด พร้อม storage และ memory ในตัว |
| การกระจายงานขนานหลักพันรายการพร้อม reducer | LangGraph + `Send` | ตัวเดียวที่มี parallel-dispatch API ชั้นหนึ่ง |
| prototype เร็ว ไม่ผูกกับ framework | Python ธรรมดา + provider SDK | ไม่มี framework คือ framework ที่เร็วที่สุด |

```figure
l5-framework-fit
```
## แบบฝึกหัด (Exercises)

1. **ง่าย.** นำโจทย์เดียวกัน — "ค้นคว้าสำนักงานใหญ่ของ Anthropic, เขียนสรุป 200 คำ, อ้างอิงแหล่งข้อมูล" — มาเขียนใน LangGraph (สี่ node: plan, search, write, cite) และใน CrewAI (สาม role: researcher, writer, editor) รายงาน token cost ต่อการรันและจำนวนบรรทัดของโค้ด
2. **ปานกลาง.** เขียนโจทย์เดียวกันใน AutoGen (การแชทระหว่าง researcher ↔ writer โดย editor เข้าร่วมผ่าน `GroupChat`) และ Agno (agent เดียวที่มี `search_tools` และ `write_tools` พร้อม session store) จัดอันดับโค้ดทั้งสี่ชุดตาม (a) cost ต่อการรัน, (b) ความสามารถในการกลับมาทำงานต่อหลัง crash, (c) ความสามารถในการแทรกการอนุมัติจากมนุษย์ก่อนขั้น write
3. **ยาก.** เขียนสคริปต์ decision tree `pick_framework.py` ที่รับคำอธิบายปัญหาสั้นๆ (JSON: `{has_typed_state, has_roles, has_dialogue, has_parallel_fanout, needs_resume}`) และคืนคำแนะนำพร้อมเหตุผลหนึ่งประโยค ตรวจสอบด้วยกรณีทดสอบหกกรณีที่คุณออกแบบเอง

## คำศัพท์สำคัญ (Key Terms)

| ศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|-----------------|-----------------------|
| Orchestration | "วิธีที่ agent ประสานงานกัน" | ชั้นที่ตัดสินใจว่า node/role/agent ตัวไหนจะรันต่อไป |
| Durable state | "กลับมาทำงานต่อหลังรีสตาร์ท" | state ที่คงอยู่แม้โปรเซสจะตาย ผูกกับ checkpoint หรือ session store |
| LLM-selected routing | "ปล่อยให้โมเดลตัดสินใจ" | LLM ตัววางแผนเลือกขั้นถัดไปในทุกรอบ ยืดหยุ่นแต่เสีย token ทุกครั้งที่ตัดสินใจ |
| Explicit routing | "นักพัฒนาเป็นคนตัดสินใจ" | ฟังก์ชัน Python หรือ static edge เป็นตัวเลือกขั้นถัดไป ราคาถูกและตรวจสอบย้อนได้ |
| Crew | "ทีม CrewAI" | role + task + process (sequential หรือ hierarchical) ที่รวมกันเป็น runnable เดียว |
| GroupChat | "การแชท multi-agent ของ AutoGen" | การสนทนาที่ถูกจัดการระหว่าง agent N ตัว โดยมี speaker selector ควบคุม |
| Team (Agno) | "Multi-agent ของ Agno" | โหมด route / coordinate / collaborate บนชุดของ agent |
| StateGraph | "กราฟของ LangGraph" | abstraction ของ typed state, node, conditional edge และ checkpointer |

## อ่านเพิ่มเติม (Further Reading)

- [เอกสารของ LangGraph](https://langchain-ai.github.io/langgraph/) — StateGraph, checkpointer, interrupt, time-travel.
- เอกสารของ CrewAI](https://docs.crewai.com/) — Crew, Flow, Agent, Task, Process.
- เอกสารของ AutoGen](https://microsoft.github.io/autogen/) — ConversableAgent, GroupChat, team, tool.
- เอกสารของ Agno](https://docs.agno.com/) — Agent, Team, Workflow, storage, memory.
- [Anthropic — Building effective agents (Dec 2024)](https://www.anthropic.com/research/building-effective-agents) — คลังรูปแบบ (prompt chaining, routing, parallelization, orchestrator-workers, evaluator-optimizer) ที่ไม่ผูกกับ framework ใดเป็นพิเศษ
- [Yao et al., "ReAct: Synergizing Reasoning and Acting" (ICLR 2023)](https://arxiv.org/abs/2210.03629) — ลูปที่ทุก framework นำไปตกแต่งต่อ
- [Wu et al., "AutoGen: Enabling Next-Gen LLM Applications via Multi-Agent Conversation" (2023)](https://arxiv.org/abs/2308.08155) — paper ที่อธิบายการออกแบบของ AutoGen
- [Park et al., "Generative Agents: Interactive Simulacra of Human Behavior" (UIST 2023)](https://arxiv.org/abs/2304.03442) — รากฐานการสวมบทบาทที่ stack persona แบบ CrewAI ต่อยอดมา
- Phase 11 · 16 (LangGraph) — เฟรมเวิร์กที่บทเรียนนี้ใช้เป็นเกณฑ์เปรียบเทียบ
- Phase 11 · 19 (Reflexion) — รูปแบบที่แมปกับ LangGraph ได้ตรงไปตรงมา แต่กับ CrewAI จะคดเคี้ยว
- Phase 11 · 22 (Production observability) — วิธีติดตั้ง instrumentation ให้เฟรมเวิร์กที่คุณเลือก
