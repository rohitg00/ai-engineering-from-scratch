# MCP Transports: stdio และ Stateless Streamable HTTP (MCP Transports: stdio and Stateless Streamable HTTP)

> Transport ทำหน้าที่ขนส่งข้อความ MCP ไม่ได้จัดหา protocol state ที่ขาดหายไปให้ ใน `2026-07-28` ทั้ง stdio แบบ local และ Streamable HTTP แบบ remote ต่างขนส่งคำขอที่บรรจุข้อมูลอธิบายตัวเองไว้ครบ

**Type:** Learn
**Languages:** Python, TypeScript
**Prerequisites:** Phase 13, Lessons 07 and 08
**Time:** ~65 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- เลือก stdio สำหรับ child process ที่รันในเครื่อง และเลือก Streamable HTTP สำหรับ network service
- เขียน contract ของ Streamable HTTP รูปแบบใหม่ที่มี endpoint เดียวและรับเฉพาะ POST
- ทำให้ header ของ MCP version, method และ name ตรงกับ JSON-RPC body และตรวจสอบความถูกต้องของ header เหล่านั้น
- ส่งมอบ SSE ที่ผูกกับคำขอแต่ละรายการ และ stream อายุยาวที่ `subscriptions/listen` ได้อย่างถูกต้อง
- ย้าย deployment ที่ใช้ session-based และ HTTP+SSE รุ่นเดิม โดยไม่นำพฤติกรรมแบบเดิมมาเสนอเป็นแบบใหม่

## ปัญหา (The Problem)

Streamable HTTP รุ่นก่อนหน้ารวมการเจรจา protocol เข้ากับพฤติกรรมของ connection และ session เซิร์ฟเวอร์สามารถออก `Mcp-Session-Id`, เปิด GET stream แบบ standalone, รับ DELETE เพื่อยุติ session และ resume SSE ด้วย `Last-Event-ID` ได้

MCP `2026-07-28` ตัดกลไกเหล่านั้นออกจาก wire รูปแบบใหม่ คำขอแต่ละรายการสามารถไปถึง worker ที่ทำงานปกติตัวใดก็ได้ เพราะ protocol version และ client capabilities ถูกส่งมาใน request body HTTP header จะคัดลอกบางฟิลด์เพื่อใช้ทำ routing และ policy แต่เซิร์ฟเวอร์จะตรวจสอบ header เหล่านั้นกับ body ก่อนการทำงานทุกครั้ง

ผลลัพธ์คือขยายระบบได้ง่ายขึ้นและให้เหตุผลเกี่ยวกับระบบได้ง่ายขึ้น แต่ก็หมายความว่า เซิร์ฟเวอร์ที่สอน 2025 transport ว่าเป็นของปัจจุบัน กำลังสอนโมเดลความล้มเหลวและความปลอดภัยที่ผิด

## แนวคิดหลัก (The Concept)

### stdio

การผูกกับ stdio ใช้สำหรับ subprocess ที่ client เป็นผู้เปิดขึ้น:

- Client เขียน JSON-RPC message ที่เป็น UTF-8 หนึ่งข้อความต่อหนึ่งบรรทัดไปยัง stdin
- Server เขียน JSON-RPC message ที่เป็น UTF-8 หนึ่งข้อความต่อหนึ่งบรรทัดไปยัง stdout
- Server เขียน diagnostics ไปยัง stderr
- Server ปิดตัวทันทีเมื่อได้รับ EOF บน stdin
- ทุกคำขอรูปแบบใหม่ต้องบรรจุ version และ client capabilities ไว้ใน `params._meta`

Process อาจทำงานต่อเนื่องสำหรับการเรียกหลายครั้ง แต่ไม่ใช่ protocol session รูปแบบใหม่ หาก process ออกไปโดยไม่คาดคิด คำขอที่กำลังดำเนินอยู่จะสูญหาย ให้เริ่ม process ใหม่ ค้นหาความสามารถ แสดงรายการใหม่ เปิด subscription ใหม่ และลองทำซ้ำกับ operation ที่ปลอดภัยด้วย request id ใหม่

### Streamable HTTP ใน 2026-07-28

เซิร์ฟเวอร์รูปแบบใหม่เปิด MCP endpoint เพียงหนึ่งจุด เช่น `/mcp` ที่รับ POST

