# Stateless MCP Gateway และการอนุมัติเข้า Registry (Stateless MCP Gateways and Registry Admission)

> Gateway ควรทำให้ทุกเส้นทาง (route) ชัดเจน โปรโตคอล 2026-07-28 ให้ขอบเขตของ method, name, version, capability, identity, cache และ trace โดยไม่ต้องใช้ transport session

**Type:** Learn
**Languages:** Python, TypeScript
**Prerequisites:** Phase 13 · 15 (security), Phase 13 · 16 (authorization)
**Time:** ~75 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- รวม MCP server หลายตัวไว้หลัง endpoint 2026-07-28 เดียวโดยไม่ต้องผูก session กับ server ตัวใดตัวหนึ่ง
- ตรวจสอบ metadata ราย request และ routing header ก่อนนำ policy ไปใช้หรือส่งต่อ request
- รวม tool เข้าด้วยกันด้วย namespace ที่คงที่ ลำดับที่แน่นอน descriptor pin, RBAC และ private caching
- ปฏิบัติต่อ record ใน registry เป็นหลักฐานสำหรับการค้นพบเท่านั้น ซึ่งยังต้องผ่าน admission policy
- จัดการ request-scoped SSE, `subscriptions/listen`, การ retry ด้วย MRTR และการเรียก Tasks extension ให้ถูกต้อง
- แยก legacy handshake และการรองรับ session ออกจากเส้นทาง modern

## ปัญหา (The Problem)

การเชื่อมต่อ client เข้ากับ server เดียวโดยตรงนั้นทำได้ง่าย แต่ deployment ขนาดใหญ่ต้องมีคำตอบที่สม่ำเสมอสำหรับคำถามที่ยากกว่า:

- อนุญาตให้ใช้ server ตัวไหนได้บ้าง?
- principal ใดเห็นและเรียกแต่ละ tool ได้บ้าง?
- จะเกิดอะไรขึ้นเมื่อ backend สองตัวเปิดเผยชื่อเดียวกัน?
- การเปลี่ยนแปลง descriptor จะถูกตรวจสอบอย่างไร?
- rate limit และ audit event ถูกนำไปใช้ที่ไหน?
- instance ใดก็ตามสามารถรับ request ถัดไปได้หรือไม่?

Gateway วางอยู่ระหว่าง client และ backend MCP server มันเปิด MCP endpoint เดียว นำ policy แบบ cross-cutting ไปใช้ และส่ง request ที่ได้รับอนุมัติไปยังปลายทาง

Gateway รุ่นเก่าหลายแบบ multiplex client session เดียวไปเป็นหลาย backend session และเขียนทับ `Mcp-Session-Id` ซึ่งเป็นการออกแบบเพื่อความเข้ากันได้แบบ legacy แกนหลักของ 2026-07-28 ไม่มี protocol session
## แนวคิด (The Concept)

### เส้นทางของ gateway แบบสมัยใหม่

สำหรับแต่ละคำขอ:

1. ยืนยันตัวตนของผู้ใช้จาก transport authorization
2. ตรวจสอบ `MCP-Protocol-Version`, `Mcp-Method`, `Mcp-Name`, และ `params._meta`
3. อนุญาตการเข้าถึงสำหรับ principal, resource, method, tool, และ arguments
4. ใช้นโยบายของ descriptor, registry, rate, และข้อมูล
5. สร้างคำขอใหม่ที่สมบูรณ์ในตัวเองสำหรับ backend ที่ถูกเลือก
6. ตรวจสอบผลลัพธ์จาก backend และส่งผลลัพธ์ของ gateway กลับ
7. บันทึก audit event โดยไม่ log secrets

ไม่มีขั้นตอนใดต้องพึ่ง protocol session ที่ซ่อนอยู่ สถานะของแอปพลิเคชันยังคงอยู่ได้ใน database, explicit handle, Task, หรือ MRTR state ที่มีการป้องกันความสมบูรณ์

### นโยบาย runtime คือการตัดสินใจหลักของ gateway

