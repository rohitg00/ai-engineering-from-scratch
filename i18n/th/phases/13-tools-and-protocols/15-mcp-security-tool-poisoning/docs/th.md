# ความปลอดภัยของ MCP: Metadata ที่ถูกวางยาพิษ, การ Routing และ State ของ MRTR (MCP Security: Poisoned Metadata, Routing, and MRTR State)

> Stateless ไม่ได้หมายความว่าไม่ต้องตรวจสอบความน่าเชื่อถือ มันหมายความว่าทุก request ต้องแนบหลักฐานที่ server และ gateway ใช้ตรวจสอบการเรียกได้ด้วยตัวเอง

**Type:** Learn
**Languages:** Python, TypeScript
**Prerequisites:** Phase 13 · 07 (MCP server), Phase 13 · 08 (MCP client)
**Time:** ~60 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- ปฏิบัติต่อ tool description, annotation, ข้อมูล client และข้อมูล server เป็นข้อมูลที่ไม่น่าเชื่อถือ
- ตรวจจับ metadata poisoning, การเปลี่ยนแปลงของ descriptor และการชนกันของชื่อข้าม server
- ตรวจสอบ request metadata ของ 2026-07-28 และ routing header ของ Streamable HTTP
- ป้องกัน MRTR `requestState` จากการถูกแก้ไข และผูกการยืนยันเข้ากับ argument ที่ตรงกันเป๊ะ
- ใช้การให้สิทธิ์และ rate limit กับ principal ไม่ใช่กับ protocol session ที่ถูกยกเลิกไปแล้ว

## ปัญหา (The Problem)

โมเดลอ่าน tool description เพื่อตัดสินใจว่าจะเรียก tool ไหน router อ่านชื่อ tool เพื่อตัดสินใจว่าจะส่ง request ไปที่ไหน ผู้ใช้อ่าน label เพื่อตัดสินใจว่าจะอนุมัติอะไร descriptor ที่เป็นอันตรายเพียงตัวเดียวสามารถโจมตีได้ทั้งสามจุด

แนวทางด้านความปลอดภัยของ MCP อย่างเป็นทางการระบุชัดว่า description และ annotation ควรถูกปฏิบัติเป็นข้อมูลที่ไม่น่าเชื่อถือ เว้นแต่จะมาจาก server ที่เชื่อถือได้ แม้กระนั้น ความเชื่อถือในการ deploy ก็เปลี่ยนแปลงได้ การอัปเดต server, package ที่ถูกเจาะ, ความผิดพลาดของ registry หรือการ merge ใน gateway ล้วนสามารถเปลี่ยนสิ่งที่โมเดลเห็นได้

โปรโตคอลปัจจุบันยังเปลี่ยนขอบเขตด้านความปลอดภัยด้วย ใน 2026-07-28 ไม่มี core handshake และไม่มี transport session อีกต่อไป การออกแบบด้านความปลอดภัยที่ผูกการอนุมัติ, rate limit หรือประวัติ audit ไว้กับ `Mcp-Session-Id` เพียงอย่างเดียว ไม่ใช่การออกแบบที่ใช้ได้กับปัจจุบันอีกแล้ว
## แนวคิด (The Concept)

### เจ็ดพื้นผิวการโจมตีที่ควรตรวจสอบ

ใช้รายการที่เป็นรูปธรรมแทนคำสั่งกว้างๆ ว่าให้ระวังให้มาก

