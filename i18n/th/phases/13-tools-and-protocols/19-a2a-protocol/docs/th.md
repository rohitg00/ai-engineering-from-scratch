# A2A — โปรโตคอล Agent-to-Agent (A2A — Agent-to-Agent Protocol)

> MCP คือ agent-to-tool ส่วน A2A (Agent2Agent) คือ agent-to-agent เป็นโปรโตคอลแบบเปิดที่ให้ agent ซึ่งภายในถูกซ่อนไว้และสร้างบนเฟรมเวิร์กต่างกัน ทำงานร่วมกันได้ เปิดตัวโดย Google ในเดือนเมษายน 2025 มอบให้ Linux Foundation ในเดือนมิถุนายน 2025 และถึง v1.0 ในเดือนเมษายน 2026 โดยมีผู้สนับสนุนมากกว่า 150 รายรวมถึง AWS, Cisco, Microsoft, Salesforce, SAP และ ServiceNow โปรโตคอลนี้รวม ACP ของ IBM เข้ามาและเพิ่มส่วนขยายการชำระเงิน AP2 บทเรียนนี้จะไล่ดู Agent Card, วงจรชีวิตของ Task และ protocol binding ทั้งสามแบบ โดยใช้ชื่อ wire ของ A2A 1.0.1

**Type:** Build
**Languages:** Python (stdlib, Agent Card + Task harness)
**Prerequisites:** Phase 13 · 06 (MCP fundamentals), Phase 13 · 08 (MCP client)
**Time:** ~75 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- แยกแยะกรณีใช้งานของ agent-to-tool (MCP) และ agent-to-agent (A2A) ออกจากกัน
- เผยแพร่ Agent Card ที่ `/.well-known/agent-card.json` พร้อม skill และ metadata ของ `supportedInterfaces`
- ไล่ดูวงจรชีวิตของ Task: `TASK_STATE_SUBMITTED`, `TASK_STATE_WORKING`, `TASK_STATE_INPUT_REQUIRED` และสถานะสุดท้าย `TASK_STATE_COMPLETED`, `TASK_STATE_FAILED`, `TASK_STATE_CANCELED`, `TASK_STATE_REJECTED`
- ใช้ Message ที่แต่ละ Part มี `text`, `raw`, `url` หรือ `data` อย่างใดอย่างหนึ่ง และใช้ Artifact เป็น output

## ปัญหา (The Problem)

A customer-service agent ต้องมอบหมายงานเขียนรายงานให้ writer agent เฉพาะทาง ตัวเลือกก่อนมี A2A มีดังนี้

- REST API แบบกำหนดเอง ใช้ได้ แต่ทุกคู่ต้องเขียนขึ้นใหม่
- codebase ร่วมกัน ต้องให้สอง agent รันบนเฟรมเวิร์กเดียวกัน
- MCP ไม่เหมาะ เพราะ MCP ใช้สำหรับเรียก tool ไม่ได้ใช้สำหรับให้สอง agent ทำงานร่วมกันโดยยังคงรักษาการให้เหตุผลภายในที่ทึบของแต่ละ agent

A2A มาเติมช่องว่างนี้ มันจำลองการโต้ตอบเป็นการที่ agent หนึ่งส่ง Task ให้อีกตัว พร้อมวงจรชีวิต message และ artifact สถานะภายในของ agent ที่ถูกเรียกยังคงทึบ ผู้เรียกเห็นเพียงการเปลี่ยนสถานะของ task และ output สุดท้าย

A2A คือโปรโตคอลที่ให้ "agent ข้ามเฟรมเวิร์กคุยกันได้" มันไม่ได้มาแทน MCP ทั้งสองเสริมกัน

## แนวคิดหลัก (The Concept)

### Agent Card

Agent ที่รองรับ A2A ทุกตัวจะเผยแพร่ card ที่ `/.well-known/agent-card.json`:

```json
{
  "name": "research-agent",
  "description": "Summarizes academic papers and drafts citations.",
  "version": "1.2.0",
  "supportedInterfaces": [
    {
      "url": "https://research.example.com/a2a",
      "protocolBinding": "JSONRPC",
      "protocolVersion": "1.0"
    }
  ],
  "capabilities": {"streaming": true, "pushNotifications": true},
  "securitySchemes": {
    "bearer": {"httpAuthSecurityScheme": {"scheme": "Bearer"}}
  },
  "securityRequirements": [{"schemes": {"bearer": {"list": []}}}],
  "defaultInputModes": ["text/plain"],
  "defaultOutputModes": ["text/markdown"],
  "skills": [
    {
      "id": "summarize_paper",
      "name": "Summarize a paper",
      "description": "Read a paper PDF and produce a 3-paragraph summary.",
      "tags": ["research", "summarization"],
      "inputModes": ["text/plain", "application/pdf"],
      "outputModes": ["text/markdown"]
    }
  ]
}
```

