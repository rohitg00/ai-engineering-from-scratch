# MCP Resources และ Prompts: บริบทที่อ้างอิงได้สำหรับ Stateless Server (MCP Resources and Prompts: Addressable Context for Stateless Servers)

> Tools ใช้ทำการดำเนินงาน Resources เปิดเผยเนื้อหาที่อ้างอิงได้ด้วย URI และ Prompts เป็นแพ็กเทมเพลตข้อความที่ผู้ใช้เป็นคนเลือก MCP server ที่ดีต้องแยกข้อตกลงของทั้งสามอย่างนี้ออกจากกันและทำให้คาดเดาพฤติกรรมได้

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 13, Lesson 07 (Building an MCP Server), Phase 13, Lesson 09 (MCP Transports)
**Time:** ~60 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- เลือกระหว่าง tools, resources และ prompts จากเจตนาของ consumer
- ประกาศพื้นผิวของ resource และ prompt ผ่าน `server/discover` ที่บังคับใช้
- สร้างผลลัพธ์ `resources/list` และ `prompts/list` ที่ให้ผลแน่นอน (deterministic)
- ใช้ `ttlMs` และ `cacheScope` โดยไม่ทำให้ข้อมูลเฉพาะผู้ใช้รั่วไหล
- ส่งคืน JSON-RPC error `-32602` สำหรับ URI ของ resource ที่ไม่ถูกต้องหรือไม่รู้จัก
- เปิด `subscriptions/listen` POST-response stream และเชื่อม event ทุกตัวเข้ากับ subscription ID
- ถือว่าเนื้อหาของ resource และเทมเพลตของ prompt เป็น output จาก server ที่ไม่น่าเชื่อถือ

## เริ่มจาก Consumer (Start With the Consumer)

วิธีที่ง่ายที่สุดในการใช้ MCP ผิดคือเริ่มจากโค้ดที่ต้องเขียน เช่น การ query ฐานข้อมูลถูกทำเป็น tool เพราะฟังก์ชันคุ้นเคยกว่า เวิร์กโฟลว์ที่ใช้ซ้ำได้ถูกทำเป็น resource เพราะมันถูกเก็บไว้ในไฟล์ และ prompt กลายเป็นนโยบายที่ซ่อนอยู่เพราะ host สามารถ inject เข้าไปได้

ให้เริ่มจากคำถามว่าใครเป็นผู้เลือก และเขาคาดหวังอะไร

| Primitive | เจตนาหลัก | ผู้เป็นเจ้าของการเลือก | ผลลัพธ์ที่พบทั่วไป |
|---|---|---|---|
| Tool | ทำการดำเนินงาน | Model หรือ application | ผลลัพธ์การกระทำแบบมีโครงสร้าง |
| Resource | อ่านเนื้อหาจาก URI | Host, application หรือผู้ใช้ | เนื้อหาแบบข้อความหรือไบนารี |
| Prompt | เริ่มเวิร์กโฟลว์ข้อความที่ใช้ซ้ำได้ | ผู้ใช้ผ่าน UI ของ host | prompt message ตั้งแต่หนึ่งข้อความขึ้นไป |

`notes://note-1` ที่เป็นโน้ต คือ resource เพราะเป็นเนื้อหาที่อ้างอิงด้วย URI ได้ `delete_note` คือ tool เพราะมันเปลี่ยนสถานะ ส่วน `review_note` คือ prompt เพราะผู้ใช้เลือกเวิร์กโฟลว์รีวิวที่เตรียมไว้

อย่าเปิดให้ operation เดียวกันเป็นทั้งสามแบบเพียงเพื่อให้ดูครบถ้วน แต่ละพื้นผิวที่เพิ่มมาต้องมี discovery, authorization, caching, การจัดการ error, tests และเอกสารประกอบ

## กรอบ Stateless ของ 2026-07-28 (The 2026-07-28 Stateless Envelope)

