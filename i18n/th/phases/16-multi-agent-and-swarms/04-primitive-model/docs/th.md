# โมเดลพื้นฐานของ Multi-Agent (The Multi-Agent Primitive Model)

> Primitive สี่ตัวเท่านั้น ไม่มากกว่านี้ ได้แก่ agent, handoff, shared state และ orchestrator ครอบคลุม design space สี่มิติ และ multi-agent framework หลักที่เปิดตัวในปี 2026 (AutoGen, LangGraph, CrewAI, OpenAI Agents SDK, Microsoft Agent Framework) ล้วนเป็นจุดหนึ่งในพื้นที่นี้ บทเรียนนี้จะสร้างทุกอย่างตั้งแต่ศูนย์ รันระบบจำลองขนาดเล็กด้วย primitive ทั้งสี่ จากนั้นจับคู่ framework หลักทุกตัวเข้ากับแกนเดียวกัน เพื่อให้คุณอ่าน release ใหม่ใดก็ได้ในหนึ่งย่อหน้า

**Type:** Learn
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 14 (Agent Engineering), Phase 16 · 01 (Why Multi-Agent)
**Time:** ~60 minutes

## ปัญหา (Problem)

ทุกหกเดือนจะมี multi-agent framework ใหม่เปิดตัว AutoGen ในปี 2023, CrewAI ในปี 2024, LangGraph และ OpenAI Swarm ในปี 2024, Google ADK ในเดือนเมษายน 2025, Microsoft Agent Framework RC ในเดือนกุมภาพันธ์ 2026 แต่ละตัวประกาศว่าตัวเองคือ "abstraction ที่ถูกต้อง"

ถ้าคุณพยายามเรียนรู้ทีละตัว คุณจะหมดแรงแน่ ๆ API ดูต่างกัน เอกสารก็ไม่ตรงกันว่า "agent" คืออะไร เฟรมเวิร์กหนึ่งเรียกหน่วยความจำที่ใช้ร่วมกันว่า "blackboard" อีกตัวเรียกว่า "message pool" และตัวที่สามเรียกว่า "StateGraph" คุณเริ่มสงสัยว่าวงการนี้แค่หมุนวนอยู่กับที่

แต่มันไม่ได้เป็นอย่างนั้น ใต้ภาพการตลาด primitive ทั้งสี่นั้นคงที่ เรียนรู้ครั้งเดียว แล้วคุณจะอ่าน framework ใหม่ทุกตัวได้ในหนึ่งย่อหน้า

## แนวคิด (Concept)

### Primitive ทั้งสี่

1. **Agent** — system prompt บวกกับรายการ tool ไม่มี state ทุกการรันเริ่มจาก system prompt และประวัติข้อความปัจจุบัน
2. **Handoff** — การส่งต่อการควบคุมจาก agent หนึ่งไปยังอีกตัวแบบมีโครงสร้าง ในเชิงกลไกคือ tool call ที่คืนค่า agent ใหม่ หรือ graph edge ที่ทำงานตามเงื่อนไข
3. **Shared state** — โครงสร้างข้อมูลใดก็ได้ที่ agent มากกว่าหนึ่งตัวอ่านได้ (และบางครั้งเขียนได้) เช่น message pool, blackboard, key-value store, vector memory
4. **Orchestrator** — ตัวที่ตัดสินใจว่าใครจะพูดต่อไป ตัวเลือกมีดังนี้ graph แบบชัดเจน (กำหนดผลแน่นอน), LLM speaker-selector (ยืดหยุ่น), การเรียก handoff ครั้งล่าสุดของ speaker (OpenAI Swarm) หรือ scheduler ที่ทำงานบน queue (สถาปัตยกรรม swarm)

นี่คือ design space ทั้งหมด ทุก framework เลือกค่าเริ่มต้นให้แต่ละแกน ส่วนที่เหลือคือ surface syntax

### framework ทุกตัวในปี 2026 จับคู่กับโมเดลนี้อย่างไร