Admission เป็นตัวตัดสินว่า backend version ใดสามารถเข้าสู่ gateway ได้ แต่ไม่ได้อนุญาตการเรียกใช้งานจริง สำหรับทุกคำขอ gateway จะคำนวณนโยบายใหม่จาก principal ที่ยืนยันตัวตนแล้ว, issuer และ resource, tenant, method และ name ที่ตรงกัน, arguments ที่ normalize แล้ว, descriptor pin ที่ admit แล้ว, สถานะสุขภาพของ backend ปัจจุบัน, capability intersection, data classification, สถานะ rate, และ approval ใดๆ ที่ผูกกับ action

ลำดับนี้สำคัญ Registry record อาจยัง active อยู่ขณะที่ role ของผู้ใช้ถูกเพิกถอนไปแล้ว descriptor อาจยังถูก pin อยู่ขณะที่ destination argument ข้าม tenant boundary backend อาจยังได้รับการอนุมัติอยู่ ขณะที่ incident policy สั่ง quarantine การเรียกที่เปลี่ยน state ดังนั้น นโยบาย runtime จึงเป็นการตัดสินใจอนุญาตหรือปฏิเสธหลัก โดยมี evidence จาก Registry และ descriptor เป็นข้อมูลนำเข้า

อย่า cache ผลการอนุญาตไว้ภายใต้ connection หรือ session identifier ที่ถูกลบออกไปแล้ว หากนโยบายใช้งานไม่ได้ ให้ทำตาม failure policy ที่ประกาศไว้สำหรับแต่ละ operation class ค่าเริ่มต้นที่ปลอดภัยคือ fail closed สำหรับการเปลี่ยน state และการอ่านข้อมูลที่อ่อนไหว ส่วน public read path ที่ได้รับการอนุมัติอย่างชัดเจนอาจใช้ last-known policy ที่มีอายุสั้นได้ เฉพาะเมื่อ risk model อนุญาตเท่านั้น บันทึกว่านโยบาย version ใดและ failure path ใดเป็นตัวตัดสินใจ จากนั้นจึงตรวจสอบผลลัพธ์จาก backend ก่อนส่งกลับ

### Endpoint POST เดียว

Streamable HTTP แบบสมัยใหม่ส่งแต่ละ JSON-RPC message ผ่าน POST:

```text
POST /mcp
Authorization: Bearer <gateway-token>
MCP-Protocol-Version: 2026-07-28
Mcp-Method: tools/call
Mcp-Name: notes.search
Accept: application/json, text/event-stream
```

gateway สามารถตอบกลับ POST นั้นด้วย JSON หรือ SSE ที่จำกัดอยู่กับคำขอนั้นได้ สำหรับคำขอแบบสมัยใหม่ GET และ DELETE จะตอบ 405 ส่วน `Mcp-Session-Id` และ `Last-Event-ID` ไม่ได้สร้าง authority, affinity, หรือพฤติกรรม replay ใดๆ

ค่าใน header และ body ต้องตรงกัน หากไม่ตรงกันให้ปฏิเสธด้วย `-32020` ก่อนค้นหา backend วิธีนี้ทำให้ load balancer, gateway, และ rate limiter สามารถ route ได้โดยไม่ต้อง parse body ทั้งหมด และยังคงรักษาความสมบูรณ์แบบ end-to-end ไว้

ตรวจสอบตามลำดับที่กำหนดอย่างเคร่งครัด: ชนิดข้อมูลของ JSON-RPC และ metadata, ความเท่ากันของ header กับ body, จากนั้นจึงตรวจการรองรับ version ที่ตรงกัน หากไม่ตรงกันให้ตอบ HTTP 400 พร้อม `-32020` หาก header และ body ตรงกันแต่ version ไม่รองรับ ให้ตอบ HTTP 400 พร้อม `-32022` และ `data` ตรงตาม `{"supported":["2026-07-28"],"requested":"<actual>"}` หาก method ไม่รู้จักให้ตอบ HTTP 404 พร้อม `-32601`

`ProtocolError` มี `data` ที่เป็นตัวเลือก และ gateway จะ serialize ค่านี้ลงใน JSON-RPC error object notification ไม่มี `id` ดังนั้นจึงไม่ได้รับ JSON-RPC success หรือ error เลย HTTP notification ที่รับแล้วจะตอบ 202 พร้อม body ว่าง

### ทำ discovery ในทุกชั้น

gateway ต้อง implement `server/discover` ให้กับ client นอกจากนี้ยังต้อง discover แต่ละ backend เพื่อให้รู้ protocol version, capability, และ extension

