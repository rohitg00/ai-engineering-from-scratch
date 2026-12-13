# Actor Model สำหรับ Agent — Async Message และ Typed Runtime (The Actor Model for Agents — Async Messages and Typed Runtimes)

> Agent ในรูปแบบ actor: การแลกเปลี่ยน message แบบ async, handler ที่ขับเคลื่อนด้วย event, การแยกความล้มเหลว (fault isolation) และ concurrency ตามธรรมชาติ AutoGen v0.4 (Microsoft Research, ม.ค. 2025) ออกแบบการ orchestrate agent ใหม่โดยใช้โมเดลนี้ ปัจจุบันเฟรมเวิร์กนี้อยู่ในโหมด maintenance โดยมี Microsoft Agent Framework (public preview ต.ค. 2025) เป็นตัวสืบทอดสำหรับ production

**Type:** Learn + Build
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 14 · 01 (Agent Loop), Phase 14 · 12 (Workflow Patterns)
**Time:** ~75 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- อธิบาย actor model: agent เป็น actor, message เป็น IPC เพียงรูปแบบเดียว, การแยกความล้มเหลวในแต่ละ actor
- ระบุ API สามเลเยอร์ของ AutoGen v0.4 ได้แก่ Core, AgentChat, Extensions และหน้าที่ของแต่ละเลเยอร์
- อธิบายว่าทำไมการแยกการส่ง message ออกจากการจัดการ message จึงให้ fault isolation และ concurrency ตามธรรมชาติ
- เขียน actor runtime ด้วย stdlib ใน Python และย้าย flow การ review โค้ดของสอง agent มาใช้บน runtime นั้น

## ปัญหา (The Problem)

เฟรมเวิร์กสำหรับ agent ส่วนใหญ่เป็นแบบ synchronous: agent ตัวหนึ่งผลิต อีกตัวหนึ่งรับไปใช้ ภายใน call stack เดียวกัน เมื่อเกิดความล้มเหลว stack ก็พังไปด้วย concurrency เป็นสิ่งที่ถูกเสริมเข้ามาทีหลัง และการกระจายระบบ (distribution) ต้องเขียนใหม่

คำตอบของ AutoGen v0.4 คือ actor model แต่ละ agent เป็น actor ที่มี inbox ส่วนตัว message เป็นช่องทางเดียวในการโต้ตอบ runtime แยกการส่งออกจากการจัดการ ความล้มเหลวถูกจำกัดอยู่ใน actor เดียว concurrency เป็นคุณสมบัติพื้นฐาน และการกระจายระบบก็เพียงแค่เปลี่ยน transport

## แนวคิด (The Concept)

### Actor

Actor ประกอบด้วย:

- state ส่วนตัว (ไม่มีใครภายนอกแตะต้องได้โดยตรง)
- inbox (คิวของ message)
- handler: `receive(message) -> effects` โดย effect อาจเป็น "ตอบกลับ" "ส่งไปยัง actor อื่น" "spawn actor ใหม่" "อัปเดต state" หรือ "หยุดตัวเอง"

Actor สองตัวใช้หน่วยความจำร่วมกันไม่ได้ ทำได้เพียงส่ง message หากัน

### API สามเลเยอร์

AutoGen v0.4 แบ่งพื้นผิว API ออกเป็นสามส่วน:

1. **Core** เฟรมเวิร์ก actor ระดับล่าง `AgentRuntime`, `Agent`, `Message`, `Topic` แลกเปลี่ยน message แบบ async และขับเคลื่อนด้วย event
2. **AgentChat** API ระดับสูงที่ขับเคลื่อนด้วย task (มาแทน ConversableAgent ของ v0.2) `AssistantAgent`, `UserProxyAgent`, `RoundRobinGroupChat`, `SelectorGroupChat`
3. **Extensions** การเชื่อมต่อกับบริการต่าง ๆ เช่น OpenAI, Anthropic, Azure, tool และ memory

### ทำไมการแยกส่วนจึงสำคัญ

ในโมเดลของ v0.2 การเรียก `agent_a.chat(agent_b)` แบบ synchronous จะบล็อก agent_a จนกว่า agent_b จะ return แต่ใน v0.4 `send(agent_b, msg)` จะใส่ message ลงใน inbox ของ agent_b แล้ว return ทันที runtime จะส่งมอบภายหลัง ผลที่ตามมามีสามอย่าง:

- **Fault isolation** Agent B พังไม่ทำให้ Agent A พังตาม — runtime จับความล้มเหลวใน handler ของ B แล้วตัดสินใจว่าจะทำอย่างไร (log, retry, dead-letter)
- **Concurrency ตามธรรมชาติ** มี message อยู่ระหว่างทางพร้อมกันได้จำนวนมาก และ actor ประมวลผล inbox ของตัวเองแบบ concurrent
- **พร้อมสำหรับการกระจายระบบ** inbox + transport เป็น abstraction เดียวกัน ไม่ว่า actor จะอยู่ใน process เดียวกันหรืออยู่บนอีกโฮสต์หนึ่ง

### Topology

- **RoundRobinGroupChat** agent ผลัดกันทำงานตามลำดับหมุนเวียนที่กำหนดไว้ตายตัว
- **SelectorGroupChat** selector agent เลือกว่าใครจะไปต่อโดยดูจาก context ของบทสนทนา
- **Magentic-One** ทีมมัลติเอเจนต์อ้างอิงสำหรับการท่องเว็บ การรันโค้ด และการจัดการไฟล์ สร้างบน AgentChat

### Observability

รองรับ OpenTelemetry ในตัว ทุก message จะสร้าง span และการเรียก tool จะมี attribute `gen_ai.*` ตาม OTel GenAI semantic conventions ปี 2026 (บทที่ 23)