| เฟรมเวิร์ก | Agent | Handoff | Shared state | Orchestrator |
|-----------|-------|---------|--------------|--------------|
| OpenAI Swarm / Agents SDK | `Agent(instructions, tools)` | tool คืนค่า Agent | เป็นปัญหาของ caller | การเรียก handoff ครั้งถัดไปของ LLM |
| AutoGen v0.4 / AG2 | `ConversableAgent` | speaker-selector บน GroupChat | message pool | selector function (LLM หรือ round-robin) |
| CrewAI | `Agent(role, goal, backstory)` | `Process.Sequential / Hierarchical` | Output ของ Task ที่ต่อกันเป็นลูกโซ่ | manager LLM หรือลำดับแบบ static |
| LangGraph | node function | graph edge + condition | `StateGraph` reducer | graph ที่กำหนดผลแน่นอน |
| Microsoft Agent Framework | agent + orchestration patterns | ขึ้นกับแพตเทิร์น | thread / context | ขึ้นกับแพตเทิร์น |
| Google ADK | agent + A2A card | A2A task | A2A artifacts | host เป็นผู้ตัดสินใจ |

ความแตกต่างเชิงผิวเผินดูใหญ่มาก แต่เบื้องหลังคือปุ่มปรับสี่ตัวเดิม

### ทำไมเรื่องนี้จึงสำคัญ

เมื่อคุณเห็น primitive แล้ว การเปรียบเทียบ framework จะกลายเป็นเช็กลิสต์สั้น ๆ:

- orchestrator เชื่อใจให้ LLM เป็นคนกำหนดเส้นทาง (Swarm) หรือยึดการกำหนดเส้นทางไว้ในโค้ด (LangGraph)
- shared state เป็นแบบ full-history (GroupChat) หรือแบบ projected (StateGraph reducer)
- agent แก้ prompt ของกันและกันได้ไหม (CrewAI manager) หรือทำได้แค่ handoff (Swarm)

สามคำถามนี้ตอบได้ประมาณ 80% ว่า framework ไหนเหมาะกับปัญหาหนึ่ง ๆ คุณจะหยุดตามหา "multi-agent framework ที่ดีที่สุด" และเริ่มออกแบบโดยมองไปที่แกนที่คุณใส่ใจจริง ๆ

### ข้อสังเกตเรื่อง stateless

ทุก primitive ยกเว้น shared state ไม่มี state Agent คือฟังก์ชันของ (prompt, tools) Handoff คือ function call Orchestrator คือ scheduler **สิ่งเดียวในระบบที่มี state คือ shared state** บั๊กที่น่าสนใจทั้งหมดอยู่ตรงนั้น ได้แก่ memory poisoning (บทที่ 15), ลำดับของข้อความ, versioning และ write contention

framework ที่ซ่อน shared state (Swarm) ผลักปัญหาไปให้ caller ส่วน framework ที่รวมศูนย์ไว้ (LangGraph checkpoint, AutoGen pool) ทำให้ตรวจสอบได้ง่ายขึ้น แต่ย้ายต้นทุนการประสานงานไปยังการ implement shared state

### กายวิภาคของ primitive แต่ละตัว

#### Agent

```
Agent = (system_prompt, tools, model, optional_name)
```

ไม่มี memory ไม่มี state Agent สองตัวที่มี system prompt และ tools เหมือนกันสลับกันได้ ทุกอย่างที่ดูเหมือนเป็น state ของแต่ละ agent จริง ๆ แล้วอยู่ใน shared state หรือใน handoff protocol

#### Handoff

```
Handoff = (from_agent, to_agent, reason, payload)
```

มีสามรูปแบบหลักที่ครองตลาด:

- **Function return** — tool คืน agent ตัวถัดไป นี่คือแพตเทิร์นของ OpenAI Swarm Agent พก routing ไว้ใน tool schema ของตัวเอง
- **Graph edge** — LangGraph edge ถูกประกาศไว้ล่วงหน้า LLM สร้างค่าหนึ่งออกมา แล้วเงื่อนไขจะเลือก node ถัดไป
- **Speaker selection** — AutoGen GroupChat ฟังก์ชัน selector (บางครั้งเป็นการเรียก LLM อีกครั้ง) อ่าน pool แล้วเลือกว่าใครจะพูดต่อ

#### Shared state

```
SharedState = { messages: [], artifacts: {}, context: {} }
```

อย่างน้อยที่สุดคือรายการข้อความ มักจะมากกว่านั้น เช่น artifact ที่มีโครงสร้าง (Output ของ CrewAI Task), context ที่มี type (LangGraph reducer), memory ภายนอก (MCP, vector DB)

มีสองโทโพโลยี: **full pool** (ทุก agent เห็นทุกข้อความ) และ **projected** (agent เห็นมุมมองที่ขอบเขตตาม role) full pool เรียบง่ายแต่ขยายตัวได้ไม่ดี projected ขยายตัวได้ดีกว่า แต่ต้องออกแบบ schema ไว้ล่วงหน้า

