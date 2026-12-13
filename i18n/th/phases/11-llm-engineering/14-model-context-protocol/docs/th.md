# Model Context Protocol (MCP)

> MCP ให้ AI host มีโปรโตคอลเดียวสำหรับค้นหาและเรียกใช้ tools, resources และ prompts ฉบับแก้ไข 2026-07-28 ทำให้โปรโตคอลนี้เป็น stateless คือ ข้อมูล capability และ version ถูกส่งไปพร้อมกับทุก request ไม่ได้อยู่ใน handshake ที่ผูกกับ connection

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 11 · 09 (Function Calling), Phase 11 · 03 (Structured Outputs)
**Time:** ~75 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- แยกความต่างระหว่าง MCP host, client, server, transport และ server primitive
- สร้าง JSON-RPC request พร้อม metadata ที่ MCP 2026-07-28 กำหนด
- ใช้ `server/discover` เพื่อตรวจสอบ version, identity และ capabilities
- คืนผลลัพธ์แบบมี type และรองรับ cache จาก tools, resources และ prompts
- อธิบายว่า MCP แบบ stateless ทำงานร่วมกับ server ยุค handshake ได้อย่างไร
- เลือกขอบเขตของ state, transport และ approval ให้ปลอดภัยสำหรับ server

## ปัญหา (The Problem)

แอปพลิเคชันของคุณต้องใช้การ query ฐานข้อมูล การจัดการปฏิทิน และการอ่านไฟล์ ถ้าไม่มีโปรโตคอลกลาง ทุก AI host ต้องเขียนโค้ดเชื่อมต่อเองสำหรับการค้นหา การเรียกใช้ error transport และ authorization ของความสามารถเดิมทั้งหมด

MCP ช่วยลดจำนวนการเชื่อมต่อที่ต้องเขียนแยก server เผยแพร่ชุด JSON-RPC มาตรฐาน client ที่เป็นไปตามสเปกสามารถค้นหาชุดนั้น นำไปแสดงให้โมเดลหรือผู้ใช้ เรียกใช้ และตีความผลลัพธ์ได้โดยไม่ต้องใช้ adapter เฉพาะของ server

ขอบเขตที่สำคัญมักถูกมองข้าม MCP กำหนดวิธีสื่อสารเท่านั้น มันไม่ได้ตัดสินว่าโมเดลควรเรียก tool ตัวไหน ไม่ได้ทำให้เนื้อหาที่ไม่น่าเชื่อถือปลอดภัย และไม่ได้เปลี่ยน stateless request ให้เป็น state ของแอปพลิเคชันที่คงทน host และ server ของคุณยังต้องเป็นผู้ตัดสินใจเรื่องเหล่านี้เอง

## แนวคิด (The Concept)

![MCP host, stateless request, and server primitives](../assets/mcp-architecture.svg)

### server primitives ทั้งสามชนิด

1. **Tools** คือ action ที่เรียกใช้ได้ แต่ละ tool มี name, description, JSON Schema สำหรับ input และ handler
2. **Resources** คือเนื้อหาที่ระบุด้วย URI และมีชื่อ ซึ่ง client สามารถอ่านได้
3. **Prompts** คือ template ที่ใช้ซ้ำได้ ซึ่ง host สามารถแสดงให้ผู้ใช้เลือกได้

host คือแอปพลิเคชัน AI ส่วน MCP client ที่อยู่ภายใน host จะคุยกับ server เพียงหนึ่งตัว transport ทำหน้าที่ขนส่ง JSON-RPC message ระหว่างทั้งสองฝั่ง

### Stateless request มาแทนที่ handshake

