# MCP Tasks Extension: งานที่คงทนบนแกน Stateless (MCP Tasks Extension: Durable Work on a Stateless Core)

> การเป็น stateless ของ MCP ไม่ได้หมายความว่าทุกการทำงานต้องจบภายในหนึ่ง request Tasks extension อย่างเป็นทางการให้งานที่ใช้เวลานานมี handle ที่คงทนอย่างชัดเจน เซิร์ฟเวอร์คืน handle นี้จาก `tools/call` ได้ อินสแตนซ์ใดก็ตอบ `tasks/get` ได้ และ input จากไคลเอนต์เข้ามาผ่าน `tasks/update` โดยไม่ต้องฟื้นคืน protocol session

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 13 · 09 (transports), Phase 13 · 11 (stateless MRTR), Phase 13 · 12 (elicitation)
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- แยกให้ออกระหว่าง transport ของโปรโตคอลแบบ stateless กับ state ของ task ที่คงทนในระดับแอปพลิเคชัน
- เจรจาขอใช้ extension `io.modelcontextprotocol/tasks` ใน per-request capabilities และ `server/discover`
- คืน `CreateTaskResult` ที่เซิร์ฟเวอร์เป็นผู้กำหนด พร้อม `resultType: "task"` เฉพาะหลังจากสร้างอย่างคงทนแล้วเท่านั้น
- poll ด้วย `tasks/get` ส่ง task input ด้วย `tasks/update` และขอยกเลิกแบบ cooperative ด้วย `tasks/cancel`
- ลบสมมติฐานเก่าเกี่ยวกับ `tasks/status` `tasks/result` และ `tasks/list` ออก
- สมัครรับ task notification แบบไม่บังคับผ่าน `subscriptions/listen` บน SSE stream ของ POST response
- จำลองการหมดอายุของ task การกู้คืนหลัง restart การ deduplicate input key และ execution error ให้ถูกต้อง

## ทำไม Tasks ถึงเป็น Extension (Why Tasks Are an Extension)

Tasks เริ่มปรากฏครั้งแรกเป็นฟีเจอร์ทดลองใน core เมื่อ 2025-11-25 การออกแบบใหม่เดือนกรกฎาคม 2026 ย้าย Tasks ไปอยู่ใน extension `io.modelcontextprotocol/tasks` อย่างเป็นทางการ เพื่อให้ไคลเอนต์และเซิร์ฟเวอร์เลือกใช้ lifecycle เพิ่มเติมนี้ได้ โดยไม่ต้องขยาย core protocol ให้ทุกคน

ข้อกำหนดของ extension ยังคงเป็น draft แม้ว่าจะเป็นที่อยู่อย่างเป็นทางการของ Tasks ในปัจจุบัน ให้ pin เวอร์ชัน extension ที่ SDK ของคุณรองรับ รัน conformance scenarios และแยก wire adapter ออกจาก worker และ storage domain ของคุณ

คุณควรใช้ task เมื่องานมีคุณสมบัติอย่างน้อยหนึ่งข้อต่อไปนี้:

- อาจใช้เวลานานเกิน request timeout ปกติ
- มี worker queue หรือระบบ job ภายนอกเป็นเจ้าของการทำงานอยู่แล้ว
- ไคลเอนต์ต้องกู้คืนตัวเองได้หลังจาก restart
- การทำงานหยุดรอ input จากผู้ใช้หรือโมเดลระหว่างทำงาน
- การยกเลิกและการดึงผลลัพธ์ที่คงทนเป็นข้อกำหนดของผลิตภัณฑ์

อย่าสร้าง task สำหรับการ lookup แบบ deterministic ที่ราคาถูก handle, persistence, polling, expiry และ cancellation คือความซับซ้อนที่เกิดขึ้นจริง

## แกน Stateless, แอปพลิเคชัน Stateful (Stateless Core, Stateful Application)

MCP 2026-07-28 ลบ `initialize`, `notifications/initialized`, protocol session และ `Mcp-Session-Id` ออก ซึ่งไม่ได้ห้ามผลิตภัณฑ์ที่มี state