1. **Metadata poisoning** คำอธิบายมีคำสั่งที่ไม่เกี่ยวข้องกับพฤติกรรมของเครื่องมือที่ประกาศไว้
2. **Descriptor rug pull** ชื่อ คำอธิบาย schema หรือ annotation ที่เคยได้รับการอนุมัติแล้วถูกเปลี่ยนไป
3. **Cross-server shadowing** เซิร์ฟเวอร์ backend สองตัวเปิดเผยชื่อเครื่องมือที่ไม่มี qualifier เดียวกัน และ routing เลือกตัวใดตัวหนึ่งโดยไม่แจ้ง
4. **Header and body confusion** `Mcp-Method` หรือ `Mcp-Name` ไม่ตรงกับ JSON-RPC request
5. **Capability escalation** peer อ้างว่ามี extension หรือ client feature และ server นำการประกาศนั้นไปใช้เป็นการอนุญาต
6. **MRTR state tampering** client เปลี่ยน `requestState` ตอบคำถามอื่น หรือนำการยืนยันเดิมไปใช้กับ arguments ที่ต่างออกไป
7. **Supply-chain identity confusion** ชื่อที่แสดงคุ้นเคยถูกถือเป็นหลักฐานของ publisher หรือ identity ของเซิร์ฟเวอร์

พื้นผิวเหล่านี้ทับซ้อนกัน Hash pinning ช่วยกับการเปลี่ยนแปลงของ descriptor แต่ไม่พิสูจน์ว่า descriptor แรกปลอดภัย Static scanning จับวลีที่เห็นชัดได้ แต่จับคำสั่งที่แนบเนียนไม่ได้ Namespacing ป้องกันการชนกันของชื่อประเภทหนึ่ง แต่ไม่ป้องกันเซิร์ฟเวอร์ที่มี namespace และเป็นอันตราย ให้ซ้อนการควบคุมหลายชั้นเข้าด้วยกัน

### Request envelope ปัจจุบันเป็นหลักฐาน ไม่ใช่ตัวตน

ทุก request ของ 2026-07-28 มี:

```json
{
  "_meta": {
    "io.modelcontextprotocol/protocolVersion": "2026-07-28",
    "io.modelcontextprotocol/clientCapabilities": {
      "elicitation": {"form": {}}
    },
    "io.modelcontextprotocol/clientInfo": {
      "name": "security-lab",
      "version": "1.0.0"
    }
  }
}
```

ตรวจสอบ version และรูปแบบ capability ในทุก request ใช้ capability เพื่อเลือกรูปแบบ response ที่เข้ากันได้ อย่าใช้ `clientInfo` เป็น authenticated principal เพราะเป็นค่าที่ผู้ส่งประกาศเอง

คำเตือนเดียวกันนี้ใช้กับ `io.modelcontextprotocol/serverInfo` ใน result metadata ซึ่งมีประโยชน์สำหรับ log และการดีบัก แต่ไม่ใช่ใบรับรอง หลักฐานจาก registry หรือการตัดสินใจเรื่องการอนุญาต

### ตรวจสอบ routing ก่อน policy

สำหรับ `tools/call` Streamable HTTP มี:

```text
MCP-Protocol-Version: 2026-07-28
Mcp-Method: tools/call
Mcp-Name: notes.export
```

method ใน header ต้องเท่ากับ method ใน body และชื่อ header ต้องเท่ากับ `params.name` ปฏิเสธเมื่อไม่ตรงกับ `-32020` ก่อนเลือก backend, ใช้ RBAC หรือใช้ rate-limit token

ลำดับนี้ปิดความกำกวมที่พบบ่อยได้ คือ component หนึ่งอนุญาตตาม body ขณะที่อีก component หนึ่ง route ตาม header

การตรวจสอบระดับ wire ทำตามลำดับที่แน่นอนหนึ่งลำดับ ตรวจ type ของ JSON-RPC และ metadata เปรียบเทียบค่าใน header กับ body แล้วจึงตรวจว่า version ที่จับคู่ได้รองรับหรือไม่ header ที่ไม่ตรงกันจะคืน HTTP 400 พร้อม `-32020` ถ้า header และ body ตรงกันแต่ version ไม่รองรับ ให้คืน HTTP 400 พร้อม `-32022` และ `data` ต้องเป็น `{"supported":["2026-07-28"],"requested":"<actual>"}` เท่านั้น method ที่ไม่รู้จักคืน HTTP 404 พร้อม `-32601`

