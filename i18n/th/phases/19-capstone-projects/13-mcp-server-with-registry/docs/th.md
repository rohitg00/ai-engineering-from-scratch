# โปรเจกต์ Capstone 13: เซิร์ฟเวอร์ MCP แบบ Stateless พร้อม Registry และ Governance (Capstone 13: Stateless MCP Server with Registry and Governance)

> การใช้ MCP ในระดับ production ไม่ได้หมายถึงโปรเซสเซิร์ฟเวอร์เพียงตัวเดียว แต่คือห่วงโซ่ของสัญญา ได้แก่ metadata ที่เผยแพร่ได้ การค้นหาแบบ live envelope ของคำขอแบบ stateless การอนุญาตสิทธิ์ policy audit และหลักฐานการดีพลอย

**Type:** Capstone
**Languages:** Python and TypeScript reference models; any production language
**Prerequisites:** Phase 11, Phase 13, Phase 14, Phase 17, and Phase 18
**บทเรียน MCP เชิงลึกที่จำเป็น:** [บทเรียนที่ 28: Tool Contracts](../../../13-tools-and-protocols/28-mcp-tool-contracts-and-content/docs/en.md), [บทเรียนที่ 29: Reliability](../../../13-tools-and-protocols/29-mcp-reliability-cancellation-and-flow-control/docs/en.md), [บทเรียนที่ 30: Registry Supply Chain](../../../13-tools-and-protocols/30-mcp-registry-supply-chain-and-drift/docs/en.md) และ [บทเรียนที่ 31: Conformance Operations](../../../13-tools-and-protocols/31-mcp-conformance-versioning-and-operations/docs/en.md)
**เป้าหมายโปรโตคอล:** MCP `2026-07-28`
**Time:** ~25 hours

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- เขียน envelope ของคำขอและผลลัพธ์ MCP แบบ stateless
- แยก metadata ของ Registry ออกจากการค้นหาโปรโตคอลแบบ live
- สร้างการค้นหา tool ที่ให้ผลเหมือนเดิมเสมอและรองรับ cache
- บังคับใช้ policy ของ issuer, audience, scope และ approval กับทุกการเรียก tool
- ดีพลอย Streamable HTTP โดยไม่ผูก session กับเซิร์ฟเวอร์เดิม
- พิสูจน์พฤติกรรมที่ขอบเขตของ wire, การอนุญาตสิทธิ์, policy, registry และ audit

## เส้นทางข้อกำหนดเบื้องต้นของ MCP ที่จำเป็น (Required MCP Prerequisite Path)

ก่อนถือว่า capstone นี้พร้อมใช้งานจริง ให้เรียนบทเรียนที่เชื่อมโยงกันทั้งสี่บทของ Phase 13 ให้ครบตามลำดับ:

1. [บทเรียนที่ 28](../../../13-tools-and-protocols/28-mcp-tool-contracts-and-content/docs/en.md) นิยามสัญญาของ tool, schema, content, pagination, completion, routing และ error ที่เซิร์ฟเวอร์นี้ต้องเปิดเผย
2. [บทเรียนที่ 29](../../../13-tools-and-protocols/29-mcp-reliability-cancellation-and-flow-control/docs/en.md) นิยามพฤติกรรมของ cancellation race, deadline, idempotency, backpressure, retry และ reconnect
3. [บทเรียนที่ 30](../../../13-tools-and-protocols/30-mcp-registry-supply-chain-and-drift/docs/en.md) นิยาม namespace, provenance, admission pin, สถานะ Registry, drift, ledger และหลักฐาน rollback
4. [บทเรียนที่ 31](../../../13-tools-and-protocols/31-mcp-conformance-versioning-and-operations/docs/en.md) นิยาม golden และ negative transcript, strict version era, การตรวจ SDK แบบ differential, proxy proof, redaction, health และ release gating

Capstone นี้รวมผลงานจากบทเรียนเหล่านั้นเข้าด้วยกัน ไม่ได้แทนที่ด้วยการทดสอบ SDK แบบ happy path เพียงชุดเดียว

## ปัญหา (The Problem)