task id คือ application state ที่ชัดเจน:

- เซิร์ฟเวอร์ persist ก่อนคืนค่านี้
- ไคลเอนต์เก็บไว้และ poll ใหม่ได้หลัง restart
- id สามารถ route ไปยัง replica ใดก็ได้ที่ใช้ durable store เดียวกัน
- การ authorization ถูกตรวจทุก task method
- การหมดอายุและการลบถูกกำหนดด้วย field ของ task ไม่ใช่อายุของ transport

สิ่งนี้แตกต่างในเชิงปฏิบัติจาก state ที่ซ่อนอยู่และผูกกับ connection

แยก lifetime ทั้งสี่แบบออกจากกัน:

| สถานะ | อายุการใช้งาน | ควรอยู่ที่ไหน |
|---|---|---|
| metadata ของโปรโตคอล | หนึ่ง request | `params._meta` ตรวจสอบซ้ำทุกการเรียก |
| งาน transport | หนึ่ง stdio request หรือ HTTP response | coordinator ที่กำลังทำงานอยู่พร้อม deadline ที่มีขอบเขต |
| MRTR continuation | ลำดับ retry หนึ่งลำดับ | `requestState` ที่มีการป้องกันความสมบูรณ์ของข้อมูล พร้อมการควบคุม replay เมื่อจำเป็น |
| task ที่คงทน | ข้ามหลาย request, replica, restart และการเชื่อมต่อใหม่ | application store ที่ใช้ร่วมกัน โดยมี key เป็น `taskId` ที่ผ่านการอนุญาตแล้ว |

การย้าย task record ไปไว้ใน process memory ไม่ได้ทำให้ MCP กลายเป็น stateful มันทำให้แอปพลิเคชันไม่น่าเชื่อถือ โปรโตคอลยังคง stateless แต่ `tasks/get` ที่ตามมาซึ่งถูก route ไปยัง replica อื่นจะกู้ record นั้นไม่ได้ ให้ persist ก่อนคืน handle แล้วทำให้ทุก task method resolve record ที่ใช้ร่วมกันเดียวกัน ภายใต้การตรวจสอบ tenant และ principal

## การเจรจา Capability (Capability Negotiation)

ไคลเอนต์ประกาศการรองรับในทุก request ที่เข้าเงื่อนไข:

```json
{
  "_meta": {
    "io.modelcontextprotocol/protocolVersion": "2026-07-28",
    "io.modelcontextprotocol/clientCapabilities": {
      "extensions": {
        "io.modelcontextprotocol/tasks": {}
      }
    },
    "io.modelcontextprotocol/clientInfo": {
      "name": "lesson-client",
      "version": "1.0.0"
    }
  }
}
```

เซิร์ฟเวอร์คืน `supportedVersions` ที่ตรงทุกตัวอักษร, capabilities, `ttlMs` และ `cacheScope` จาก `server/discover` โดยมี extension เดียวกันอยู่ใต้ capabilities เนื่องจากมันประกาศ tools จึงต้อง implement `tools/list` ที่บังคับใช้ด้วย ผลลัพธ์นั้นคืน `generate_report` descriptor ที่กำหนดแน่นอน, object `inputSchema` ที่ถูกต้อง, `resultType: "complete"`, metadata ที่ระบุตัวตนของเซิร์ฟเวอร์ และ cache hint แบบสาธารณะ

task method จากไคลเอนต์ที่ไม่ได้ประกาศ extension จะคืน `-32021` คือ Missing Required Client Capability โดยตั้ง `data.requiredCapabilities` เป็น `{"extensions":{"io.modelcontextprotocol/tasks":{}}}` สตริง protocol ที่ไม่รองรับจะคืน `-32022` พร้อม `supported` และข้อมูล `requested` ที่ตรงกัน ส่วนเวอร์ชันที่หายไปหรือไม่ใช่สตริงจะคืน `-32602`

