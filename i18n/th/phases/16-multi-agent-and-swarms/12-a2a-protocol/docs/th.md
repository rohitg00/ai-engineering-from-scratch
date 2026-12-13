# A2A — โปรโตคอล Agent-to-Agent (A2A — The Agent-to-Agent Protocol)

> Google ประกาศ A2A ในเดือนเมษายน 2025 และ ณ เดือนเมษายน 2026 สเปกอยู่ที่ https://a2a-protocol.org/latest/specification/ โดยมีองค์กรกว่า 150 แห่งสนับสนุน A2A เป็นส่วนเสริมในแนวนอนของ MCP (บทที่ 13): MCP เป็นแนวตั้ง (agent ↔ tool) ส่วน A2A เป็นแบบ peer-to-peer (agent ↔ agent) A2A กำหนด Agent Card (สำหรับ discovery), task ที่มี artifact (ข้อความ, ข้อมูลที่มีโครงสร้าง, วิดีโอ), lifecycle ของ task แบบ opaque และการทำ auth ระบบ production ใช้ MCP คู่กับ A2A มากขึ้นเรื่อย ๆ Google Cloud เพิ่มการรองรับ A2A เข้าไปใน Vertex AI Agent Builder ในช่วงปี 2025-2026

**Type:** Learn + Build
**Languages:** Python (stdlib, `http.server`, `json`), TypeScript
**Prerequisites:** Phase 16 · 04 (Primitive Model)
**Time:** ~75 minutes

## ปัญหา (Problem)

agent ของคุณต้องเรียก agent อีกตัวที่อยู่บนอีกระบบหนึ่ง จะทำอย่างไร คุณอาจเปิด HTTP endpoint, กำหนด JSON schema ขึ้นมาเอง แล้วหวังว่าอีกฝั่งจะรองรับ agent ทุกคู่จึงกลายเป็นการเชื่อมต่อแบบเฉพาะกิจ

A2A คือ wire protocol กลางสำหรับการเรียกแบบนั้น มี discovery มาตรฐาน, task model มาตรฐาน, transport มาตรฐาน และ artifact มาตรฐาน เปรียบเหมือน HTTP+REST แต่ออกแบบให้ agent เป็นผู้ร่วมใช้งานระดับหลัก

## แนวคิด (Concept)

### องค์ประกอบสี่อย่าง

**Agent Card.** เอกสาร JSON ที่ `/.well-known/agent-card.json` อธิบาย agent: ชื่อ, skill, `supportedInterfaces` (endpoint URL, protocol binding, เวอร์ชันของโปรโตคอล), media type เริ่มต้นของ input และ output และข้อกำหนดด้าน auth (`securitySchemes` รวมกับ `securityRequirements`) การทำ discovery ทำได้โดยอ่าน card

```http
GET /.well-known/agent-card.json HTTP/1.1
Host: agent.example.com
```

```json
{
  "name": "code-review-agent",
  "description": "Reviews Python and TypeScript code.",
  "version": "1.0.0",
  "supportedInterfaces": [
    {
      "url": "https://agent.example.com",
      "protocolBinding": "HTTP+JSON",
      "protocolVersion": "1.0"
    }
  ],
  "capabilities": {"streaming": false, "pushNotifications": false},
  "securitySchemes": {
    "bearer": {"httpAuthSecurityScheme": {"scheme": "Bearer"}}
  },
  "securityRequirements": [{"schemes": {"bearer": {"list": []}}}],
  "defaultInputModes": ["text/plain", "application/json"],
  "defaultOutputModes": ["application/json"],
  "skills": [
    {
      "id": "review-python",
      "name": "Review Python",
      "description": "Reviews Python code.",
      "tags": ["code-review", "python"]
    },
    {
      "id": "review-typescript",
      "name": "Review TypeScript",
      "description": "Reviews TypeScript code.",
      "tags": ["code-review", "typescript"]
    }
  ]
}
```

**Task.** หน่วยของงาน เป็นอ็อบเจกต์แบบ async ที่มี state และมี lifecycle: `TASK_STATE_SUBMITTED` → `TASK_STATE_WORKING` → `TASK_STATE_COMPLETED` / `TASK_STATE_FAILED` / `TASK_STATE_CANCELED` client ส่ง message, server สร้าง task แล้ว client จะ poll หรือ subscribe เพื่อรับการอัปเดต