ตัวอย่างผลลัพธ์ของ gateway:

```json
{
  "resultType": "complete",
  "supportedVersions": ["2026-07-28"],
  "capabilities": {
    "tools": {"listChanged": true}
  },
  "ttlMs": 30000,
  "cacheScope": "private",
  "_meta": {
    "io.modelcontextprotocol/serverInfo": {
      "name": "enterprise-gateway",
      "version": "2.0.0"
    }
  }
}
```

ให้ประกาศเฉพาะ capability intersection ที่ gateway สามารถรองรับได้แบบ end-to-end ฟีเจอร์ของ backend ไม่ได้ปลอดภัยโดยอัตโนมัติสำหรับการเปิดเผย ฟีเจอร์ของ gateway ที่ไม่มีเส้นทางไปยัง backend ก็ไม่มีประโยชน์ที่จะประกาศ

`serverInfo` เป็นข้อมูลแสดงผลและการวินิจฉัยที่ backend รายงานด้วยตัวเอง อย่าใช้เป็นหลักฐานของ registry หรือ publisher

### Client capability ต่อคำขอ

ทุกคำขอที่ส่งต่อต้องมี envelope `_meta` ที่เป็นปัจจุบัน:

```json
{
  "io.modelcontextprotocol/protocolVersion": "2026-07-28",
  "io.modelcontextprotocol/clientCapabilities": {},
  "io.modelcontextprotocol/clientInfo": {
    "name": "enterprise-gateway",
    "version": "1.0.0"
  }
}
```

อย่าคัดลอก client capability ชั้นนอกไปให้ backend แบบไม่ตรวจสอบ gateway คือ client ของ backend ให้ประกาศเฉพาะฟีเจอร์ที่ gateway จะ mediate ได้อย่างถูกต้องเท่านั้น

### การตั้งชื่อแบบ deterministic

รวม tool ของ backend เข้าด้วยกันภายใต้ชื่อสาธารณะที่คงที่:

```text
notes.search
notes.create
issues.list
issues.open
```

เก็บ mapping จากชื่อสาธารณะไปยัง backend และชื่อ tool เดิม อย่าเลือก collision ตัวแรกหรือตัวสุดท้ายเด็ดขาด ชื่อสาธารณะเป็นส่วนหนึ่งของสัญญา approval และ audit ดังนั้นการเปลี่ยนชื่อถือเป็นการ migration

`tools/list` ต้องเป็น deterministic เมื่อการมองเห็นต่างกันตาม principal ให้ตอบ `cacheScope: private` การใช้ `ttlMs` ที่มีขอบเขตจะช่วยลดภาระการ discovery ของ backend โดยไม่ทำให้รายการเฉพาะผู้ใช้รั่วข้าม authorization context

descriptor ของ tool ที่เปิดเผยทุกตัวต้องมีชื่อที่คงที่, description, และ `inputSchema` ระดับ root เป็น object การตั้งชื่อรวมไม่สามารถลบ field ที่จำเป็นของ descriptor ได้ ผลลัพธ์ list แบบสมบูรณ์ยังต้องมี `resultType`, metadata ของ server identity, และ cache hint ด้วย

### Pin descriptor ที่ได้รับอนุมัติ

ในขั้นตอน admission ให้ canonicalize descriptor ทั้งหมด แล้วเก็บ digest ไว้ภายใต้ชื่อสาธารณะที่ qualify แล้ว ในขั้นตอน list และ call ให้เปรียบเทียบ descriptor ปัจจุบันกับ digest ที่อนุมัติไว้

หากมีการเปลี่ยนแปลง:

- ลบออกจาก `tools/list`
- ปฏิเสธการเรียกโดยตรง
- ส่ง audit event
- ต้องได้รับการอนุมัติใหม่จาก policy หรือมนุษย์ก่อนจึงจะอัปเดต pin ได้

gateway เป็นจุดบังคับใช้นโยบายกลางที่มีประโยชน์ แต่ไม่ได้ทำให้ descriptor ที่เห็นครั้งแรกกลายเป็นสิ่งที่ปลอดภัย การ review ครั้งแรกยังจำเป็นอยู่

### Registry ช่วยค้นหา แต่ไม่ได้ตัดสิน

Registry `server.json` ให้ metadata สำหรับการเผยแพร่ record ที่ผูกกับ package อาจมีลักษณะดังนี้:

```json
{
  "$schema": "https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json",
  "name": "com.example/notes",
  "description": "Example notes MCP server.",
  "version": "1.0.0",
  "packages": [
    {
      "registryType": "npm",
      "identifier": "@example/notes-mcp",
      "version": "1.0.0",
      "transport": {"type": "stdio"}
    }
  ]
}
```

metadata การเผยแพร่ไม่ได้บรรจุการตัดสินใจด้านความปลอดภัยของ gateway ให้เก็บหลักฐาน publisher และ provenance ที่ตรวจสอบแล้วไว้ใน admission state แยกต่างหาก:

```json
{
  "registryName": "com.example/notes",
  "registryVersion": "1.0.0",
  "publisher": {"namespace": "com.example", "status": "verified"},
  "provenance": {
    "source": "registry.modelcontextprotocol.io",
    "recordId": "com.example/notes@1.0.0"
  },
  "admission": {"status": "approved", "reviewedBy": "gateway-policy"}
}
```

gateway ตรวจสอบรูปแบบของ `server.json` และเชื่อมกับ external state นั้น แต่ gateway ยังต้องมี admission policy ของตัวเองอยู่

สำหรับแต่ละ backend ที่ได้รับการ admit ให้บันทึก:

- registry และ record identifier ที่แน่นอน
- หลักฐาน namespace หรือ domain ของ publisher ที่ตรวจสอบแล้ว
- transport และ endpoint ที่อนุญาต
- version ที่ pin ไว้ หรือ upgrade policy ที่ได้รับอนุมัติ
- digest ของ artifact หรือ descriptor
- authorization issuer และ resource
- ผู้ review, เวลาที่อนุมัติ, และวันหมดอายุ

อย่ายอมรับ server เพียงเพราะชื่อที่แสดงคล้ายกับผลิตภัณฑ์ที่คุ้นเคย และอย่าถือว่าการมีอยู่ใน registry คือการ review ความปลอดภัยเชิงปฏิบัติการ server แบบ private ก็สามารถ admit ผ่าน evidence schema เดียวกันได้ แม้จะไม่เคยปรากฏใน public registry

บทเรียนนี้ implement จุดเชื่อมของ gateway: เชื่อมหลักฐานการเผยแพร่เข้ากับ local admission ก่อนที่ backend จะสามารถ route ได้ [บทที่ 30: MCP Registry Supply Chain, Admission, Drift, and Rollback](../../30-mcp-registry-supply-chain-and-drift/docs/en.md) สร้าง control plane ฉบับเต็มสำหรับการพิสูจน์ namespace แบบ exact, provenance ของ artifact, pin ที่ไม่เปลี่ยนแปลง, การ drift ของ descriptor แบบ live, การ reconcile สถานะของ Registry, admission ledger ที่ตรวจพบการแก้ไขได้, และ rollback ที่อิงหลักฐาน ให้แยก supply-chain state นั้นออกจากการตัดสินใจ runtime ต่อคำขอที่อธิบายไว้ข้างต้น

### การจัดการ credential

gateway ยืนยันตัวตนของ caller และยืนยันตัวตนกับ backend แยกต่างหาก credential ของ backend จะไม่ถูกส่งไปให้ client เด็ดขาด

ให้ระบุ binding เหล่านี้อย่างชัดเจน:

```text
outer principal -> gateway role and policy
backend issuer + resource -> backend registration and token
```

อย่าส่ง outer gateway token ไปยัง backend และอย่านำ backend token ไปใช้กับ issuer หรือ resource อื่น หาก tool ทำงานในนามของผู้ใช้ปลายทาง ให้รักษาการมอบสิทธิ์นั้นด้วย exchange หรือ claims model ที่ออกแบบไว้ แทนการปลอมตัวเป็นผู้ใช้ด้วย service credential ที่ใช้ร่วมกัน

### Rate limit โดยไม่พึ่ง session

กำหนดขีดจำกัดตาม principal ที่ยืนยันตัวตนแล้ว, issuer, resource, public tool, cost class, และช่วงเวลา ไม่มี session id และแม้จะมีก็ง่ายต่อการเปลี่ยนแปลง