JSON-RPC request หรือ notification ทุกรายการคือ HTTP POST ใหม่หนึ่งครั้ง โดย body บรรจุ JSON-RPC message หนึ่งข้อความ Client ไม่ส่ง JSON-RPC response กลับไปยังเซิร์ฟเวอร์

สำหรับ request เซิร์ฟเวอร์จะตอบกลับด้วยอย่างใดอย่างหนึ่งดังนี้:

- `Content-Type: application/json` ที่มี JSON-RPC response หนึ่งรายการ; หรือ
- `Content-Type: text/event-stream` ที่มี notification ซึ่งเกี่ยวข้องกับคำขอนั้น ตามด้วย JSON-RPC response สุดท้าย

สำหรับ notification ที่ได้รับการยอมรับ เซิร์ฟเวอร์จะตอบกลับด้วย `202 Accepted` โดยไม่มี body

Client ประกาศว่ารองรับ response ทั้งสองประเภท:

```http
Accept: application/json, text/event-stream
```

### POST-only หมายถึง POST เท่านั้นจริง ๆ

Streamable HTTP รูปแบบใหม่ไม่มี GET stream แบบ standalone และไม่มี endpoint DELETE สำหรับ session

- `GET /mcp` ตอบกลับด้วย `405 Method Not Allowed`
- `DELETE /mcp` ตอบกลับด้วย `405 Method Not Allowed`
- `Mcp-Session-Id` จะถูกละเว้น และจะไม่ถูกออกให้หรือส่งกลับ
- `Last-Event-ID` จะถูกละเว้น เพราะ stream รูปแบบใหม่ไม่สามารถ resume ได้

หาก request-scoped stream ขาดก่อนได้ response สุดท้าย client ได้สูญเสียคำขอที่กำลังดำเนินอยู่รายการนั้นไป หากการลองใหม่ปลอดภัย client อาจส่งคำขอใหม่ด้วย JSON-RPC id ใหม่ แต่ห้ามพยายาม resume stream

### การตรวจสอบ Origin

เซิร์ฟเวอร์ตรวจสอบ `Origin` ของ connection ที่เข้ามาเพื่อป้องกัน DNS rebinding หาก header มีอยู่และไม่ได้รับอนุญาตอย่างชัดเจน ให้ตอบกลับด้วย `403 Forbidden` Client ที่ไม่ใช่เบราว์เซอร์อาจไม่ส่ง `Origin` ได้ ซึ่ง official transport rules อนุญาตไว้

เซิร์ฟเวอร์แบบ local ควร bind ไปที่ `127.0.0.1` ไม่ใช่ทุก interface บริการเครือข่ายยังคงต้องมีการยืนยันตัวตนและการอนุญาตสิทธิ์ในทุกคำขอ การตรวจสอบ Origin ไม่ใช่การยืนยันตัวตน

ให้ใช้การจับคู่ origin แบบตรงตัวหลังจากจัดรูปแบบ configuration ให้เป็น canonical แล้ว การตรวจสอบแบบ prefix เช่น `origin.startswith("https://trusted.example")` ไม่ปลอดภัย เพราะอาจยอมรับ suffix ที่ผู้โจมตีควบคุมได้

### HTTP metadata headers ที่จำเป็น

ทุก POST request รูปแบบใหม่ต้องมี:

```http
MCP-Protocol-Version: 2026-07-28
Mcp-Method: tools/call
Mcp-Name: notes_search
```

กฎของ header:

- `MCP-Protocol-Version` เป็นสิ่งจำเป็นและต้องเท่ากับ `params._meta.io.modelcontextprotocol/protocolVersion`
- `Mcp-Method` เป็นสิ่งจำเป็นและต้องเท่ากับ `method` ของ JSON-RPC
- `Mcp-Name` เป็นสิ่งจำเป็นสำหรับ `tools/call`, `resources/read` และ `prompts/get`
- `Mcp-Name` เท่ากับ `params.name` หรือ `params.uri` สำหรับ `resources/read`
- ค่าของ header มีความแตกต่างตามตัวพิมพ์ใหญ่-เล็ก แม้ชื่อ header จะไม่แตกต่างก็ตาม