แพลตฟอร์มภายในต้องการ tool สำหรับอ่านข้อมูลอย่างเดียว และชุด tool ขนาดเล็กที่เปลี่ยนแปลงสถานะ นักพัฒนาต้องค้นหาเซิร์ฟเวอร์ได้ เข้าใจวิธีเชื่อมต่อ ตรวจสอบความสามารถ live ของเซิร์ฟเวอร์ได้ และเรียกเฉพาะ operation ที่ได้รับอนุญาตเท่านั้น

ส่วนที่ยากไม่ใช่การลงทะเบียนฟังก์ชัน แต่คือการทำให้ความจริงหกชุดสอดคล้องกัน:

1. `server.json` ระบุว่าเซิร์ฟเวอร์ติดตั้งหรือเข้าถึงได้จากที่ไหน
2. `server/discover` ระบุว่าโปรเซสที่ทำงานอยู่ตอนนี้รองรับอะไรบ้าง
3. ทุกคำขอระบุว่าใช้ protocol revision และ client capabilities ใด
4. การอนุญาตสิทธิ์ผูกผู้เรียกเข้ากับ issuer, resource และ scope ที่ถูกต้อง
5. Policy ตัดสินว่าการกระทำเฉพาะนี้รันได้หรือไม่
6. หลักฐาน audit บันทึกสิ่งที่ผ่านขอบเขตออกไป โดยไม่รั่วไหล secret หรือ payload ที่ละเอียดอ่อน

หากข้อใดข้อหนึ่งคลาดเคลื่อน แพลตฟอร์มอาจแสดงเซิร์ฟเวอร์ที่เข้าถึงไม่ได้ ส่ง client ที่ไม่เข้ากันไปยังเซิร์ฟเวอร์ ยอมรับ token ที่ออกให้ resource อื่น หรือเปิดเผย action ที่ทำลายข้อมูลโดยไม่ผ่านการ review ตามที่ควรจะเป็น

## การค้นหาสองชั้น (The Two Discovery Layers)

Registry กับเซิร์ฟเวอร์ MCP ที่ทำงานอยู่ตอบคำถามต่างกัน

| ชั้น | สัญญา | คำถามที่ตอบ |
|---|---|---|
| การเผยแพร่ | `server.json` และ Registry API | เซิร์ฟเวอร์นี้คืออะไร package หรือ remote endpoint อยู่ที่ไหน และตั้งค่าอย่างไร |
| Runtime | `server/discover` | โปรเซสนี้รองรับ protocol version, capabilities, extensions และ server identity อะไรบ้าง |

Registry อย่างเป็นทางการใช้ schema `server.json` ที่มีเวอร์ชัน รายการ remote สามารถระบุ URL ของ Streamable HTTP ได้:

```json
{
  "$schema": "https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json",
  "name": "com.example/internal-readonly",
  "title": "Internal Read-Only Tools",
  "description": "Read-only incident and data lookup tools.",
  "version": "1.0.0",
  "remotes": [
    {
      "type": "streamable-http",
      "url": "https://mcp.internal.example.com/readonly"
    }
  ]
}
```

เวอร์ชันของ schema ใน Registry กับ protocol revision ของ MCP เป็นอิสระต่อกัน อย่าแก้วันที่ของอันหนึ่งให้ตรงกับอีกอันหนึ่ง ให้ตรวจสอบแต่ละเอกสารกับสัญญาของตัวเอง

ความถูกต้องของ schema ไม่ได้พิสูจน์ความเป็นเจ้าของ namespace ผู้เผยแพร่ที่ยืนยันแล้วสำหรับ `example.com` ใช้ namespace แบบ reverse-DNS `com.example/*` หรือ namespace ลูกของมัน ขั้นตอนการยืนยันตัวตนของ Registry เป็นสิ่งที่พิสูจน์ความเป็นเจ้าของนั้น การเก็บ domain label ตามลำดับปกติจะหมายถึง namespace อีกอันหนึ่ง