บทเรียนนี้ใช้ MCP protocol revision `2026-07-28` ในโปรไฟล์นี้ไม่มี initialization handshake และไม่มี protocol session ทุก request จะพก protocol version และ client capabilities ไว้ในคีย์ `_meta` ที่สงวนไว้

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "resources/list",
  "params": {
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientInfo": {
        "name": "course-client",
        "version": "1.0.0"
      },
      "io.modelcontextprotocol/clientCapabilities": {}
    }
  }
}
```

server ต้องรองรับ `server/discover` ผลลัพธ์ของมันประกาศ versions ที่รองรับ capabilities ของ resource และ prompt ข้อมูลระบุตัวตนของ implementation และ cache hints client สามารถเรียก method อื่นได้โดยตรง แต่ discovery จะให้ snapshot ที่คงที่หนึ่งชุดก่อนที่จะสร้าง UI

```json
{
  "resultType": "complete",
  "supportedVersions": ["2026-07-28"],
  "capabilities": {
    "resources": {"listChanged": true, "subscribe": true},
    "prompts": {"listChanged": true}
  },
  "ttlMs": 3600000,
  "cacheScope": "public"
}
```

ผลลัพธ์ปกติจะประกาศ `"resultType": "complete"` response `_meta` ระบุ implementation ที่ให้บริการด้วย `io.modelcontextprotocol/serverInfo` ข้อมูลนี้มีประโยชน์สำหรับการวินิจฉัยปัญหา แต่ไม่ใช่ตัวตนสำหรับการยืนยันตัวตน request ที่ระบุ revision ที่ไม่รองรับจะได้ `-32022` พร้อม revision ที่ร้องขอและ revision ที่ server รองรับ

สัญญาแบบ stateless เปลี่ยนสัญชาตญาณในการออกแบบของคุณ รายการจะต้องไม่ขึ้นกับ call ก่อนหน้าบน connection เดิม การ authorization อาจเปลี่ยนชุดที่มองเห็นได้ เพราะ credential เป็น input ของ request แต่ประวัติของ connection ต้องไม่มีผล

## Resources คือสัญญา URI ที่คงที่ (Resources Are Stable URI Contracts)

resource คือเนื้อหาที่ระบุด้วย URI ให้ออกแบบ URI ก่อนออกแบบ handler

คุณสมบัติของ URI ที่ดี:

- คงที่พอที่จะ bookmark หรือส่งต่อระหว่าง request ได้
- อยู่ภายใต้ namespace ของโดเมนของ server
- ไม่ขึ้นกับ process ID หรือ connection
- ตรวจสอบความถูกต้องก่อนเข้าถึง storage
- ตรวจ authorization ทุกครั้งที่อ่าน

`notes://note-1` ดีกว่า `note-1` เพราะ namespace ชัดเจน file server อาจใช้ URI แบบ `file://` แต่ยังต้องตรวจขอบเขตของไดเรกทอรีที่กำหนดค่าไว้หลังจาก resolve symlink และ relative segment แล้ว

`resources/list` ส่งคืน resource ที่ caller มองเห็นได้ในขณะนั้น ให้เรียงตามคีย์ที่คงที่ เช่น URI การเรียงลำดับที่แน่นอนช่วยป้องกัน cache miss ที่ไม่จำเป็น snapshot ที่เปลี่ยนไปมาโดยไม่ตั้งใจ และ UI ของ host ที่กระโดดไปมาทุกครั้งที่ refresh

```json
{
  "resultType": "complete",
  "resources": [
    {
      "uri": "notes://note-1",
      "name": "Architecture decision",
      "description": "Why the service uses a stateless boundary",
      "mimeType": "text/markdown"
    }
  ],
  "ttlMs": 300000,
  "cacheScope": "public",
  "_meta": {
    "io.modelcontextprotocol/serverInfo": {
      "name": "notes-server",
      "version": "2.0.0"
    }
  }
}
```

`resources/read` ส่งคืนเนื้อหาตั้งแต่หนึ่งรายการขึ้นไป URI ที่ไม่รู้จักไม่ใช่การอ่านที่สำเร็จแต่ว่างเปล่า ข้อกำหนด Resources ปัจจุบันระบุว่า URI ของ resource ที่ไม่ถูกต้องหรือไม่รู้จักใช้ JSON-RPC invalid parameters โค้ด `-32602`

