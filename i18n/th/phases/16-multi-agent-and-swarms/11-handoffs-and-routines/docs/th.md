# Handoffs และ Routines — การประสานงานแบบ Stateless (Handoffs and Routines — Stateless Orchestration)

> OpenAI Swarm (ตุลาคม 2024) ลดการประสานงาน multi-agent ให้เหลือสองแนวคิดหลัก: **routines** (คำสั่งและ tools ที่รวมเป็น system prompt) และ **handoffs** (tool ที่คืนค่าเป็น Agent อีกตัว) ไม่มี state machine และไม่มี DSL สำหรับ branching LLM เป็นตัวตัดสินทางไปต่อด้วยการเรียก handoff tool ที่เหมาะสม OpenAI Agents SDK (มีนาคม 2025) คือตัวต่อยอดสำหรับใช้งานจริง Swarm ยังเป็นเอกสารอ้างอิงเชิงแนวคิดที่กระชับที่สุด โค้ดทั้งหมดมีแค่ไม่กี่ร้อยบรรทัด รูปแบบนี้แพร่หลายได้เพราะ API โดยรวมคือ "agent = prompt + tools; handoff = function ที่คืนค่าเป็น agent" ข้อจำกัดคือไม่มี state จึงต้องให้ผู้เรียกใช้จัดการหน่วยความจำเอง

**Type:** Learn + Build
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 16 · 04 (Primitive Model)
**Time:** ~60 minutes

## ปัญหา (Problem)

เฟรมเวิร์ก multi-agent ทุกตัวอยากให้คุณเรียนรู้ DSL ของมัน ไม่ว่าจะเป็น LangGraph ที่มี nodes กับ edges, CrewAI ที่มี crews กับ tasks หรือ AutoGen ที่มี GroupChat กับ managers DSL เหล่านี้เป็น abstraction ที่มีประโยชน์จริง แต่ก็ทำให้ระบบรู้สึกหนักกว่าที่จำเป็น

Swarm เดินไปในทิศทางตรงกันข้าม คือใช้ความสามารถ tool calling ที่โมเดลมีอยู่แล้ว handoff กลายเป็น tool call ตัวประสานงานคือ agent ใดก็ตามที่กำลังถือบทสนทนาอยู่ ส่วน state machine ถูกซ่อนอยู่ในระบบ prompt ของแต่ละ agent

## แนวคิด (Concept)

### แนวคิดหลักสองอย่าง

**Routine** คือ system prompt ที่กำหนดบทบาทของ agent และ tools ที่ใช้ได้ ลองนึกถึงมันเป็นชุดคำสั่งที่จำกัดขอบเขตไว้: "คุณคือ triage agent ถ้าผู้ใช้ถามเรื่องคืนเงิน ให้ handoff ไปที่ refund agent"

**Handoff** คือ tool ที่ agent เรียกใช้ได้ และคืนค่าเป็น Agent object ตัวใหม่ Swarm runtime จะตรวจจับค่าที่คืนมาเป็น Agent แล้วสลับ active agent สำหรับ turn ถัดไป

นั่นคือ abstraction ทั้งหมด

```
def transfer_to_refunds():
    return refund_agent  # Swarm sees Agent return → switch active agent

triage_agent = Agent(
    name="triage",
    instructions="Route the user to the right specialist.",
    functions=[transfer_to_refunds, transfer_to_sales, transfer_to_support],
)
```

system prompt ของ triage agent ทำให้มันเลือก handoff ที่เหมาะสมตามข้อความของผู้ใช้ การ routing ทำโดย tool calling ของ LLM

### ทำไมมันจึงแพร่หลาย

- **API ที่เล็กมาก** ต้องเรียนรู้แค่สองแนวคิด
- **ใช้สิ่งที่โมเดลทำได้อยู่แล้ว** tool calling ผ่านการใช้งานจริงในระดับ production กับผู้ให้บริการหลายราย
- **ไม่ต้องแบก state machine** คุณไม่ต้องอธิบายกราฟ prompt ของแต่ละ agent เป็นตัวบอกว่ามันจะ handoff ไปให้ใคร

### ข้อแลกเปลี่ยนของการไม่มี state

Swarm ไม่มี state ระหว่างการรันอย่างชัดเจน เฟรมเวิร์กเก็บประวัติข้อความไว้ระหว่างที่รันอยู่ แต่ไม่ได้บันทึกอะไรถาวร หน่วยความจำ ความต่อเนื่อง และงานที่ใช้เวลานาน ล้วนเป็นหน้าที่ของผู้เรียกใช้

