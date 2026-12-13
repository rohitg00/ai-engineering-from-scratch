# การสร้าง MCP Server: Stateless ด้วย Python และ TypeScript (Building an MCP Server: Stateless Python and TypeScript)

> MCP server สมัยใหม่ไม่จำ handshake ของ client มันตรวจสอบ metadata ในทุก request ประมวลผลด้วย handler เดียว และคืนผลลัพธ์ที่มีชนิดข้อมูลกำกับหนึ่งชุด

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 13, Lesson 06
**Time:** ~85 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- เขียน `server/discover` ที่จำเป็นสำหรับ MCP `2026-07-28`
- ตรวจสอบเวอร์ชันโปรโตคอลและ capabilities ของ client ในทุก request
- เปิดเผย tools, resources และ prompts โดยมีลำดับของ list ที่แน่นอน (deterministic)
- ส่งคืน `resultType`, server identity และ cache hints ในผลลัพธ์ที่ถูกต้อง
- ให้บริการ stateless contract เดียวกันผ่าน stdio แบบ newline-delimited ทั้งใน Python และ TypeScript

## ปัญหา (The Problem)

server ที่เก็บ capabilities ของ client หลังข้อความแรกนั้นเขียนง่ายแต่ดูแลยาก process เดียวกันอาจให้บริการ client หลายตัวแบบต่อเนื่อง request จากระยะไกลอาจไปตกที่ worker อีกตัว และการประกาศ capability ที่ค้างอยู่อาจทำให้พฤติกรรมรั่วข้ามขอบเขตการอนุญาต (authorization)

MCP `2026-07-28` แก้ส่วนที่เป็นโปรโตคอลของปัญหานี้ โดยทำให้ทุก request อธิบายตัวเองได้ แอปพลิเคชันของคุณยังเก็บบันทึก job หรือ state handle ที่ชัดเจนไว้ได้ สิ่งที่เก็บไม่ได้คือ state ของโปรโตคอลที่ซ่อนอยู่ ซึ่งเปลี่ยนวิธีการถอดรหัส request ถัดไป

บทเรียนนี้เขียน notes server สองครั้ง ทั้งเวอร์ชัน Python และ TypeScript ใช้เฉพาะ standard library สำหรับแกนโปรโตคอล ทั้งสองเวอร์ชันเปิดเผย method เดียวกันและบังคับใช้ wire contract เดียวกัน

## แนวคิดหลัก (The Concept)

### ลูป dispatch สมัยใหม่

```text
read one JSON-RPC line
parse the envelope
if it is a notification, do not respond
validate params._meta for this request
route by method
wrap success with resultType and serverInfo
write one JSON-RPC response line
forget request-scoped metadata
```

กฎ stdio สามข้อยังคงสำคัญ:

- เขียนเฉพาะข้อความ JSON-RPC ไปยัง stdout ส่ง diagnostics ไปยัง stderr
- แบ่งข้อความด้วย newline และ flush ทุก response
- ปิดโปรแกรมทันทีเมื่อ stdin ถึง EOF

อายุของ process คืออายุของ transport ไม่ใช่ MCP session แบบสมัยใหม่

### การตรวจสอบ request

ทุก request ต้องมี:

```json
{
  "params": {
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientCapabilities": {},
      "io.modelcontextprotocol/clientInfo": {
        "name": "notes-client",
        "version": "1.0.0"
      }
    }
  }
}
```

ฟิลด์สองตัวแรกเป็นสิ่งที่จำเป็น `clientInfo` เป็นสิ่งที่แนะนำ ให้ตรวจสอบรูปแบบของ identity ที่มีอยู่ แต่อย่าถือว่ามันเป็นการยืนยันตัวตน (authentication)

หากเวอร์ชันไม่รองรับ ให้คืน code `-32022` พร้อม `requested` และ `supported` metadata ของ request ที่ขาดหายไปถือเป็น invalid params code `-32602` ห้ามเติมฟิลด์ที่ขาดจากการเรียกก่อนหน้าเด็ดขาด

### การ discovery แบบบังคับ

MCP server สมัยใหม่ต้องเขียน `server/discover` ผลลัพธ์ discovery ที่สมบูรณ์ประกอบด้วยเวอร์ชันสมัยใหม่ที่รองรับ capabilities instructions แบบไม่บังคับ cache hints และ server identity ใน result `_meta`:

```json
{
  "resultType": "complete",
  "supportedVersions": ["2026-07-28"],
  "capabilities": {
    "tools": {"listChanged": false},
    "resources": {"listChanged": false, "subscribe": false},
    "prompts": {"listChanged": false}
  },
  "ttlMs": 3600000,
  "cacheScope": "public",
  "_meta": {
    "io.modelcontextprotocol/serverInfo": {
      "name": "notes-server",
      "version": "2.0.0"
    }
  }
}
```

discovery ไม่ได้เปิดการใช้งาน server client อาจเรียก `tools/list` โดยไม่เรียก discovery ก่อนได้ เพราะ `tools/list` มี request metadata ชุดเดียวกันอยู่แล้ว

### Tools

`tools/list` คืนรายการ tool descriptors ที่แน่นอน ลำดับที่คงที่ช่วยให้ response cache ทำงานได้ดีขึ้นและทำให้ context ของโมเดลคงที่ ผลลัพธ์ยังต้องมี `ttlMs` และ `cacheScope`

`tools/call` คืน content blocks และ `isError` ใช้ JSON-RPC error เมื่อ protocol envelope หรือ method parameters ไม่ถูกต้อง ใช้ `isError: true` เมื่อการเรียก tool ที่ถูกต้องรันได้แต่ตัว tool เองล้มเหลว

Tool annotations ยังคงเป็นเพียง hint ไม่ใช่การบังคับใช้:

- `readOnlyHint`
- `destructiveHint`
- `idempotentHint`
- `openWorldHint`

host ควรใช้ค่าเหล่านี้สำหรับการยืนยันและการแสดงผล ส่วน server ยังต้องบังคับใช้การอนุญาตจริง (authorization) อยู่ดี

### Resources

`resources/list` คืน URI descriptors ที่คงที่ `resources/read` คืนเนื้อหาที่มีชนิดข้อมูลกำกับ ทั้งสองอย่าง cache ได้ใน `2026-07-28` ดังนั้นทั้งคู่จึงต้องมี `ttlMs` และ `cacheScope`

ใช้ `cacheScope: "private"` สำหรับข้อมูลโน้ตเฉพาะผู้ใช้ shared cache ต้องไม่นำ response ส่วนตัวกลับมาใช้ข้ามบริบทการอนุญาต

การส่งการเปลี่ยนแปลงแบบสมัยใหม่ไม่ใช้ `resources/subscribe` client เปิด `subscriptions/listen` และร้องขอ `resourceSubscriptions` หรือหมวด list-change บทเรียนที่ 10 เขียน flow นี้

### Prompts

`prompts/list` cache ได้และให้ผลแน่นอน `prompts/get` render prompt ที่มีชื่อพร้อม arguments ผลลัพธ์ prompt ที่ render แล้วสมบูรณ์อยู่แล้ว แต่ไม่ใช่หนึ่งในผลลัพธ์ list หรือ read ที่ cache ได้และต้องมี cache hints

### ผลลัพธ์ที่สำเร็จทุกอันมีชนิดข้อมูลกำกับ

ตัวอย่างใช้ wrapper ตัวเดียวสำหรับทุกผลลัพธ์ที่สำเร็จ:

```python
def complete(payload):
    return {
        "resultType": "complete",
        **payload,
        "_meta": {SERVER_INFO_KEY: SERVER_INFO},
    }
```

handler ของ list, read และ discovery เพิ่ม `ttlMs` และ `cacheScope` การรวม wrapper นี้ไว้ที่เดียวช่วยป้องกันไม่ให้ handler ใดตัดฟิลด์ของผลลัพธ์สมัยใหม่ไปโดยไม่รู้ตัว

### ไม่มี request ที่ server เริ่มเอง

server สมัยใหม่อาจส่ง notification ที่เกี่ยวข้องกับ request ของ client หรือ notification บน stream `subscriptions/listen` ที่ client เปิดไว้ แต่ต้องไม่ส่ง JSON-RPC request ของตัวเอง

เมื่อ handler ต้องการ input สำหรับ sampling, elicitation หรือ roots มันจะคืนผลลัพธ์ `input_required` client จะตอบ input request ที่ฝังมาและเรียก method เดิมซ้ำด้วย request id ใหม่ บทเรียนที่ 11 ครอบคลุมรูปแบบ Multi Round-Trip Request นี้

### ความเข้ากันได้กับ legacy แบบชัดเจน