การค้นหาใช้ URL เป็นหลัก: ดึง card มา เลือก entry `supportedInterfaces` แรกที่ `protocolBinding` ของ client รองรับ แล้วไล่ดู skill Input และ output mode เป็น media type

### Signed Agent Cards

Card สามารถมี array `signatures` ได้ แต่ละ entry เป็น JWS (RFC 7515) ที่คำนวณจาก canonical JSON ตาม RFC 8785 ของ card โดยตัดฟิลด์ `signatures` ออก ฝั่ง consumer ทำ canonicalize card ด้วยวิธีเดียวกันแล้วตรวจสอบ วิธีนี้ป้องกันการปลอมตัว

### วงจรชีวิตของ Task

```text
TASK_STATE_SUBMITTED
  -> TASK_STATE_WORKING
  -> TASK_STATE_COMPLETED | TASK_STATE_FAILED | TASK_STATE_CANCELED | TASK_STATE_REJECTED

TASK_STATE_WORKING
  -> TASK_STATE_INPUT_REQUIRED
  -> TASK_STATE_WORKING (the client sends a message with the same taskId)
```

Client เริ่มต้นด้วย `SendMessage` แล้วฝั่ง server จะสร้าง Task agent ที่ถูกเรียกจะเปลี่ยนผ่านสถานะต่าง ๆ client ใช้ `GetTask` เพื่อ poll หรือใช้ SSE ผ่าน `SendStreamingMessage` และ `SubscribeToTask` เพื่อรับ stream stream จะส่ง event `statusUpdate` และ `artifactUpdate` และปิดเมื่อ task ถึงสถานะสุดท้าย ไม่มี flag `final`

### Message และ Part

Message มี `messageId` มี `role` (`ROLE_USER` หรือ `ROLE_AGENT`) และมี Part อย่างน้อยหนึ่งตัว แต่ละ Part มี content field เพียงหนึ่งตัว และชื่อ field นั้นคือประเภท ไม่มีฟิลด์ `kind`

- `text`: เนื้อหาข้อความธรรมดา
- `raw`: ไบต์ของไฟล์ เป็น base64 ใน JSON มักมี `filename` และ `mediaType` กำกับ
- `url`: ลิงก์ไปยังเนื้อหาไฟล์
- `data`: payload JSON แบบมีโครงสร้าง (input ที่มีโครงสร้างสำหรับ agent ที่ถูกเรียก)

ตัวอย่าง:

```json
{
  "messageId": "msg-001",
  "role": "ROLE_USER",
  "parts": [
    {"text": "Summarize this paper."},
    {"raw": "...", "filename": "paper.pdf", "mediaType": "application/pdf"},
    {"data": {"targetLength": "3 paragraphs"}, "mediaType": "application/json"}
  ]
}
```

### Artifacts

Output คือ Artifact ไม่ใช่สตริงดิบ Artifact คือ output ที่มีชื่อและมีประเภท:

```json
{
  "artifactId": "art-001",
  "name": "summary",
  "parts": [{"text": "...", "mediaType": "text/markdown"}]
}
```

Artifact สามารถ stream เป็นชิ้นส่วนได้ event `artifactUpdate` แต่ละตัวมี artifact พร้อม `append` และ `lastChunk` ฝั่งผู้เรียกต้องสะสมชิ้นส่วนเหล่านี้เอง

### โปรโตคอล binding สามแบบ

1. **JSON-RPC 2.0 over HTTP** (`JSONRPC`) ใช้ POST สำหรับ request และ SSE สำหรับ streaming เมธอดใช้ PascalCase ได้แก่ `SendMessage`, `SendStreamingMessage`, `GetTask`, `ListTasks`, `CancelTask`, `SubscribeToTask`, `CreateTaskPushNotificationConfig`, `GetTaskPushNotificationConfig`, `ListTaskPushNotificationConfigs`, `DeleteTaskPushNotificationConfig` และ `GetExtendedAgentCard`
2. **gRPC** (`GRPC`) สำหรับสภาพแวดล้อมองค์กรที่ใช้ gRPC เป็นหลัก ชื่อเมธอดเดียวกัน
3. **HTTP+JSON/REST** (`HTTP+JSON`) URL ของ resource เช่น `POST /message:send` และ `GET /tasks/{id}`