envelope ที่ไม่มี JSON-RPC `id` คือ notification ผู้รับอาจประมวลผลได้ แต่จะไม่ส่ง JSON-RPC result หรือ error กลับมา อะแดปเตอร์ Streamable HTTP จะคืน `202 Accepted` โดยไม่มี body สำหรับ notification ที่รับแล้ว

ณ ตอนนี้ มีเพียง `tools/call` เท่านั้นที่รองรับการทำงานแบบ task-augmented ออกแบบ abstraction ภายในของคุณให้ request type ในอนาคตไม่ต้องเขียน storage ใหม่

## การสร้าง Task ที่เซิร์ฟเวอร์เป็นผู้กำหนด (Server-Directed Task Creation)

flag ฝั่งไคลเอนต์แบบเก่า `params._meta.task.required` ถูกลบออกแล้ว ไคลเอนต์ประกาศการรองรับ extension แล้วเซิร์ฟเวอร์เป็นผู้ตัดสินว่า `tools/call` ใดจะกลายเป็น task

คำขอ:
```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "generate_report",
    "arguments": {"size": "large"},
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientCapabilities": {
        "extensions": {
          "io.modelcontextprotocol/tasks": {}
        }
      }
    }
  }
}
```

การตอบกลับ:
```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "result": {
    "resultType": "task",
    "taskId": "tsk_786512e29e0d",
    "status": "working",
    "statusMessage": "Preparing report outline.",
    "createdAt": "2026-08-21T10:30:00Z",
    "lastUpdatedAt": "2026-08-21T10:30:00Z",
    "ttlMs": 900000,
    "pollIntervalMs": 1000
  }
}
```

เซิร์ฟเวอร์ต้องไม่คืน handle นี้จนกว่า `tasks/get` ของ id นั้นจะ resolve ได้ ในที่เก็บข้อมูลแบบ eventually consistent ให้รอจนการอ่านมองเห็นข้อมูลก่อนตอบ มิฉะนั้นไคลเอนต์อาจได้รับ id ที่ดูถูกต้องแล้วได้ "not found" ทันที

การตอบกลับ task เป็นแบบ unsolicited ในความหมายที่ว่าไคลเอนต์ไม่ได้ขอโหมด task แต่ไม่ใช่ว่าไม่ผ่านการเจรจา: request ปัจจุบันยังต้องประกาศการรองรับ extension

## โครงสร้างของ Task (The Task Shape)

ทุก task มีข้อมูลดังต่อไปนี้:

- `taskId`: ตัวระบุที่เซิร์ฟเวอร์สร้างและคงที่;
- `status`: `working`, `input_required`, `completed`, `cancelled` หรือ `failed`;
- `createdAt` และ `lastUpdatedAt`: timestamp รูปแบบ ISO 8601;
- `ttlMs`: ระยะเวลาหมดอายุนับจากการสร้าง หรือ `null` เมื่อไม่มีขีดจำกัดที่ประกาศไว้;
- `pollIntervalMs` (ไม่บังคับ): ความถี่ polling ขั้นต่ำที่เซิร์ฟเวอร์แนะนำในขณะนั้น;
- `statusMessage` (ไม่บังคับ): บริบทสำหรับผู้ใช้หรือโมเดล

field ที่เฉพาะกับสถานะจะปรากฏเฉพาะเมื่อเกี่ยวข้อง:

- `input_required` มี `inputRequests`
- `completed` มีรูปร่าง `result` ของ request เดิม
- `failed` มี object `error` ของ JSON-RPC

ไคลเอนต์ควรเคารพ `pollIntervalMs` เซิร์ฟเวอร์อาจจำกัดอัตรา polling ที่ถี่กว่าปกติ และอาจเปลี่ยนช่วงเวลาได้ตลอดอายุของ task

## Poll ด้วย `tasks/get`

ไคลเอนต์ขอ snapshot ปัจจุบัน:

```http
POST /mcp HTTP/1.1
Content-Type: application/json
MCP-Protocol-Version: 2026-07-28
Mcp-Method: tasks/get
Mcp-Name: tsk_786512e29e0d
```