**Artifact.** ชนิดของผลลัพธ์ที่ task สร้างขึ้น อาจเป็นข้อความ, JSON ที่มีโครงสร้าง, รูปภาพ, วิดีโอ หรือเสียง artifact มี type กำกับ: แต่ละ part มีหนึ่งใน `text`, `raw`, `url` หรือ `data` และระบุ `mediaType` ของตัวเองได้ ดังนั้นแต่ละ modality จึงเป็นผู้ร่วมใช้งานระดับหลักเหมือนกัน

**Opaque lifecycle.** A2A ไม่ได้กำหนดว่า remote agent จะแก้ task *อย่างไร* client เห็นเพียงการเปลี่ยน state และ artifact ส่วนการเขียนเบื้องหลังจะใช้ framework ใดก็ได้

### การแบ่งหน้าที่ระหว่าง MCP กับ A2A

- **MCP** (บทที่ 13): agent ↔ tool agent อ่าน/เขียนผ่าน JSON-RPC ไปยัง tool server โดยค่าเริ่มต้นเป็น stateless
- **A2A**: agent ↔ agent เป็นโปรโตคอลแบบ peer ทั้งสองฝั่งเป็น agent ที่มีการให้เหตุผลของตัวเอง

ระบบ multi-agent ใน production ใช้ทั้งสองอย่าง peer ฝั่ง A2A เรียก MCP tool ที่ฝั่งของตัวเอง การแบ่งหน้าที่แบบนี้ทำให้สองเรื่องแยกจากกันอย่างชัดเจน

### ขั้นตอนของ discovery

```mermaid
sequenceDiagram
    participant C as Client
    participant S as Agent server
    C->>S: GET /.well-known/agent-card.json
    S-->>C: Agent Card JSON
    C->>S: POST /message:send (returnImmediately)
    S-->>C: task, TASK_STATE_SUBMITTED
    C->>S: GET /tasks/{id}
    S-->>C: TASK_STATE_WORKING
    C->>S: GET /tasks/{id}
    S-->>C: TASK_STATE_COMPLETED, artifacts
```

เหล่านี้คือ route ของ HTTP+JSON binding และทุก request มี `A2A-Version: 1.0` โดยค่าเริ่มต้น `SendMessage` จะบล็อกจนกว่า task จะไปถึงสถานะสิ้นสุดหรือสถานะที่ถูกขัดจังหวะ ดังนั้น client ที่ใช้การ poll จึงตั้ง `configuration.returnImmediately` เพื่อรับ task กลับมาทันที

หรือใช้ streaming: `POST /message:stream` ส่งคืน Server-Sent Events (`task` มาก่อน จากนั้นเป็นอีเวนต์ `statusUpdate` และ `artifactUpdate`) และ `/tasks/{id}:subscribe` ใช้เชื่อมต่อกลับเข้ากับ task ที่กำลังทำงานอยู่ stream จะปิดเมื่อ task ไปถึงสถานะสิ้นสุด และไม่มีแฟลก `final`

### Auth

A2A รองรับรูปแบบที่พบบ่อยสามแบบ:

- **Bearer token**: OAuth2 หรือ opaque (`httpAuthSecurityScheme` หรือ `oauth2SecurityScheme`)
- **mTLS**: mutual TLS องค์กรพิสูจน์ตัวตนให้กันและกัน (`mtlsSecurityScheme`)
- **API key**: key ใน header, query parameter หรือ cookie (`apiKeySecurityScheme`)

Auth ถูกประกาศไว้ใน Agent Card: `securitySchemes` ระบุแต่ละ scheme และ `securityRequirements` ระบุว่า client ต้องปฏิบัติตาม scheme ใดบ้าง client ค้นพบข้อกำหนดเหล่านี้แล้วทำตาม

### องค์กรกว่า 150 แห่ง ณ เดือนเมษายน 2026

การนำไปใช้ในระดับองค์กรผลักดันให้ A2A ขยายตัว ประเด็นสำคัญคือ A2A กลายเป็นวิธีที่ระบบ agent ระดับองค์กรใช้ข้ามขอบเขตความไว้วางใจ Google Cloud ปล่อยการรองรับ A2A ใน Vertex AI Agent Builder, Microsoft Agent Framework รองรับ A2A และ framework หลักส่วนใหญ่ (LangGraph, CrewAI, AutoGen) มี A2A adapter ให้