ทั้งสาม binding ใช้ data model เดียวกัน แต่ละ entry `supportedInterfaces` ระบุ binding หนึ่งตัวและ `protocolVersion` ของมัน client ต้องส่ง header `A2A-Version: 1.0` ในทุก request เพราะ server จะอ่าน request ที่ไม่มี header นี้เป็นเวอร์ชัน 0.3

```http
POST /a2a HTTP/1.1
Host: research.example.com
Content-Type: application/json
A2A-Version: 1.0

{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "SendMessage",
  "params": {
    "message": {
      "messageId": "msg-001",
      "role": "ROLE_USER",
      "parts": [{"text": "Summarize this paper."}]
    }
  }
}
```

### การรักษาความทึบ (opacity)

หลักการออกแบบสำคัญคือ สถานะภายในของ agent ที่ถูกเรียกต้องทึบ ผู้เรียกเห็นเพียงสถานะ task และ artifact ห่วงโซ่การให้เหตุผล (chain-of-thought) การเรียก tool และการมอบหมายให้ sub-agent ของมัน ล้วนมองไม่เห็น ต่างจาก MCP ที่การเรียก tool มองเห็นได้

เหตุผลคือ A2A ทำให้คู่แข่งร่วมมือกันได้โดยไม่เปิดเผยรายละเอียดภายใน A2A สามารถหมายถึง "เรียก customer-service agent นี้" โดยที่ผู้เรียกไม่ต้องรู้ว่า agent นั้นทำงานบริการอย่างไร

### ไทม์ไลน์

- **2025-04-09** Google ประกาศ A2A
- **2025-06-23** มอบให้ Linux Foundation
- **2025-08** รวม ACP ของ IBM เข้ามา
- **2025-09** ส่วนขยาย AP2 (Agent Payments) เปิดตัว
- **2026-04** v1.0 เปิดตัวพร้อมองค์กรสนับสนุนมากกว่า 150 แห่ง

### ความสัมพันธ์กับ MCP

| มิติ | MCP | A2A |
|-----------|-----|-----|
| กรณีใช้งาน | Agent-to-tool | Agent-to-agent |
| ความทึบ | การเรียก tool มองเห็นได้ | การให้เหตุผลภายในทึบ |
| ผู้เรียกทั่วไป | Agent runtime | Agent อีกตัว |
| สถานะ | ผลลัพธ์การเรียก tool | Task ที่มีวงจรชีวิต |
| การให้สิทธิ์ | OAuth 2.1 (Phase 13 · 16) | Agent Card `securitySchemes` + `securityRequirements` |
| การขนส่ง | Stdio / Streamable HTTP | JSON-RPC / gRPC / HTTP+JSON |

ใช้ MCP เมื่อต้องการเรียก tool เฉพาะตัว ใช้ A2A เมื่อต้องการมอบงานทั้งก้อนให้ agent อื่น ระบบ production หลายระบบใช้ทั้งสองอย่าง: agent ใช้ MCP สำหรับชั้น tool และใช้ A2A สำหรับชั้นการทำงานร่วมกัน

```figure
a2a-task-lifecycle
```

## การใช้งาน (Use It)

`code/main.py` เขียน harness A2A แบบเรียบง่าย writer agent เผยแพร่ card ของมัน research agent ส่ง request `SendMessage` พร้อม Part เป็น PDF และคำสั่งข้อความ และ task จะเปลี่ยนจาก `TASK_STATE_WORKING` → `TASK_STATE_INPUT_REQUIRED` → `TASK_STATE_WORKING` → `TASK_STATE_COMPLETED` ก่อนส่ง artifact ข้อความกลับมา ใช้ stdlib ทั้งหมด และใช้ transport ในหน่วยความจำเพื่อให้โฟกัสที่รูปแบบ message

สิ่งที่ควรสังเกต:

- โครงสร้าง JSON ของ Agent Card
- การกำหนด task id ฝั่ง server และการเปลี่ยนสถานะ
- Part ที่ถูกกำหนดประเภทจาก content field ที่มีอยู่
- สาขา `TASK_STATE_INPUT_REQUIRED` ระหว่างทำ task
- การส่ง artifact กลับเมื่อเสร็จสิ้น

## สิ่งที่ได้ส่งมอบ (Ship It)

บทเรียนนี้ให้ผลลัพธ์เป็น `outputs/skill-a2a-agent-spec.md` เมื่อมี agent ใหม่ที่ควรให้ agent อื่นเรียกได้ skill นี้จะสร้าง Agent Card JSON, schema ของ skill และ blueprint ของ endpoint

## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` ไล่ดูวงจรชีวิตของ Task ทั้งหมด รวมถึงการหยุดชั่วคราว `TASK_STATE_INPUT_REQUIRED` ที่ agent ที่ถูกเรียกขอข้อมูลเพิ่มเพื่อยืนยัน

2. เพิ่ม signed Agent Card ใส่ JWS entry หนึ่งตัวใน `signatures` โดยตั้ง `alg` เป็น `HS256` เซ็น canonical JSON ของ card โดยไม่รวมฟิลด์ `signatures` เขียน verifier และยืนยันว่ามันล้มเหลวเมื่อ card ถูกแก้ไข

3. เขียน task streaming ด้วย `SendStreamingMessage`: writer agent ส่ง `task`, ชิ้นส่วน `artifactUpdate` สามชิ้น และ `statusUpdate` ที่มี `TASK_STATE_COMPLETED` แล้วปิด stream ฝั่งผู้เรียกสะสมชิ้นส่วนเหล่านั้น

4. ออกแบบ A2A agent ที่ห่อ MCP server ทำ mapping แต่ละ MCP tool ให้เป็น A2A skill ระบุ trade-off ว่าความทึบอะไรที่หายไป

5. อ่าน announcement ของ A2A v1.0 และระบุฟีเจอร์หนึ่งอย่างที่ยังไม่มี framework ใดนำไปใช้ ณ เดือนเมษายน 2026 (คำใบ้: เกี่ยวข้องกับการมอบหมาย task หลายช่วง)

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|----------------|------------------------|
| A2A | "Agent-to-Agent protocol" | โปรโตคอลแบบเปิดสำหรับการทำงานร่วมกันของ agent ที่ภายในทึบ |
| Agent Card | "`/.well-known/agent-card.json`" | metadata ที่เผยแพร่ซึ่งอธิบาย skill และ `supportedInterfaces` ของ agent |
| Skill | "หน่วยที่เรียกใช้ได้" | การดำเนินการที่มีชื่อซึ่ง agent รองรับ (คล้าย MCP tool) |
| Task | "หน่วยการมอบหมายงาน" | รายการงานที่มีวงจรชีวิตและ artifact สุดท้าย |
| Message | "input ของ task" | บรรจุ Part (`text`, `raw`, `url`, `data`) |
| Part | "ชิ้นข้อมูลที่มีประเภท" | มี `text` / `raw` / `url` / `data` อย่างใดอย่างหนึ่งเท่านั้น พร้อม `mediaType` ที่เป็นตัวเลือกได้; ไม่มีฟิลด์ `kind` |
| Artifact | "output ของ task" | output ที่มีชื่อและประเภท ส่งคืนเมื่อเสร็จสิ้น |
| AP2 | "Agent Payments Protocol" | ส่วนขยายการชำระเงินที่สร้างบน A2A; การเซ็น card เป็นส่วนหลักของ A2A (`signatures`) |
| Opacity | "การทำงานร่วมกันแบบกล่องดำ" | ภายในของ agent ที่ถูกเรียกถูกซ่อนจากผู้เรียก |
| `TASK_STATE_INPUT_REQUIRED` | "การหยุด task ชั่วคราว" | สถานะที่ถูกขัดจังหวะเมื่อ agent ต้องการข้อมูลเพิ่ม |

## อ่านเพิ่มเติม (Further Reading)

- [a2a-protocol.org](https://a2a-protocol.org/latest/) — ข้อกำหนด A2A ฉบับอ้างอิง
- [a2aproject/A2A — GitHub](https://github.com/a2aproject/A2A) — implementation อ้างอิงและ SDK
- [A2A v1.0.1 release](https://github.com/a2aproject/A2A/tree/v1.0.1): `docs/specification.md` ที่ติดแท็กและ `specification/a2a.proto` เชิงบรรทัดฐานที่บทเรียนนี้ยึดตาม
- [Linux Foundation — A2A launch press release](https://www.linuxfoundation.org/press/linux-foundation-launches-the-agent2agent-protocol-project-to-enable-secure-intelligent-communication-between-ai-agents) — การโอนการกำกับดูแลเดือนมิถุนายน 2025
- [Google Cloud — A2A protocol upgrade](https://cloud.google.com/blog/products/ai-machine-learning/agent2agent-protocol-is-getting-an-upgrade) — roadmap และแรงส่งจากพาร์ทเนอร์
- [Google Dev — A2A 1.0 milestone](https://discuss.google.dev/t/the-a2a-1-0-milestone-ensuring-and-testing-backward-compatibility/352258) — release notes ของ v1.0 และแนวทาง backward-compat