#### Orchestrator

```
Orchestrator = ({state, last_speaker}) -> next_agent
```

มีสี่รูปแบบ:

- **Static** — graph ถูกกำหนดตายตัวตอน build (LangGraph แบบกำหนดผลแน่นอน, CrewAI Sequential)
- **LLM-selected** — LLM อ่าน pool แล้วเลือก speaker ถัดไป (AutoGen, CrewAI Hierarchical)
- **Handoff-driven** — agent ปัจจุบันตัดสินใจโดยเรียก handoff tool (Swarm)
- **Queue-driven** — worker ดึงงานจาก shared queue ไม่มี next-speaker ที่ระบุไว้ชัดเจน (สถาปัตยกรรม swarm, Matrix)

### สิ่งที่เปลี่ยนไปในแต่ละ framework

เมื่อ primitive ถูกกำหนดแล้ว การตัดสินใจในการออกแบบที่เหลือมีดังนี้:

- **กลยุทธ์ memory** — checkpoint แบบชั่วคราวหรือถาวร (LangGraph checkpointer)
- **ขอบเขตด้านความปลอดภัย** — ใครสามารถอนุมัติ handoff ได้ (human-in-the-loop)
- **การคิดต้นทุน** — งบ token ต่อ agent
- **Observability** — การ trace handoff และการเก็บ state ไว้เพื่อ replay

ทั้งหมดนี้ implement บน primitive ได้ ไม่มีอันไหนเป็น primitive ใหม่

```figure
a5-primitive-radar
```

## ลงมือสร้าง (Build It)

`code/main.py` เขียน primitive ทั้งสี่ด้วย Python stdlib ราว 150 บรรทัด ไม่มี LLM จริง แต่ละ agent เป็น scripted policy เพื่อให้โฟกัสอยู่ที่โครงสร้างการประสานงาน

ไฟล์นี้ export:

- `Agent` — dataclass ที่มี name, system prompt, tools และ policy function
- `Handoff` — ฟังก์ชันที่คืน agent ตัวใหม่
- `SharedState` — message pool ที่ thread-safe
- `Orchestrator` — มีสามรูปแบบ: `StaticOrchestrator`, `HandoffOrchestrator`, `LLMSelectorOrchestrator` (จำลอง)

เดโมจะรันไปป์ไลน์ของ agent สามตัวเดิม (research → write → review) ผ่าน orchestrator ทั้งสามประเภท แล้วพิมพ์ message pool ออกมาตอนท้าย คุณจะเห็นว่า output ต่างกันก็เพราะ *ใครเป็นคนเลือกคนถัดไป* ส่วน agent และ shared state เหมือนกันทุกการรัน

รันโค้ด:

```
python3 code/main.py
npx tsx code/main.ts
```

ผลลัพธ์ที่คาดหวัง: การรัน orchestrator สามครั้ง หนึ่งครั้งต่อหนึ่งแพตเทิร์น แต่ละครั้งจะพิมพ์ message pool สุดท้ายออกมา การรันแบบ handoff-driven จะเข้าถึง agent น้อยลง ถ้า researcher ตัดสินใจว่าเสร็จแล้วตั้งแต่เนิ่น ๆ นี่คือ tradeoff ของการกำหนดเส้นทางด้วย LLM ในรูปแบบย่อ

## ลองใช้งาน (Use It)

`outputs/skill-primitive-mapper.md` คือ skill ที่อ่าน codebase หรือเอกสาร framework แบบ multi-agent ใดก็ได้ แล้วคืนการจับคู่ของ primitive ทั้งสี่ ให้รันกับ framework release ใหม่เพื่อให้ได้ความเข้าใจในหนึ่งย่อหน้าก่อนอ่านเอกสารอย่างละเอียด

## นำขึ้นใช้งานจริง (Ship It)

ก่อนนำ framework ใหม่มาใช้ ให้เขียนการจับคู่ primitive ของมันก่อน ถ้าทำไม่ได้ แสดงว่าเอกสารไม่สมบูรณ์ หรือ framework กำลังประดิษฐ์ primitive ตัวที่ห้า (พบได้ยาก ให้ตรวจหา shared-state รูปแบบที่คุณยังไม่เคยเห็น)