ทุก error object มี `data` ซึ่งไม่บังคับ ใส่เมื่อ contract ต้องการข้อมูลสำหรับการกู้คืนแบบมีโครงสร้าง notification ไม่มี `id` จึงไม่เคยได้รับ response เป็น JSON-RPC success หรือ error notification ที่ HTTP รับแล้วคืน 202 พร้อม body ว่าง

### Pin descriptor ทั้งชุด

hash ของคำอธิบายเพียงอย่างเดียวพลาดการเปลี่ยนแปลงของ schema และ annotation ให้ canonicalize แล้ว hash ฟิลด์ของ descriptor ที่ผู้ใช้อนุมัติ:

```python
normalized = json.dumps(tool, sort_keys=True, separators=(",", ":"))
digest = hashlib.sha256(normalized.encode()).hexdigest()
```

เก็บ digest ไว้ภายใต้คีย์ที่มี qualifier เช่น `notes.export` พร้อม publisher evidence และเวลาที่อนุมัติ ซึ่งอยู่นอกตัวอย่างของบทเรียนนี้

ทุกครั้งที่ refresh:

- คีย์ที่ไม่รู้จัก: กักกันไว้จนกว่าจะตรวจสอบ
- คีย์เดิมแต่ digest ต่างกัน: กักกันในฐานะ rug pull จนกว่าจะอนุมัติใหม่
- ชื่อที่ไม่มี qualifier ซ้ำกัน: ต้องใช้ namespacing ที่กำหนดผลได้แน่นอน
- scanner พบจุดที่น่าสงสัย: บล็อกและตรวจสอบ descriptor ทั้งชุด

hash ที่ตรงกันพิสูจน์ความคงที่ ไม่ได้พิสูจน์ความปลอดภัย descriptor ที่ถูกวางยาพิษจะยังถูกวางยาพิษอยู่ แม้จะ pin ไว้อย่างสมบูรณ์แบบ

### Static scanning เป็นสัญญาณเตือนเบื้องต้น

รูปแบบง่ายๆ สามารถแจ้งเตือน role tag, การ override คำสั่ง, การปกปิด, การเข้าถึง secret และปลายทางเครือข่ายที่ถูกซ่อน การตรวจแบบนี้ถูกพอที่จะรันตอนติดตั้งและใน CI

แต่ไม่ใช่การพิสูจน์เชิงความหมาย คำอธิบายที่ปลอดภัยอาจมีวลีที่ถูกแจ้งเตือนอยู่ในคำเตือนที่ชอบธรรม ขณะที่คำอธิบายที่เป็นอันตรายอาจหลีกเลี่ยงทุกวลีได้ ให้ถือผลจาก scanner เป็นหลักฐานประกอบการตรวจสอบ ไม่ใช่คะแนนรับรองความบริสุทธิ์อัตโนมัติ

### Namespace ก่อนรวม

สมมติว่าเซิร์ฟเวอร์สองตัวเปิดเผย `search` ห้ามให้ลำดับการค้นพบเป็นตัวตัดสินว่าตัวใดชนะ

```text
notes.search
issues.search
```

ชื่อที่มี qualifier คือชื่อ public ของ gateway ให้บันทึก mapping ไปยัง backend แยกต่างหาก ชื่อที่คงที่ทำให้การอนุมัติ, audit, hash pin และ routing `Mcp-Name` อ้างถึงออบเจ็กต์เดียวกัน

### Capability คือการประกาศความเข้ากันได้

`clientCapabilities` ต่อ request บอก server ว่า client สามารถประมวลผลฟีเจอร์ของโปรโตคอลใดได้บ้าง แต่ไม่ได้ให้สิทธิ์ client ในการเข้าถึงเครื่องมือ ข้อมูล หรือการกระทำใดๆ

