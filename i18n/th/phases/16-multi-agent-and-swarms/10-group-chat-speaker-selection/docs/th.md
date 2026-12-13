# Group Chat และการเลือก Speaker (Group Chat and Speaker Selection)

> การ orchestrate แบบ shared-conversation คือการให้ agent จำนวน N ตัวอยู่ในบทสนทนาเดียวกัน โดยมี selector function (LLM, round-robin หรือแบบ custom) เป็นตัวเลือกว่าใครจะพูดต่อไป นี่คือต้นแบบของบทสนทนาแบบ multi-agent ที่เกิดขึ้นเอง (emergent) — agent ไม่รู้ว่าตัวเองมีบทบาทอะไรใน graph แบบ static แต่ตอบสนองต่อ pool ที่ใช้ร่วมกันเท่านั้น AutoGen GroupChat และ AG2 GroupChat เป็น reference implementation: semantics ของ GroupChat ใน AutoGen v0.2 ถูกเก็บไว้ใน AG2 fork ส่วน AutoGen v0.4 เขียนใหม่เป็น actor model แบบ event-driven ในเดือนกุมภาพันธ์ 2026 Microsoft ย้าย AutoGen เข้าสู่ maintenance mode และรวมเข้ากับ Semantic Kernel เป็น Microsoft Agent Framework (RC เดือนกุมภาพันธ์ 2026) primitive ของ GroupChat ยังคงอยู่ทั้งใน AG2 และ Microsoft Agent Framework — เรียนรู้ครั้งเดียว ใช้ได้ทุกที่

**Type:** Learn + Build
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 16 · 04 (Primitive Model)
**Time:** ~60 minutes

## ปัญหา (Problem)

Graph แบบ static (LangGraph) เหมาะเมื่อรู้ workflow ล่วงหน้า แต่บทสนทนาจริงไม่ static: บางครั้ง coder ถาม reviewer บางครั้งถาม researcher บางครั้งถาม writer การ hardcode ทุก handoff ที่เป็นไปได้ทำให้จำนวน edge เพิ่มขึ้นแบบระเบิด สิ่งที่คุณต้องการคือ *agent ที่ตอบสนองต่อ pool ที่ใช้ร่วมกัน* โดยมี function บางตัวตัดสินว่าใครจะพูดต่อไป

และนั่นคือสิ่งที่ AutoGen GroupChat ทำ

## แนวคิด (Concept)

### รูปแบบโครงสร้าง

```
              ┌─── shared pool ────┐
              │   m1  m2  m3  ...  │
              └─────────┬──────────┘
                        │ (everyone reads all)
      ┌───────┬─────────┼─────────┬───────┐
      ▼       ▼         ▼         ▼       ▼
    Agent A  Agent B  Agent C  Agent D  Selector
                                           │
                                           ▼
                                  "next speaker = C"
```

ทุก agent เห็นทุกข้อความ selector function จะถูกเรียกในทุกเทิร์นเพื่อเลือกว่าใครจะพูดต่อไป

### selector สามแบบ

**Round-robin** วนเป็นรอบตายตัว deterministic ขยายตาม N แบบเชิงเส้น แต่ไม่สนใจ context — coder ได้เทิร์นแม้หัวข้อกำลังเป็นเรื่องการตรวจสอบด้านกฎหมาย

**LLM-selected** เรียก LLM ให้อ่าน pool ล่าสุดแล้วคืนผู้พูดคนถัดไปที่เหมาะที่สุด เข้าใจ context แต่ช้า: ทุกเทิร์นเพิ่มการเรียก LLM อีกหนึ่งครั้ง เป็นค่าเริ่มต้นของ AutoGen

**Custom** Python function ที่มี logic ตามต้องการ ที่พบบ่อยคือ LLM-selected ร่วมกับกฎ fallback (เช่น "ให้ verifier ได้เทิร์นต่อจาก coder เสมอ")

### ConversableAgent API

```
agent = ConversableAgent(
    name="coder",
    system_message="You write Python.",
    llm_config={...},
)
chat = GroupChat(agents=[coder, reviewer, tester], messages=[])
manager = GroupChatManager(groupchat=chat, llm_config={...})
```

`GroupChatManager` เก็บ selector ไว้ เมื่อ agent จบเทิร์น manager จะเรียก selector ซึ่งคืน agent ตัวถัดไป วนต่อไปจนกว่าจะถึงเงื่อนไขการยุติ