```json
{
  "jsonrpc": "2.0",
  "id": 2,
  "method": "tasks/get",
  "params": {
    "taskId": "tsk_786512e29e0d",
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientCapabilities": {
        "extensions": {
          "io.modelcontextprotocol/tasks": {}
        }
      }
    }
  }
}
```

`tasks/get` เองเสร็จสมบูรณ์แล้ว ดังนั้นผลลัพธ์ของมันจะมี `resultType: "complete"` เสมอ task ที่ซ้อนอยู่ยังอาจมี `status: "working"` หรือ `status: "input_required"` ได้

ความแตกต่างนี้ป้องกันบั๊กของ parser ที่พบบ่อย:

```text
result.resultType = complete    means the tasks/get RPC finished
result.status = working        means the represented job is still running
```

ไม่มีการเรียก `tasks/result` เมื่อ task เสร็จ response ถัดไปของ `tasks/get` จะ inline `CallToolResult` เดิมไว้ภายใต้ `result`:

```json
{
  "resultType": "complete",
  "taskId": "tsk_786512e29e0d",
  "status": "completed",
  "createdAt": "2026-08-21T10:30:00Z",
  "lastUpdatedAt": "2026-08-21T10:34:12Z",
  "ttlMs": 900000,
  "result": {
    "resultType": "complete",
    "content": [
      {"type": "text", "text": "Generated large report with approved outline."}
    ],
    "structuredContent": {"size": "large", "approved": true},
    "isError": false,
    "_meta": {
      "io.modelcontextprotocol/serverInfo": {
        "name": "tasks-demo",
        "version": "1.0.0"
      }
    }
  },
  "_meta": {
    "io.modelcontextprotocol/serverInfo": {
      "name": "tasks-demo",
      "version": "1.0.0"
    }
  }
}
```

`resultType` ชั้นนอกบอกว่า RPC `tasks/get` เสร็จแล้ว ส่วน `result.resultType` ที่ซ้อนอยู่บอกว่า tool call เดิมเสร็จแล้ว discriminator ที่ซ้อนนี้จำเป็น `CallToolResult` ที่ซ้อนอยู่ SHOULD ต้องมี `io.modelcontextprotocol/serverInfo` ของตัวเองด้วย บทเรียนนี้จึงรวมไว้แทนที่จะเก็บ payload ที่ไม่มีชนิด

ไม่มี `tasks/list` เซิร์ฟเวอร์แบบ sessionless ไม่สามารถอนุมานได้อย่างปลอดภัยว่า task ใดอยู่ในรายการที่ผูกกับ connection แอปพลิเคชันที่ต้องการประวัติควรเปิดเผย domain tool ที่ได้รับอนุญาต พร้อม filter และกฎความเป็นเจ้าของที่ชัดเจน

## Input ระหว่างการทำงานของ Task (Input During Task Execution)

task input และ core MRTR หน้าตาคล้ายกัน แต่ใช้ continuation ต่างกัน

### Input ที่ต้องการก่อนการสร้าง task

คืน `resultType: "input_required"` ของ core จาก `tools/call` เดิม ไคลเอนต์ตอบสนองแล้วลอง call เดิมซ้ำ สร้าง task หลังจากรอบ MRTR แบบ synchronous เหล่านั้นเสร็จสิ้นเท่านั้น

### Input ที่ต้องการหลังการสร้าง task

ตั้งค่า task เป็น `input_required` `tasks/get` เปิดเผย `inputRequests` ที่ค้างอยู่ และไคลเอนต์ส่ง response ผ่าน `tasks/update` ไคลเอนต์ไม่ retry `tools/call` เดิม

snapshot:

```json
{
  "resultType": "complete",
  "taskId": "tsk_786512e29e0d",
  "status": "input_required",
  "createdAt": "2026-08-21T10:30:00Z",
  "lastUpdatedAt": "2026-08-21T10:31:00Z",
  "ttlMs": 900000,
  "inputRequests": {
    "approve_outline": {
      "method": "elicitation/create",
      "params": {
        "mode": "form",
        "message": "Approve the generated report outline?",
        "requestedSchema": {
          "type": "object",
          "properties": {"approved": {"type": "boolean"}},
          "required": ["approved"]
        }
      }
    }
  }
}
```

