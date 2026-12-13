# รันไทม์ Agent สำหรับ Production — การสร้างอินสแตนซ์อย่างรวดเร็วและ Workflow ที่มี Type (Production Agent Runtimes — Fast Instantiation and Typed Workflows)

> รันไทม์ Agent สำหรับ production ปรับแต่งสิ่งที่ prototyping framework มักมองข้าม ได้แก่ ต้นทุนการสร้างอินสแตนซ์ พื้นผิว workflow ที่มี type และ backend ที่พร้อมให้บริการ การจับคู่ในปี 2026 คือ Agno (Python) ที่มุ่งสร้างอินสแตนซ์ของ agent ในระดับไมโครวินาที และ backend แบบ stateless ที่ใช้ FastAPI ส่วน Mastra มาพร้อม agents, tools, workflows, unified model routing และ composite storage บน substrate ของ Vercel AI SDK

**Type:** Learn
**Languages:** Python, TypeScript
**Prerequisites:** Phase 14 · 01 (Agent Loop), Phase 14 · 13 (LangGraph)
**Time:** ~45 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- ระบุเป้าหมายด้านประสิทธิภาพของ Agno และช่วงเวลาที่เป้าหมายเหล่านี้สำคัญ
- ระบุ primitive ทั้งสามของ Mastra ได้แก่ Agents, Tools, Workflows และ server adapter ที่รองรับ
- อธิบายว่าทำไม backend แบบ stateless ที่ผูกกับ session และใช้ FastAPI จึงเป็นเส้นทาง production ของ Agno ที่แนะนำ
- เลือกระหว่าง Agno กับ Mastra สำหรับ stack ที่กำหนด (เน้น Python หรือเน้น TypeScript)

## ปัญหา (The Problem)

LangGraph, AutoGen และ CrewAI เป็น framework ที่มีโครงสร้างหนัก ทีมที่ต้องการ "แค่ agent loop ที่เร็วและรันในรันไทม์ของตัวเอง" มักหันไปใช้ Agno (Python) หรือ Mastra (TypeScript) ทั้งสองยอมแลกบาง primitive ที่ framework เป็นเจ้าของเพื่อความเร็วดิบและการเข้ากับ stack รอบข้างที่แน่นขึ้น

## แนวคิดหลัก (The Concept)

### Agno

- รันไทม์ Python เดิมชื่อ Phi-data
- "ไม่มี graph, chain หรือรูปแบบที่ซับซ้อน มีแค่ Python ล้วนๆ"
- เป้าหมายด้านประสิทธิภาพจากเอกสารของ Agno: การสร้างอินสแตนซ์ agent ราว 2μs หน่วยความจำราว 3.75 KiB ต่อ agent และรองรับ model provider ราว 23 ราย
- เส้นทาง production: backend แบบ stateless ที่ผูกกับ session และใช้ FastAPI ทุก request จะเริ่ม agent ใหม่ ส่วน state ของ session เก็บอยู่ใน DB
- รองรับ multimodal โดยกำเนิด (text, image, audio, video, file) และ agentic RAG

เป้าหมายด้านความเร็วมีความสำคัญเมื่อคุณมี agent อายุสั้นหลักพันตัวต่อวินาที (เช่น chat fan-in หรือ evaluation pipeline) และสำคัญน้อยลงเมื่อ agent หนึ่งตัวทำงานนาน 10 นาที

### Mastra

- TypeScript สร้างบน Vercel AI SDK
- primitive สามตัว: **Agents**, **Tools** (มี type ด้วย Zod), **Workflows**
- Unified Model Router รองรับมากกว่า 3,300 โมเดลจาก 94 provider (มีนาคม 2026)
- Composite storage: memory, workflows และ observability แยกไปยัง backend ต่างกัน โดยแนะนำ ClickHouse สำหรับ observability ระดับ scale ใหญ่
- ใช้ Apache 2.0 ยกเว้น `ee/` ไดเรกทอรีที่อยู่ภายใต้ enterprise license แบบ source-available
- มี server adapter สำหรับ Express, Hono, Fastify, Koa และมีการผสานรวมระดับแรกกับ Next.js และ Astro
- มาพร้อม Mastra Studio (localhost:4111) สำหรับ debug
- มี GitHub stars มากกว่า 22k และ npm downloads รายสัปดาห์มากกว่า 300k ณ เวอร์ชัน 1.0 (มกราคม 2026)

### การวางตำแหน่ง

ทั้งสองไม่ได้พยายามเป็น LangGraph พวกเขาแข่งขันกันที่:

- **ความเหมาะกับภาษา** Agno สำหรับทีมที่เน้น Python ส่วน Mastra สำหรับทีมที่เน้น TypeScript
- **ความสะดวกของรันไทม์** Agno = overhead แทบเป็นศูนย์ ส่วน Mastra = ผสานรวมกับ ecosystem ของ Vercel
- **Observability** ทั้งสองเชื่อมกับ Langfuse, Phoenix และ Opik ได้ (บทเรียนที่ 24) แต่ Mastra Studio เป็นเครื่องมือของตัวเอง

### เมื่อไรควรเลือกแต่ละตัว