ทำการตรวจสอบเบื้องต้นที่มีต้นทุนต่ำก่อนใช้ทรัพยากรกับงานที่มีต้นทุนสูง ตัดสินใจว่าคำขอที่ถูกปฏิเสธจะนับรวมกับ abuse limit, business quota หรือทั้งสองอย่าง

### Audit ลำดับการตัดสินใจ

บันทึกข้อมูลให้เพียงพอที่จะสร้างการเรียกใช้ขึ้นมาใหม่ได้:

- request และ trace identifier
- principal ที่ยืนยันตัวตนแล้วและ issuer
- public tool และ backend route
- version ของ descriptor pin
- การตัดสินใจของนโยบายและเหตุผล
- latency และประเภทของผลลัพธ์
- MRTR round หรือ task identifier เมื่อเกี่ยวข้อง

ปกปิด bearer token, authorization code, refresh token, raw secret และ argument ที่อ่อนไหวซึ่งไม่จำเป็น

### SSE ที่จำกัดอยู่กับคำขอ

POST ปกติอาจตอบด้วย SSE ที่จำกัดอยู่กับคำขอนั้นได้ เมื่อมีการ stream งานระหว่างคำขอเดียวนั้น การปิด response stream จะยกเลิกคำขอ HTTP แบบสมัยใหม่ที่กำลังดำเนินอยู่

อย่าสร้าง GET stream แยกต่างหาก และอย่าสัญญาการ replay ด้วย Last-Event-ID สิ่งเหล่านี้เป็นสมมติฐานของ transport รุ่นเก่า

### การแจ้งเตือนการเปลี่ยนแปลงแบบ long-lived

สำหรับ notification การเปลี่ยนแปลงของ list และ resource client ปัจจุบันจะส่ง `subscriptions/listen` ผ่าน POST และรับ SSE response กลับมา ตัวกรอง notification ใช้ field แบบ flat ที่แน่นอนได้แก่ `toolsListChanged`, `promptsListChanged`, `resourcesListChanged`, และ `resourceSubscriptions`:

```json
{
  "jsonrpc": "2.0",
  "id": "listen-tools",
  "method": "subscriptions/listen",
  "params": {
    "notifications": {
      "toolsListChanged": true
    },
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientCapabilities": {}
    }
  }
}
```

event แรกจะยืนยัน subset ที่รองรับ โดย subscription identifier คือ JSON-RPC id ของคำขอที่เปิด stream:

```json
{
  "jsonrpc": "2.0",
  "method": "notifications/subscriptions/acknowledged",
  "params": {
    "_meta": {
      "io.modelcontextprotocol/subscriptionId": "listen-tools"
    },
    "notifications": {
      "toolsListChanged": true
    }
  }
}
```

จากนั้น gateway จะส่งต่อเฉพาะประเภทการเปลี่ยนแปลงที่ได้รับการยืนยันแล้วเท่านั้น notification ทุกตัวบน stream นั้นจะมี `io.modelcontextprotocol/subscriptionId` เดียวกันอยู่ใน `params._meta` ไม่มีการ replay หรือการ re-listen อัตโนมัติ เมื่อเชื่อมต่อใหม่ client ต้องเปิด subscription ใหม่และรีเฟรช list ที่ตนพึ่งพา การปิดแบบ graceful ที่ server เป็นผู้เริ่มจะส่งผลลัพธ์สมบูรณ์ตัวสุดท้ายที่ติด tag ด้วย subscription id เดียวกัน

เส้นทางสมัยใหม่แทนที่ `resources/subscribe`, `resources/unsubscribe`, และ GET stream ที่ไม่ได้ร้องขอแบบ standalone ให้เก็บสิ่งเหล่านั้นไว้เฉพาะในเส้นทางรุ่นเก่าที่ควบคุมด้วย version gate

### MRTR ผ่าน gateway

เมื่อ backend ส่ง `resultType: input_required` กลับมา gateway จะส่งต่อผลลัพธ์นั้นได้ก็ต่อเมื่อ outer client รองรับ input request ที่จำเป็น ต้องคงค่า `requestState` ไว้แบบ byte ต่อ byte เว้นแต่ gateway จะตั้งใจยุติและออกคำสั่งใหม่สำหรับการโต้ตอบนั้น

