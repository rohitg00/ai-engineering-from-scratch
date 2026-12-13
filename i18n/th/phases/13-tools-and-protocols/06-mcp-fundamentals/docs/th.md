# พื้นฐาน MCP: คำขอแบบ Stateless และ JSON-RPC (MCP Fundamentals: Stateless Requests and JSON-RPC)

> MCP ยุคใหม่ไม่มี handshake และไม่มี protocol session แต่ละคำขอต้องมีข้อมูลเพียงพอที่จะถูกเข้าใจ ถูกอนุญาต ถูกส่งต่อ และถูกลองใหม่ได้ด้วยตัวเอง

**Type:** Learn
**Languages:** Python, TypeScript
**Prerequisites:** Phase 13, Lessons 01 through 05
**Time:** ~55 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- แยกความแตกต่างระหว่าง primitives ฝั่งเซิร์ฟเวอร์ของ MCP กับ features ฝั่งไคลเอนต์
- เขียน JSON-RPC 2.0 request และ response ที่ถูกต้องสำหรับ MCP `2026-07-28`
- แนบ protocol version, client capabilities และ client identity ไปกับทุกคำขอ
- ใช้ `server/discover` และจัดการ `UnsupportedProtocolVersionError` โดยไม่ต้องมี handshake
- ติดตามคำขอที่เป็นอิสระหนึ่งคำขอตั้งแต่การตรวจสอบจนถึงผลลัพธ์ที่สมบูรณ์

## ปัญหา (The Problem)

เซิร์ฟเวอร์ MCP อาจรับคำขอสองคำขอติดกันจากไคลเอนต์ที่ต่างกัน ที่มี capabilities ต่างกัน บน process หรือ HTTP worker เดียวกันได้ ถ้าเซิร์ฟเวอร์จำสิ่งที่คำขอก่อนหน้าประกาศไว้ มันอาจใช้สิทธิ์ผิด หรือส่ง wire shape ผิดกลับไปได้

MCP `2026-07-28` กำจัดความคลุมเครือนี้ แกนของโปรโตคอลเป็น stateless เซิร์ฟเวอร์ต้องตัดสินใจว่าจะจัดการคำขอปัจจุบันอย่างไรจากตัวคำขอปัจจุบันเอง ไม่ใช่จากประวัติการเชื่อมต่อ

สิ่งนี้เปลี่ยนวิธีคิดของเรา ลำดับเดิมคือเชื่อมต่อก่อน ทำ handshake ตามด้วยการทำงาน ส่วนลำดับสมัยใหม่ง่ายกว่า:

1. ไคลเอนต์ส่งคำขอที่บรรยายตัวเองได้
2. เซิร์ฟเวอร์ตรวจสอบ version และ capabilities ของคำขอนั้น
3. เซิร์ฟเวอร์จัดการ method
4. เซิร์ฟเวอร์ส่งผลลัพธ์ที่มี type หรือ JSON-RPC error กลับมา

คำขอถัดไปจะทำซ้ำขั้นตอนเดิมตั้งแต่ต้น

## แนวคิด (The Concept)

### Primitives ของเซิร์ฟเวอร์

เซิร์ฟเวอร์ MCP เปิดเผย primitives หลักสามอย่าง:

1. **Tools** คือ action ที่ model เป็นผู้ควบคุม ค้นพบด้วย `tools/list` และเรียกใช้ด้วย `tools/call`
2. **Resources** คือข้อมูลที่ระบุด้วย URI ค้นพบด้วย `resources/list` และดึงข้อมูลด้วย `resources/read`
3. **Prompts** คือ template ที่นำกลับมาใช้ซ้ำได้ ค้นพบด้วย `prompts/list` และ render ด้วย `prompts/get`

Roots, sampling และ logging ยังคงอยู่ใน schema ของ `2026-07-28` เพื่อความเข้ากันได้ แต่ถูกประกาศว่า deprecated แล้ว การ implement ใหม่ควรใช้ tool หรือ resource inputs แบบชัดเจนสำหรับ roots, ใช้ API ของ model provider โดยตรงสำหรับ sampling และใช้ stderr หรือ OpenTelemetry สำหรับ logging Elicitation ยังใช้ได้ผ่าน Multi Round-Trip Requests ซึ่งเซิร์ฟเวอร์จะส่ง input request กลับมา แล้วไคลเอนต์ retry operation เดิม เซิร์ฟเวอร์ MCP ยุคใหม่จะไม่เริ่ม JSON-RPC request อิสระด้วยตัวเองเด็ดขาด