update:

```http
POST /mcp HTTP/1.1
Content-Type: application/json
MCP-Protocol-Version: 2026-07-28
Mcp-Method: tasks/update
Mcp-Name: tsk_786512e29e0d
```

```json
{
  "jsonrpc": "2.0",
  "id": 4,
  "method": "tasks/update",
  "params": {
    "taskId": "tsk_786512e29e0d",
    "inputResponses": {
      "approve_outline": {
        "action": "accept",
        "content": {"approved": true}
      }
    },
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientCapabilities": {
        "extensions": {
          "io.modelcontextprotocol/tasks": {}
        }
      }
    }
  }
}
```

response ที่สำเร็จคือการยืนยันแบบว่างบวก `resultType: "complete"` การเปลี่ยนสถานะอาจ eventually consistent ดังนั้นไคลเอนต์ควร poll หรือ listen ต่อไป

แต่ละ `inputRequests` key ต้องไม่ซ้ำกันตลอดอายุของ task snapshot `tasks/get` ที่ซ้ำอาจแสดง outstanding key เดิม ไคลเอนต์ deduplicate UI และเซิร์ฟเวอร์จะละเว้น response สำหรับ key ที่ไม่รู้จัก ถูกแทนที่แล้ว หรือถูกตอบไปแล้ว การอัปเดตบางส่วนอาจทำให้ task ค้างอยู่ใน `input_required` จนกว่าจะตอบ key ที่จำเป็นทั้งหมด
## การยกเลิกเป็นแบบร่วมมือ (Cancellation Is Cooperative)

`tasks/cancel` แสดงเจตนาการยกเลิกและส่งการตอบรับแบบ complete ที่ว่างเปล่ากลับมา การตอบรับนั้นไม่ได้รับประกันว่า worker หยุดทำงานแล้ว งานอาจทำเสร็จก่อน เพิกเฉยต่อการยกเลิก หรือเปลี่ยนสถานะในภายหลัง

```http
POST /mcp HTTP/1.1
Content-Type: application/json
MCP-Protocol-Version: 2026-07-28
Mcp-Method: tasks/cancel
Mcp-Name: tsk_786512e29e0d
```

```json
{
  "jsonrpc": "2.0",
  "id": 5,
  "method": "tasks/cancel",
  "params": {
    "taskId": "tsk_786512e29e0d",
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientCapabilities": {
        "extensions": {
          "io.modelcontextprotocol/tasks": {}
        }
      }
    }
  }
}
```

สำหรับ task method ทั้งสามตัว `Mcp-Name` สะท้อนค่าของ `params.taskId` โดยไม่ทำซ้ำชื่อ method ของ JSON-RPC `code/main.py` รวมกฎข้อนี้ไว้ที่ `make_http_request`

lesson worker ตอบสนองต่อการยกเลิกทันที ทำให้การเรียกซ้ำให้ผลเหมือนเดิม (idempotent) แต่ production client ยังคงต้องมองการยกเลิกเป็นแบบร่วมมือ และไม่ควรอนุมานสถานะสุดท้ายของ task จากการตอบรับนั้น

อย่าใช้ `notifications/cancelled` เพื่อยกเลิก task การแจ้งเตือนนั้นเป็นของการยกเลิก request ไม่ใช่ของ Tasks แบบ durable