ฟังก์ชัน `validate_registry_document` ของโมเดล stdlib เป็น validator สำหรับ remote-profile แบบบางส่วนโดยตั้งใจ โดยจะตรวจฟิลด์ที่ official กำหนดให้ต้องมี `name`, `description` และ `version` ฟิลด์ที่เป็นตัวเลือก `title` ข้อจำกัดของชื่อที่เผยแพร่และความยาว รูปแบบของ concrete version และรูปแบบ URL แบบ HTTP(S) ของแต่ละ remote ที่เป็น `streamable-http` หรือ `sse` นอกจากนี้ยังบังคับให้ `remotes` เป็นลิสต์ที่ไม่ว่าง เพราะ capstone นี้จะ live-probe remote เสมอ `validate_publisher_namespace` ตรวจชื่อกับโดเมนของผู้เผยแพร่ที่ยืนยันแล้วแยกต่างหาก ส่วน `validate_runtime_alignment` เปรียบเทียบชื่อและเวอร์ชันที่เผยแพร่กับ `serverInfo` ที่ทำงานอยู่แบบ live schema ทางการยังรองรับ record ที่มีแค่ package และฟิลด์ remote เพิ่มเติม ก่อนเผยแพร่ ให้ตรวจสอบเอกสารทั้งฉบับด้วย JSON Schema ทางการที่ล็อกเวอร์ชันไว้ หรือ `mcp-publisher` อย่านำเสนอชุดย่อยที่ไม่มี dependency นี้ว่าเป็นการตรวจ schema ฉบับเต็ม

เซิร์ฟเวอร์ต้องรองรับ `server/discover` โดย client อาจเรียกเมธอดนี้ก่อนเมธอดอื่นได้ client ของ capstone นี้ทำเช่นนั้นหลังจาก resolve endpoint แล้ว และรับ protocol revision ปัจจุบันกับ live capabilities:

```json
{
  "resultType": "complete",
  "supportedVersions": ["2026-07-28"],
  "capabilities": {
    "tools": {
      "listChanged": false
    }
  },
  "_meta": {
    "io.modelcontextprotocol/serverInfo": {
      "name": "com.example/internal-readonly",
      "version": "1.0.0"
    }
  },
  "ttlMs": 3600000,
  "cacheScope": "public"
}
```

Catalog ส่วนตัวอาจทำดัชนีข้อมูลเพิ่มเติมเกี่ยวกับความเป็นเจ้าของ การ review หรือวงจรชีวิตได้ แต่ต้องไม่สร้างข้อมูลเหล่านั้นขึ้นเป็นฟิลด์ MCP wire หรือฟิลด์ระดับ root ของ `server.json` ให้เก็บ policy ขององค์กรไว้ข้างๆ record ที่เผยแพร่ เมื่อจำเป็นต้องมี metadata แบบกำหนดเองที่เป็นสาธารณะ ให้ใช้ extension `_meta.io.modelcontextprotocol.registry/publisher-provided` ของ Registry และอยู่ในขีดจำกัด 4 KB

## แกนหลัก MCP แบบ Stateless (Stateless MCP Core)

MCP revision `2026-07-28` ตัด protocol session และ handshake `initialize` / `notifications/initialized` ออก นอกจากนี้ยังตัด `Mcp-Session-Id` ออกด้วย

ทุกคำขอจะพก protocol context ไว้ใน `params._meta`:

```json
{
  "io.modelcontextprotocol/protocolVersion": "2026-07-28",
  "io.modelcontextprotocol/clientCapabilities": {},
  "io.modelcontextprotocol/clientInfo": {
    "name": "internal-platform-client",
    "version": "1.0.0"
  }
}
```

version และ capabilities เป็นข้อมูลของคำขอ ไม่ใช่ข้อมูลของการเชื่อมต่อ load balancer อาจส่งคำขอติดกันไปยัง replica ที่ทำงานปกติต่างตัวกันได้ เพราะ replica ตัวไหนก็ตรวจสอบคำขอได้จากตัวข้อความเอง

ผลลัพธ์ทั่วไปมี `resultType: "complete"` เซิร์ฟเวอร์ควรใส่ identity ของตนไว้ใน `_meta.io.modelcontextprotocol/serverInfo` ของผลลัพธ์แต่ละรายการ protocol version ที่หายไปหรือไม่ใช่ string เป็น invalid params `-32602` error `-32022` ใช้เฉพาะกรณีที่ส่ง string มาแล้วแต่ไม่รองรับ และต้องมี `{"supported": ["2026-07-28"], "requested": "..."}` เป็น data เท่านั้น

### การค้นหาที่ cache ได้

`tools/list` ต้องให้ผลลัพธ์เหมือนเดิมสำหรับชุด tool ที่มีผลจริงชุดเดียวกัน ผลลัพธ์ประกอบด้วย:

- `ttlMs` ซึ่งเป็นคำแนะนำอายุข้อมูลให้ client;
- `cacheScope` ซึ่งเป็น `public` หรือ `private`;
- ลำดับ tool ที่คงที่ เพื่อให้ลิสต์ที่เหมือนกันนำ prompt cache กลับมาใช้ได้;
- `resultType: "complete"` และ metadata ของ server identity

การอนุญาตสิทธิ์รายผู้ใช้ควรให้ผล `cacheScope: "private"` โดยปกติ อย่าให้การมองเห็น tool เฉพาะผู้ใช้อยู่หลัง public cache ที่ใช้ร่วมกัน

## Streamable HTTP

เซิร์ฟเวอร์บนเครือข่ายเปิด MCP endpoint เพียงตัวเดียวที่รับ POST คำขอ JSON-RPC หรือ notification แต่ละรายการจะได้ POST ของตัวเอง

สำหรับคำขอ เซิร์ฟเวอร์จะตอบกลับด้วย JSON object หนึ่งชิ้น หรือ SSE stream ที่จำกัดเฉพาะคำขอนั้น คำขอ `subscriptions/listen` ที่รันนานจะพา change notification ที่ผู้ใช้เลือกเปิดรับมาด้วย transport ปัจจุบันไม่มี GET stream แบบแยกเดี่ยว, session DELETE, session header หรือการ replay `Last-Event-ID`

แต่ละคำขอประกอบด้วย:

- `MCP-Protocol-Version` ที่ตรงกับ metadata ใน body;
- `Mcp-Method` ที่ตรงกับเมธอด JSON-RPC;
- `Mcp-Name` สำหรับ `tools/call`, `resources/read` และ `prompts/get`;
- `Accept: application/json, text/event-stream`

ปฏิเสธ header ที่สะท้อนค่าแล้วไม่ตรงกันด้วย error `-32020` ที่กำหนดไว้ ตรวจสอบ `Origin` ผูกเซิร์ฟเวอร์พัฒนาในเครื่องกับ loopback ยืนยันตัวตนของ remote client และถือว่า SSE response ระดับคำขอที่ถูกปิดเป็นการยกเลิก

```mermaid
flowchart LR
  R[Registry API] --> J[server.json]
  J --> C[MCP client]
  C --> D[server/discover]
  C --> L[tools/list]
  C --> G[Authorization and policy gateway]
  G --> RO[Read-only MCP replicas]
  G --> RW[State-changing MCP replicas]
  RO --> A[Audit sink]
  RW --> H[Approval record]
  RW --> A
```

```figure
cf-mcp-gate
```

## การอนุญาตสิทธิ์และ Policy (Authorization and Policy)

metadata ของ transport ไม่ใช่การอนุญาตสิทธิ์ ให้ตรวจสอบการอนุญาตสิทธิ์ในทุกการเรียก

สำหรับเซิร์ฟเวอร์แบบ remote:

1. ค้นหา protected-resource metadata
2. เลือก authorization server สำหรับ resource นั้น
3. ให้ความสำคัญกับ Client ID Metadata Documents สำหรับการลงทะเบียน client และถือว่า Dynamic Client Registration เป็นการรองรับเพื่อความเข้ากันได้
4. ส่ง resource indicator ระหว่างการอนุญาตสิทธิ์
5. ตรวจสอบค่า `iss` ที่ได้รับกลับมากับ authorization server ที่บันทึกไว้สำหรับ flow นั้น
6. ผูก client credential กับ issuer ห้ามนำข้อมูลการลงทะเบียนไปใช้ซ้ำข้าม issuer
7. ตรวจสอบ issuer, audience หรือ resource, วันหมดอายุ และ scope ของ token ที่เซิร์ฟเวอร์ MCP
8. ใช้การตัดสินด้วย policy ชั้นที่สองกับ tool และ argument ที่เป็นรูปธรรม

annotation ของ tool เช่น `readOnlyHint` และ `destructiveHint` ช่วยให้ client แสดงความเสี่ยงได้ แต่ไม่ใช่กลไกควบคุมการอนุญาตสิทธิ์ที่เชื่อถือได้

### Approval คือบันทึก ไม่ใช่ scope วิเศษ