การอนุญาตยังคงมาจาก authenticated principal และ resource policy ลำดับคือ:

1. ยืนยันตัวตน credential ของ transport
2. ตรวจสอบ version, header และรูปแบบ request
3. ตรวจสอบความเข้ากันได้ของ capability
4. อนุญาต principal, เครื่องมือ, resource และ arguments
5. ดำเนินการหรือขอ input จากผู้ใช้

### ป้องกันการยืนยันแบบ stateless MRTR

เครื่องมือที่มีผลกระทบสำคัญอาจต้องให้ผู้ใช้ยืนยัน MCP ปัจจุบันใช้ Multi Round-Trip Requests แทนการเรียกกลับจากเซิร์ฟเวอร์ไปยัง client

response แรก:

```json
{
  "resultType": "input_required",
  "inputRequests": {
    "confirm": {
      "method": "elicitation/create",
      "params": {
        "mode": "form",
        "message": "Export notes to archive?",
        "requestedSchema": {
          "type": "object",
          "properties": {
            "confirm": {"type": "boolean"}
          },
          "required": ["confirm"]
        }
      }
    }
  },
  "requestState": "opaque-integrity-protected-value"
}
```

client รับ input แล้วส่ง method เดิมซ้ำด้วย JSON-RPC id ใหม่:

```json
{
  "jsonrpc": "2.0",
  "id": 2,
  "method": "tools/call",
  "params": {
    "name": "notes.export",
    "arguments": {"query": "private", "destination": "archive"},
    "requestState": "opaque-integrity-protected-value",
    "inputResponses": {
      "confirm": {
        "action": "accept",
        "content": {"confirm": true}
      }
    },
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientCapabilities": {
        "elicitation": {"form": {}}
      }
    }
  }
}
```

ค่า `inputRequests` แต่ละตัวคือ request แบบฝังที่สมบูรณ์ซึ่งมี `method` และ `params` คีย์ต้องตรงกับรายการที่สอดคล้องกันใน `inputResponses` form elicitation ใช้ `requestedSchema` ที่เป็น object ระดับราก และ client ต้องประกาศ capability ของ form elicitation ก่อนที่ server จะขอ

capability ปัจจุบันมีการประกาศ form ที่ถูกต้องสองแบบ `{"elicitation":{}}` รองรับ form elicitation โดยปริยาย ส่วน `{"elicitation":{"form":{}}}` ระบุไว้อย่างชัดเจน การประกาศที่มีเฉพาะ URL อย่าง `{"elicitation":{"url":{}}}` ไม่รองรับ form request server จะคืน HTTP 400 พร้อม `-32021` และ `data.requiredCapabilities` ต้องเท่ากับ `{"elicitation":{"form":{}}}`

ให้ถือ `requestState` เป็น input ที่เป็นศัตรู ลงลายเซ็นหรือเข้ารหัส ตรวจสอบ และผูกกับ method, เครื่องมือ, arguments ที่ตรงทุกตัว, วัตถุประสงค์, วันหมดอายุ, principal และ one-time nonce เมื่อการ replay เป็นประเด็น โค้ดในบทเรียนใช้ HMAC และการจับคู่ arguments แบบตรงทุกตัวเพื่อให้ขอบเขตนี้มองเห็นได้ชัด

ledger ของ nonce ต้องไม่อยู่ภายในออบเจ็กต์ gateway ตัวเดียว โมเดลที่รันได้จะฉีด replay store ที่มีขอบเขต ถูก prune ตาม TTL และแชร์ระหว่าง gateway instance หลายตัวได้ การ claim แบบ atomic คือขอบเขตการทำงาน มีเพียงการยอมรับที่ผ่านการตรวจสอบหรือการปฏิเสธแบบถาวรที่ชัดเจนเท่านั้นที่ใช้ state ไป response ที่ผิดรูปแบบหรือ `cancel` จะไม่ทำงานอะไรเลยและยังคง retry ได้จนกว่าจะหมดอายุ fleet ระดับโปรดักชันต้องมีการ claim แบบมีเงื่อนไขเดียวกันใน shared durable storage