### การยุติ (Termination)

สามรูปแบบที่พบบ่อย:

- **Max rounds** กำหนดเพดานจำนวนเทิร์นรวมแบบเด็ดขาด
- **token "TERMINATE"** agent ส่งข้อความ sentinel ได้ และ manager จะหยุดเมื่อพบข้อความนี้
- **การตรวจว่าบรรลุเป้าหมายแล้ว** verifier แบบเบารันทุกเทิร์นและหยุดแชตเมื่อเสร็จ

### ที่มา: fork และการรวมกัน

ต้นปี 2025 Microsoft เริ่มเขียน AutoGen (v0.4) ใหม่ครั้งใหญ่บน actor model แบบ event-driven ชุมชน fork semantics ของ GroupChat ใน AutoGen v0.2 ออกมาเป็น AG2 โดยคง API ที่ผู้ใช้ยุคแรกนำมาใช้งานไว้

ในเดือนกุมภาพันธ์ 2026 Microsoft ประกาศว่า AutoGen จะเข้าสู่ maintenance mode และ actor model แบบ event-driven จะถูกรวมเข้ากับ **Microsoft Agent Framework** (RC เดือนกุมภาพันธ์ 2026 ซึ่งตอนนี้รวมกับ Semantic Kernel แล้ว) แนวคิด GroupChat ยังคงอยู่ทั้งสองสาย แต่รายละเอียดการ implement ต่างกัน AG2 เป็น upstream ที่แนะนำสำหรับโค้ดที่เข้ากันได้กับ v0.2

### เมื่อไหร่ที่ GroupChat เหมาะ

- **บทสนทนาที่เกิดขึ้นเอง** คุณไม่ต้องการเดินสายผู้พูดคนถัดไปทุกความเป็นไปได้ไว้ล่วงหน้า
- **งานที่บทบาทปะปนกัน** coder ถาม researcher, researcher ถาม archivist, archivist ถาม coder กลับ flow ไม่ใช่ DAG
- **การแก้ปัญหาแบบสำรวจ** ให้นึกถึง "ประชุม brainstorm" ไม่ใช่ "สายการผลิต"

### เมื่อไหร่ที่ล้มเหลว

- **ต้องการ determinism เข้มงวด** LLM selector อาจไม่สม่ำเสมอ prompt เดียวกัน รันคนละครั้ง ได้ผู้พูดคนถัดไปต่างกัน
- **Sycophancy cascade** agent ยอมตามคนที่พูดด้วยความมั่นใจที่สุด ต้องใส่ counter-prompt อย่างชัดเจน
- **Context บวม** ทุก agent อ่านทุกข้อความ พอผ่านไป 10 เทิร์น context ก็ใหญ่มาก ใช้ projection (บทที่ 15) เพื่อจำกัดมุมมอง
- **Hot speaker** agent ตัวเดียวครองบทสนทนา เพราะ selector ชอบความเชี่ยวชาญของมัน ให้ใส่การถ่วงดุลผู้พูดเป็น feature ของ selector

### Group chat เทียบกับ supervisor

ใช้ primitive เดียวกัน แต่ค่าเริ่มต้นต่างกัน:

- Supervisor: agent หนึ่งตัววางแผน ที่เหลือลงมือทำ selector คือ "ถาม planner ว่าต้องทำอะไร"
- Group chat: ทุก agent เป็นเพื่อนร่วมระดับเดียวกัน selector คือ function ที่ทำงานบน shared pool

ทั้งสองแบบใช้ primitive ทั้งสี่จากบทที่ 04 โดย group chat ใช้ orchestration แบบ LLM-selected และ state แบบ full-pool ที่ใช้ร่วมกันเป็นค่าเริ่มต้น

```figure
swarm-speaker
```

## เขียนเอง (Build It)

`code/main.py` เขียน GroupChat ตั้งแต่ศูนย์ด้วย stdlib มี agent สามตัว (coder, reviewer, manager) แบบ round-robin และแบบ LLM-selected และการยุติเมื่อพบ token `TERMINATE`

เดโมจะพิมพ์ transcript ของบทสนทนาพร้อม decision trace ของ selector ทั้งสองแบบ

รัน:

```
python3 code/main.py
npx tsx code/main.ts
```

## ใช้งาน (Use It)