### จุดที่ A2A ทำได้ดี

- **การเรียกข้ามองค์กร.** agent ของบริษัท A เรียก agent ของบริษัท B หากไม่มี A2A ทุกคู่ต้องมีข้อตกลงเฉพาะของตัวเอง
- **framework ที่แตกต่างกัน.** agent ของ LangGraph เรียก agent ของ CrewAI ซึ่งเรียก agent ที่เขียนด้วย Python เอง A2A ทำให้เป็นรูปแบบเดียวกัน
- **artifact ที่มี type กำกับ.** ผลลัพธ์แบบวิดีโอ, JSON ที่มีโครงสร้าง, เสียง ล้วนเป็นผู้ร่วมใช้งานระดับหลัก
- **task ที่ใช้เวลานาน.** opaque lifecycle ร่วมกับการ poll ทำให้ task ที่ใช้เวลาหลายชั่วโมงจัดการได้ตรงไปตรงมา

### จุดที่ A2A ทำได้ไม่ดี

- **การเรียกขนาดเล็กที่ไวต่อ latency.** lifecycle ของ A2A เป็นแบบ async การสื่อสารระหว่าง agent ที่ต้องเร็วระดับต่ำกว่ามิลลิวินาทีไม่เหมาะ ให้ใช้ RPC โดยตรง
- **agent ที่ผูกกันแน่นใน process เดียวกัน.** หากทั้งสอง agent รันใน Python process เดียวกัน การทำ HTTP round-trip ของ A2A เกินความจำเป็น
- **ทีมขนาดเล็ก.** ภาระจากสเปกมีอยู่จริง agent ที่ใช้ภายในเท่านั้นอาจไม่ต้องการความเป็นทางการขนาดนี้

### A2A เทียบกับ ACP, ANP, NLIP

มีสเปกที่เกี่ยวข้องหลายตัวเกิดขึ้นในช่วงปี 2024-2026:

- **ACP** (IBM/Linux Foundation) — รุ่นก่อนหน้า A2A ขอบเขตแคบกว่า
- **ANP** (Agent Network Protocol) — เน้นการค้นหา peer เป็นหลัก และเน้น decentralized ก่อน
- **NLIP** (Ecma Natural Language Interaction Protocol, ประกาศเป็นมาตรฐานเดือนธันวาคม 2025) — content type แบบภาษาธรรมชาติ

A2A เป็นโปรโตคอลแบบ peer ที่มีการนำไปใช้มากที่สุด ณ เดือนเมษายน 2026 ดู arXiv:2505.02279 (Liu et al., "A Survey of Agent Interoperability Protocols") สำหรับการเปรียบเทียบ

```figure
sw-agent-card-discovery
```

## เขียนเอง (Build It)

`code/main.py` เขียน A2A server และ client แบบขั้นต่ำด้วย `http.server` และ JSON บน HTTP+JSON binding เวอร์ชัน 1.0 โดย server จะ:

- เปิด `/.well-known/agent-card.json`
- รับ `POST /message:send`
- จัดการ state ของ task
- ส่งคืน artifact ที่ `GET /tasks/{id}`

ส่วน client จะ:

- ดึง Agent Card
- ส่ง message ด้วย `returnImmediately`
- poll จนกว่าจะเสร็จ
- อ่าน artifact

รัน:

```
python3 code/main.py
npx tsx code/main.ts
```

สคริปต์จะเริ่ม server ใน background thread จากนั้นรัน client เพื่อเชื่อมต่อกับ server นั้น คุณจะเห็นขั้นตอนทั้งหมดครบ: discovery, submit, poll, artifact

## ใช้งานจริง (Use It)

`outputs/skill-a2a-integrator.md` ออกแบบการเชื่อมต่อ A2A: เนื้อหาของ Agent Card, schema ของ task, การเลือก auth, streaming เทียบกับ polling

## นำไปใช้งานจริง (Ship It)

เช็กลิสต์:

- **ตรึงเวอร์ชันของสเปก.** A2A ยังอยู่ระหว่างการพัฒนา ทุกรายการ `supportedInterfaces` ต้องประกาศ `protocolVersion` ของตัวเอง และ client ส่ง `A2A-Version: 1.0`
- **สร้าง task แบบ idempotent.** การ submit ซ้ำ (จาก network retry) ควรได้ task เพียงหนึ่งรายการ ให้ทำ deduplication จาก `messageId` ของ client
- **schema ของ artifact.** ประกาศรูปแบบที่ agent จะส่งคืน และฝั่งผู้ใช้ควรตรวจสอบความถูกต้อง
- **rate limit + auth.** A2A เปิดสู่สาธารณะ ให้ใช้มาตรการความปลอดภัยของเว็บตามมาตรฐาน
- **dead-letter สำหรับ task ที่ล้มเหลว.** ตรวจดูรูปแบบเมื่อเวลาผ่านไปเพื่อหาชนิดของความล้มเหลวที่เกิดซ้ำ

## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` ยืนยันว่า client ค้นพบ server และได้รับ artifact ที่ถูกต้อง
2. เพิ่ม skill ที่สองให้ server (เช่น "summarize") อัปเดต Agent Card เขียน client ที่เลือก skill ตามชนิดของ task request แบบ 1.0 ไม่มีฟิลด์ skill ดังนั้น server จึง route ตาม part ของ message
3. เขียน `POST /message:stream`: ตอบด้วย Server-Sent Events (`task` มาก่อน จากนั้นเป็นอีเวนต์ `statusUpdate`) และปิด stream เมื่อถึงสถานะสิ้นสุด client ต้องทำต่างไปอย่างไร
4. อ่านสเปก A2A (https://a2a-protocol.org/latest/specification/) ระบุสามสิ่งที่สเปกบังคับแต่เดโมนี้ยังไม่ได้เขียน
5. เปรียบเทียบ A2A (discovery ผ่าน Agent Card) กับ MCP (การแสดงรายการ capability ฝั่ง server ผ่าน `listTools`) ข้อแลกเปลี่ยนระหว่าง agent ที่อธิบายตัวเองได้กับการสำรวจ capability คืออะไร

## ศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนทั่วไปพูดว่า | ความหมายที่แท้จริง |
|------|----------------|------------------------|
| A2A | "Agent-to-agent" | โปรโตคอลแบบ peer ที่ให้ agent เรียก agent อื่นข้ามระบบ Google ปี 2025 |
| Agent Card | "นามบัตรของ agent" | JSON ที่ `/.well-known/agent-card.json` อธิบาย skill, `supportedInterfaces`, auth |
| Task | "หน่วยของงาน" | อ็อบเจกต์แบบ async ที่มี state และมี lifecycle โดย artifact จะถูกสร้างเมื่องานเสร็จ |
| Artifact | "ผลลัพธ์" | output ที่มี type กำกับ: ข้อความ, JSON ที่มีโครงสร้าง, รูปภาพ, วิดีโอ, เสียง เป็น media ระดับหลัก |
| Opaque lifecycle | "วิธีแก้ปัญหาเป็นเรื่องของ agent เอง" | client เห็นการเปลี่ยน state ส่วน server เลือก framework/tool ได้อย่างอิสระ |
| Discovery | "การค้นหา agent" | `GET /.well-known/agent-card.json` ส่งคืน card |
| MCP vs A2A | "tool กับ peer" | MCP: แนวตั้ง agent ↔ tool A2A: แนวนอน agent ↔ agent |
| ACP / ANP / NLIP | "โปรโตคอลพี่น้อง" | สเปกที่อยู่ใกล้เคียงกัน A2A เป็นตัวที่มีการนำไปใช้มากที่สุดในปี 2026 |

## อ่านเพิ่มเติม (Further Reading)

- [A2A specification](https://a2a-protocol.org/latest/specification/) — สเปกฉบับทางการ
- [A2A v1.0.1 release](https://github.com/a2aproject/A2A/tree/v1.0.1): `docs/specification.md` และ `specification/a2a.proto` ที่ติด tag ซึ่งบทเรียนนี้ใช้ตาม
- [Google Developers Blog — A2A announcement](https://developers.googleblog.com/en/a2a-a-new-era-of-agent-interoperability/) — โพสต์เปิดตัวเดือนเมษายน 2025
- [A2A GitHub repo](https://github.com/a2aproject/A2A) — reference implementation และ SDK
- [Liu et al. — A Survey of Agent Interoperability Protocols](https://arxiv.org/html/2505.02279v1) — เปรียบเทียบ MCP, ACP, A2A, ANP