MCP 2026-07-28 ตัด `initialize` และ `notifications/initialized` ออก นอกจากนี้ยังตัด session ระดับโปรโตคอลออกด้วย ทุก request ต้องพก context ที่จำเป็นสำหรับการตีความไปด้วยเอง `params._meta`:

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/list",
  "params": {
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientCapabilities": {},
      "io.modelcontextprotocol/clientInfo": {
        "name": "lesson-client",
        "version": "1.0.0"
      }
    }
  }
}
```

protocol version และ client capabilities เป็นสิ่งที่ต้องมี ส่วน client identity เป็นสิ่งที่แนะนำให้มี ถ้าขาด `_meta` ขาด field ที่จำเป็น หรือ field ที่จำเป็นมี type ผิด request นั้นถือว่า malformed และจะได้ Invalid Params (`-32602`) กลับมา ถ้า version string มีรูปแบบถูกต้องแต่ server ไม่รองรับ จะได้ `UnsupportedProtocolVersionError` (`-32022`) กลับมา server สามารถประมวลผล request ที่ถูกต้องได้โดยไม่ต้องกู้ข้อมูลการเจรจาก่อนหน้า

Stateless ไม่ได้แปลว่าแอปพลิเคชันจะเก็บ state ไม่ได้เลย แต่หมายความว่า state นั้นไม่ได้ถูกซ่อนไว้หลัง connection ของ MCP หรือ `Mcp-Session-Id` ถ้า workflow ต้องการความต่อเนื่อง server จะสร้าง opaque handle แล้ว client ส่ง handle นั้นกลับมาเป็น argument ปกติของ tool ในการเรียกครั้งถัดไป การตรวจสอบ authorization ยังต้องทำในทุก request

### การค้นหาและเลือก version

server สมัยใหม่ทุกตัวต้องรองรับ `server/discover` ผลลัพธ์จะประกาศ version ที่รองรับ capabilities และ identity ของ server:

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "result": {
    "resultType": "complete",
    "supportedVersions": ["2026-07-28"],
    "capabilities": {
      "tools": {},
      "resources": {},
      "prompts": {}
    },
    "ttlMs": 3600000,
    "cacheScope": "public",
    "_meta": {
      "io.modelcontextprotocol/serverInfo": {
        "name": "demo-server",
        "version": "1.0.0"
      }
    }
  }
}
```

client จะเรียก method อื่นโดยตรงและจัดการ version error ก็ได้ แต่การ discovery ทำให้การแสดง capability และการเลือก version ชัดเจนขึ้น ถ้า version ไม่รองรับ จะได้ `UnsupportedProtocolVersionError` พร้อม code `-32022` ใน data จะมี `supported` ซึ่งเป็น array ของ server revision และ `requested` ซึ่งเป็น revision ที่ถูกปฏิเสธ

บน stdio client ที่รองรับทั้งสองยุคจะ probe ด้วย `server/discover` ถ้าได้ผลลัพธ์จาก discovery หรือ modern error ที่รู้จัก เช่น `UnsupportedProtocolVersionError` ก็ระบุได้ว่าเป็น modern server ถ้าเป็น error หรือ timeout ที่ไม่รู้จักว่าเป็น modern ก็อนุญาตให้ fallback ไปใช้ flow ของ 2025-11-25 `initialize` พฤติกรรมแบบ legacy เป็นโค้ดเพื่อความเข้ากันได้ ไม่ใช่ค่าเริ่มต้นของยุคใหม่

### ผลลัพธ์ต้องระบุชัดเจน

ทุกผลลัพธ์ของ core 2026-07-28 ต้องมี `resultType`:

- `complete` หมายความว่าการทำงานเสร็จแล้ว
- `input_required` หมายความว่า server ต้องการรอบ round trip อีกครั้งผ่านรูปแบบ Multi Round-Trip Requests core server จะส่งค่านี้กลับได้เฉพาะจาก `tools/call`, `resources/read` หรือ `prompts/get`

client ต้องถือว่าผลลัพธ์แบบ legacy ที่ไม่มี `resultType` เป็นผลลัพธ์ที่สมบูรณ์แล้ว

server ควรใส่ `io.modelcontextprotocol/serverInfo` ไว้ใน `_meta` ของทุกผลลัพธ์ identity นี้ server เป็นผู้รายงานเอง ใช้สำหรับแสดงผล logging และ debugging ไม่ใช่สำหรับการตัดสินใจด้านความปลอดภัย

ผลลัพธ์ของการ list และ read ยังมี `ttlMs` และ `cacheScope` ด้วย ลำดับ `tools/list` ที่กำหนดแน่นอน ร่วมกับ freshness hint ทำให้ client สามารถ cache ข้อมูล discovery ได้อย่างปลอดภัย และช่วยให้ prompt cache มีเสถียรภาพมากขึ้น `cacheScope: public` อนุญาตให้ cache ร่วมกันได้ ส่วน `private` จำกัดการนำกลับมาใช้ให้อยู่ในบริบทของผู้เรียกเท่านั้น

### wire format และ transport

MCP ใช้ JSON-RPC 2.0 ผ่าน stdio หรือ Streamable HTTP

- request ประกอบด้วย `jsonrpc`, `id`, `method` และ `params`
- response มี `id` ที่ตรงกัน และมีอย่างใดอย่างหนึ่งระหว่าง `result` หรือ `error`
- notification ไม่มี `id` และไม่คาดหวัง response