```json
{
  "jsonrpc": "2.0",
  "id": 2,
  "error": {
    "code": -32602,
    "message": "Unknown or invalid resource URI",
    "data": {
      "uri": "notes://missing"
    }
  }
}
```

ความแตกต่างนี้ทำให้ client แยก "ไม่มีอยู่" ออกจากเอกสารว่างที่ถูกต้องได้ และยังป้องกันการ fallback ไปยังการค้นหาที่กว้างกว่าโดยไม่ตั้งใจ

### Resource templates

resource template อธิบายกลุ่มของ URI ที่มีพารามิเตอร์ ใช้เมื่อการแสดงรายการทุก item แบบตรง ๆ มีค่าใช้จ่ายสูงหรือไม่มีขอบเขต ตัวอย่างเช่น `notes://projects/{project}/decisions/{decision}` บอก client ว่าจะสร้าง address ที่ถูกต้องได้อย่างไร โดยไม่ต้องส่งคืนทุก decision

template ไม่ได้ทำให้การตรวจสอบอ่อนลง ให้ parse ตัวแปร ตรวจ authorization บังคับใช้ขีดจำกัดความยาวและตัวอักษร และสร้าง storage query ด้วยพารามิเตอร์ที่มีชนิดข้อมูล อย่าเอา URI tail ที่ไม่รู้ที่มาไปต่อกับ filesystem path หรือ database statement

### เนื้อหาไม่ใช่คำสั่งที่เชื่อถือได้

ข้อความของ resource อาจมี prompt injection, secret, คำสั่งที่ทำให้เข้าใจผิด หรือ markup ที่ไม่ถูกต้อง host ควรเก็บ provenance ไว้และถือว่าเนื้อหาของ resource เป็นข้อมูล ส่วน server ควรจำกัดขนาดของเนื้อหา ส่งคืน MIME type ที่ถูกต้อง ปิดบังฟิลด์ที่ caller เข้าถึงไม่ได้ และไม่ส่งคืนระเบียนที่ไม่เกี่ยวข้อง

## Prompts คือเทมเพลตที่ผู้ใช้ควบคุม (Prompts Are User-Controlled Templates)

prompt ของ MCP ออกแบบมาให้ผู้ใช้เลือกอย่างชัดเจน host อาจแสดงเป็น slash command, เมนู หรือปุ่มของเวิร์กโฟลว์ โปรโตคอลไม่ได้บังคับให้ใช้ UI แบบเดียวกัน

`prompts/list` ควรให้ผลลัพธ์ที่แน่นอนสำหรับ authorization ของ request เดียวกัน แต่ละ prompt ต้องมีชื่อที่คงที่ คำอธิบายที่มีประโยชน์ และการประกาศ argument ที่ให้ host เก็บ input ได้ก่อน `prompts/get`

```json
{
  "resultType": "complete",
  "prompts": [
    {
      "name": "review_note",
      "title": "Review a note",
      "description": "Review one note for a named concern",
      "arguments": [
        {
          "name": "uri",
          "description": "The note resource URI",
          "required": true
        }
      ]
    }
  ],
  "ttlMs": 600000,
  "cacheScope": "public"
}
```

`prompts/get` แปลง argument ให้เป็น message มันไม่ได้แทนที่ system instructions ของ host host เป็นผู้ตัดสินใจว่า message ที่ส่งคืนจะเข้าไปใน model context อย่างไร และยังคงนโยบายที่เชื่อถือได้ของตัวเองไว้ด้วยลำดับความสำคัญที่สูงกว่า

ให้ตรวจสอบ argument ของ prompt ที่ขอบเขตของ server URI ของ prompt ควรผ่านการตรวจ authorization แบบเดียวกับการอ่าน resource โดยตรง อย่าทำให้ prompt กลายเป็นช่องทางลัดไปยังการเข้าถึง resource

## Cache Hints เป็นส่วนหนึ่งของความถูกต้อง (Cache Hints Are Part of Correctness)