client จะ retry public tool เดิมด้วย JSON-RPC id ใหม่และ `inputResponses` gateway จะตรวจสอบการอนุญาตของการ retry ใหม่ ตรวจว่า public route เดิมยังตรงกัน แล้วจึงส่ง backend request ใหม่ไป อย่าสันนิษฐานว่ารอบก่อนหน้าได้ให้การอนุมัติแบบไม่จำกัด

### การ route ของ Tasks extension

Tasks เป็น official extension ที่ระบุด้วย `io.modelcontextprotocol/tasks` มันไม่ได้เป็นตัวแทนของ core session

client ประกาศ extension นี้ภายใน per-request client capability และ gateway จะประกาศใน discovery ก็ต่อเมื่อสามารถรักษา lifecycle ได้แบบ end-to-end สำหรับ `tools/call` ที่รองรับ backend เป็นผู้ตัดสินใจเพียงฝ่ายเดียวว่าจะคืนผลลัพธ์ปกติหรือ `resultType: task` ผลลัพธ์ของ task จะมี `taskId`, `status`, timestamp, `ttlMs` และ `pollIntervalMs` ที่เป็นตัวเลือก อยู่ในผลลัพธ์โดยตรง task ต้องอ่านได้จากที่เก็บถาวรแล้วก่อนที่จะส่งผลลัพธ์นั้น

gateway จะบันทึก principal ที่ยืนยันตัวตนแล้วและ backend route สำหรับ opaque task identifier คำเรียกที่ตามมา ได้แก่ `tasks/get`, `tasks/update`, และ `tasks/cancel` จะใช้ `params.taskId` เป็น `Mcp-Name` ซึ่งทำหน้าที่เป็น routing key สำหรับ intermediary `tasks/get` จะคืน `resultType: complete` พร้อมสถานะ task ปัจจุบัน และแนบผลลัพธ์สุดท้ายหรือ protocol error ไว้ในสถานะสิ้นสุด `tasks/update` จะส่ง `inputResponses` ที่มี key สำหรับ input ของ task ที่ค้างอยู่ แล้วคืน acknowledgment ที่สมบูรณ์และว่างเปล่า `tasks/cancel` เป็นเจตนาแบบ cooperative ที่คืน acknowledgment ที่สมบูรณ์และว่างเปล่า ไม่ได้รับประกันว่างานจะหยุดลง

อย่า implement method ใหม่ของ `tasks/list` หรือ `tasks/result` สิ่งเหล่านั้นเป็นของโมเดลเชิงทดลองรุ่นเก่า task ที่ต้องการ input จะเปิดเผย request แบบ embedded ที่สมบูรณ์ผ่าน `tasks/get` และ client จะตอบกลับผ่าน `tasks/update` ไม่ใช่การ retry tool call เดิม client ยังคง poll ตามช่วงเวลาที่แนะนำ การสร้าง task ยังคงเป็นการตัดสินใจของ server

สถานะ route ของ task ที่คงทนเป็นข้อมูลของแอปพลิเคชัน ซึ่ง key ด้วย task handle ไม่ใช่ protocol session

### ขอบเขตความเข้ากันได้

หาก gateway ต้องให้บริการ client หรือ backend รุ่นเก่า:

- ตรวจจับยุคของ protocol อย่างชัดเจน
- เก็บ initialization, transport session, GET stream, resource subscription, และคำศัพท์ task รุ่นเก่าไว้ภายใน legacy adapter
- ห้ามให้ legacy session id รั่วเข้าไปใน modern routing หรือ authorization
- เลือกใช้ discovery probe ที่มีขอบเขต และ fallback policy ที่ชัดเจน มากกว่าการ downgrade แบบเงียบๆ

```figure
t3-gateway-funnel
```
## สร้างตามนี้ (Build It)

`code/main.py` เขียน in-process protocol gateway และ backend server สองตัว แต่ละ backend รับ request ใหม่ที่ใช้ current protocol gateway ให้ discovery, การกรอง deterministic ตาม user `tools/list`, namespaced routing, Registry `server.json` พร้อม admission state ภายนอก, descriptor pin, RBAC, rate limit ที่ key ด้วย principal, audit decision และการตอบรับ SSE `subscriptions/listen` ที่จำลองขึ้น