### Envelope ของ JSON-RPC

MCP ใช้ JSON-RPC 2.0:

- Request: `{jsonrpc, id, method, params}`
- Response: `{jsonrpc, id, result}` หรือ `{jsonrpc, id, error}`
- Notification: `{jsonrpc, method, params}` โดยไม่มี `id`

`id` ของ request ใช้จับคู่ response หนึ่งตัวเข้ากับ request นั้น แต่ไม่ได้สร้าง protocol session

### Metadata ของคำขอที่จำเป็น

ทุกคำขอ MCP ยุคใหม่ต้องมี object `_meta` อยู่ภายใน `params`:

```json
{
  "jsonrpc": "2.0",
  "id": 7,
  "method": "tools/list",
  "params": {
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

protocol version และ client capabilities เป็นสิ่งที่ต้องมี ส่วน client identity แนะนำให้ใส่ ข้อมูลนี้เป็นข้อมูลที่ไคลเอนต์รายงานเองสำหรับการแสดงผลและ debug ไม่ใช่ credential ด้านความปลอดภัย

เซิร์ฟเวอร์จะอนุมานค่าเหล่านี้จากคำขอก่อนหน้า จาก stdio process, จาก HTTP connection หรือจาก transport header เพียงอย่างเดียวไม่ได้

### ผลลัพธ์ที่สมบูรณ์และ identity ของเซิร์ฟเวอร์

ผลลัพธ์ MCP ยุคใหม่ที่สำเร็จทุกตัวต้องมี `resultType` ผลลัพธ์สุดท้ายปกติใช้ `"complete"` เซิร์ฟเวอร์ควรระบุตัวเองใน metadata ของผลลัพธ์ด้วย:

```json
{
  "jsonrpc": "2.0",
  "id": 7,
  "result": {
    "resultType": "complete",
    "tools": [],
    "ttlMs": 30000,
    "cacheScope": "public",
    "_meta": {
      "io.modelcontextprotocol/serverInfo": {
        "name": "notes-server",
        "version": "1.0.0"
      }
    }
  }
}
```

`tools/list`, `resources/list`, `prompts/list`, `resources/templates/list`, `resources/read` และ `server/discover` เป็นผลลัพธ์ที่ cache ได้ ผลลัพธ์เหล่านี้มี `ttlMs` และ `cacheScope` ค่าเริ่มต้นที่ปลอดภัยคือ `ttlMs: 0` และ `cacheScope: "private"` รายการใน list ควรเรียงลำดับแบบ deterministic เพื่อให้ response ที่เทียบเท่ากันได้ cache key และ model context ที่คงที่

### Discovery โดยไม่ต้องมี handshake

เซิร์ฟเวอร์ MCP ยุคใหม่ทุกตัวต้อง implement `server/discover` ไคลเอนต์อาจเรียกก่อน method อื่นเพื่อดึงข้อมูลต่อไปนี้:

- `supportedVersions`
- `capabilities` ของเซิร์ฟเวอร์
- `instructions` การใช้งาน (ไม่บังคับ)
- identity ของเซิร์ฟเวอร์ใน result `_meta`
- cache hints

Discovery มีประโยชน์ แต่ไม่ใช่ด่านตรวจ ไคลเอนต์ส่ง `tools/list` เป็นคำขอแรกได้เลย เพราะคำขอนั้นมี protocol version และ capabilities ของตัวเองอยู่แล้ว

ถ้า version ที่ร้องขอไม่รองรับ เซิร์ฟเวอร์จะส่ง JSON-RPC code `-32022` พร้อม:

```json
{
  "requested": "2027-01-01",
  "supported": ["2026-07-28"]
}
```

ไคลเอนต์เลือก version ยุคใหม่ที่ทั้งสองฝ่ายรองรับร่วมกัน แล้ว retry ด้วย JSON-RPC request id ใหม่

### วงจรชีวิตของคำขอหนึ่งครั้ง

ติดตามคำขอ MCP ยุคใหม่ตามลำดับนี้:

1. Parse envelope ของ JSON-RPC หนึ่งตัว
2. ยืนยันว่า `jsonrpc` เป็น `"2.0"`, มี `id`, `method` เป็น string และ `params` เป็น object
3. ต้องมี version string และ capability object ใน `params._meta` metadata ที่ผิดรูปแบบหรือหายไปถือเป็น `-32602`
4. ที่ขอบเขตของ HTTP ให้เทียบ version, method และ name header ที่เกี่ยวข้องกับ body ถ้าไม่ตรงกันถือเป็น `-32020` แม้ว่าค่า version อย่างน้อยหนึ่งค่าจะไม่รองรับก็ตาม
5. เมื่อยืนยันว่าตรงกันแล้ว ให้ปฏิเสธ version ที่ตรงกันแต่ไม่รองรับด้วย `-32022`
6. ตรวจ capabilities ที่จำเป็น แล้ว route ตาม `method` และตรวจสอบ argument ของ method
7. ยืนยันตัวตนและตรวจสอบสิทธิ์ของ operation ที่เฉพาะเจาะจงก่อนที่ handler จะทำงาน
8. ส่งผลลัพธ์ที่สมบูรณ์พร้อม identity ของเซิร์ฟเวอร์
9. ลืม protocol metadata ที่ผูกกับคำขอนั้น

ลำดับนี้ป้องกันไม่ให้สององค์ประกอบตีความการเรียกเดียวกันต่างกัน Gateway ต้องไม่อนุญาต `Mcp-Name: notes.read` ในขณะที่ origin กำลัง execute `params.name: notes.delete` ลำดับนี้ยังแยกหลักฐานของ malformed input, header ที่สับสน การเจรจา version, capability ที่ไม่ผ่าน การอนุญาตสิทธิ์ และ handler ที่ล้มเหลวออกจากกันอย่างชัดเจน

การปิด stdin หรือ HTTP response จบเพียงการทำงานของ transport ไม่ได้ยุติ protocol session เพราะ MCP ยุคใหม่ไม่มี protocol session

### ความเข้ากันได้กับ legacy อย่างชัดเจน

Version ถึง `2025-11-25` ใช้ `initialize`, `notifications/initialized`, capabilities ที่ผูกกับ connection และใน Streamable HTTP รุ่นก่อนหน้า ก็มี protocol session แบบไม่บังคับ พฤติกรรมนี้ยังเกี่ยวข้องเมื่อไคลเอนต์แบบสองยุคคุยกับเซิร์ฟเวอร์รุ่นเก่า

ต้องแยกสองยุคออกจากกัน คำขอ MCP ยุคใหม่ถูกระบุด้วย metadata ต่อคำขอที่จำเป็น ส่วน legacy connection จะถูกเลือกได้ก็ต่อเมื่อผ่าน fallback path ที่มีเอกสารกำกับ อย่าส่ง `initialize` เป็นค่าเริ่มต้นให้เซิร์ฟเวอร์ `2026-07-28`

ดังนั้นคำว่า "stateless" จึงมีความหมายตามยุค ใน `2026-07-28` มันเป็น protocol invariant คือทุกคำขอปกติแปลความหมายได้อย่างอิสระ และไม่มี MCP session ใดเลย ในเวอร์ชันถึง `2025-11-25` การ initialize และ capabilities ที่เจรจาแล้วเป็นของ connection ดังนั้น compatibility adapter จึงอาจเก็บ legacy connection state นั้นไว้ได้ การ implement แบบสองยุคจึงไม่ใช่ state machine ที่อนุญาตทุกอย่างเป็นหนึ่งเดียว แต่คือแกน modern ที่ stateless วางคู่กับ legacy adapter ที่แยกออกมา และมีการตัดสินใจเลือกอย่างชัดเจนก่อนที่ parser ใดจะทำงาน

ความหมายทั้งสองแบบไม่ได้ห้ามการเก็บ application state แบบถาวร workflow, task หรือ draft สามารถอยู่หลัง handle ที่ opaque ใน shared store ได้ ไคลเอนต์ส่ง handle นั้นเป็น input ธรรมดา และทุก replica ต้องยืนยันตัวตนและตรวจสอบสิทธิ์ก่อนใช้ ห้ามให้ protocol context รั่วเข้าไปใน store นั้นเพื่อทดแทน session ที่ถูกตัดออกไปแล้ว

```figure
mcp-tool-call
```

## การใช้งาน (Use It)

`code/main.py` สร้าง ตรวจสอบ ติดตาม และ dispatch ข้อความ MCP ยุคใหม่โดยไม่ใช้ framework รันคำสั่ง:

```bash
python3 code/main.py
npx tsx code/main.ts
python3 -m unittest discover code/tests -v
```

ให้สังเกต invariant สามข้อในผลลัพธ์:

- ทุกคำขอทำซ้ำฟิลด์ `_meta` ของตัวเอง
- ทุกผลลัพธ์ที่สำเร็จเป็น `resultType: "complete"` และมี identity ของเซิร์ฟเวอร์
- ผลลัพธ์ของ list เรียงลำดับแบบ deterministic และมี cache hints ที่ชัดเจน

## การส่งมอบ (Ship It)

บทเรียนนี้ส่งมอบ `outputs/skill-mcp-handshake-tracer.md` ชื่อไฟล์ตามประวัติยังคงเดิม แต่ artifact ตอนนี้คือ stateless request tracer มันตรวจสอบแต่ละข้อความแยกจากกัน และจะติดป้าย handshake traffic ของ legacy ก็ต่อเมื่อมีอยู่จริงเท่านั้น

## แบบฝึกหัด (Exercises)

1. เปลี่ยน protocol version ของคำขอหนึ่งเป็น `2027-01-01` ยืนยันว่า error code เป็น `-32022` และ data ระบุ version ที่รองรับ
2. ลบ `io.modelcontextprotocol/clientCapabilities` ออกจากคำขอที่สอง ยืนยันว่าเซิร์ฟเวอร์ไม่ได้นำ capabilities จากคำขอแรกมาใช้ซ้ำ
3. กลับลำดับของ tool registry ใน memory ยืนยันว่า `tools/list` ยังคืนลำดับ deterministic เดิมเหมือนเดิม
4. เปลี่ยน `cacheScope` จาก `public` เป็น `private` อธิบายว่า authorization context ใดบ้างที่นำ response เดิมกลับมาใช้ซ้ำได้ในแต่ละกรณี
5. เพิ่มเทสต์สำหรับกรณีไม่ใส่ `clientInfo` ซึ่งเป็นตัวเลือกเสริม คำขอควรยังคง valid อยู่ เพราะ client identity เป็นสิ่งที่แนะนำ ไม่ใช่สิ่งที่บังคับ

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | ความหมาย |
|------|---------|
| Stateless protocol | ทุกคำขอให้ metadata ที่จำเป็นสำหรับการแปลความหมายมาด้วยตัวเอง |
| Request metadata | Version, client capabilities และ client identity ที่แนะนำ อยู่ใน `params._meta` |
| `server/discover` | เมธอดของเซิร์ฟเวอร์ที่บังคับ สำหรับ versions, capabilities, instructions และ identity |
| `resultType` | ตัวแยกประเภทที่มีในผลลัพธ์ MCP ยุคใหม่ที่สำเร็จทุกตัว |
| Cacheable result | ผลลัพธ์ที่มี hints `ttlMs` และ `cacheScope` ที่จำเป็น |
| Protocol era | Metadata ต่อคำขอแบบยุคใหม่ หรือการ initialize แบบ legacy ที่ผูกกับ connection |
| Transport lifetime | อายุของ process, connection หรือ response stream ไม่ใช่สถานะของ protocol session |
| `-32022` | Error ของ protocol version ที่ไม่รองรับ พร้อม version ที่ร้องขอและ version ที่รองรับ |

## อ่านเพิ่มเติม (Further Reading)

- [MCP Architecture](https://modelcontextprotocol.io/specification/2026-07-28/architecture)
- [MCP Base Protocol](https://modelcontextprotocol.io/specification/2026-07-28/basic)
- [MCP Server Discovery](https://modelcontextprotocol.io/specification/2026-07-28/server/discover)
- [MCP 2026-07-28 Changelog](https://modelcontextprotocol.io/specification/2026-07-28/changelog)