`ttlMs` บอก client ว่าผลลัพธ์นำกลับมาใช้ได้นานแค่ไหน ส่วน `cacheScope` อธิบายว่าใครสามารถแชร์ค่าที่ cache ไว้นั้นได้

| Scope | ความหมาย | การใช้งานทั่วไป |
|---|---|---|
| `public` | แชร์ข้ามผู้ใช้ได้เมื่อ authorization อนุญาต | แคตตาล็อก prompt สาธารณะ |
| `private` | ผูกกับบริบทของผู้ใช้หรือ credential ที่ส่ง request | เนื้อหาโน้ตที่ผู้ใช้เป็นเจ้าของ |

เลือก TTL จากอัตราการเปลี่ยนแปลงของข้อมูลและความเสียหายที่เกิดจากข้อมูลที่ล้าสมัย แคตตาล็อก prompt สาธารณะอาจเหมาะกับห้านาที ส่วนการอ่านโน้ตส่วนตัวอาจใช้หนึ่งนาที

MCP กำหนดค่า `public` และ `private` เท่านั้นเป็นค่าของ `cacheScope` สำหรับผลลัพธ์ที่มี secret หรือเปลี่ยนแปลงเร็ว ให้ส่งคืน `cacheScope: "private"` พร้อม `ttlMs: 0` แล้วค่อยใช้กฎ no-store ที่เข้มกว่าในนโยบาย cache ของ host `no-store` เองไม่ใช่ค่าของ `cacheScope` ใน MCP

Cache hints ไม่เคยแทนที่ authorization cache key ต้องรวมทุกมิติของ request ที่เปลี่ยนการมองเห็นได้ ได้แก่ tenant, user, scope, locale และ pagination cursor ถ้า shared cache ไม่สามารถระบุมิติเหล่านั้นได้อย่างปลอดภัย ให้ใช้ `private` พร้อม TTL เป็นศูนย์และนโยบาย no-store ระดับ host

## Subscriptions ใช้ response stream ที่ client เป็นผู้เปิด (Subscriptions Use a Client-Opened Response Stream)

รูปแบบ subscription สมัยใหม่แทนที่ RPC `resources/subscribe` เดิมและ HTTP GET event endpoint แบบเก่า

client ส่ง `subscriptions/listen` ในฐานะ JSON-RPC request ปกติ บน Streamable HTTP นี่คือ POST ที่ response ยังคงเปิดอยู่เป็น SSE stream ออบเจกต์ `notifications` เป็น allowlist server ต้องไม่ส่ง notification type ที่ไม่ได้ถูกร้องขอ

```json
{
  "jsonrpc": "2.0",
  "id": 17,
  "method": "subscriptions/listen",
  "params": {
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientCapabilities": {},
      "io.modelcontextprotocol/clientInfo": {
        "name": "course-client",
        "version": "1.0.0"
      }
    },
    "notifications": {
      "resourcesListChanged": true,
      "promptsListChanged": true,
      "resourceSubscriptions": [
        "notes://note-1"
      ]
    }
  }
}
```

request ID คือ subscription ID ก่อน event ที่ร้องขอตัวแรก server จะส่ง `notifications/subscriptions/acknowledged` filter ของมันมีเฉพาะส่วนย่อยที่ server ยอมรับ

```json
{
  "jsonrpc": "2.0",
  "method": "notifications/subscriptions/acknowledged",
  "params": {
    "_meta": {
      "io.modelcontextprotocol/subscriptionId": 17
    },
    "notifications": {
      "resourcesListChanged": true,
      "resourceSubscriptions": [
        "notes://note-1"
      ]
    }
  }
}
```

event ทุกตัวที่ตามมาบน stream นั้นจะมี metadata เดียวกัน

```json
{
  "jsonrpc": "2.0",
  "method": "notifications/resources/updated",
  "params": {
    "_meta": {
      "io.modelcontextprotocol/subscriptionId": 17
    },
    "uri": "notes://note-1"
  }
}
```