การเรียกที่เปลี่ยนแปลงสถานะต้องมี approval record ที่ผูกกับผู้กระทำ, tool, argument ที่ normalize แล้วหรือ digest, environment เป้าหมาย, วันหมดอายุ และ policy การใช้แบบครั้งเดียวหรือใช้ซ้ำได้ ข้อความในแชตเพียงอย่างเดียวไม่ใช่หลักฐานของการอนุมัติ

โมเดล Python แฮช canonical JSON ที่เรียง key แล้ว จากนั้นผูก digest นั้นเข้ากับ token subject, ชื่อ tool, server URL และวันหมดอายุ หากเล่น record ซ้ำหลังเปลี่ยน argument แม้เพียงตัวเดียว จะล้มเหลวก่อนที่ handler จะทำงาน approval เป็นหลักฐานแยกต่างหาก ไม่ใช่ scope ที่ถูกเพิ่มเข้าไปใน access token

เมื่อการแยกช่วยลดขอบเขตความเสียหายได้อย่างมีนัยสำคัญ ให้วาง tool ที่มีความเสี่ยงสูงไว้บนพื้นผิวที่ review แยกต่างหาก การแยกจะมีประโยชน์ก็ต่อเมื่อ credential, policy, deployment identity และการควบคุม audit ถูกแยกออกจากกันด้วยเช่นกัน
## สร้างเอง (Build It)

### 1. สร้างโมเดล publication metadata

สร้างและตรวจสอบ `server.json` ด้วย schema ให้ครบ โดยระบุชื่อที่คงที่ภายใน namespace ที่ผ่านการยืนยันตัวตนสำหรับ publisher พร้อม version, description, metadata ทางการของ `repository` หรือ `packages` เมื่อมี และ transport แบบ remote หรือ stdio เก็บ secret เป็น input แบบ environment variable ที่ประกาศไว้ ห้ามใส่ค่าจริงลงไปตรงๆ

### 2. เขียน live discovery

เขียน `server/discover` ก่อน RPC ของ feature ใดๆ ประกาศ protocol version ที่รองรับ, capability, extension และ identity ของเซิร์ฟเวอร์ เพิ่มกรณีที่ปฏิเสธ version โดยใช้ `-32022`

### 3. เขียน stateless envelope

กำหนดให้ทุก request ต้องมี protocol version และ client capability ส่งคืน `resultType` และ identity ของเซิร์ฟเวอร์ในทุก result ลบ initialization state, cache ของ capability ที่ผูกกับ connection และ session identifier ออก

### 4. สร้างชุด tool

เริ่มจาก tool แบบอ่านอย่างเดียว 2 ตัว และ tool ที่เปลี่ยน state 1 ตัว ให้แต่ละตัวมี JSON Schema ที่จำกัดขอบเขต, description ที่ชัดเจน, รูปแบบ result ที่แน่นอน และ annotation ที่ตรงตามความเป็นจริง เพิ่ม output schema เมื่อ client พึ่งพา structured result

### 5. เพิ่มการ list ที่รองรับ cache

ส่งคืน tool ในลำดับที่คงที่พร้อม `ttlMs` และ `cacheScope` ทดสอบการหมดอายุของ cache และพฤติกรรมของ list-change notification แยกกัน

### 6. เพิ่ม authorization และ policy

ตรวจสอบ issuer, audience, expiry และ scope ประมวลผล policy decision ทุกครั้งที่เรียก tool ผูก approval เข้ากับ action ที่มีความเสี่ยงสูงนั้นโดยเฉพาะ ปฏิเสธ approval ที่ไม่มีหรือหมดอายุก่อนจะรัน handler

### 7. แยกการตรวจสอบ registry ออกจาก runtime

ตรวจสอบ record `server.json` แบบ static จากนั้นตรวจ remote endpoint ด้วย `server/discover` รายงาน drift เมื่อ remote, identity, version หรือ capability ที่จำเป็นซึ่งเผยแพร่ไว้ไม่ตรงกับ process ที่ทำงานอยู่จริง

### 8. เพิ่มหลักฐานสำหรับ audit

บันทึก actor, issuer, resource, tool, policy decision, request identifier, trace context, latency และผลลัพธ์ ปกปิดหรือทำ digest ของ argument และ result ที่ละเอียดอ่อนก่อนจัดเก็บ เก็บ audit sink ไว้นอก context ที่โมเดลมองเห็น

### 9. ทดสอบ horizontal scaling