server แบบสองยุคอาจเขียน handshake `2025-11-25` เพิ่มด้วยบน branch legacy ที่แยกออกชัดเจน มันจะเลือกพฤติกรรมสมัยใหม่เมื่อมีฟิลด์ `_meta` สมัยใหม่ที่จำเป็น และเลือกพฤติกรรม legacy เมื่อได้รับ `initialize`

อย่าส่ง request `2026-07-28` ผ่าน legacy handshake path อย่าประทับฟิลด์ `resultType` สมัยใหม่ลงในผลลัพธ์ initialization แบบ legacy โค้ดในบทเรียนนี้ตั้งใจให้รองรับสมัยใหม่อย่างเดียว เพื่อให้ invariants มองเห็นได้ชัด

```figure
t3-dispatch-loop
```

## การใช้งาน (Use It)

รัน demo แบบจำกัดและเทสต์ของ Python server:

```bash
cd code
python3 main.py --demo
python3 -m unittest discover tests -v
```

รันเวอร์ชัน TypeScript ด้วย TypeScript runner:

```bash
npx tsx main.ts --demo
```

demo จะส่ง `server/discover` แสดงรายการ primitive แต่ละตัว เรียกใช้ tools และแสดง error เรื่องเวอร์ชันที่ไม่รองรับ ทุก request สมัยใหม่จะส่ง metadata ซ้ำ ทุกผลลัพธ์ที่สำเร็จมี server identity

## การนำไปใช้จริง (Ship It)

บทเรียนนี้ส่งมอบ `outputs/skill-mcp-server-scaffolder.md` ได้ผลลัพธ์เป็นแผน server สมัยใหม่ที่มี discovery contract การตรวจสอบรายrequest รายการ cache ได้ที่ให้ผลแน่นอน และ legacy adapter แบบแยกอิสระที่เลือกใช้ได้

## แบบฝึกหัด (Exercises)

1. ลบ capabilities ออกจาก request หนึ่งและพิสูจน์ว่า server ไม่นำการประกาศของ request ก่อนหน้ากลับมาใช้
2. สลับลำดับการเพิ่ม `TOOLS`, `PROMPTS` และ note กลับกัน แล้วยืนยันว่าผลลัพธ์ list ทั้งหมดยังคงที่
3. เพิ่ม tool `notes_delete` ที่ทำลายข้อมูล (destructive) และกำหนดให้มีการตรวจสอบการอนุญาตภายใน executor คง `destructiveHint` ไว้เป็น UX hint เท่านั้น
4. เพิ่ม `resources/templates/list` พร้อม `ttlMs`, `cacheScope` และลำดับที่แน่นอน
5. เขียน legacy adapter แยกสำหรับ `2025-11-25` เพิ่มเทสต์ที่พิสูจน์ว่า request สมัยใหม่ไม่เคยเข้าไปใน adapter นี้เลย

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | ความหมาย |
|------|---------|
| Stateless server | จัดการแต่ละ request จาก metadata ของตัวเอง โดยไม่มีหน่วยความจำของ protocol session |
| `server/discover` | method สมัยใหม่ที่บังคับใช้ ซึ่งประกาศเวอร์ชันและ capabilities |
| Complete result | ผลลัพธ์สมัยใหม่ที่สำเร็จและมี `resultType: "complete"` |
| Cacheable result | ผลลัพธ์ discovery, list หรือ resource-read ที่มี `ttlMs` และ `cacheScope` |
| Deterministic list | registry เชิงตรรกะเดียวกันให้ลำดับรายการเดียวกันเสมอ |
| Server identity | `io.modelcontextprotocol/serverInfo` ที่แนะนำให้มีใน result `_meta` |
| Tool error | การเรียก tool ที่ถูกต้องซึ่งคืน content พร้อม `isError: true` |
| Protocol error | JSON-RPC หรือ MCP request ที่ไม่ถูกต้อง ซึ่งถูกส่งกลับผ่าน `error` |

## อ่านเพิ่มเติม (Further Reading)

- [MCP Specification 2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28/)
- [MCP Server Discovery](https://modelcontextprotocol.io/specification/2026-07-28/server/discover)
- [MCP Tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools)
- [MCP Resources](https://modelcontextprotocol.io/specification/2026-07-28/server/resources)
- [MCP Prompts](https://modelcontextprotocol.io/specification/2026-07-28/server/prompts)
- [MCP stdio Transport](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/stdio)