ค่า `Mcp-Name` ที่ไม่ปลอดภัยหรือไม่ใช่ ASCII ให้ใช้ UTF-8 Base64 sentinel ตามรูปแบบที่แน่นอนดังนี้:

```text
=?base64?{Base64EncodedValue}?=
```

เซิร์ฟเวอร์ต้อง decode ค่านั้นก่อนนำไปเปรียบเทียบกับ body

หาก mirrored header หายไป รูปแบบไม่ถูกต้อง หรือไม่ตรงกัน ให้ตอบกลับด้วย HTTP `400` พร้อม JSON-RPC code `-32020` หาก header และ body ระบุ version ที่เซิร์ฟเวอร์ไม่รองรับตรงกัน ให้ตอบกลับด้วย HTTP `400` พร้อม `-32022` และ error data ที่แน่นอน เช่น `{"supported":["2026-07-28"],"requested":"2027-01-01"}`

หาก method รูปแบบใหม่ที่ไม่รู้จัก ให้ตอบกลับด้วย HTTP `404` พร้อม JSON-RPC `-32601` JSON-RPC body มีความสำคัญ เพราะ dual-era client ใช้มันเพื่อแยกความแตกต่างระหว่าง error รูปแบบใหม่กับการที่ endpoint รุ่นเดิมไม่พบ path

### SSE ที่ผูกกับคำขอ

เซิร์ฟเวอร์อาจเลือกใช้ SSE สำหรับคำขอที่ใช้เวลานานหนึ่งรายการ:

```text
POST tools/call id=41
  <- notifications/progress related to id=41
  <- notifications/progress related to id=41
  <- JSON-RPC response id=41
stream closes
```

เซิร์ฟเวอร์ต้องไม่ส่ง JSON-RPC request ที่เป็นอิสระบน stream นี้ การโต้ตอบแบบ sampling, elicitation และ roots ใช้ผลลัพธ์จาก Multi Round-Trip Request การปิด response stream จะยกเลิกคำขอนั้น

ห้ามเพิ่ม SSE event id เพื่อ replay การ resume ด้วย `Last-Event-ID` ไม่ได้อยู่ใน revision รูปแบบใหม่

### การเปลี่ยนแปลงอายุยาวใช้ subscriptions/listen

การแจ้งเตือนการเปลี่ยนแปลงใช้คำขอที่ client เป็นผู้เปิด ไม่ใช่ GET แบบ standalone:

```json
{
  "jsonrpc": "2.0",
  "id": "listen-1",
  "method": "subscriptions/listen",
  "params": {
    "notifications": {
      "toolsListChanged": true,
      "resourceSubscriptions": ["notes://note-1"]
    },
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientCapabilities": {},
      "io.modelcontextprotocol/clientInfo": {
        "name": "course-client",
        "version": "1.0.0"
      }
    }
  }
}
```

POST response เป็น SSE stream อายุยาว ข้อความ protocol แรกคือ `notifications/subscriptions/acknowledged` การตอบรับ การแจ้งเตือนการเปลี่ยนแปลงทุกรายการ และผลลัพธ์สุดท้ายจะบรรจุ `io.modelcontextprotocol/subscriptionId` ไว้ใน `_meta` ซึ่งเท่ากับ id ของคำขอ listen เซิร์ฟเวอร์อาจส่ง SSE comment เป็น keepalive ได้ เมื่อ stream ขาดหาย client จะส่ง `subscriptions/listen` ใหม่พร้อม request id ใหม่ และดึงข้อมูลที่เกี่ยวข้องใหม่

`resources/subscribe` และ `resources/unsubscribe` เป็นของยุคเดิม ห้ามใช้ในการเชื่อมต่อรูปแบบใหม่

### สถานะของแอปพลิเคชันแบบชัดเจน

การตัด protocol session ออกไม่ได้ห้าม workflow ที่มีสถานะ เซิร์ฟเวอร์อาจออก opaque state handle และส่งกลับเป็น tool result ปกติ client จะส่ง handle นั้นเป็น argument แบบชัดเจนในการเรียกครั้งต่อ ๆ ไป