วาง stateless replica 2 ตัวไว้หลัง load balancer ส่ง request พร้อมกันอย่างน้อย 100 รายการ แสดงให้เห็นว่าความถูกต้องไม่ขึ้นกับ affinity หาก tool ต้องใช้ state ข้ามการเรียก ให้สร้าง opaque handle ที่ระบุชัดเจนและเก็บไว้ในระบบ durable ที่ใช้ร่วมกัน

### 10. ทดสอบบน wire จริง

รัน conformance check กับ binary ของเซิร์ฟเวอร์จริง บันทึก request header และ JSON body ไม่ใช่แค่ object ของ SDK ทดสอบกรณี version ผิด, header ไม่ตรงกัน, ขาด scope, audience ผิด, argument ผิดรูปแบบ, handler ล้มเหลว, การยกเลิก และ cache หมดอายุ

## ชุดหลักฐานที่จำเป็น (Required Evidence Pack)

งานที่ส่งถือว่ายังไม่สมบูรณ์จนกว่าจะมีหลักฐานครบทั้งห้าประเภท:

| หลักฐาน | หลักฐานขั้นต่ำ | บทเรียนต้นทาง |
|---|---|---|
| Wire | raw header และ JSON-RPC body ที่ปกปิดข้อมูลแล้ว ทั้งกรณี golden และกรณีเชิงลบ รวมถึงความล้มเหลวของ metadata type, header ไม่ตรงกัน, version ที่ไม่รองรับ, `resultType` ที่ขาดหรือไม่รู้จัก, notification ที่ไม่มี response และการจับคู่ response ID | [Lesson 31](../../../13-tools-and-protocols/31-mcp-conformance-versioning-and-operations/docs/en.md) |
| Proxy | กรณีทดสอบที่เสถียรชุดเดียวกัน รันโดยตรงและผ่าน intermediary ที่ deploy จริง พร้อม status และ body digest ของ ingress, origin และ egress พิสูจน์ว่า protocol error ไม่ถูกรวมเป็น response 500 ทั่วไป และ streaming ไม่ถูก buffer | [Lessons 29](../../../13-tools-and-protocols/29-mcp-reliability-cancellation-and-flow-control/docs/en.md) และ [31](../../../13-tools-and-protocols/31-mcp-conformance-versioning-and-operations/docs/en.md) |
| Admission | namespace ของ publisher ที่ยืนยันแล้ว, digest ของ Registry record ที่ไม่เปลี่ยนแปลง, provenance ของ artifact หรือ remote, การสังเกต identity และ capability ของ `server/discover` แบบ live, descriptor pin, สถานะปัจจุบันใน Registry และ event ใน admission ledger | [Lesson 30](../../../13-tools-and-protocols/30-mcp-registry-supply-chain-and-drift/docs/en.md) |
| Retry | race ระหว่างการยกเลิกกับการเสร็จสมบูรณ์, timeout ที่กำหนดชัดเจน, การ retry การอ่านที่ปลอดภัย, idempotency key ของ mutation, การ refetch เมื่อเชื่อมต่อใหม่ และหลักฐานว่าการยกเลิก request จะไม่กลายเป็นการยกเลิก task แบบ durable โดยไม่รู้ตัว | [Lesson 29](../../../13-tools-and-protocols/29-mcp-reliability-cancellation-and-flow-control/docs/en.md) |
| Rollback | version ก่อนหน้าที่ระบุแน่ชัด, digest ของ admission และ artifact, descriptor pin, สถานะ Registry ที่ active, ช่วง health ปัจจุบัน, ผลการคืนค่า route และหลักฐานการตัดสินใจที่ปกปิดข้อมูลแล้ว | [Lessons 30](../../../13-tools-and-protocols/30-mcp-registry-supply-chain-and-drift/docs/en.md) และ [31](../../../13-tools-and-protocols/31-mcp-conformance-versioning-and-operations/docs/en.md) |

เก็บ digest ของชุดหลักฐานที่ปกปิดข้อมูลแล้วไว้พร้อมกับ release หากขาดประเภทใดประเภทหนึ่ง ให้หยุด release ไว้ก่อน อย่าอนุมานพฤติกรรมของ proxy จาก dispatcher ภายใน process, อนุมาน admission จากการที่มีอยู่ใน Registry, อนุมานความปลอดภัยของ retry จาก JSON-RPC id ใหม่ หรืออนุมานความพร้อม rollback จาก "deployment ก่อนหน้า"