ความแตกต่างนี้สำคัญที่จุดแบ่งการ route การยกเลิก request มุ่งเป้าไปที่ JSON-RPC operation เดียวที่กำลังดำเนินอยู่ หรือ HTTP response ที่ผูกกับ request นั้น หาก `tools/call` ส่ง `resultType: "task"` กลับมาแล้ว request นั้นเสร็จสมบูรณ์ และการปิด transport ของมันไม่สามารถระบุหรือหยุด durable job ได้ `tasks/cancel` เป็น RPC ใหม่ที่ได้รับอนุญาต โดยมี `params.taskId` และสะท้อน id นั้นใน `Mcp-Name` จากนั้นหา backend ที่เป็นเจ้าของ task บันทึกเจตนายกเลิกแบบร่วมมือ และส่งการตอบรับกลับโดยไม่อ้างว่า worker หยุดทำงานแล้ว

ดังนั้น gateway ต้องเก็บ request coordinator และ task route ไว้คนละตาราง ตาราง request หายไปได้เมื่อ response เสร็จ ส่วน task route ต้องคงอยู่จนถึงสถานะสุดท้ายและหมดอายุของการเก็บรักษาข้อมูล [บทที่ 29: ความน่าเชื่อถือ การยกเลิก และการควบคุม flow ของ MCP](../../29-mcp-reliability-cancellation-and-flow-control/docs/en.md) อธิบายกฎเรื่อง race, timeout, idempotency, backpressure และ retry สำหรับทั้งสองเส้นทาง

## การแจ้งเตือนแบบเลือกใช้ (Optional Notifications)

polling เป็นพื้นฐาน client ที่ต้องการรับการอัปเดตแบบ push จะส่ง `subscriptions/listen` พร้อม task id สำหรับ Streamable HTTP นี่คือ POST ที่ response เป็น SSE stream ที่ผูกกับ request นั้น ไม่มี GET event stream แบบ standalone และไม่มี protocol session ที่ต้องคงไว้

server ตอบรับ id ที่ยอมรับด้วย `notifications/subscriptions/acknowledged` แล้วส่ง snapshot เต็มผ่าน `notifications/tasks` ได้ การตอบรับและ task notification ทุกตัวมี `io.modelcontextprotocol/subscriptionId` อยู่ใน `_meta` ซึ่งเท่ากับ request id ของ `subscriptions/listen` นอกจากนั้น task notification แต่ละตัวเทียบเท่ากับสิ่งที่ `tasks/get` จะคืนค่าได้ ณ เวลานั้น

client ยังต้องประกาศ Tasks extension และควรเชื่อมต่อใหม่แล้วทำงานต่อจาก durable task id แทนที่จะพึ่ง event replay หรือ `Last-Event-ID`

## ความหมายของความล้มเหลว (Failure Semantics)

ใช้ error สองชั้นให้ถูกต้อง

### ข้อผิดพลาดระดับโปรโตคอล

parameter ของ method ที่ไม่ถูกต้องหรือ task id ที่ไม่รู้จักจะคืน JSON-RPC error ซึ่งโดยทั่วไปคือ `-32602` หากไม่รองรับ extension จะคืน `-32021` พร้อม capability object ที่ต้องใช้

### ผลลัพธ์การทำงานของ task

- ผลลัพธ์ tool ปกติที่มี `isError: true` ยังคงเป็น task `completed` เพราะการเรียก tool ให้ผลลัพธ์ที่กำหนดไว้
- JSON-RPC error ระหว่างการทำงานแบบ deferred จะทำให้ task เป็น `failed` และเก็บ JSON-RPC error นั้นไว้ภายใต้ `error`
- การที่ผู้ใช้ปฏิเสธอาจให้ผลเป็น `cancelled`, ผลลัพธ์การปฏิเสธที่เสร็จสมบูรณ์ หรือผลลัพธ์ที่ปลอดภัยอื่นที่เฉพาะกับโดเมน ให้บันทึกการเลือกที่ทำไว้

## ความคงทน การหมดอายุ และความเป็นเจ้าของ (Durability, Expiry, and Ownership)

อย่างน้อยต้องเก็บ task id, status, timestamp, ttl, poll interval, ความเป็นเจ้าของ operation เดิม, ผลลัพธ์หรือ error, คำขอ input ที่ยังค้างอยู่ และ input key ทั้งหมดที่ได้ออกให้

