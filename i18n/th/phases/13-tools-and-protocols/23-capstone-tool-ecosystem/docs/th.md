# Capstone: ระบบนิเวศ tool แบบ stateless (Capstone: Stateless Tool Ecosystem)

> ระบบ agent ระดับ production คือชุดของขอบเขต (boundary) ไม่ใช่กองรวมของฟีเจอร์ Capstone นี้แยก simulation ที่อ่านง่ายซึ่งรันภายใน process เดียว ออกจาก protocol client, authorization server, sandbox และ telemetry exporter ที่การ deploy จริงยังต้องมี

**Type:** Build
**Languages:** Python (stdlib, in-process simulation), TypeScript
**Prerequisites:** Phase 13 · 01 through 22, using MCP revision `2026-07-28`
**Time:** ~120 minutes

## เป้าหมายการเรียนรู้ (Learning Objectives)

- ประกอบ tool call, ผลลัพธ์ในรูปแบบ task, งานที่มอบหมายต่อ, UI resource, นโยบายการให้สิทธิ์ (authorization) และ trace record เข้าเป็น flow เดียว
- ส่ง protocol version, client identity และ capability ไปกับทุก MCP request แทนการพึ่งพา connection session
- ค้นหาข้อมูลของ server ก่อนใช้งาน และจัดการงานที่ใช้เวลานานผ่าน Tasks extension อย่างเป็นทางการ
- แยกให้ออกระหว่าง simulation ที่มีรูปแบบตาม protocol กับการเขียน MCP, A2A, OAuth หรือ OpenTelemetry จริง
- จับคู่แต่ละขอบเขตที่จำลองไว้กับ component ระดับ production ที่ต้องมาแทน
- แยกบทบาทของ `AGENTS.md`, Agent Skill, runtime adapter, tool และนโยบายความปลอดภัยให้ถูกต้อง
- อธิบายได้ว่าข้อสรุปใดตรวจสอบได้จาก output ในเครื่อง และข้อสรุปใดต้องใช้ integration test กับระบบจริง

## โจทย์ (The Problem)

ออกแบบระบบวิจัยและทำรายงาน ผู้ใช้ขอเปเปอร์เกี่ยวกับ agent protocol ระบบค้นหาในแค็ตตาล็อกเปเปอร์ มอบหมายงานสรุป สร้างรายงาน ส่งคืน UI resource และบันทึกเส้นทางที่ผ่านในระบบ

ประโยคเดียวนั้นซ่อนสัญญา (contract) ที่เป็นอิสระต่อกันหลายข้อไว้:

- tool schema ที่โมเดลมองเห็น
- request envelope แบบ stateless และ contract สำหรับค้นหาข้อมูล server
- การตัดสินใจของ gateway เกี่ยวกับ actor, scope และ tool identity
- contract สำหรับ operation ที่ทำงานนาน
- protocol สำหรับการมอบหมายงาน
- bridge ระหว่าง host กับ app
- การส่งต่อและ export ของ trace
- ขั้นตอนปฏิบัติที่นำกลับมาใช้ซ้ำได้

`code/main.py` ทำให้ขอบเขตเหล่านี้มองเห็นได้ชัดด้วยฟังก์ชัน Python และ dictionary ธรรมดา โดยไม่ได้เปิด transport, ติดต่อ arXiv, ทำ OAuth, เรียก A2A server, render MCP App หรือ export telemetry วิธีนี้ทำให้ตรวจสอบ control flow ได้ง่าย โดยไม่ทำให้ดูเหมือนว่า simulation เป็นบริการที่เป็นไปตามมาตรฐานจริง

## แนวคิด (The Concept)

### สถาปัตยกรรมเป้าหมาย

```mermaid
flowchart LR
  U[User] --> C[Agent client]
  C --> G[Authorization gateway]
  G --> M[Research MCP server]
  M --> T[Search and report tools]
  M --> R[Resources and prompts]
  M --> Q[Task store]
  M --> A[A2A client]
  A --> W[Writer agent]
  M --> UI[MCP App resource]
  C --> O[Telemetry exporter]
  G --> O
  M --> O
  A --> O
```