ในการใช้งานจริง (OpenAI Agents SDK, มีนาคม 2025) นี่เป็นหนึ่งในสิ่งหลักที่เปลี่ยนไป SDK เพิ่ม session management, guardrails และ tracing มาให้ในตัว ขณะที่ยังคงใช้ handoff เป็นแนวคิดหลักเหมือนเดิม

### เมื่อใดที่ Swarm/handoffs เหมาะสม

- **รูปแบบ triage** agent แนวหน้าส่งผู้ใช้ไปยังผู้เชี่ยวชาญ
- **handoff ตามทักษะ** "ถ้างานต้องใช้โค้ด ให้เรียก coder; ถ้างานต้องค้นคว้า ให้เรียก researcher"
- **บทสนทนาที่สั้นและมีขอบเขตชัดเจน** เช่น customer support, การแปลง FAQ เป็น ticket และ workflow ที่ไม่ซับซ้อน

### เมื่อใดที่ Swarm ทำได้ไม่ดี

- **session ยาวที่ใช้ shared memory** handoff จะรีเซ็ต state ของบทสนทนาให้เหลือแค่ prompt ของ agent ใหม่บวกประวัติ ไม่มี state ที่คงอยู่ข้าม agent หากไม่มีหน่วยความจำที่ผู้เรียกใช้จัดการเอง
- **การรันแบบขนาน** handoff ทำทีละตัว เมื่อ active agent สลับไปแล้วก็สลับไปเลย การทำงานแบบขนานต้องให้ผู้เรียกใช้ประสานงานการรัน Swarm หลายครั้ง
- **การตรวจสอบและการรันซ้ำ** การรันแบบ stateless ทำซ้ำให้ตรงเป๊ะได้ยาก เพราะการเลือก handoff ของ LLM ไม่ใช่สิ่งที่ตายตัว

### OpenAI Agents SDK (มีนาคม 2025)

ตัวต่อยอดสำหรับใช้งานจริงเพิ่มสิ่งต่อไปนี้:

- **Session state** เธรดที่คงอยู่ข้ามการรันแต่ละครั้ง
- **Guardrails** hook สำหรับตรวจสอบ input/output
- **Tracing** ทุก tool call และ handoff จะถูกบันทึกไว้
- **Handoff filters** ควบคุมว่า context ใดจะถูกส่งต่อเมื่อเกิด handoff

แนวคิดหลักของ handoff ยังคงอยู่ ส่วนความสะดวกในการใช้งานจริงถูกเพิ่มเข้ามารอบ ๆ มัน

### Swarm เทียบกับ GroupChat

ทั้งคู่ใช้การ routing ที่ขับเคลื่อนด้วย LLM แต่ต่างกันที่ **ใครเป็นคนเลือกคนถัดไป**:

- GroupChat: selector (ฟังก์ชันหรือ LLM) เลือกผู้พูดคนถัดไปจากภายนอก
- Swarm: agent ปัจจุบันเลือกตัวต่อไปด้วยการเรียก handoff tool

Swarm คือ "agent เป็นคนตัดสินว่าจะไปต่อที่ใด" ส่วน GroupChat คือ "manager เป็นคนตัดสินว่าจะไปต่อที่ใด" การตัดสินใจของ Swarm อยู่ใน tool call ของ active agent ส่วนของ GroupChat อยู่ใน `GroupChatManager`

```figure
sw-handoff-routing
```

## ลงมือสร้าง (Build It)

`code/main.py` เขียน Swarm ตั้งแต่ศูนย์: dataclass ของ Agent, กลไก handoff (tool คืนค่าเป็น Agent) และ run loop ที่ตรวจจับการสลับ agent

Demo: triage agent ส่งงานไปยังผู้เชี่ยวชาญด้านคืนเงิน ฝ่ายขาย หรือ support แต่ละผู้เชี่ยวชาญมี tools ของตัวเอง run loop จะพิมพ์ทุก handoff ออกมา

รัน:

```
python3 code/main.py
npx tsx code/main.ts
```

## ใช้งาน (Use It)

`outputs/skill-handoff-designer.md` ออกแบบโครงสร้าง handoff สำหรับงานหนึ่ง ๆ ว่ามี agent ตัวไหนบ้าง แต่ละตัวเรียก handoff ใดได้ และ context ใดถูกส่งต่อ

## นำขึ้นใช้งานจริง (Ship It)

เช็กลิสต์:

- **การบันทึก handoff** ทุก handoff ต้องเขียน trace event ที่มี from-agent, to-agent และ context snapshot
- **กฎการส่งต่อ context** กำหนดว่าจะส่งอะไรไปตอน handoff: ประวัติทั้งหมด (มีค่าใช้จ่ายสูง), N ข้อความล่าสุด หรือ summary
- **Guardrail ตอน handoff** การ handoff ไปยังผู้เชี่ยวชาญที่มีสิทธิ์ใช้ tools ต่างออกไปต้องผ่านการยืนยันตัวตน ไม่เช่นนั้น prompt injection อาจบังคับให้เกิด handoff ที่ไม่ต้องการได้
- **การตรวจจับ loop** การที่ agent สองตัวส่งงานกลับไปกลับมาเป็นความล้มเหลวที่พบบ่อย ตรวจจับได้ด้วยการเช็ก ring ของ K รายการล่าสุดแบบง่าย ๆ
- **Fallback agent** ถ้าเป้าหมายของ handoff ไม่มีอยู่จริง ให้ย้อนกลับไปใช้ค่าเริ่มต้นที่ปลอดภัย

## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` โดย triage ไปยัง refund agent ตรวจสอบว่า active agent ใน turn ที่สองเป็น refund
2. เพิ่มกฎการตรวจจับ loop: ถ้า agent สองตัวเดิม handoff กัน 3 ครั้งติดต่อกัน ให้บังคับออกจาก loop ออกแบบ fallback ไว้ด้วย
3. อ่านเอกสารของ OpenAI Agents SDK เกี่ยวกับ handoff filters แล้วเขียนเวอร์ชัน "summarize-on-handoff": agent ขาออกย่อ context เป็น summary แบบ bullet ก่อนที่ agent ขาเข้าจะรับช่วงต่อ
4. เปรียบเทียบ handoff ของ Swarm กับ selector ของ GroupChatManager รูปแบบไหนทำให้ prompt injection แย่ลง และเพราะเหตุใด
5. อ่าน Swarm cookbook (https://developers.openai.com/cookbook/examples/orchestrating_agents) ระบุการตัดสินใจเชิงออกแบบที่ชัดเจนหนึ่งข้อที่ Swarm ทำ ซึ่ง OpenAI Agents SDK เปลี่ยนไปหรือคงไว้

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริง |
|------|----------------|------------------------|
| Routine | "prompt ของ agent" | System prompt บวกรายการ tool กำหนดบทบาทและ handoff ที่ใช้ได้ |
| Handoff | "ส่งต่อให้ agent อื่น" | tool ที่ active agent เรียกใช้ได้ และคืนค่าเป็น agent ใหม่ runtime จะสลับ active agent |
| Stateless | "ไม่มีหน่วยความจำระหว่างการรัน" | Swarm ไม่บันทึกอะไรไว้เลย หน่วยความจำเป็นหน้าที่ของผู้เรียกใช้ |
| Active agent | "ตัวที่กำลังพูดอยู่ตอนนี้" | agent ที่ถือบทสนทนาอยู่ ณ ขณะนั้น handoff จะเปลี่ยนค่านี้ |
| Context transfer | "สิ่งที่ถูกส่งต่อตอน handoff" | นโยบายว่า agent ขาเข้าจะเห็นประวัติแบบใด: ทั้งหมด, N รายการล่าสุด หรือ summary |
| Handoff loop | "agent เด้งงานไปมา" | ความล้มเหลวที่ agent สองตัวส่งงานกลับไปกลับมาไม่หยุด |
| OpenAI Agents SDK | "Swarm ฉบับใช้งานจริง" | ตัวต่อยอดเดือนมีนาคม 2025 เพิ่ม sessions, guardrails และ tracing บนแนวคิด handoff |
| Handoff filter | "ด่านตรวจตอนส่งต่อ" | ฟีเจอร์ของ SDK สำหรับตรวจและแก้ไข context ที่ขอบเขตของ handoff |

## อ่านเพิ่มเติม (Further Reading)

- [OpenAI cookbook — Orchestrating Agents: Routines and Handoffs](https://developers.openai.com/cookbook/examples/orchestrating_agents) — การอธิบายแนวคิดที่เป็นมาตรฐานอ้างอิง
- [OpenAI Swarm repo](https://github.com/openai/swarm) — การเขียนดั้งเดิม เก็บไว้เป็นเอกสารอ้างอิงเชิงแนวคิด
- [OpenAI Agents SDK docs](https://openai.github.io/openai-agents-python/) — ตัวต่อยอดสำหรับใช้งานจริงที่มี sessions และ tracing
- [Anthropic handoff-in-Claude notes](https://docs.anthropic.com/en/docs/claude-code) — Claude Code subagents ใช้รูปแบบคล้าย handoff ผ่าน `Task` อย่างไร