### สถานะ: โหมด maintenance

ต้นปี 2026: AutoGen v0.7.x เสถียรสำหรับงานวิจัยและการสร้างต้นแบบ Microsoft ได้ย้ายการพัฒนาหลักไปที่ Microsoft Agent Framework ซึ่งเป็นตัวสืบทอดสำหรับ production (public preview 1 ต.ค. 2025 และตั้งเป้าออก 1.0 GA ภายในสิ้นไตรมาส 1 ปี 2026) Pattern ของ AutoGen ย้ายไปใช้ต่อได้อย่างราบรื่น เพราะ actor model คือแนวคิดที่ยืนยาว

```figure
actor-mailbox
```

## เขียนเอง (Build It)

`code/main.py` เขียน actor runtime ด้วย stdlib:

- `Message` — payload แบบ typed ที่มี `sender`, `recipient`, `topic`, `body`
- `Actor` — abstract class ที่มี `receive(message, runtime)`
- `Runtime` — event loop ที่มีคิวร่วม การส่งมอบ message และการแยกความล้มเหลว
- เดโมที่มีสอง actor: `ReviewerAgent` review โค้ด `ChecklistAgent` รัน checklist และทั้งสองแลกเปลี่ยน message กันจนได้ข้อสรุปร่วม

รัน:

```
python3 code/main.py
npx tsx code/main.ts
```

trace จะแสดงการส่งมอบ message, ความล้มเหลวที่จำลองขึ้นใน actor ตัวหนึ่งโดยไม่ทำให้อีกตัวพัง และการลู่เข้าสู่ verdict ร่วมกัน

## ใช้งาน (Use It)

- **AutoGen v0.4/v0.7** (maintenance) — เสถียรสำหรับงานวิจัย การสร้างต้นแบบ และ pattern แบบมัลติเอเจนต์
- **Microsoft Agent Framework** — ตัวสืบทอดสำหรับ production (public preview ต.ค. 2025) ใช้แนวคิด actor model เดียวกันใน API ที่ปรับปรุงใหม่
- **Swarm topology ของ LangGraph** (บทที่ 13) — pattern คล้ายกัน โดยใช้การ handoff ผ่าน tool ที่ใช้ร่วมกัน
- **Actor runtime แบบกำหนดเอง** — เมื่อคุณต้องการ transport เฉพาะ (NATS, RabbitMQ, gRPC)

## นำไปใช้จริง (Ship It)

`outputs/skill-actor-runtime.md` สร้าง actor runtime ขั้นต่ำพร้อมเทมเพลตทีม (RoundRobin หรือ Selector) สำหรับงานมัลติเอเจนต์ที่กำหนด

## แบบฝึกหัด (Exercises)

1. เพิ่ม dead-letter queue: เมื่อ handler raise exception ให้เก็บ message ที่ล้มเหลวไว้เพื่อให้คนตรวจสอบ DLQ ถูกใช้บ่อยแค่ไหนในโปรเจกต์จำลองของคุณ
2. เขียน `SelectorGroupChat`: selector actor เลือกว่าใครจะประมวลผล message ถัดไปโดยดูจาก state ของบทสนทนา
3. เพิ่ม distributed transport: เปลี่ยนคิวใน process เป็น JSON-over-HTTP server เพื่อให้ actor รันแยก process กันได้
4. ต่อ OTel span หนึ่งอันต่อหนึ่ง message (หรือตัวแทนแบบ no-op) แล้วส่ง `gen_ai.agent.name`, `gen_ai.operation.name` ตามบทที่ 23
5. อ่านบทความสถาปัตยกรรมของ AutoGen v0.4 แล้วย้ายโปรเจกต์จำลองของคุณไปใช้ API `autogen_core` จริง มีอะไรที่คุณข้ามไปซึ่งสำคัญใน production

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริง ๆ |
|------|----------------|------------------------|
| Actor | "Agent" | state ส่วนตัว + inbox + handler โดยไม่ใช้หน่วยความจำร่วมกัน |
| Message | "Event" | payload แบบ typed ซึ่งเป็นวิธีเดียวที่ actor ใช้โต้ตอบกัน |
| Inbox | "Mailbox" | คิวของ message ที่รอประมวลผลของแต่ละ actor |
| Runtime | "Agent host" | event loop ที่ส่ง message ไปยังปลายทางและแยกความล้มเหลว |
| Topic | "Channel" | เส้นทาง publish-subscribe ที่มีชื่อระหว่าง actor |
| Fault isolation | "Let it crash" | actor ตัวหนึ่งล้มเหลวโดยไม่ทำให้ตัวอื่นพัง |
| RoundRobinGroupChat | "ทีมหมุนเวียนตายตัว" | agent ผลัดกันทำงานตามลำดับ |
| SelectorGroupChat | "ทีมที่เลือกตาม context" | selector เลือกว่าใครจะไปต่อ |
| Magentic-One | "ทีมอ้างอิง" | ทีมมัลติเอเจนต์สำหรับเว็บ + โค้ด + ไฟล์ |

## อ่านเพิ่มเติม (Further Reading)

- [AutoGen v0.4, Microsoft Research](https://www.microsoft.com/en-us/research/articles/autogen-v0-4-reimagining-the-foundation-of-agentic-ai-for-scale-extensibility-and-robustness/) — บทความเรื่องการออกแบบใหม่
- [LangGraph overview](https://docs.langchain.com/oss/python/langgraph/overview) — ทางเลือกที่มีโครงสร้างแบบกราฟ
- [OpenTelemetry GenAI semantic conventions](https://opentelemetry.io/docs/specs/semconv/gen-ai/) — span ที่ AutoGen ส่งออกโดยค่าเริ่มต้น