สถาปัตยกรรมนี้เป็นการประกอบเชิงแนวคิดจาก pattern ของ protocol สาธารณะ และไม่ได้อ้างถึงโครงสร้างภายในที่เป็นความลับของผลิตภัณฑ์ใด

### Trace เป้าหมาย

```mermaid
flowchart TD
  I[agent.invoke_agent] --> SD[server/discover]
  I --> L1[llm.chat]
  I --> S[tools/call: arxiv_search]
  I --> D[A2A SendMessage]
  D --> X[Opaque writer-agent execution]
  I --> G[tools/call: generate_report]
  G --> K[tasks/get polling]
  K --> V[completed Task with final result]
  V --> UI[ui:// report resource]
  I --> L2[llm.chat final synthesis]
```

ในการเขียนจริง ทุก hop ต้องส่งต่อ trace context ชื่อ span และ attribute ต้องเป็นไปตาม OpenTelemetry semantic conventions ที่ instrumentation เวอร์ชันที่เลือกรองรับ การมี trace identifier ร่วมกันเพียงอย่างเดียวไม่ได้พิสูจน์ว่า parent ถูกต้อง ว่า export สำเร็จ หรือว่า backend รับข้อมูลเข้าแล้ว

### พื้นผิวของ protocol ปัจจุบัน

ใช้ชื่อ method ตามที่ protocol ปัจจุบันกำหนด ไม่ใช่ชื่อที่จำมาจาก draft เก่า:

| ขอบเขต | พื้นผิวปัจจุบัน | สิ่งที่ capstone จำลอง |
|---|---|---|
| MCP discovery | `server/discover` ที่บังคับใช้ | ฟังก์ชันที่เรียกตรง ๆ และคืนค่า version, capability และ identity ของ server |
| MCP request context | version, capability และ client identity ใน `params._meta` ทุกครั้ง | request metadata ใหม่ที่ส่งให้ทุกการเรียกที่จำลอง |
| MCP tool call | `tools/call` | การ dispatch ไปยังฟังก์ชัน Python โดยตรง |
| MCP task polling | `io.modelcontextprotocol/tasks` พร้อม `tasks/get` | handle สถานะ working ตามด้วย task ที่เสร็จสมบูรณ์พร้อมผลลัพธ์สุดท้าย |
| A2A delegation | `SendMessage` ใน gRPC และ JSON-RPC; `POST /message:send` ใน HTTP+JSON | nested span หนึ่งอัน โดยไม่มีการเรียกระยะไกลหรือการหน่วงเวลาเทียม |
| MCP App ที่เรียก server tool | `app.callServerTool({ name, arguments })` | HTML string ที่ไม่มี bridge ทำงานจริง |
| OAuth authorization | authorization server, protected-resource metadata, การตรวจ audience และ scope | การค้นหา token แบบ static และการตรวจว่า scope เป็นสมาชิกหรือไม่ |
| OpenTelemetry | SDK, propagator, exporter และ collector หรือ backend | dictionary ของ span ในหน่วยความจำ |

ชื่อ protocol เป็นเพียงชั้นแรกเท่านั้น การทดสอบระดับ production ต้องทดสอบ serialization, authentication failure, cancellation, timeout, retry และความเข้ากันได้ของ version บน wire จริง

### MCP แบบ stateless เปลี่ยนขอบเขตการเชื่อมต่อ

Revision `2026-07-28` ตัด protocol session และ handshake `initialize` / `notifications/initialized` ออก และตัด `Mcp-Session-Id` ออกด้วย ทุก request ต้องมี field `_meta` แบบ namespaced ดังนี้:

```json
{
  "io.modelcontextprotocol/protocolVersion": "2026-07-28",
  "io.modelcontextprotocol/clientCapabilities": {
    "extensions": {
      "io.modelcontextprotocol/tasks": {}
    }
  },
  "io.modelcontextprotocol/clientInfo": {
    "name": "capstone-client",
    "version": "1.0.0"
  }
}
```

server ต้องเขียน `server/discover` ผลลัพธ์ทั่วไปใช้ `resultType: "complete"` ส่วน task handle ใช้ `resultType: "task"` ทุกผลลัพธ์ควรระบุ server ใน `_meta.io.modelcontextprotocol/serverInfo`