## โมเดลอ้างอิงในเครื่อง (Local Reference Models)

โมเดล Python แสดง registry metadata, การตรวจสอบ namespace ของ publisher แบบ reverse-DNS, การตรวจสอบ identity ระหว่าง publication กับ runtime, live discovery, การ list tool แบบ deterministic, metadata รายต่อ request, การตรวจ trusted issuer, audience, expiry และ scope, approval ที่ผูกกับ action, validator ของ Registry แบบบางส่วนที่มีเอกสารกำกับ, policy และ audit โดยไม่ต้องเปิด network socket:

```bash
cd phases/19-capstone-projects/13-mcp-server-with-registry
python3 code/main.py
npx tsx code/main.ts
python3 -m unittest discover -s code/tests -v
```

โปรเจกต์ TypeScript เปิดเผยรูปแบบ JSON-RPC แบบ stateless ผ่าน stdio โดยไม่ใช้ MCP SDK เส้นทาง `tools/call` ของมันบังคับใช้ input schema แบบจำกัดขอบเขตชุดเดียวกับที่ `tools/list` ประกาศไว้ หาก argument ของ tool ที่รู้จักไม่ถูกต้อง จะส่งคืน result ที่สมบูรณ์พร้อม `isError: true` โดยไม่เรียก executor:

```bash
cd phases/19-capstone-projects/13-mcp-server-with-registry/code/ts
npm install
npm run typecheck
npm test
npm run demo
```

โมเดลเหล่านี้พิสูจน์ได้เพียงตรรกะของ contract ในเครื่อง ไม่ได้พิสูจน์ HTTP header, การแลกเปลี่ยน OAuth, การเผยแพร่ใน Registry, การเชื่อมต่อ OPA, load balancing หรือการที่ collector ได้รับข้อมูล

## ตัวอย่างบน Wire (Wire Example)

```http
POST /mcp HTTP/1.1
Host: mcp.internal.example.com
Content-Type: application/json
Accept: application/json, text/event-stream
MCP-Protocol-Version: 2026-07-28
Mcp-Method: tools/call
Mcp-Name: postgres.readonly
Authorization: Bearer REDACTED

{
  "jsonrpc": "2.0",
  "id": 42,
  "method": "tools/call",
  "params": {
    "name": "postgres.readonly",
    "arguments": {"sql": "SELECT 1"},
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientCapabilities": {},
      "io.modelcontextprotocol/clientInfo": {
        "name": "internal-platform-client",
        "version": "1.0.0"
      }
    }
  }
}
```

## นำไปใช้งานจริง (Ship It)

ส่ง repository ที่ประกอบด้วย:

- `server.json` ที่ถูกต้องตาม schema;
- เซิร์ฟเวอร์ทั้งแบบอ่านอย่างเดียวและแบบเปลี่ยน state;
- `server/discover`, `tools/list` แบบ deterministic และ `tools/call` ที่มี policy ควบคุม;
- การ deploy แบบ Streamable HTTP พร้อม replica 2 ตัวที่ใช้แทนกันได้;
- การเชื่อมต่อ authorization และ approval;
- Registry publisher หรือ adapter สำหรับ private Registry API;
- policy definition และ approval record ที่ผูกกับ action;
- ผลลัพธ์ audit ที่ปกปิดข้อมูลแล้ว และการส่งต่อ trace;
- หลักฐานความล้มเหลวบน wire และ proxy;
- หลักฐานด้าน admission, retry, health และ rollback พร้อม digest ของชุดหลักฐานที่ปกปิดข้อมูลแล้ว

| น้ำหนัก | เกณฑ์ | หลักฐาน |
|---:|---|---|
| 25 | ความถูกต้องของ protocol | request metadata แบบ stateless, discovery, result, header และกรณีเชิงลบ |
| 20 | Authorization | กรณีของ issuer, audience, expiry, scope และ approval ที่ผูกกับ action |
| 15 | ความสมบูรณ์ของ Registry | `server.json` ที่ถูกต้อง, publication record, live discovery probe และรายงาน drift |
| 15 | Policy และความปลอดภัย | กรณี allow, deny, ผิดรูปแบบ, approval หมดอายุ และข้อมูลละเอียดอ่อน |
| 15 | การ scale และความน่าเชื่อถือ | replica 2 ตัว, ไม่พึ่งพา affinity, การยกเลิก, timeout และการกู้คืน |
| 10 | ความสามารถในการ audit | audit ฝั่งผู้รับที่ปกปิดข้อมูลแล้ว และหลักฐาน trace |