ผูก handle เข้ากับ principal ที่ยืนยันตัวตนแล้ว ทำให้คาดเดาไม่ได้ กำหนดวันหมดอายุ และอนุญาตสิทธิ์ทุกครั้งที่มีการใช้งาน วิธีนี้ทำให้สถานะมองเห็นได้ในระดับแอปพลิเคชัน แทนที่จะซ่อนไว้ในการผูกกับ transport

ความล้มเหลวที่เกิดจากสถานะซ่อนของ replica เกิดขึ้นตามกลไกดังนี้:

1. คำขอ A ไปถึง replica 1 และสร้าง draft ไว้ในหน่วยความจำของ process นั้น
2. Response ไม่ได้ส่ง draft handle กลับมา เพราะการ implement สมมติว่า connection เป็นตัวระบุ draft
3. คำขอ B เป็น POST ใหม่ และไปถึง replica 2
4. Replica 2 มี protocol metadata ที่ถูกต้อง แต่ไม่มีวิธีระบุหรือโหลด draft ทำให้ workflow ล้มเหลว หรืออ่าน object ภายในเครื่องที่ผิด
5. Sticky routing ดูเหมือนจะแก้อาการได้ จนกระทั่งการรีสตาร์ท การ rollout การ reschedule หรือ failover ทำให้คำขอถัดไปย้ายที่

ขอบเขตที่ถูกต้องมีสองส่วน บริบทของ protocol อยู่ในแต่ละคำขอ ส่วนสถานะของแอปพลิเคชันที่ทนทานอยู่ใน shared store ภายใต้ server-minted handle ที่ส่งกลับให้ client คำเรียกถัดไปส่ง handle นั้นมา replica ใดก็ได้โหลด record เดียวกัน และการอนุญาตสิทธิ์ผูก record เข้ากับ principal และ tenant ที่ยืนยันตัวตนแล้ว Replica memory อาจ cache record ได้ แต่ไม่สามารถเป็นสำเนาเดียวที่ความถูกต้องต้องพึ่งพาได้

เลือกกลไกสถานะตามอายุการใช้งาน ตัวแปรระดับ request ใช้ได้กับการเรียกหนึ่งครั้ง continuation ของ MRTR ระยะสั้นอาจใช้ `requestState` ที่มีการป้องกันความสมบูรณ์ของข้อมูลได้ draft หรือ durable task ต้องมี handle ที่ชัดเจน พร้อม shared persistence, การหมดอายุ, การควบคุม concurrency และ idempotency ไม่มีวัตถุใดในนี้เป็น MCP protocol session

### ความเข้ากันได้ของ HTTP แบบ dual-era

Client ที่รองรับทั้งเซิร์ฟเวอร์รูปแบบใหม่และรูปแบบเดิม จะลอง POST รูปแบบใหม่ก่อน หากได้รับ HTTP `400`, `404` หรือ `405` ให้ตรวจสอบ body:

- JSON-RPC error รูปแบบใหม่ที่รู้จักพิสูจน์ได้ว่าเซิร์ฟเวอร์เป็นรูปแบบใหม่ ให้แก้ไขคำขอหรือลองใหม่ด้วย version ที่ประกาศไว้ ห้าม downgrade
- Body ว่างเปล่าหรือ response ที่ไม่รู้จักอาจบ่งชี้ว่าเป็นเซิร์ฟเวอร์ HTTP+SSE รุ่นเดิม จึงค่อยลอง GET endpoint แบบเดิม และคาดหวัง event `endpoint` ของรุ่นเดิม

เซิร์ฟเวอร์สามารถรองรับทั้งสองยุคระหว่างการย้ายระบบได้ โดย route metadata รูปแบบใหม่ไปยังการ implement แบบ POST-only ที่เป็นรูปแบบใหม่ และเก็บ legacy endpoint แยกไว้สำหรับ client รุ่นเดิม ห้ามอธิบาย legacy GET, DELETE, session id หรือพฤติกรรม replay ว่าเป็นส่วนหนึ่งของ `2026-07-28`

```figure
tp-transport-handshake
```

## การใช้งาน (Use It)

`code/main.py` implement เซิร์ฟเวอร์ Streamable HTTP รูปแบบใหม่แบบจำกัดขอบเขต ด้วย Python standard library โดยตรวจสอบ Origin และ mirrored headers, ละเว้น session header ที่ถูกตัดออกแล้ว, ตอบกลับเป็น JSON สำหรับการเรียกปกติ และแสดง SSE stream แบบจำกัดของ `subscriptions/listen`