task extension มี `tasks/get`, `tasks/update` และ `tasks/cancel` tool อาจคืน `resultType: "task"` ก่อน ส่วน `tasks/get` เองคืน `resultType: "complete"` และ `Task` ที่เสร็จแล้วจะมีผลลัพธ์สุดท้าย method เก่า `tasks/result` และ `tasks/list` ไม่ได้เป็นส่วนของ extension ปัจจุบัน client ต้องประกาศ `io.modelcontextprotocol/tasks` ใน request เดียวกับที่อาจได้รับ task handle กลับมา หากไม่ประกาศ server จะคืน `-32021` โดยให้ `requiredCapabilities` มีรูปแบบเป็น client-capability object ที่ขาดหายไป รวมถึง `extensions.io.modelcontextprotocol/tasks`

### แนวทางด้านความปลอดภัย

การ deploy ที่ตั้งใจไว้ใช้การป้องกันหลายชั้น (defense in depth):

- OAuth authorization พร้อม PKCE ในกรณีที่ประเภทของ client ต้องใช้
- การผูก resource และ audience กับ access token ที่ออกให้
- gateway RBAC ที่ตรวจ tool และ scope ที่ร้องขอ
- upstream credential ที่เก็บไว้นอก context ที่โมเดลมองเห็น
- tool-description manifest ที่ถูก pin หรือผ่านการตรวจทานแล้ว
- การตรวจแบบ Rule of Two สำหรับ input ที่ไม่น่าเชื่อถือ, ข้อมูลอ่อนไหว และการกระทำที่มีผลตามมา
- execution sandbox ที่บังคับใช้ข้อจำกัดด้าน filesystem, process, network, credential และ resource จากภายนอก skill

demo นี้เขียนเฉพาะ static token, การตรวจ scope และ description hash เท่านั้น จึงเหมาะสำหรับดู flow ของนโยบาย ไม่ใช่สำหรับตรวจสอบความปลอดภัย

### Skill คือขั้นตอนปฏิบัติ ไม่ใช่ transport

Agent Skill บอก runtime ได้ว่าจะทำ workflow การวิจัยอย่างไร ควรคาดหวัง tool contract แบบใด ควรเก็บหลักฐานอะไร และเมื่อใดควรหยุด แต่ไม่สามารถทำให้ MCP server เกิดขึ้นมา สร้างความเข้ากันได้กับ A2A ให้ scope หรือสร้าง sandbox ได้

```mermaid
flowchart TD
  RI[Repository instructions] --> H[Host runtime]
  SK[Agent Skill procedure] --> H
  H --> P[Invocation and permission policy]
  P --> MCP[MCP client adapter]
  P --> A2A[A2A client adapter]
  P --> EX[Sandboxed executor]
```

ให้ส่งมอบ skill directory ทั้งชุดเมื่อขั้นตอนอ้างอิงไฟล์ประกอบ artifact แบบไฟล์เดียวใน capstone รุ่นเก่านี้เป็นเพียง blueprint ของคอร์ส ไม่ใช่หลักฐานว่า host จะรักษา bundle ที่พกพาได้ไว้ครบ บทที่ 24 ถึง 27 จะสร้างและทดสอบ lifecycle ของ bundle ทั้งชุด

### Metadata ของ artifact ในคอร์สเป็น adapter ภายในเครื่อง

แค็ตตาล็อกและตัวติดตั้งของคอร์สรู้จักไฟล์เดี่ยวที่ตั้งชื่อว่า `skill-*.md` แต่นั่นเป็นเพียงธรรมเนียมของ repository ไม่ใช่ package contract ของ Agent Skills ที่พกพาได้ ตัวแยกวิเคราะห์ frontmatter แบบเรียบง่ายของคอร์สอ่านเฉพาะ key ระดับบนสุด ดังนั้นบทเรียนนี้จึงวาง field ระบุตัวตนแบบพกพาได้และ field ของแค็ตตาล็อกคอร์สไว้ในระดับเดียวกัน:

```yaml
---
name: ecosystem-blueprint
description: Produce a full Phase 13 ecosystem architecture for a product need.
version: "1.0.0"
phase: "13"
lesson: "23"
tags: [mcp, capstone, ecosystem, architecture, a2a, otel]
---
```

`name` และ `description` คือ field ระบุตัวตนที่พกพาได้ ส่วน `version`, `phase`, `lesson` และ `tags` เป็น extension ของแค็ตตาล็อกเฉพาะคอร์ส parser ของคอร์สกำหนดให้ `tags` เป็น inline list เพื่อให้ `--tag capstone` จับคู่ได้

skill แบบ directory ที่พกพาได้อาจใช้ map `metadata` ที่ไม่บังคับสำหรับข้อมูล extension ที่เป็น string แต่ไม่ได้ทำให้ `metadata` ใช้แทนกันได้กับ schema ของแค็ตตาล็อกใน repository นี้ หากไฟล์เดี่ยวนี้ซ้อน `version` หรือ `tags` ไว้ใต้ `metadata` parser แบบเรียบง่ายจะข้าม key ที่ย่อหน้าเหล่านั้น แค็ตตาล็อกจะบันทึก version เป็นค่าว่าง และการกรองด้วย tag จะหา artifact ไม่เจอ host ระดับ production ควรใช้ YAML parser ที่ปลอดภัยและตรวจสอบตาม schema ที่ตนเองระบุไว้

### Simulation เทียบกับ production

| ชั้น | `code/main.py` | สิ่งที่ใช้แทนใน production | หลักฐานที่ต้องมี |
|---|---|---|---|
| Discovery | `server_discover()` พร้อม `TOOLS` แบบ static | `server/discover` ตามด้วย `tools/list` ที่รองรับ cache | wire transcript, ลำดับที่แน่นอน และการตรวจ schema |
| Authentication | dictionary ที่ใช้ token เป็น key | OAuth authorization และการตรวจสอบของ resource server | การทดสอบ issuer, audience, scope, expiry และกรณีล้มเหลว |
| Authorization | การตรวจว่า scope เป็นสมาชิกหรือไม่ | นโยบายของ gateway ที่ผูกกับ actor, tool, target และ tenant | กรณี audit ทั้งแบบอนุญาตและปฏิเสธ |
| Search | fixture เปเปอร์แบบ static | Search API หรือ MCP server | แหล่งที่มาของข้อมูล, การจัดอันดับ และการทดสอบ error |
| Tasks | handle ในเครื่องพร้อม `tasks/get` ทันที | ที่เก็บ `io.modelcontextprotocol/tasks` แบบ durable พร้อม `tasks/get`, `tasks/update`, `tasks/cancel` และ TTL | การทดสอบการเปลี่ยนสถานะ, input, cancellation และการกู้คืน |
| Delegation | sleep พร้อม nested span | A2A client และ Agent Card ระยะไกล | การทดสอบ contract, timeout, retry และ opacity |
| App | HTML string และ URI | MCP Apps resource และ bridge `App` | การทดสอบ CSP, permission, tool call และ browser |
| Telemetry | list ในหน่วยความจำ | OTel SDK และ exporter | หลักฐานว่า collector ได้รับข้อมูล และการ assert trace-parent |
| Sandbox | ไม่มี | executor ที่แยกส่วนและบังคับใช้โดย host | การทดสอบ escape, egress, secret และข้อจำกัดของ resource |

ตารางนี้คือขอบเขตการส่งต่องาน การรันในเครื่องที่ผ่านทั้งหมดยืนยันได้เพียงว่า simulation ทำงานถูกต้องเท่านั้น

### แผนผัง Phase 13

| บทเรียน | ส่วนที่ได้เรียน |
|---|---|
| 01-05 | tool interface, การเรียก, schema, structured result และการตรวจสอบแบบ deterministic |
| 06-14 | request envelope ของ MCP แบบ stateless, discovery, transport, resource, prompt, extension และ Apps |
| 15-18 | การป้องกัน poisoning, OAuth, gateway, registry และ production authentication |
| 19 | การมอบหมายงานด้วย message และ task ของ A2A |
| 20 | การออกแบบ trace ของ OpenTelemetry GenAI |
| 21 | การ route ไปยัง model provider |
| 22 | skill contract แบบพกพาได้และขอบเขตของ runtime |