storage key ต้องรวมหรือ resolve tenant และ principal ที่เป็นหลักฐานอ้างอิงได้ การรู้ task id ต้องไม่ทำให้ได้สิทธิ์เข้าถึง ตรวจสอบความเป็นเจ้าของในทุก `tasks/get`, `tasks/update`, `tasks/cancel` และ subscription

`ttlMs` นับจากตอนสร้างและอาจเปลี่ยนค่าได้ client ใช้เป็นตัวสำรองเมื่อ task หยุดส่งการอัปเดตที่สังเกตได้ server อาจทำให้ล้มเหลวและลบ task ที่หมดอายุในภายหลัง อย่าอธิบายว่าเป็นการสัญญาว่าจะเก็บผลลัพธ์ที่เสร็จแล้วไว้นานเท่าจำนวนมิลลิวินาทีนั้นหลังเสร็จสิ้น

ใช้ atomic write หรือ transaction บทเรียนนี้เขียนไฟล์ชั่วคราวแล้ว rename แบบ atomic บริการแบบ multi-replica ควรใช้ durable store ที่ใช้ร่วมกัน และ worker lease หรือกลไกควบคุม concurrency ที่เทียบเท่า

```figure
tp-task-lifecycle
```

## ลงมือสร้าง (Build It)

`code/main.py` เขียน task service ที่ให้ผลแน่นอน (deterministic):

- `server/discover` คืน `supportedVersions`, cache hint และ Tasks extension
- `tools/list` คืน descriptor `generate_report` ที่ให้ผลแน่นอนและ cache ได้ พร้อม input schema ที่ถูกต้อง
- `tools/call` สร้างและบันทึก task ลงที่เก็บถาวรก่อนจะคืน `resultType: "task"`
- service instance ใหม่โหลด task เดิมขึ้นมา แสดงการกู้คืนหลัง restart
- `tasks/get` คืน task snapshot ที่สมบูรณ์
- worker เปลี่ยนสถานะจาก `working` ไปเป็น `input_required`
- `tasks/update` รับ form response และคืนการตอบรับแบบ complete ที่ว่างเปล่า
- worker เก็บ `CallToolResult` ที่ซ้อนอยู่ พร้อม `resultType` และ server identity ของตัวเอง แล้วเปลี่ยนสถานะเป็น `completed`
- `tasks/cancel` ให้ผลเหมือนเดิมเมื่อเรียกซ้ำ (idempotent) ในการเขียนนี้
- HTTP builder ตั้งค่า `Mcp-Name` เป็น `params.taskId` สำหรับ `tasks/get`, `tasks/update` และ `tasks/cancel`
- notification helper ใช้ `notifications/subscriptions/acknowledged` และ `notifications/tasks` ทั้งสองตัวติด tag ด้วย listen request id
- notification ที่ไม่มี id จะไม่สร้าง JSON-RPC response

worker เดินหน้าอย่างชัดเจนแทนที่จะ sleep ใน background thread ซึ่งทำให้ทุกการเปลี่ยนสถานะแน่นอน และแยกตัวอย่างโปรโตคอลออกจากกลไก queue

## ลองใช้งาน (Use It)

จาก root ของ repository:

```bash
cd phases/13-tools-and-protocols/13-mcp-async-tasks/code
python3 main.py
npx tsx main.ts
python3 -m unittest discover tests -v
```

ลำดับผลลัพธ์ที่คาดหวัง:

```text
id=0 resultType=complete status=ack
id=1 resultType=task status=working
id=2 resultType=complete status=working
id=3 resultType=complete status=input_required
id=4 resultType=complete status=ack
id=5 resultType=complete status=completed
```

นอกจากนี้ให้ตรวจสอบว่า `tasks/status`, `tasks/result` และ `tasks/list` คืน method-not-found ใน modern service
ตรวจสอบว่า `tools/list` ให้ผลแน่นอน และทุก HTTP task method ปัจจุบันสะท้อน task id ของตนผ่าน `Mcp-Name`

## ส่งมอบ (Ship It)