`outputs/skill-groupchat-selector.md` กำหนดค่า selector ของ GroupChat สำหรับงานที่ระบุ — round-robin เทียบกับ LLM-selected เทียบกับ custom และควรใช้ input ใดของ selector (ข้อความล่าสุด ความเชี่ยวชาญของ agent จำนวนเทิร์น)

## นำไปใช้จริง (Ship It)

เช็กลิสต์:

- **เพดาน max rounds** ต้องมีเสมอ 10-20 สำหรับงานทั่วไป
- **metric ความสมดุลของ speaker** ติดตามจำนวนเทิร์นต่อ agent และแจ้งเตือนเมื่อความไม่สมดุลเกิน threshold
- **Termination token** `TERMINATE` หรือ verifier agent โดยเฉพาะ
- **Projection หรือ scoped memory** หลังประมาณ 10 ข้อความ ให้พิจารณาให้แต่ละ agent เห็นเฉพาะมุมมองที่จำกัดขอบเขต เพื่อป้องกัน context บวม
- **การ log ของ selector** สำหรับแบบ LLM-selected ให้ log ทั้ง input ของ selector และตัวเลือกที่ได้ ไม่เช่นนั้นจะ debug ไม่ได้เลย

## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` เปรียบเทียบบทสนทนาแบบ round-robin กับแบบ LLM-selected agent ตัวไหนครองบทสนทนาในแต่ละแบบ?
2. เพิ่มกฎ "max-speaks-per-agent" ใน selector มีผลอย่างไรต่อ transcript?
3. เขียนการยุติแบบบรรลุเป้าหมาย: หยุดเมื่อ reviewer ตอบ "approved" เงื่อนไขนี้ทำงานก่อนถึงเพดานจำนวนรอบบ่อยแค่ไหน?
4. อ่านเอกสาร AutoGen stable เรื่อง GroupChat (https://microsoft.github.io/autogen/stable/user-guide/core-user-guide/design-patterns/group-chat.html) แล้วระบุ selector เริ่มต้นที่ `GroupChatManager` ใช้
5. อ่าน repo ของ AG2 (https://github.com/ag2ai/ag2) แล้วเปรียบเทียบ GroupChat ของ v0.2 กับเวอร์ชัน event-driven ของ v0.4 v0.4 เพิ่มคุณสมบัติที่เป็นรูปธรรมอะไร (throughput, fault-tolerance, composability)?

## ศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริง |
|------|----------------|------------------------|
| GroupChat | "agent อยู่ในห้องแชตเดียวกัน" | shared message pool + selector function เป็น primitive ของ AutoGen / AG2 |
| Speaker selection | "ใครพูดต่อไป" | function ที่เลือก agent ตัวถัดไป แบบ round-robin, LLM-selected หรือ custom |
| GroupChatManager | "พิธีกรการประชุม" | component ของ AutoGen ที่เป็นเจ้าของ selector และวนลูปตามเทิร์น |
| ConversableAgent | "agent พื้นฐาน" | base class ของ AutoGen คือ agent ที่ส่งและรับข้อความได้ |
| Termination token | "คำว่า 'หยุด'" | สตริง sentinel (ปกติคือ `TERMINATE`) ที่ทำให้แชตจบ |
| Hot speaker | "agent ตัวเดียวครองบทสนทนา" | failure mode ที่ selector เลือก agent ตัวเดิมซ้ำ ๆ |
| Context bloat | "pool โตไม่จำกัด" | แต่ละ agent อ่านทุกข้อความก่อนหน้า context จึงโตตามจำนวนเทิร์น |
| Projection | "มุมมองที่จำกัดขอบเขต" | มุมมองเฉพาะบทบาทที่ดึงจาก shared pool เพื่อป้องกัน context บวม |

## อ่านเพิ่มเติม (Further Reading)

- [AutoGen group chat docs](https://microsoft.github.io/autogen/stable/user-guide/core-user-guide/design-patterns/group-chat.html) — reference implementation
- [AG2 repo](https://github.com/ag2ai/ag2) — ภาคต่อของ AutoGen v0.2 โดยชุมชน
- [Microsoft Agent Framework docs](https://learn.microsoft.com/en-us/agent-framework/) — ตัวต่อยอดที่รวมกันแล้ว RC เดือนกุมภาพันธ์ 2026
- [AutoGen v0.4 release notes](https://microsoft.github.io/autogen/stable/) — รายละเอียดการเขียนใหม่เป็น actor model แบบ event-driven