```figure
t3-capstone-chain
```
## สร้างระบบ (Build It)

รัน in-process harness:

```bash
cd phases/13-tools-and-protocols/23-capstone-tool-ecosystem
python3 code/main.py
npx tsx code/main.ts
```

ตรวจสอบหกสิ่งต่อไปนี้:

1. `server/discover` ประกาศ revision `2026-07-28` และ Tasks extension
2. Alice อ่านและสร้างรายงานได้ ขณะที่การเรียก write-scoped ของ Bob ถูกปฏิเสธ
3. ทุก local span ในการรันของ orchestrator หนึ่งครั้งใช้ trace identifier เดียวกัน และบันทึก parent span identifier ไว้
4. รายงานเริ่มต้นเป็น task handle `tasks/get` คืน completed task ที่มี final result เป็นข้อความและการอ้างอิง `ui://`
5. ตัว writer ที่ถูก delegate ยังคงเป็น opaque เพราะ orchestrator บันทึกเฉพาะ boundary span
6. ไม่มี output ใดอ้างว่าเกิดการเชื่อมต่อเครือข่าย, OAuth exchange, การ export ไปยัง collector, การ render บน browser หรือการรันใน sandbox ขึ้น

สคริปต์รันสองรอบ จึงสร้าง root trace สองอัน รายการ audit เป็น process-local และถูกรีเซ็ตเมื่อรันรอบถัดไป

## นำไปใช้งาน (Use It)

ยกระดับทีละชั้น:

1. แทนที่ `server_discover()` และรายการ tool แบบ static ด้วยการเรียก `server/discover` และ `tools/list` จริง ส่ง version, identity และ capabilities ในทุก request
2. แทนที่ static token ด้วย authorization server และการตรวจสอบ protected resource
3. เขียน `io.modelcontextprotocol/tasks` extension และทดสอบ `tasks/get`, `tasks/update`, `tasks/cancel` รวมถึง timeout, TTL และการกู้คืนหลัง restart ห้ามเพิ่ม `tasks/result` หรือ `tasks/list`
4. แทนที่ delegation stub ด้วย A2A client ที่ resolve Agent Card และส่ง message
5. สร้าง App ด้วย official SDK และเรียก server tools ผ่าน `app.callServerTool`
6. Export spans ไปยัง test collector และ assert parentage ที่ receiver
7. รัน tool และ script execution ภายใน sandbox contract จากบทเรียนที่ 26
8. แพ็กเกจขั้นตอนเป็น complete directory bundle และผ่าน release gate ของบทเรียนที่ 27

การยกระดับแต่ละขั้นต้องมี integration test ที่ข้ามขอบเขตใหม่นั้น อย่าลบ policy test ระดับล่างเมื่อ wire กลายเป็นของจริงแล้ว

## ส่งมอบ (Ship It)

บทเรียนนี้สร้าง `outputs/skill-ecosystem-blueprint.md` ซึ่งเป็น artifact ของคอร์สแบบ single-file รุ่นเก่า (legacy) โดยต้องมีเอกสารสถาปัตยกรรมหนึ่งหน้าที่ครอบคลุม primitives, security, delegation, telemetry, packaging และความเสี่ยงด้านการปฏิบัติการที่ยากที่สุด ฟิลด์ระดับบนสุดของ catalog ถูกทดสอบโดย parser ของ catalog และ installer จริงใน repository

เพราะไม่ใช่ directory bundle จึงไม่สามารถบรรจุ references, scripts, assets หรือ eval fixtures ได้ เมื่อจะเผยแพร่ skill ที่นำกลับมาใช้ซ้ำได้นอกคอร์สนี้ ให้ใช้รูปแบบแพ็กเกจจากบทเรียนที่ 22 และ 24 ถึง 27

## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` แยกข้อเท็จจริงที่ output พิสูจน์แล้วออกจากคำกล่าวอ้างด้าน production ที่ยังต้องมีหลักฐานจาก integration
2. เพิ่ม static backend ตัวที่สอง และกำหนดกฎการชนกันสำหรับ tool สองตัวที่มีชื่อเดียวกัน จากนั้นแทนที่รายการทั้งสองด้วยการเรียก `tools/list` จริง
3. แทนที่ writer stub ด้วย A2A test server บันทึก Agent Card, message request, กรณี timeout และ artifact ที่ส่งกลับ
4. เพิ่ม task store ที่คงอยู่หลังโปรเซสรีสตาร์ท พิสูจน์ว่า client กลับมาทำงานต่อด้วย `tasks/get` ได้ เคารพ `pollIntervalMs` และอ่าน final result ของ completed task ได้โดยไม่ต้อง `tasks/result`
5. สร้าง MCP App ขั้นต่ำ และตรวจสอบ `app.callServerTool` บน browser ด้วย CSP ที่เข้มงวดและ permission ที่ระบุชัดเจน
6. Export simulated spans ผ่าน OTel SDK ไปยัง local collector ยืนยันการรับข้อมูล, trace identifier, parentage และ error status
7. เขียน `AGENTS.md` สำหรับกฎการดูแล repository ทั้งหมด และ skill bundle แยกต่างหากสำหรับขั้นตอนการวิจัยที่นำกลับมาใช้ซ้ำได้ อธิบายว่าทำไมไฟล์ทั้งสองนี้ไม่ได้ให้สิทธิ์ในการใช้ tool

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|---|---|---|
| Capstone | "เชื่อมทุกอย่างเข้าด้วยกันแล้ว" | การผสานรวมแบบเป็นขั้นตอนที่ขอบเขตแบบจำลองและขอบเขตของจริงยังคงชัดเจน |
| Protocol-shaped simulation | "มันก็คือ MCP นั่นแหละ" | ข้อมูลและการเรียกในเครื่องที่หน้าตาคล้ายโปรโตคอล แต่ไม่ได้เขียน wire contract ของโปรโตคอลนั้น |
| Tasks extension | "การเรียก tool ที่ใช้เวลานาน" | วงจรชีวิต `io.modelcontextprotocol/tasks` แบบ optional ที่มี identity ถาวร, การ polling, การรับ input จาก client, final result และความหมายของการยกเลิก |
| Opacity boundary | "อีก agent จัดการให้เอง" | ผู้เรียกเห็นเพียง interface และ artifact ที่ประกาศไว้ ไม่เห็น reasoning ส่วนตัวหรือ state ภายใน |
| Runtime adapter | "การเชื่อมต่อ skill" | โค้ดฝั่ง host ที่แมป procedure ที่พกพาได้ ไปยัง discovery, การเรียกใช้, tool, policy และ context |
| Integration evidence | "มันผ่านแล้ว" | transcript, artifact หรือการสังเกตฝั่ง receiver ที่พิสูจน์ว่ามีการข้ามขอบเขตจริง |

## อ่านเพิ่มเติม (Further Reading)

- [MCP specification 2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28) สำหรับ stateless requests, discovery, tools, authorization และพฤติกรรมของ transport
- [MCP 2026-07-28 key changes](https://modelcontextprotocol.io/specification/2026-07-28/changelog) สำหรับการลบ session, metadata ต่อ request, MRTR, extensions และรายการที่ถูกยกเลิก (deprecations)
- [MCP Tasks extension](https://tasks.extensions.modelcontextprotocol.io/specification/draft/tasks) สำหรับ `tasks/get`, `tasks/update`, `tasks/cancel` และ final result ที่ส่งมากับ terminal task
- [MCP Apps SDK](https://github.com/modelcontextprotocol/ext-apps/blob/main/docs/overview.md) สำหรับ `App` และ `app.callServerTool`
- [A2A protocol](https://a2a-protocol.org/latest/) สำหรับ Agent Card, การส่ง message, task, artifact และ transport binding
- [OpenTelemetry GenAI semantic conventions](https://opentelemetry.io/docs/specs/semconv/gen-ai/) สำหรับ convention ของ trace และ attribute
- [Agent Skills specification](https://agentskills.io/specification) สำหรับ portable package contract ที่ procedural layer ใช้