`outputs/skill-task-store-designer.md` ตอนนี้สร้างดีไซน์ที่รองรับ extension: การเจรจา capability, การสร้างแบบ durable-before-return, method ปัจจุบัน, flow การอัปเดต input, ความเป็นเจ้าของ, การหมดอายุ, การยกเลิก, subscription และการย้ายจาก experimental method ที่ถูกลบออกแล้ว

## แบบฝึกหัด (Exercises)

1. เพิ่ม input key ที่ค้างอยู่ตัวที่สอง ส่ง `tasks/update` บางส่วน และพิสูจน์ว่า task ยังคงเป็น `input_required` จนกว่าจะตอบทั้งสอง key
2. เพิ่มความเป็นเจ้าของ tenant ใน store และปฏิเสธ task id ที่ถูกต้องเมื่อถูกส่งมาโดย principal ที่ยืนยันตัวตนแล้วแต่ไม่ใช่เจ้าของ
3. เพิ่ม worker lease ที่มีการหมดอายุ แสดงให้เห็นว่า service instance สองตัวไม่สามารถทำ task เดียวกันให้เสร็จพร้อมกันได้
4. เขียน SSE adapter แบบ POST-response สำหรับ `subscriptions/listen` อย่าเพิ่ม GET, `Last-Event-ID` หรือ session header
5. เพิ่มการล้างข้อมูลที่หมดอายุ แยกให้ออกระหว่าง task ที่หมดอายุกับ task id ที่รูปแบบผิด โดยไม่เปิดเผยว่ามี task ของ tenant อื่นอยู่หรือไม่

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | ความหมายใน extension ปัจจุบัน |
|------|----------------------------------|
| Tasks extension | `io.modelcontextprotocol/tasks` capability แบบเลือกใช้ สำหรับงาน async ที่คงทน |
| `CreateTaskResult` | การตอบกลับ `resultType: "task"` ที่ server เป็นผู้กำหนดให้กับ request ที่มีสิทธิ์ |
| `tasks/get` | polling snapshot ปัจจุบันของ task แบบเต็ม รวมถึงผลลัพธ์สุดท้ายหรือ input ที่รอดำเนินการ |
| `tasks/update` | ส่งคำตอบให้ `inputRequests` ที่ค้างอยู่ของ task |
| `tasks/cancel` | ตอบรับเจตนาการยกเลิกแบบร่วมมือ |
| `input_required` | สถานะของ task ที่บอกว่ายังรอ input จาก client |
| `pollIntervalMs` | ระยะเวลารอขั้นต่ำก่อนจะ poll ครั้งถัดไป ที่ server แนะนำ |
| `ttlMs` | ระยะเวลาหมดอายุที่นับจากตอนสร้าง task |
| Durable-before-return | กฎที่ว่า task id ต้อง resolve ได้ก่อนที่ handle จะถูกส่งออกไป |
| `notifications/tasks` | task snapshot แบบเต็มที่เลือกส่งได้ ส่งผ่าน SSE response ของ subscription |

## ความเข้ากันได้กับเวอร์ชันเดิม (Legacy Compatibility)

พื้นผิว experimental ของ 2025-11-25 ใช้การเสริม task ที่ client ร้องขอ, `tasks/status`, `tasks/result` และ `tasks/list` ที่เป็นตัวเลือก ให้เก็บชื่อเหล่านั้นไว้เฉพาะใน legacy adapter ที่ pin เวอร์ชันไว้เท่านั้น client ปัจจุบันใช้ extension capability, รับ handle ที่ server กำหนด, poll ด้วย `tasks/get`, ส่ง input ด้วย `tasks/update` และอ่านผลลัพธ์สุดท้ายจาก task snapshot

## อ่านเพิ่มเติม (Further Reading)

- [Official MCP Tasks extension ฉบับทางการ](https://tasks.extensions.modelcontextprotocol.io/specification/draft/tasks)
- [คำขอแบบ Multi Round-Trip ของ MCP 2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr)
- [Streamable HTTP ของ MCP 2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http)