ปักการจับคู่นี้ไว้ในเอกสาร architecture ของคุณ เมื่อสมาชิกใหม่เข้าทีม ให้ส่งการจับคู่นี้ก่อนเอกสาร API เมื่อเวอร์ชันของ framework เปลี่ยน ให้ diff การจับคู่ ไม่ใช่ diff changelog

## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` สามครั้งด้วย agent policy ที่ต่างกัน สังเกตว่าการเลือก orchestrator เปลี่ยนว่า agent ตัวไหนได้ทำงานบ้าง
2. เขียน orchestrator ประเภทที่สี่: แบบ queue-driven ที่ agent โพลล์ shared state เพื่อหางาน อาจเกิด deadlock แบบใดได้บ้าง และคุณจะตรวจจับมันอย่างไร
3. นำ LangGraph quickstart (https://docs.langchain.com/oss/python/langgraph/workflows-agents) มาเขียนใหม่ด้วย primitive ทั้งสี่ abstraction ใดของ LangGraph จับคู่แบบ 1:1 ได้ และตัวใดเป็นแค่ convenience wrapper
4. อ่าน OpenAI Swarm cookbook (https://developers.openai.com/cookbook/examples/orchestrating_agents) ระบุว่า primitive ตัวใดใน 4 ตัวที่ Swarm ทำให้ใช้งานสะดวกที่สุด และตัวใดที่มันผลักไปให้ caller รับผิดชอบ
5. หา framework หนึ่งตัวในตารางนี้ที่ซ่อน shared state ทั้งหมด อธิบายว่าอะไรจะพังเมื่อ agent ต้องประสานงานข้าม handoff โดยไม่อ่านประวัติซ้ำ
## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|----------------|------------------------|
| Agent | "LLM ที่มีเครื่องมือ" | ทริปเปิล `(system_prompt, tools, model)` ไม่มีสถานะ |
| Handoff | "การส่งต่อการควบคุม" | การเรียกแบบมีโครงสร้างที่ระบุ agent ถัดไปและ payload แบบไม่บังคับ มีสามวิธีในการเขียน: function return, graph edge และ speaker selection |
| Shared state | "หน่วยความจำ" / "context" | ส่วนเดียวที่มีสถานะในระบบ multi-agent คือ message pool หรือ blackboard |
| Orchestrator | "ตัวประสานงาน" | ตัวที่ตัดสินใจว่าใครจะทำงานต่อ อาจเป็น static graph, LLM selector, handoff-driven หรือ queue-driven |
| Primitive | "abstraction" | หนึ่งในสี่แกนที่ทุก framework ใช้เป็นพารามิเตอร์ ไม่ใช่ฟีเจอร์ของ framework |
| Message pool | "ประวัติแชตที่ใช้ร่วมกัน" | shared state ที่เก็บประวัติทั้งหมด เข้าใจง่าย แต่ขยายขนาดได้ไม่ดี |
| Projected state | "มุมมองที่จำกัดขอบเขต" | มุมมองของ shared state ที่เฉพาะกับแต่ละบทบาท ขยายขนาดได้ แต่ต้องออกแบบ schema |
| Speaker selection | "ใครพูดต่อ" | รูปแบบ orchestrator ที่ใช้ function (มักเป็น LLM) เลือก agent ถัดไปจากกลุ่ม |

## อ่านเพิ่มเติม (Further Reading)

- [OpenAI cookbook: Orchestrating Agents — Routines and Handoffs](https://developers.openai.com/cookbook/examples/orchestrating_agents) — คำอธิบายการประสานงานแบบ handoff-driven ที่ชัดเจนที่สุด
- [AutoGen stable docs](https://microsoft.github.io/autogen/stable/) — GroupChat + speaker selection คือเอกสารอ้างอิงสำหรับการประสานงานที่ LLM เป็นผู้เลือก
- [LangGraph workflows and agents](https://docs.langchain.com/oss/python/langgraph/workflows-agents) — การประสานงานแบบ graph edge และ shared state แบบ reducer
- [CrewAI introduction](https://docs.crewai.com/en/introduction) — agent แบบ role-goal-backstory, กระบวนการ Sequential / Hierarchical
- [AG2 (community AutoGen continuation)](https://github.com/ag2ai/ag2) — สาย AutoGen v0.2 ที่ยังดูแลอยู่ หลัง Microsoft ย้าย v0.4 เข้าสู่โหมดบำรุงรักษา