- **Agno** — backend ของ Python, มี agent อายุสั้นจำนวนมาก, มีความต้องการด้านประสิทธิภาพสูง, ทีมที่ใช้ FastAPI
- **Mastra** — backend ของ TypeScript, deploy บน Next.js / Vercel, ต้องการ routing โมเดลจากหลาย provider แบบรวมศูนย์, tools ที่มี type ด้วย Zod
- **LangGraph** (บทเรียนที่ 13) — เมื่อ state แบบ durable และการให้เหตุผลบน graph ที่ชัดเจนสำคัญกว่าความเร็วดิบ
- **OpenAI / Claude Agent SDK** — เมื่อคุณต้องการรูปแบบสินค้าสำเร็จรูปของ provider (บทเรียนที่ 16–17)

### จุดที่รูปแบบนี้มักผิดพลาด

- **เลือกเพราะประสิทธิภาพเพียงอย่างเดียว** เลือก Agno เพียงเพราะ "2μs" ฟังดูดี ทั้งที่ workload คือการเรียก agent ช้าหนึ่งครั้งต่อ request โอเวอร์เฮดไม่ใช่คอขวด
- **ติดกับ ecosystem** การผสานรวมที่เป็นสไตล์ Vercel ของ Mastra เป็นข้อดีเมื่ออยู่บน Vercel และเป็นข้อเสียเมื่ออยู่ที่อื่น
- **สับสนเรื่อง enterprise license** ไดเรกทอรี `ee/` ของ Mastra เป็น source-available ไม่ใช่ Apache 2.0 ให้อ่านไลเซนส์ก่อนถ้าคุณวางแผนจะ fork

```figure
wb-runtime-spawn
```

## ลงมือสร้าง (Build It)

บทเรียนนี้เป็นการเปรียบเทียบเป็นหลัก ไม่มี code artifact ชิ้นเดียวที่จะให้ความเป็นธรรมกับทั้งสอง framework ได้ ดู `code/main.py` สำหรับตัวอย่างเทียบข้างกันแบบง่าย: flow ขั้นต่ำที่ "รัน agent, stream output และบันทึก session" ถูกเขียนสองครั้ง (ครั้งหนึ่งตามรูปแบบของ Agno อีกครั้งตามรูปแบบของ Mastra)

รันดู:

```
python3 code/main.py
```

ได้ trace สองชุดที่โครงสร้างต่างกันแต่ทำงานได้เทียบเท่ากัน

## การนำไปใช้ (Use It)

- **Agno** — backend ของ Python ที่ต้องการความเร็วและรูปแบบของ FastAPI
- **Mastra** — backend ของ TypeScript ที่มีหลาย provider และ workflow primitives
- ทั้งสองมี hook ด้าน observability ระดับแรก และทั้งสองเชื่อมกับ Langfuse ได้

## การนำขึ้นระบบจริง (Ship It)

`outputs/skill-runtime-picker.md` ช่วยเลือกระหว่าง Agno, Mastra, LangGraph หรือ provider SDK ตาม stack, งบประมาณ latency และรูปแบบการดำเนินงาน

## แบบฝึกหัด (Exercises)

1. อ่านเอกสารของ Agno แล้วพอร์ต ReAct loop แบบ stdlib (บทเรียนที่ 01) ไปยัง Agno อะไรหายไปบ้าง อะไรยังคงอยู่?
2. อ่านเอกสารของ Mastra แล้วพอร์ต loop เดียวกันไปยัง Mastra การ type ของ tool เปลี่ยนไปอย่างไร (Zod กับไม่มีอะไรเลย)?
3. ทดสอบประสิทธิภาพ: วัด latency ของการสร้างอินสแตนซ์ agent บน stack ของคุณ 2μs ของ Agno สำคัญกับ workload ของคุณหรือไม่?
4. ออกแบบการย้ายระบบ: ถ้าคุณใช้ CrewAI ด้วย Python อยู่ อะไรจะพังบ้างถ้าย้ายไป Agno?
5. อ่านเงื่อนไขไลเซนส์ของ `ee/` ของ Mastra ข้อจำกัดใดบ้างที่กระทบการ fork แบบ open-source?

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูดถึง | ความหมายจริง |
|------|----------------|------------------------|
| Agno | "Python agent ที่เร็ว" | รันไทม์ agent แบบ stateless ที่ผูกกับ session |
| Mastra | "TypeScript agent บน Vercel AI SDK" | Agents + Tools + Workflows + Model Router |
| Unified Model Router | "เข้าถึงหลาย provider" | client เดียวสำหรับมากกว่า 3,300 โมเดลจาก 94 provider |
| Composite storage | "หลาย backend" | Memory/workflows/observability แต่ละส่วนไปยัง store คนละตัว |
| Mastra Studio | "debugger แบบ local" | UI ที่ localhost:4111 สำหรับตรวจสอบ agent |
| Source-available | "ไม่ใช่ OSS" | ไลเซนส์อนุญาตให้อ่านซอร์สโค้ดได้ แต่จำกัดการใช้เชิงพาณิชย์ |

## อ่านเพิ่มเติม (Further Reading)

- [Agno Agent Framework docs](https://www.agno.com/agent-framework) — เป้าหมายด้านประสิทธิภาพ, การผสานรวม FastAPI
- [Mastra docs](https://mastra.ai/docs) — primitives, server adapters, Model Router
- [LangGraph overview](https://docs.langchain.com/oss/python/langgraph/overview) — ทางเลือกแบบ stateful graph
- [Comet Opik](https://www.comet.com/site/products/opik/) — การเปรียบเทียบด้าน observability ที่ Mastra integrations อ้างถึง