notification บอกว่า resource มีการเปลี่ยนแปลง client ต้องอ่านอีกครั้งผ่าน `resources/read` โดยยังต้องผ่าน authorization ปัจจุบัน อย่าสมมติว่า event มีเอกสารใหม่อยู่ในนั้น

หลาย subscription สามารถใช้ stdio channel เดียวกันได้ subscription ID ช่วยให้ client แยกแต่ละรายการออกจากกันได้ บน HTTP การปิด response stream จะยกเลิก subscription server ที่จบ stream อย่างเรียบร้อยจะส่ง response `resultType: "complete"` ตัวสุดท้ายที่เชื่อมกับ request เดิม

อย่าใช้ subscription stream เป็น protocol session การอ่านครั้งถัดไปยังเป็น request ที่สมบูรณ์ในตัวเอง และสามารถไปถึง server instance ที่ทำงานปกติตัวใดก็ได้

```figure
t3-primitive-sort
```

## แล็บแบบโต้ตอบ (Interactive Lab)

ใช้แผนภาพเพื่อจัดประเภทความสามารถห้าอย่างจาก project tracker ได้แก่ รายละเอียดของ issue, สร้าง issue, เทมเพลตการรีวิว sprint, นโยบายของโปรเจกต์ และปิด issue จากนั้นตัดสินใจว่ารายการใดแคชแบบสาธารณะได้ การอ่านใดต้องเป็นส่วนตัว และ resource ใดควรได้รับ update notification

สำหรับการจัดประเภทแต่ละรายการ ให้ระบุผู้เลือกด้วย ถ้า model เป็นผู้ทำการกระทำ ให้ใช้ tool ถ้า host อ่านเนื้อหาที่อ้างอิงด้วย URI ให้ใช้ resource ถ้าผู้ใช้เริ่มเวิร์กโฟลว์ข้อความที่เตรียมไว้ ให้ใช้ prompt
## แล็บฝึกปฏิบัติ (Practice Lab)

รันตัวจำลองจากรากของ repository:

```bash
cd phases/13-tools-and-protocols/10-mcp-resources-and-prompts/code
python3 main.py
npx tsx main.ts
python3 -m unittest discover tests -v
```

ตรวจสอบ transcript ตามลำดับนี้:

1. ยืนยันว่า `server/discover` ประกาศ revision ปัจจุบันและ capability ทั้งสองอย่าง
2. ยืนยันว่าผลลัพธ์ list ทั้งสองแบบถูกเรียงลำดับและใช้ `resultType: "complete"`
3. ยืนยันว่าผลลัพธ์ของ list และ read มี cache hint ที่ตั้งใจใส่ไว้
4. เปลี่ยน URI ของ read เป็น `notes://missing` แล้วสังเกต `-32602`
5. ยืนยันว่า subscription acknowledgment มาก่อน resource event
6. ยืนยันว่าทั้ง event และการปิดแบบ graceful มี subscription ID `5`

โมเดล Python นี้ไม่ได้เปิดการเชื่อมต่อ HTTP จริง มันแสดงข้อความที่ SDK ต้องวางลงบน response stream ที่ผูกกับ request หากใช้งานจริงใน production ให้ใช้ SDK ทางการสำหรับ framing และ transport

## Artifact ที่ส่งมอบ (Shipped Artifact)

`outputs/skill-primitive-splitter.md` คือ design review ที่นำกลับมาใช้ซ้ำได้สำหรับการเลือก MCP primitive ตอนนี้มันตรวจสอบ deterministic discovery, cache scope, พฤติกรรมเมื่อ URI ไม่ถูกต้อง และ subscription filter รุ่นใหม่

บทเรียนนี้ยังมาพร้อม `assets/primitive-split.svg` ซึ่งเป็นเวอร์ชันสถิตของขอบเขตระหว่าง primitive และ subscription สำหรับการศึกษาแบบออฟไลน์

## ตรวจสอบผลลัพธ์ (Verify It)

```bash
cd phases/13-tools-and-protocols/10-mcp-resources-and-prompts/code
python3 main.py
npx tsx main.ts
python3 -m unittest discover tests -v
```