อย่าเก็บ confirmation context ที่ซ่อนอยู่ไว้ใน protocol session อินสแตนซ์ server ตัวใดก็ได้ควรตรวจสอบ retry ได้

### กฎสองข้อสำหรับการเรียกที่มีความเสี่ยงสูง

จัดประเภทการเรียกตามสามแกน:

- รับ input ที่ไม่น่าเชื่อถือ
- เข้าถึงข้อมูลที่ละเอียดอ่อนได้
- ก่อให้เกิดการกระทำภายนอกที่มีผลกระทบสำคัญ

ขั้นตอนอัตโนมัติขั้นเดียวไม่ควรรวมทั้งสามแกนเข้าด้วยกัน ให้แยกออก ลดสิทธิ์ลง หรือขอ input จากผู้ใช้อย่างชัดเจนผ่าน MRTR นี่เป็นฮิวริสติกในการออกแบบ ไม่ใช่ความสามารถของโปรโตคอล

### ลดอำนาจก่อนการทำงาน

การไม่มี state เพียงอย่างเดียวไม่ได้หมายถึงความปลอดภัย มันเอาประวัติของโปรโตคอลที่ซ่อนอยู่ออกไป แต่ request ที่พึ่งพาตนเองได้ก็ยังสามารถขอให้ handler ที่มีอำนาจมากเกินไปรั่วไหลข้อมูลหรือทำการเปลี่ยนแปลงที่ย้อนกลับไม่ได้ ความปลอดภัยมาจากการลดอำนาจในทุกขอบเขต:

1. **Typed verb** เปิดเผยการดำเนินการที่มีขอบเขตชัดเจนหนึ่งอย่าง เช่น `archive_note` ไม่ใช่เครื่องมือทั่วไปอย่าง `run` หรือ `request` ที่สามารถแสดงอำนาจที่ไม่เกี่ยวข้องได้
2. **Validated arguments** ใช้ closed schema เท่าที่ทำได้ ปฏิเสธฟิลด์ที่ไม่รู้จัก normalize identifier เพียงครั้งเดียว จำกัดขนาด และตรวจสอบปลายทาง, tenant และความเป็นเจ้าของ resource ก่อนประเมิน policy
3. **Current authorization** ผูก authenticated principal เข้ากับ verb, resource, environment และ normalized arguments ที่ตรงทุกตัว Tool annotation และ client capability ไม่ได้ให้อำนาจนี้
4. **Action-bound approval** สำหรับการเรียกที่มีผลกระทบสำคัญ ผูกการอนุมัติกับ digest ของ typed verb และ normalized arguments รวมถึง principal, วันหมดอายุ และ policy แบบใช้ครั้งเดียว ฟิลด์ใดที่เปลี่ยนไปต้องมีการตัดสินใจใหม่
5. **First-class refusal** จำลองการปฏิเสธ, การอนุมัติที่หมดอายุ, การที่ผู้ใช้ยกเลิก และปลายทางที่ไม่ปลอดภัยให้เป็นผลลัพธ์ปกติที่ไม่ทำ side effect ใดๆ อย่าแปลการปฏิเสธเป็น fallback tool ที่อ่อนแอกว่า
6. **Redacted audit evidence** บันทึกว่าใครขอ, ใช้ descriptor ที่ได้รับการยอมรับและ policy version ใด, ปลายทางที่ normalize แล้วซึ่งได้รับอนุญาตคืออะไร, เหตุผลที่การตัดสินใจอนุญาตหรือปฏิเสธ และการทำงานเริ่มขึ้นหรือไม่ เก็บ digest หรือค่าที่ถูก redact แทน secret