โมเดลรับ request body ที่ parse แล้ว routing header และ bearer identity ที่ยืนยันตัวตนแล้ว มันไม่ใช่ HTTP adapter ที่สมบูรณ์ และไม่ parse `Content-Type` หรือสัญญา `Accept` ทั้งหมด หากจะต่อใช้งานจริง ให้เชื่อมกับ Streamable HTTP adapter ของบทเรียน 09 ซึ่งต้องใช้ `Content-Type: application/json` และค่า `Accept` ที่มีทั้ง `application/json` และ `text/event-stream`

รันด้วยคำสั่ง:

```bash
cd phases/13-tools-and-protocols/17-mcp-gateways-and-registries
python3 code/main.py
npx tsx code/main.ts
python3 -m unittest discover code/tests -v
```

demo จะแสดง request id ของ outer request และ request id ของ backend ที่สร้างใหม่ เพื่อให้เห็นว่า hop ที่ไม่มี state นั้นเกิดขึ้นจริง

## นำไปใช้งาน (Use It)

แทนที่ backend object แบบ in-process ด้วย client ของ current protocol ตัวจริง และคงจุดเชื่อมต่อเดิมไว้:

- Admission record ก่อนการเชื่อมต่อ
- Backend discovery ก่อนเปิดเผย capability
- Qualified public name ก่อนการ authorization
- Descriptor pin ก่อน list หรือ call
- Metadata ใหม่ต่อ request ก่อนส่งต่อ
- ตรวจสอบผลลัพธ์ก่อนส่งกลับ

## ส่งมอบ (Ship It)

บทเรียนนี้ส่งมอบ `outputs/skill-gateway-bootstrap.md` ซึ่งเป็นการออกแบบ modern gateway ที่ครอบคลุม ingress, discovery, admission, namespace, authorization, caching, streaming, subscription, MRTR, Tasks, observability และการแยก legacy

## แบบฝึกหัด (Exercises)

1. เพิ่ม trace context ลงใน metadata ของ outer request และ forwarded request แล้วบันทึกความสัมพันธ์ (correlation) นี้ใน audit event
2. เพิ่ม backend ที่รองรับ Tasks และ route `tasks/get` ตาม task id ใน `Mcp-Name`
3. เปลี่ยน descriptor ของ backend หนึ่งตัว แล้วพิสูจน์ว่าทั้ง discovery และ direct call ถูกบล็อก
4. เพิ่ม capability ของ server ที่ขึ้นกับ principal และอธิบายว่าทำไม discovery ต้องถูก cache แบบ private
5. เขียน interface ของ legacy adapter โดยไม่เพิ่ม state ของ legacy ใดๆ ลงในคลาส `Gateway` แบบ modern

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | ความหมาย |
|------|---------|
| MCP gateway | เซิร์ฟเวอร์สำหรับนโยบายและการ routing ที่อยู่ระหว่าง client กับ backend MCP server |
| Admission record | หลักฐานและการตัดสินใจด้านนโยบายที่อนุญาตให้ backend หนึ่งตัวเข้าสู่ gateway |
| Qualified tool name | เส้นทาง public ที่คงที่ เช่น `notes.search` |
| Descriptor pin | digest ที่อนุมัติแล้ว ซึ่งถูกตรวจสอบระหว่าง discovery และ dispatch |
| Private cache scope | ผลลัพธ์ที่ cache ไว้ซึ่งจำกัดให้ใช้ได้เฉพาะ authorization context เดียว |
| Request-scoped SSE | streaming response ที่ผูกกับ POST request เพียงหนึ่งครั้ง |
| `subscriptions/listen` | SSE stream ที่ client เปิดไว้สำหรับการแจ้งเตือนการเปลี่ยนแปลงแบบยาวนานที่เลือกไว้ |
| Task route | การ map จาก opaque task id ของแอปพลิเคชันไปยัง backend ที่รับผิดชอบ |
| Legacy adapter | ขอบเขตที่ระบุชัดเจนและควบคุมตาม version สำหรับ handshake และพฤติกรรม session แบบเก่า |

## อ่านเพิ่มเติม (Further Reading)

- [Streamable HTTP transport](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http)
- [Server discovery](https://modelcontextprotocol.io/specification/2026-07-28/server/discover)
- [Official Registry server.json requirements](https://github.com/modelcontextprotocol/registry/blob/main/docs/reference/server-json/official-registry-requirements.md)
- [MCP Tasks extension](https://tasks.extensions.modelcontextprotocol.io/specification/draft/tasks)