## แบบฝึกหัด (Exercises)

1. เปลี่ยน URL ของ remote ที่เผยแพร่ โดยไม่แตะเซิร์ฟเวอร์ที่ทำงานอยู่ ทำให้การตรวจสอบ registry รายงาน drift ที่เกิดขึ้นอย่างตรงจุด
2. ส่ง `tools/list` สองครั้งด้วย input เดียวกัน และพิสูจน์ว่าลำดับ tool เหมือนกันทุกไบต์ จากนั้นทำให้ `ttlMs` หมดอายุแล้ว refresh
3. ส่ง body ที่ถูกต้องแต่ใช้ header `MCP-Protocol-Version` ที่ต่างออกไป ส่งคืน `-32020` และห้ามเรียก policy หรือ tool
4. สร้าง token สำหรับเซิร์ฟเวอร์แบบอ่านอย่างเดียว แล้วนำไปใช้กับเซิร์ฟเวอร์แบบเปลี่ยน state พิสูจน์ว่าการตรวจสอบ audience ล้มเหลวก่อน handler ทำงาน
5. ผูก approval เข้ากับ digest ของ argument ที่ normalize แล้วชุดเดียว เปลี่ยนหนึ่งฟิลด์ แล้วพิสูจน์ว่า approval นั้นเล่นซ้ำไม่ได้
6. กำหนดเส้นทางการเรียกที่ต่อเนื่องกันให้สลับไปยัง replica ต่างตัว แทนที่หน่วยความจำที่ซ่อนอยู่ใน process ด้วย shared handle ที่ระบุชัดเจน ทุกจุดที่ workflow ต้องการความคงอยู่ของข้อมูล
7. ตัดการเชื่อมต่อ SSE ที่ผูกกับ request แล้ว retry ด้วย JSON-RPC request ID ใหม่ ตรวจสอบว่าไม่มีการใช้เส้นทางกู้คืนของ `Last-Event-ID`

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริงๆ |
|---|---|---|
| Stateless MCP | "ไม่มี state เลยที่ไหน" | ไม่มี protocol session; state ข้ามการเรียกต้องระบุชัดเจนและให้เซิร์ฟเวอร์เป็นผู้จัดการ |
| `server.json` | "manifest ของ tool" | Registry metadata สำหรับการตั้งชื่อ, การแพ็กเกจ, การกำหนดค่า และ transport |
| `server/discover` | "handshake" | RPC ปกติที่ต้องเรียกเสมอ เพื่อดู version และ capability แบบ live ไม่ใช่ตัวเริ่มต้น session |
| Cache scope | "cache ได้ไหม" | ผลที่ cache ได้นั้นปลอดภัยที่จะนำกลับมาใช้ร่วมกันหรือใช้เฉพาะรายบุคคล |
| Policy decision | "token อนุญาตแล้ว" | การตัดสินใจแยกต่างหากโดยพิจารณา actor, tool, เป้าหมาย, argument และ context |
| Approval record | "คนกดยืนยันแล้ว" | หลักฐานที่ผูกกับ actor หนึ่งคนและ action ที่มีผลกระทบหนึ่งรายการ ภายใต้นโยบายการหมดอายุ |
| Explicit handle | "session ID" | ข้อมูลของแอปพลิเคชันทั่วไปที่ใช้อ้างถึง state ที่เซิร์ฟเวอร์จัดการ ไม่ใช่ state ของ connection ในระดับ protocol |

## อ่านเพิ่มเติม (Further Reading)

- [MCP 2026-07-28 key changes](https://modelcontextprotocol.io/specification/2026-07-28/changelog)
- [Streamable HTTP](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http)
- [Server discovery](https://modelcontextprotocol.io/specification/2026-07-28/server/discover)
- [MCP authorization](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization)
- [Official Registry server.json requirements](https://github.com/modelcontextprotocol/registry/blob/main/docs/reference/server-json/official-registry-requirements.md)
- [Official Registry OpenAPI contract](https://registry.modelcontextprotocol.io/openapi.yaml)