Streamable HTTP สมัยใหม่มี endpoint เดียวที่รับ POST แต่ละ JSON-RPC message จะมี POST ของตัวเอง request POST จะได้รับ JSON object หนึ่งชิ้น หรือ Server-Sent Events stream ที่ผูกกับ request และจบด้วย response สุดท้าย notification POST ที่ถูกยอมรับจะได้ HTTP 202 โดยไม่มี response body ใน core revision นี้ไม่ได้กำหนด notification จาก client ไป server บน Streamable HTTP

ใน 2026-07-28 ไม่มี MCP GET stream แบบอิสระ ไม่มี DELETE session endpoint ไม่มี `Mcp-Session-Id` และไม่มีการ replay `Last-Event-ID` การแจ้งเปลี่ยนแปลงแบบยาวใช้ `subscriptions/listen` POST ที่ response ยังเปิดค้างอยู่ในรูปของ SSE stream

### input จาก client โดยไม่มี request ที่ server เริ่มเอง

revision เก่าให้ server ส่ง request อย่าง `sampling/createMessage`, `roots/list` หรือ `elicitation/create` ผ่าน stream ได้ โปรโตคอลปัจจุบันใช้ Multi Round-Trip Requests แทน tool call, resource read หรือ prompt get ที่เข้าเงื่อนไข จะคืน `resultType: input_required` พร้อมอย่างน้อยหนึ่งใน `inputRequests` หรือ `requestState` client จะรวบรวม input ที่ถูกขอ แล้วส่ง method เดิมซ้ำโดยใช้ JSON-RPC ID ใหม่ พร้อม `inputResponses` ที่สอดคล้องกัน และส่ง `requestState` กลับไปตรงตามที่ได้รับมา ถ้าไม่มี `inputRequests` ใน response การส่งซ้ำจะไม่มี `inputResponses`

Roots, Sampling และ Logging ยังทำงานได้ แต่ถูก deprecated แล้ว ดังนั้นการพัฒนาใหม่ไม่ควรนำมาใช้ request ของ Roots หรือ Sampling ที่มีอยู่เดิมต้องเดินทางอยู่ภายใน MRTR `inputRequests` เสมอ ไม่ใช่เป็น JSON-RPC request จาก server ไป client แบบอิสระ ควรใช้ parameter ของไฟล์หรือไดเรกทอรีแบบชัดเจน resource URI การตั้งค่า server และการเชื่อมต่อโมเดล provider โดยตรง ใช้ stderr สำหรับ diagnostics ของ stdio และใช้ OpenTelemetry สำหรับ telemetry ระดับ production

```figure
mcp-nxm-collapse
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: ลงทะเบียน server surface

การลงทะเบียนยังคงเรียบง่าย แม้สัญญาของ request จะเปลี่ยนไปแล้ว:

```python
server = MCPServer("demo-server")

@server.tool(
    "add",
    "Add two integers.",
    {
        "type": "object",
        "properties": {
            "a": {"type": "integer"},
            "b": {"type": "integer"}
        },
        "required": ["a", "b"]
    }
)
def add(a: int, b: int) -> dict:
    return {"sum": a + b}
```

implementation ที่จัดส่งใน `code/main.py` ลงทะเบียน resource และ prompt เพิ่มด้วย โดยตั้งใจใช้ standard library เพื่อให้เห็นแต่ละ envelope ชัดเจน แทนที่จะปล่อยให้ SDK จัดการโปรโตคอลให้

### ขั้นที่ 2: แนบ metadata ไปกับทุก request

```python
def request(method, params=None):
    body_params = dict(params or {})
    body_params["_meta"] = {
        "io.modelcontextprotocol/protocolVersion": "2026-07-28",
        "io.modelcontextprotocol/clientCapabilities": {},
        "io.modelcontextprotocol/clientInfo": {
            "name": "demo-client",
            "version": "1.0.0"
        }
    }
    return {
        "jsonrpc": "2.0",
        "id": 1,
        "method": method,
        "params": body_params
    }
