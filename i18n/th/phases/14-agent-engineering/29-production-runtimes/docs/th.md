# รันไทม์ระดับ Production: Queue, Event, Cron (Production Runtimes: Queue, Event, Cron)

> เอเจนต์ระดับ production ทำงานบนรันไทม์หกรูปแบบ ได้แก่ request-response, streaming, durable execution, queue-based background, event-driven และ scheduled เลือกรูปแบบรันไทม์ก่อนเลือกเฟรมเวิร์ก และ observability มีความสำคัญในทุกรูปแบบ

**Type:** Learn
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 14 · 13 (LangGraph), Phase 14 · 22 (Voice)
**Time:** ~60 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- ระบุรูปแบบรันไทม์ระดับ production ทั้งหกรูปแบบ และจับคู่แต่ละรูปแบบกับเฟรมเวิร์กหรือผลิตภัณฑ์ที่เหมาะสม
- อธิบายว่าทำไม durable execution (LangGraph) จึงสำคัญสำหรับงานที่ใช้เวลานาน
- อธิบาย event-driven runtime และระบุว่า Claude Managed Agents เหมาะกับสถานการณ์ใด
- อธิบายข้อยืนยันที่ว่า observability เป็นสิ่งที่ขาดไม่ได้สำหรับเอเจนต์ที่ทำหลายขั้นตอน

## ปัญหา (The Problem)

เอเจนต์ระดับ production ล้มเหลวในรูปแบบที่ Jupyter notebook ไม่แสดงให้เห็น เช่น network timeout ที่ขั้นที่ 37, ผู้ใช้วางสายกลางคันระหว่างการโทรด้วยเสียง, cron job ดับเมื่อเครื่องรีบูต หรือ background worker หน่วยความจำหมด รูปแบบรันไทม์เป็นตัวกำหนดว่าความล้มเหลวแบบไหนที่รอดได้

## แนวคิด (The Concept)

### Request-response

- HTTP แบบ synchronous ผู้ใช้ต้องรอจนงานเสร็จ
- ใช้ได้เฉพาะงานสั้น (น้อยกว่า 30 วินาที)
- เฟรมเวิร์กที่ใช้: Agno (Python + FastAPI), Mastra (TypeScript + Express/Hono/Fastify/Koa)
- Observability: HTTP access log มาตรฐาน + OTel spans

### Streaming

- ใช้ SSE หรือ WebSocket เพื่อส่ง output ทีละส่วน
- LiveKit ขยายแนวคิดนี้ไปยัง WebRTC สำหรับเสียงและวิดีโอ (บทที่ 22)
- เฟรมเวิร์กที่ใช้: เฟรมเวิร์กใดก็ได้ที่รองรับ streaming + frontend ที่จัดการ SSE/WS ได้
- Observability: เวลาของแต่ละ chunk, first-token latency, tail latency

### Durable execution

- บันทึก state เป็น checkpoint หลังทุกขั้นตอน และกลับมาทำงานต่ออัตโนมัติเมื่อล้มเหลว
- โมเดล actor ของ AutoGen v0.4 แยกความล้มเหลวให้จำกัดอยู่ที่เอเจนต์เดียว (บทที่ 14)
- จุดเด่นหลักของ LangGraph (บทที่ 13)
- จำเป็นเมื่อไม่รู้จำนวนขั้นตอนล่วงหน้า และต้นทุนการกู้คืนสูง

### Queue-based / background

- งานเข้าคิว worker หยิบงานไปทำ และส่งผลลัพธ์กลับผ่าน webhook หรือ pub/sub
- จำเป็นสำหรับเอเจนต์ที่ใช้เวลานาน (หลายสิบถึงหลายร้อยขั้นตอนต่องาน ตามประกาศ computer use ของ Anthropic)
- เครื่องมือที่ใช้: Celery (Python), BullMQ (Node), SQS + Lambda (AWS), หรือระบบที่สร้างเอง
- Observability: ความลึกของคิว, การกระจายของ latency ต่องาน, ขนาด DLQ

### Event-driven

- เอเจนต์ subscribe trigger เช่น อีเมลใหม่, PR ที่ถูกเปิด, หรือ cron ที่ทำงาน
- Claude Managed Agents รองรับรูปแบบนี้ได้ทันทีโดยไม่ต้องตั้งค่าเพิ่ม (บทที่ 17)
- CrewAI Flows (บทที่ 15) จัดโครงสร้าง workflow แบบ event-driven ที่ให้ผลลัพธ์แน่นอน
- Observability: แหล่งที่มาของ trigger, latency จาก event ถึงการเริ่มทำงาน, latency ของเอเจนต์

### Scheduled

- เอเจนต์แบบ cron ที่ทำงานเป็นระยะ
- ใช้ร่วมกับ durable execution เพื่อให้การรันรายคืนที่ล้มเหลวกลับมาทำต่อในรอบถัดไป
- เครื่องมือที่ใช้: Kubernetes CronJob + เฟรมเวิร์กแบบ durable; บริการโฮสต์ เช่น Render cron, Vercel cron

### รูปแบบการ deploy ปี 2026

- **CrewAI Flows** สำหรับ event-driven ระดับ production
- **Agno** FastAPI แบบ stateless สำหรับ Python microservices
- **Mastra** server adapter (Express, Hono, Fastify, Koa) สำหรับฝังในระบบอื่น
- **Pipecat Cloud / LiveKit Cloud** สำหรับ voice แบบจัดการให้ (บทที่ 22)
- **Claude Managed Agents** สำหรับงาน async ที่รันนานบนระบบโฮสต์

### Observability เป็นสิ่งที่ขาดไม่ได้