```bash
cd code
python3 main.py --probe
npx tsx main.ts --probe
python3 -m unittest discover tests -v
```

Probe ตรวจสอบสิ่งต่อไปนี้:

- Origin ที่ไม่ถูกต้องจะถูกปฏิเสธ;
- การค้นหาความสามารถสำเร็จโดยไม่มี session id;
- `Mcp-Session-Id` และ `Last-Event-ID` ถูกละเว้น;
- header ไม่ตรงกันจะได้ `-32020`;
- version ที่ไม่รองรับจะได้ `-32022` พร้อม `supported` และ `requested` ที่ถูกต้องตามที่กำหนด;
- notification ที่ไม่มี id และได้รับการยอมรับจะได้ HTTP `202` โดยไม่มี body;
- GET และ DELETE จะได้ `405`;
- `subscriptions/listen` เป็น POST response stream ที่การตอบรับ การแจ้งเตือน และผลลัพธ์สุดท้ายบรรจุ subscription id ของมัน

## การส่งมอบ (Ship It)

บทเรียนนี้ส่งมอบ `outputs/skill-mcp-transport-migrator.md` ลบ protocol session รูปแบบใหม่ออก เพิ่มการตรวจสอบความถูกต้องระหว่าง header กับ body แทนที่ GET แบบ standalone ด้วย `subscriptions/listen` และเก็บ legacy bridge ใด ๆ ไว้แยกออกอย่างชัดเจน
## แบบฝึกหัด (Exercises)

1. ลบ `Mcp-Method` ออกจาก POST ยืนยัน HTTP `400` และ error `-32020`
2. ส่ง version ใน header และ body ที่ตรงกัน `2027-01-01` ยืนยัน HTTP `400` error `-32022` และข้อมูล `{"supported":["2026-07-28"],"requested":"2027-01-01"}` ที่ตรงกันทุกประการ
3. ส่ง Base64 sentinel `Mcp-Name` สำหรับ resource URI ที่ไม่ใช่ ASCII ยืนยันว่าค่าที่ decode แล้วถูกเปรียบเทียบกับ `params.uri`
4. ตัด finite listen stream ก่อนถึง response สุดท้าย แล้วส่งคำขอใหม่พร้อม JSON-RPC id ใหม่ และดึง tools ใหม่
5. เพิ่ม workflow handle แบบชัดเจนให้กับ ping tool แล้วผูกกับ authorization subject โดยไม่ใช้ connection affinity

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | ความหมาย |
|------|---------|
| stdio | JSON-RPC แบบคั่นด้วยบรรทัดใหม่ ผ่าน subprocess ที่ client เป็นผู้เรียกใช้ |
| Streamable HTTP | endpoint เดียว โดยแต่ละ message ในรูปแบบใหม่คือ POST ใหม่หนึ่งครั้ง |
| Request-scoped SSE | stream ของ POST response ที่มี notification ที่เกี่ยวข้องและ response สุดท้าย |
| `subscriptions/listen` | POST request แบบอายุยาวสำหรับการแจ้งการเปลี่ยนแปลงที่ผู้ใช้เลือกรับ (opted-in) |
| Header mismatch | HTTP `400` และ JSON-RPC `-32020` เมื่อ header ที่สะท้อนกันไม่ตรงกับ body |
| Origin validation | การป้องกัน DNS rebinding สำหรับการเชื่อมต่อขาเข้า ไม่ใช่การยืนยันตัวตน |
| Explicit state handle | application token ที่ส่งเป็น argument ธรรมดา แทนการซ่อนไว้เป็น session state |
| Legacy bridge | พฤติกรรมจากยุคก่อนที่แยกออกมา เก็บไว้เพื่อความเข้ากันได้เท่านั้น |

## อ่านเพิ่มเติม (Further Reading)

- [ภาพรวม MCP Transport](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports)
- [การขนส่ง stdio ของ MCP](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/stdio)
- [MCP Streamable HTTP](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http)
- [การสมัครรับข้อมูล MCP](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/subscriptions)
- [บันทึกการเปลี่ยนแปลง MCP 2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28/changelog)