```

อย่าเก็บ metadata นี้ไว้แค่ในออบเจกต์ connection เพราะ server จะตรวจสอบมันในทุก request

### ขั้นที่ 3: ค้นหาก่อน list แบบไม่บังคับ

เรียก `server/discover` เลือก version ที่รองรับ แล้วจึงเรียก `tools/list` การเรียก `tools/list` โดยตรงก็ใช้ได้ ถ้าคุณรู้ version อยู่แล้วและจัดการ `-32022` ได้

demo จะคืนรายการ tool เรียงตามชื่อ และแนบ `ttlMs`, `cacheScope`, `resultType` กับ identity ของ server การเรียก tool จะคืนผลลัพธ์ที่สมบูรณ์และ cache ไม่ได้ เพราะเอาต์พุตอาจขึ้นกับ state ปัจจุบัน

### ขั้นที่ 4: แมป request เดียวกันไปยัง HTTP

POST ของ `tools/call` แบบ remote จะมี header ที่สะท้อน JSON-RPC body:

```http
POST /mcp HTTP/1.1
Content-Type: application/json
Accept: application/json, text/event-stream
MCP-Protocol-Version: 2026-07-28
Mcp-Method: tools/call
Mcp-Name: add
```

header `MCP-Protocol-Version` ต้องตรงกับ version ใน `_meta` `Mcp-Method` เป็นสิ่งที่ต้องมีในทุก JSON-RPC request และต้องตรงกับ `method` ส่วน `Mcp-Name` ต้องมีเฉพาะสำหรับ `tools/call`, `resources/read` และ `prompts/get` โดยต้องตรงกับชื่อ tool, URI ของ resource หรือชื่อ prompt ถ้า header ที่ต้องมีขาดหายหรือไม่ตรงกัน จะได้ HTTP 400 พร้อม code `-32020` ของ `HeaderMismatch`

### ขั้นที่ 5: บังคับใช้ความปลอดภัยนอก protocol state

- ตรวจสอบ authorization และ audience ในทุก HTTP request
- ผูก local server ไว้กับ localhost และตรวจสอบ `Origin` บน Streamable HTTP
- ทำเครื่องหมาย tool ที่เปลี่ยนแปลงข้อมูลด้วย `destructiveHint: true` และต้องให้ host อนุมัติ
- ส่งขอบเขตของไดเรกทอรีและไฟล์แบบชัดเจน แทนการพึ่ง Roots ที่ deprecated แล้ว
- ถือว่า resources และเอาต์พุตของ tool เป็นข้อมูลที่ไม่น่าเชื่อถือ
- สงวน stdout ไว้สำหรับ JSON-RPC ใน stdio และเขียน diagnostics ไปที่ stderr

## ลองใช้งาน (Use It)

รันบทเรียนจากไดเรกทอรีของมัน:

```bash
python3 code/main.py
npx tsx code/main.ts
cd code
python3 -m unittest discover tests -v
```

บรรทัดแรกควรรายงานการค้นพบ `demo-server` ที่ protocol `2026-07-28` จากนั้นให้ตรวจสอบ `MCPClient.request` มันสร้าง `_meta` ขึ้นใหม่สำหรับทุกการเรียก ลองลบ metadata ออกจาก request หนึ่ง แล้วสังเกตว่า server ปฏิเสธมัน

## นำขึ้นใช้งานจริง (Ship It)

`outputs/skill-mcp-server-designer.md` เปลี่ยนโดเมนหนึ่งให้เป็นการออกแบบ MCP แบบ stateless เกณฑ์การยอมรับของมันต้องการผลลัพธ์จาก discovery นโยบาย metadata ต่อ request, รายการที่กำหนดแน่นอนและรองรับ cache, handle ของ state ที่ระบุชัดเจน, transport header, authorization และกฎการอนุมัติ
## ดำเนินการต่อกับ MCP แบบเจาะลึก (Continue the MCP Deep Dive)

บทเรียนนี้ให้โมเดลของโปรโตคอล ส่วนที่ 13 จะแยกขอบเขตการใช้งานจริงสี่จุดออกเป็นบทเรียนการสร้างและตรวจสอบแยกกัน ดังนี้

1. [MCP Tool Contracts and Content](../../../13-tools-and-protocols/28-mcp-tool-contracts-and-content/docs/en.md) ครอบคลุม closed input schema, structured content, routing metadata, opaque pagination, completion authorization และความแตกต่างระหว่าง protocol error กับ tool-domain error
2. [MCP Reliability, Cancellation, and Flow Control](../../../13-tools-and-protocols/29-mcp-reliability-cancellation-and-flow-control/docs/en.md) ครอบคลุมการยกเลิก request, การยกเลิก durable task, deadline, idempotency, backpressure, proxy buffering และพฤติกรรม reconnect
3. [MCP Registry Supply Chain, Admission, Drift, and Rollback](../../../13-tools-and-protocols/30-mcp-registry-supply-chain-and-drift/docs/en.md) ครอบคลุม namespace proof, artifact provenance, immutable pin, live drift, สถานะของ Registry, admission evidence และ rollback
4. [MCP Conformance Engineering](../../../13-tools-and-protocols/31-mcp-conformance-versioning-and-operations/docs/en.md) ครอบคลุม golden และ negative wire transcript, strict version era, SDK differential, proxy evidence, redaction, health gate และ release rollback

ให้ทำตามลำดับเมื่อเซิร์ฟเวอร์ต้องข้ามขอบเขตของทีมหรือความไว้วางใจ โดยรวมแล้วบทเรียนเหล่านี้พาคุณจาก “method ทำงานได้” ไปสู่ “contract ยังปลอดภัยและตรวจสอบได้ตลอดการ deploy”

## แบบฝึกหัด (Exercises)

1. เพิ่ม tool `subtract` และยืนยันว่า `tools/list` ยังเรียงตามตัวอักษรอยู่
2. ลบ protocol-version key แล้วตรวจสอบว่าได้ Invalid Params (`-32602`) จากนั้นส่ง `2025-11-25` ซึ่งเป็นเวอร์ชันที่รูปแบบถูกต้องแต่ไม่รองรับ ตรวจสอบ `-32022` ยืนยันว่า `requested` ส่ง revision นั้นกลับมา แล้วเลือกจาก `supported`
3. เพิ่ม `draftId` ที่เซิร์ฟเวอร์สร้างให้กับ operation ประเภท create แล้วกำหนดให้เป็น argument ที่ต้องส่งเมื่อเรียก update อธิบายว่าเหตุใดนี่คือ application state ไม่ใช่ protocol session
4. ให้ tool ที่ต้องขอการยืนยันจากผู้ใช้ส่ง `input_required` กลับมา แล้วเรียก call เดิมซ้ำโดยใช้ ID ใหม่, รายการ `inputResponses` และ `requestState` ตรงตามที่กำหนด แทนที่จะสร้าง JSON-RPC request จากเซิร์ฟเวอร์ไปยังไคลเอนต์ขึ้นเอง
5. ร่าง stdio client ที่รองรับสองยุค ให้ถือว่า result หรือ modern error ที่รู้จักเป็นแบบ modern และอนุญาตให้ fallback ไปยัง `initialize` เฉพาะเมื่อเกิด error ที่ไม่รู้จักหรือ timeout

## คำศัพท์สำคัญ (Key Terms)

| Term | What people say | What it actually means |
|------|-----------------|------------------------|
| MCP | "Tool protocol for LLMs" | โปรโตคอล JSON-RPC สำหรับการค้นหาเซิร์ฟเวอร์, tools, resources, prompts และ extensions |
| Host | "The AI app" | เป็นเจ้าของโมเดลและ UI และเมาต์ MCP client ตั้งแต่หนึ่งตัวขึ้นไป |
| Client | "The connector" | สื่อสารด้วย MCP กับเซิร์ฟเวอร์หนึ่งตัวในนามของ host |
| Stateless MCP | "No session" | ทุก request มี version และ capabilities มาด้วย ไม่มี protocol state ที่ผูกกับ connection |
| `server/discover` | "Capability probe" | method ที่เซิร์ฟเวอร์ต้องมี ใช้ประกาศ versions, capabilities และ identity |
| `resultType` | "Result state" | ระบุว่า result นั้นเป็น `complete` หรือ `input_required` |
| State handle | "Workflow id" | identifier ของ application ที่เซิร์ฟเวอร์สร้างขึ้น ส่งผ่านเป็น argument ธรรมดา |
| Streamable HTTP | "Remote transport" | endpoint POST เดียวที่ตอบกลับด้วย JSON หรือ SSE ที่จำกัดอยู่ใน request นั้น |
| MRTR | "Ask and retry" | input request ที่ฝังอยู่ใน result แล้วตามด้วยการ retry operation เดิม |

## อ่านเพิ่มเติม (Further Reading)

- [MCP 2026-07-28 key changes](https://modelcontextprotocol.io/specification/2026-07-28/changelog)
- [MCP server discovery](https://modelcontextprotocol.io/specification/2026-07-28/server/discover)
- [MCP Streamable HTTP](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http)
- [MCP Multi Round-Trip Requests](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr)
- [MCP deprecated features](https://modelcontextprotocol.io/specification/2026-07-28/deprecated)