ถ้าไม่มี OpenTelemetry GenAI spans (บทที่ 23) และ backend อย่าง Langfuse/Phoenix/Opik (บทที่ 24) คุณจะดีบักเอเจนต์หลายขั้นตอนที่ล้มเหลวที่ขั้นที่ 40 ไม่ได้ สิ่งนี้ไม่ใช่ทางเลือกสำหรับ production เป็นตัวแยกระหว่าง "เราดีบักได้เร็ว" กับ "เราต้องรันใหม่ตั้งแต่ต้นพร้อม logging ที่มากขึ้น"

### จุดที่รันไทม์ระดับ production ล้มเหลว

- **เลือกรูปแบบผิด** ใช้ request-response กับงาน 5 นาที ผู้ใช้วางสาย worker ค้างคิว และการ retry ซ้อนทับกัน
- **ไม่มี DLQ** queue worker ที่ไม่มี dead-letter งานที่ล้มเหลวจะหายไป
- **งาน background ที่มองไม่เห็น** เอเจนต์ที่ทำงาน background โดยไม่ export trace ความล้มเหลวจะไม่ถูกพบจนกว่าผู้ใช้จะรายงาน
- **ข้าม durable state** งานใดที่รันนานกว่า 30 วินาทีและเริ่มใหม่ไม่ได้ ต้องใช้ durable execution

```figure
wb-runtime-shapes
```

## สร้างเลย (Build It)

`code/main.py` คือเดโมแบบ stdlib ที่แสดงหลายรูปแบบรันไทม์:

- Request-response endpoint (ฟังก์ชันธรรมดา)
- Streaming handler (generator)
- Queue-based worker พร้อม DLQ
- Event trigger registry
- Scheduler แบบ cron

รันด้วยคำสั่ง:

```bash
python3 code/main.py
npx tsx code/main.ts
```

Output: trace ห้ารายการที่แสดงพฤติกรรมของแต่ละรูปแบบกับงานเดียวกัน ใช้ logic ของเอเจนต์ชุดเดียวกัน แต่ต่างกันที่ outer shell durable execution (รูปแบบที่หก) ตั้งใจไว้ให้ครอบคลุมในบทที่ 13 ด้วย checkpointing ของ LangGraph

## วิธีใช้ (Use It)

- **Request-response** สำหรับ UX แบบแชท
- **Streaming** สำหรับการตอบกลับทีละส่วน
- **Durable** สำหรับงานที่ใช้เวลานาน
- **Queue** สำหรับ batch / async / งานที่รันนาน
- **Event** สำหรับให้เอเจนต์ตอบสนองต่อเหตุการณ์
- **Cron** สำหรับงานดูแลระบบ (รวม memory, การประเมินผล, รายงานต้นทุน)

## ส่งมอบ (Ship It)

`outputs/skill-runtime-shape.md` เลือกรูปแบบรันไทม์สำหรับงานหนึ่ง และเชื่อมข้อกำหนดด้าน observability เข้าด้วยกัน

## แบบฝึกหัด (Exercises)

1. พอร์ต ReAct loop จากบทที่ 01 ไปยังทั้งหกรูปแบบในสแต็กของคุณ รูปแบบไหนเหมาะกับ product surface ใด
2. เพิ่ม DLQ ให้กับเดโม queue-based จำลองงานที่ล้มเหลว 10% และแสดงขนาด DLQ
3. เขียนเอเจนต์ประเมินผลที่ถูกเรียกด้วย cron ให้ทำงานทุกคืนกับ trace 20 อันดับแรกของวันนั้น
4. ใช้ streaming พร้อม backpressure: ถ้าไคลเอนต์ช้า ให้หยุดเอเจนต์ชั่วคราว สิ่งนี้มีผลต่อ turn budget อย่างไร
5. อ่านเอกสาร Claude Managed Agents คุณจะย้ายเอเจนต์ระยะยาวที่รันเองมาเป็นระบบจัดการเมื่อใด

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริงๆ |
|------|----------------|------------------------|
| Request-response | "Synchronous" | ผู้ใช้ต้องรอ ใช้ได้เฉพาะงานสั้น |
| Streaming | "SSE / WS" | ส่ง output ทีละส่วน UX ดีขึ้น และเห็น latency ของแต่ละ chunk ได้ |
| Durable execution | "กู้คืนเมื่อล้มเหลว" | เก็บ state เป็น checkpoint เริ่มใหม่ที่ขั้นสุดท้าย |
| Queue-based | "งานเบื้องหลัง" | Producer / worker pool / DLQ |
| Event-driven | "ทำงานตาม trigger" | เอเจนต์ตอบสนองต่อ event ภายนอก |
| DLQ | "Dead-letter queue" | พื้นที่พักงานที่ล้มเหลว |
| Claude Managed Agents | "harness ที่โฮสต์ให้" | งาน async ที่รันนานซึ่ง Anthropic โฮสต์ให้ พร้อม caching และ compaction |

## อ่านเพิ่มเติม (Further Reading)

- [LangGraph overview](https://docs.langchain.com/oss/python/langgraph/overview) — รายละเอียดของ durable execution
- [Claude Managed Agents overview](https://platform.claude.com/docs/en/managed-agents/overview) — งาน async ที่รันนานบนระบบโฮสต์
- [Anthropic, Introducing computer use](https://www.anthropic.com/news/3-5-models-and-computer-use) — "หลายสิบถึงหลายร้อยขั้นตอนต่องาน"
- [AutoGen v0.4 (Microsoft Research)](https://www.microsoft.com/en-us/research/articles/autogen-v0-4-reimagining-the-foundation-of-agentic-ai-for-scale-extensibility-and-robustness/) — การแยกความผิดพลาดด้วยโมเดล actor