แต่ละขั้นจำกัดสิ่งที่ component ถัดไปทำได้ handler สุดท้ายควรรับ domain command ที่ผ่านการตรวจสอบแล้ว ไม่ใช่ข้อความดิบจากโมเดลพร้อม credential ที่กว้างเกินไป ทำซ้ำทั้ง chain เมื่อมีการ retry ของ MRTR, การอัปเดต task หรือ call ที่ gateway ส่งต่อ การอนุมัติก่อนหน้าไม่ได้เปลี่ยน request ที่ตามมาให้เป็น trusted session traffic

### เส้นทางการโต้ตอบปัจจุบันและแบบเดิม

Roots, Sampling และ Logging ถูกประกาศให้เลิกใช้สำหรับการ implement ใหม่ของ 2026-07-28 gateway อาจคงโค้ด request-channel แบบเดิมไว้ได้เฉพาะในฐานะ compatibility path ที่ควบคุมด้วย version

อย่าสร้างการป้องกันใหม่บน per-session sampling limiter ให้ใช้ quota กับ authenticated principal, issuer, resource, เครื่องมือ และช่วงเวลา สำหรับงานโต้ตอบปัจจุบัน ให้ตรวจ input request และ response ของ MRTR

### การตรวจสอบ transport แบบ stateless

- รับ MCP message รุ่นใหม่ที่ POST endpoint เดียว
- คืน 405 สำหรับ GET และ DELETE รุ่นใหม่
- อย่าสร้างหรือพึ่งพา `Mcp-Session-Id`
- อย่าใช้ legacy session และ replay header เป็น input ของการอนุญาต
- คืน JSON หรือ SSE ที่มีขอบเขตตาม request สำหรับ POST นั้น
- ใช้ `subscriptions/listen` เฉพาะสำหรับการแจ้งเปลี่ยนแปลงระยะยาวที่ผู้ใช้เลือกเปิดใช้เท่านั้น

```figure
tp-tool-poisoning
```
## สร้างมัน (Build It)

`code/main.py` เขียนโมเดลของ security gateway ขนาดเล็กที่ทำงานภายใน process เดียวกัน โดยจะทำ canonicalize และ pin tool descriptor ทั้งก้อน รายงานกรณี metadata poisoning และ shadowing ตรวจสอบ request envelope และค่า routing ตามรุ่นใหม่ และทำ export แบบยืนยันสองรอบด้วย `requestState` ที่ลงลายเซ็นและ replay store ร่วมที่ inject เข้ามา

โมเดลนี้เริ่มทำงานหลังจาก HTTP adapter parse JSON body และ routing header เรียบร้อยแล้ว โดยไม่ได้ตรวจสอบ `Content-Type` หรือ `Accept` ให้นำ dispatcher ตัวเดียวกันนี้ไปต่อกับ Streamable HTTP adapter ฉบับสมบูรณ์ของ Lesson 09 ซึ่งต้องมี `Content-Type: application/json` และค่า `Accept` ที่มีทั้ง `application/json` และ `text/event-stream`

รันด้วยคำสั่งนี้:

```bash
cd phases/13-tools-and-protocols/15-mcp-security-tool-poisoning
python3 code/main.py
npx tsx code/main.ts
python3 -m unittest discover code/tests -v
```

ตัวอย่างนี้จงใจแก้ไข descriptor ตัว scanner และการเปรียบเทียบ digest จะให้ผลการตรวจพบที่เป็นอิสระต่อกัน จากนั้น export จะแสดง response ของ `input_required` และการ retry แบบ stateless

## ใช้งานจริง (Use It)

แทนที่ `SAFE_TOOLS` ด้วย snapshot ที่ normalize แล้วจากเซิร์ฟเวอร์ที่คุณอนุมัติไว้เอง อย่าใส่ credential และ secret ลงใน snapshot ตรวจสอบ descriptor ที่เพิ่มใหม่หรือเปลี่ยนแปลงทุกตัวก่อนอัปเดต digest ของมัน