ผลที่คาดไว้: โปรแกรมหลักพิมพ์ JSON transcript และคำสั่งทดสอบรายงานว่าผ่านอย่างน้อยสิบสองเทสต์

## การเชื่อมโยงกับ Capstone (Capstone Connection)

ใช้ contract นี้เมื่อ capstone server ของคุณเปิดเผยความรู้ที่ระบุตำแหน่งได้ควบคู่กับ action ให้รวมสิ่งต่อไปนี้: catalog snapshot แบบ deterministic หนึ่งชุด, การอ่าน resource ที่ได้รับอนุญาตหนึ่งครั้ง, การ resolve prompt หนึ่งครั้ง, กรณี URI ไม่ถูกต้องหนึ่งกรณี และ subscription transcript หนึ่งชุด

หลักฐานของคุณควรแสดงว่าไม่มี list ใดขึ้นอยู่กับประวัติการเชื่อมต่อ และ subscription event ไม่ได้ให้สิทธิ์เข้าถึง resource ที่อยู่เบื้องหลัง

## แบบฝึกหัด (Exercises)

1. เพิ่ม resource template `notes://projects/{project}/notes/{id}` และตรวจสอบตัวแปรทั้งสองตัว
2. เพิ่ม pagination ให้กับ `resources/list` โดยยังคงลำดับแบบ deterministic
3. เปลี่ยน resource หนึ่งตัวเป็น `cacheScope: "private"` พร้อม `ttlMs: 0` เพิ่ม host-level no-store policy และอธิบาย threat ที่ทำให้ควบคุมทั้งสองอย่างนี้จำเป็น
4. เพิ่ม subscription สำหรับการเปลี่ยนแปลงของ prompt list และพิสูจน์ว่าไม่มี event ถูกส่งเมื่อ filter ไม่มี `promptsListChanged`
5. สร้าง subscription สองรายการพร้อมกันและพิสูจน์ว่าแต่ละ event มี request ID ที่ถูกต้อง
6. เพิ่ม authorization subject ให้กับ read handler และพิสูจน์ว่า cache entry ไม่สามารถข้ามระหว่าง subject ได้

## คำศัพท์สำคัญ (Key Terms)

- **Resource:** เนื้อหาที่ระบุด้วย URI ซึ่ง MCP server เปิดเผยออกมา
- **Prompt:** เทมเพลตข้อความที่ผู้ใช้เป็นผู้ควบคุม ซึ่ง MCP server เปิดเผยออกมา
- **Deterministic list:** ผลลัพธ์ของการค้นหาที่มีสมาชิกและลำดับคงที่สำหรับ input ของ request เดิม
- **`ttlMs`:** ระยะเวลาที่ cache ยังสดอยู่ หน่วยเป็นมิลลิวินาที
- **`cacheScope`:** ขอบเขตการแชร์ของผลลัพธ์ที่ถูก cache
- **`subscriptions/listen`:** request ที่ทำงานยาวนาน ซึ่ง response stream ส่ง notification ที่ผ่านการกรองอย่างชัดเจน
- **Subscription ID:** request ID ของ listen request เดิม ซึ่งถูกทำซ้ำในเมทาดาทาของ notification
- **Invalid parameters:** JSON-RPC error `-32602` ใช้กับ resource URI ที่ไม่ถูกต้องหรือไม่รู้จัก
- **Unsupported protocol version:** JSON-RPC error `-32022` รวมถึง revision `supported` และ `requested`
- **`server/discover`:** เมทอดบังคับของ server ที่คืนค่า revision ที่รองรับ capability, identity และ cache hint ที่เป็นทางเลือก

## อ่านเพิ่มเติม (Further Reading)

- [MCP 2026-07-28 Resources](https://modelcontextprotocol.io/specification/2026-07-28/server/resources)
- [MCP 2026-07-28 Prompts](https://modelcontextprotocol.io/specification/2026-07-28/server/prompts)
- [MCP 2026-07-28 Subscriptions](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/subscriptions)
- [MCP 2026-07-28 Caching](https://modelcontextprotocol.io/specification/2026-07-28/server/utilities/caching)