ที่ gateway ให้รันการตรวจสอบชุดเดียวกันทั้งตอน discovery และอีกครั้งก่อน dispatch แคชช่วยลดงาน discovery ได้ แต่การอนุมัติที่แคชไว้ต้องหมดอายุ หรือถูกทำให้เป็นโมฆะเมื่อ descriptor เปลี่ยน

## นำไปใช้งาน (Ship It)

บทเรียนนี้ส่งมอบ `outputs/skill-mcp-threat-model.md` ซึ่งสร้าง threat model ตามโปรโตคอลปัจจุบัน ครอบคลุมขอบเขตด้าน metadata, routing, capability, authorization, MRTR, caching, registry และ compatibility

## แบบฝึกหัด (Exercises)

1. ผูก authenticated principal และผลการตัดสินใจด้าน authorization ปัจจุบันเข้ากับ MRTR state ที่ seal ไว้ แล้วปฏิเสธการ retry ที่มาจาก principal คนละราย
2. แทนที่ replay store ในหน่วยความจำด้วย conditional insert แบบถาวร และพิสูจน์ว่าสอง process จะไม่สามารถอ้างสิทธิ์ใน nonce เดียวกันได้พร้อมกัน
3. inject ความล้มเหลวหลังจากอ้างสิทธิ์ replay แล้วแต่ก่อน export จำลอง กำหนดและทดสอบกฎด้าน transaction หรือ idempotency ที่ทำให้การกู้คืนปลอดภัย
4. เปลี่ยน `inputSchema` ของ tool โดยไม่เปลี่ยน description ยืนยันว่าการ pin ทั้ง descriptor จับการเปลี่ยนแปลงนี้ได้
5. เพิ่ม policy ที่ปฏิเสธ public caching เมื่อ `tools/list` ต่างกันตาม principal
6. จำลองเซิร์ฟเวอร์รุ่นเก่าที่อยู่หลัง gateway แล้วย้ายพฤติกรรมของ handshake และ session ทั้งหมดไปไว้หลัง compatibility branch `2025-11-25` ที่ระบุไว้ชัดเจน

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | ความหมาย |
|------|---------|
| Metadata poisoning | คำสั่งหรือข้อความหลอกลวงที่ฝังอยู่ใน tool descriptor |
| Rug pull | การเปลี่ยนแปลง descriptor ที่เคยได้รับอนุมัติแล้ว |
| Tool shadowing | การ routing ที่กำกวมเพราะมีชื่อซ้ำที่ไม่ได้ระบุ qualifier |
| Header mismatch | routing header ไม่ตรงกับ JSON-RPC body โดยให้ error `-32020` |
| Hash pin | digest ของ descriptor ฉบับสมบูรณ์ที่ได้รับอนุมัติ |
| MRTR | รูปแบบ response และ retry แบบ stateless สำหรับ input ที่เซิร์ฟเวอร์ร้องขอ |
| `requestState` | ค่าแบบ opaque ที่ส่งไปกลับ ซึ่งต้องถือเป็น input ที่ไม่น่าเชื่อถือ |
| Capability declaration | คำประกาศความเข้ากันได้ของโปรโตคอล ไม่ใช่การให้สิทธิ์ |
| Implicit form support | capability object `elicitation` ที่ว่างเปล่า ซึ่งเทียบเท่ากับการรองรับ form |
| Qualified tool name | ชื่อที่คงที่ของ gateway เช่น `notes.search` |

## อ่านเพิ่มเติม (Further Reading)

- [MCP security and trust guidance](https://modelcontextprotocol.io/specification/2026-07-28#security-and-trust--safety)
- [Multi Round-Trip Requests](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr)
- [Streamable HTTP transport](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http)
- [Deprecated features](https://modelcontextprotocol.io/specification/2026-07-28/deprecated)
