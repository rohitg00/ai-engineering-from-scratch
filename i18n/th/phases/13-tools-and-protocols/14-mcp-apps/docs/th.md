# MCP Apps บน Stateless Protocol (MCP Apps on the Stateless Protocol)

> ผลลัพธ์แบบ interactive ยังคงเป็นการแลกเปลี่ยน MCP tool และ resource อยู่ดี core ของ 2026-07-28 ทำให้การแลกเปลี่ยนนั้นครบในตัวเอง ส่วน Apps extension เพิ่ม browser surface แบบ sandbox เข้ามา

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 13 · 07 (MCP server), Phase 13 · 10 (resources)
**Time:** ~75 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- ประกาศ MCP Apps ผ่าน `server/discover` และ capability ของ extension ต่อ request
- ประกาศ resource `ui://` บน tool ก่อนที่ tool จะถูกเรียก
- ส่งคืนผลลัพธ์ของ tool และ resource ให้ครบถ้วนบน wire แบบ stateless ของ 2026-07-28
- แยก message ของ bridge ใน Apps `ui/initialize` ออกจาก handshake ของ MCP core ที่ถูกลบไปแล้ว
- ใช้การตรวจสอบ origin, sandboxing, CSP และสิทธิ์ขั้นต่ำ (least-privilege)

## ปัญหา (The Problem)

ผลลัพธ์แบบข้อความสามารถอธิบาย timeline ได้ แต่ไม่สามารถให้ผู้ใช้กรอง ตรวจสอบ หรือดำเนินการกับ timeline นั้นได้

MCP Apps แก้ปัญหาการนำเสนอด้วย extension แบบ optional คำนิยาม tool จะชี้ไปยัง resource `ui://` โฮสต์สามารถดึงและตรวจสอบ resource นั้นก่อนที่ tool จะทำงาน แสดงผลใน iframe แบบ sandbox และควบคุมการทำงานทั้งหมดของแอปผ่าน bridge แบบ JSON-RPC

core ของโปรโตคอลมีการเปลี่ยนแปลงในวันที่ 2026-07-28 อย่าห่อแอปด้วย connection lifecycle แบบเดิม:

- ไม่มี request `initialize` และ notification `notifications/initialized` ใน core อีกต่อไป
- ไม่มี header `Mcp-Session-Id`
- ทุก request จะมี protocol version และ client capabilities อยู่ใน `params._meta`
- server ต้องมี `server/discover` เพื่อให้ client ตรวจสอบเวอร์ชัน core capabilities และ extension ได้
- ทุกผลลัพธ์ที่สำเร็จจะมี discriminator `resultType`
- Streamable HTTP ใช้ POST หนึ่งครั้งต่อหนึ่ง request ส่วน GET และ DELETE entrypoint รุ่นใหม่จะตอบ 405

bridge ของ Apps ยังมี method ชื่อ `ui/initialize` อยู่ method นี้เป็นของ dialect postMessage ของ iframe ไม่ได้สร้าง MCP session ของ core ขึ้นมาใหม่
## แนวคิด (The Concept)

### สอง protocol, หนึ่ง feature

แยกชั้นให้ชัดเจน:

1. MCP core รองรับ `server/discover`, `tools/list`, `tools/call`, `resources/list` และ `resources/read`
2. ส่วนขยาย MCP Apps ประกาศ UI และกำหนด bridge ระหว่าง iframe กับ host
3. กฎ browser sandbox จำกัดสิ่งที่ UI เข้าถึงได้

ตัวระบุของ extension คือ `io.modelcontextprotocol/ui` ทั้งสองฝ่ายต้อง opt in โดย client ส่ง extension support ไว้ใน capabilities object ของทุก request:

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "server/discover",
  "params": {
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientCapabilities": {
        "extensions": {
          "io.modelcontextprotocol/ui": {}
        }
      },
      "io.modelcontextprotocol/clientInfo": {
        "name": "timeline-host",
        "version": "1.0.0"
      }
    }
  }
}
```

`clientInfo` แนะนำให้ใช้สำหรับการวินิจฉัย เป็นข้อมูลที่รายงานเอง ไม่ใช่ตัวตนสำหรับการอนุญาต

### ค้นหาก่อน render

ผลลัพธ์ของ discovery ที่ server ส่งกลับจะประกาศ extension:

```json
{
  "resultType": "complete",
  "supportedVersions": ["2026-07-28"],
  "capabilities": {
    "tools": {},
    "resources": {},
    "extensions": {
      "io.modelcontextprotocol/ui": {}
    }
  },
  "ttlMs": 300000,
  "cacheScope": "public",
  "_meta": {
    "io.modelcontextprotocol/serverInfo": {
      "name": "timeline-app-server",
      "version": "2.0.0"
    }
  }
}
```

server ต้องรองรับ discovery แต่ client ไม่ได้ถูกบังคับให้เรียก discovery ก่อนทุก action เพราะแต่ละ action มี capabilities ของตัวเองอยู่แล้ว

### ประกาศ UI ใน tool definition

สัญญา Apps รุ่นใหม่ผูก UI เข้ากับ tool ผ่าน `tools/list`:

```json
{
  "name": "notes_timeline",
  "description": "Render a timeline of notes.",
  "inputSchema": {
    "type": "object",
    "properties": {}
  },
  "_meta": {
    "ui": {
      "resourceUri": "ui://notes/timeline.html"
    }
  }
}
```

นี่คือ metadata ที่ตั้งใจให้มีก่อนการเรียก tool host จึงสามารถ preload, cache และตรวจสอบความปลอดภัยของ HTML ได้ก่อนที่ผลลัพธ์จะขอให้แสดง metadata แบบ flat เดิมอาจยังถูกยอมรับโดยโค้ดเพื่อความเข้ากันได้ แต่ server ใหม่ควรส่งรูปแบบ nested `_meta.ui.resourceUri`

`tools/list` สามารถ cache ได้ใน core ปัจจุบัน ให้ใส่ลำดับที่แน่นอน, `ttlMs` และ `cacheScope` ใช้ `private` เมื่อ tool ที่มองเห็นได้แตกต่างกันตามผู้ใช้หรือ token

### คืนข้อมูล แล้วให้ host ผูก view

tool call คืนเนื้อหาปกติพร้อมข้อมูลแบบมีโครงสร้าง:

```json
{
  "resultType": "complete",
  "content": [
    {"type": "text", "text": "Timeline ready."}
  ],
  "structuredContent": {
    "notes": [
      {"id": "note-1", "title": "Discover", "created": "2026-07-28"}
    ]
  },
  "isError": false
}
```

host รู้อยู่แล้วว่า view ใดเป็นของ tool ไหน อย่าสร้าง content block ใหม่เพียงเพื่อทวน URI

### ให้บริการแอปเป็น resource

server ประกาศ `resources` ใน discovery ดังนั้นจึงต้องมี operation `resources/list` ที่บังคับใช้ด้วย รายการที่ส่งกลับแบบกำหนดแน่นอนประกอบด้วย canonical URI, ชื่อที่คงที่, description และ MIME type ผลลัพธ์ของ list มี `resultType`, metadata ที่ระบุตัว server, `ttlMs` และ `cacheScope` เหมือนกับ tool list ที่กำหนดแน่นอน

host ส่ง `resources/read` บน Streamable HTTP request มี:

```text
POST /mcp
MCP-Protocol-Version: 2026-07-28
Mcp-Method: resources/read
Mcp-Name: ui://notes/timeline.html
```

ค่าใน header และ JSON-RPC body ต้องตรงกัน ถ้าไม่ตรงจะเป็น protocol error `-32020`

ผลลัพธ์มี HTML resource และ cache hints:

```json
{
  "resultType": "complete",
  "contents": [
    {
      "uri": "ui://notes/timeline.html",
      "mimeType": "text/html;profile=mcp-app",
      "text": "<!doctype html>...",
      "_meta": {
        "ui": {
          "csp": {
            "connectDomains": [],
            "resourceDomains": [],
            "frameDomains": [],
            "baseUriDomains": []
          },
          "permissions": {}
        }
      }
    }
  ],
  "ttlMs": 60000,
  "cacheScope": "public"
}
```

### cache UI resource ในฐานะโค้ดที่รันได้

App resource ไม่สามารถแทนที่กันได้เหมือนข้อความทั่วไป cache entry ของมันสามารถรัน bridge code, render ข้อมูลของ tool และร้องขอ action ที่ host เป็นตัวกลาง ให้ใช้ canonical `ui://` URI, ตัวตนและเวอร์ชันของ server ที่ได้รับอนุญาต, content digest ของ resource และ authorization context เมื่อ `cacheScope` เป็นแบบ private ห้ามนำ App resource แบบ private กลับมาใช้ข้ามผู้ใช้ เพราะ HTML หรือ metadata ของนโยบายอาจต่างกันได้แม้ URI จะเหมือนกัน

ให้ invalidate entry เมื่อ `ttlMs` ของมันหมดอายุ, การผูก `_meta.ui.resourceUri` ของ tool เปลี่ยน, เวอร์ชันของ server หรือ pin ของ descriptor ที่ได้รับอนุญาตเปลี่ยน หรือมี resource-change subscription ที่ได้รับการยืนยันระบุ URI นั้น ก่อน remount ให้ refetch และทำการตรวจสอบ CSP กับ permission ใหม่ iframe ที่ค้างอยู่ต้องไม่คงสิทธิ์กว้างกว่าเดิมเพียงเพราะ resource เวอร์ชันใหม่ยังโหลดไม่เสร็จ

### ปฏิเสธความกำกวมบน wire ก่อนนโยบายของ feature

การตรวจสอบมีลำดับที่ตั้งใจไว้ ขั้นแรกตรวจรูปแบบ JSON-RPC และต้องการ protocol metadata เป็น string พร้อม client capability map เป็น object ถัดมาเทียบ routing header กับ body จากนั้นจึงตัดสินว่า protocol version ที่ตรงกันนั้นรองรับหรือไม่ ลำดับนี้ป้องกันไม่ให้ proxy กับ server ตีความ request คนละแบบ

| เงื่อนไข | HTTP | JSON-RPC error |
|-----------|------|----------------|
| Header กับ body ไม่ตรงกันเรื่อง version, method หรือ name | 400 | `-32020` |
| Header กับ body ตรงกันว่า version ไม่รองรับ | 400 | `-32022` โดย `data` ต้องเป็น `{"supported":["2026-07-28"],"requested":"<actual>"}` เท่านั้น |
| `resources/read` ไม่มี capability ของ Apps extension | 400 | `-32021` พร้อม `data.requiredCapabilities.extensions.io.modelcontextprotocol/ui` |
| Method ไม่รู้จัก | 404 | `-32601` |

JSON-RPC notification ไม่มี `id` ดังนั้น server จะไม่ส่ง JSON-RPC response กลับไปสำหรับมัน notification ที่ HTTP รับแล้วจะตอบ 202 พร้อม body ว่าง error สามารถเปลี่ยน HTTP status ได้ แต่ก็ยังสร้าง JSON-RPC error body ให้ notification ไม่ได้

### sandbox คือเขตแดน ไม่ใช่คำตัดสินว่าเชื่อถือได้

host ควบคุม iframe App ไม่สามารถอ่าน cookie, local storage หรือ DOM ของหน้า host ได้โดยตรง งานที่ต้องใช้สิทธิ์พิเศษทั้งหมดต้องผ่าน bridge

ใช้ค่าเริ่มต้นเหล่านี้:

- ปล่อยรายการ domain ของ CSP ทั้งหมดให้ว่าง แล้วเพิ่มเฉพาะ origin ที่ App ต้องใช้ ใช้ `connectDomains` สำหรับ fetch, XHR และ WebSocket ใช้ `resourceDomains` สำหรับ script, style, image และ font
- bundle โค้ดและข้อมูลเมื่อทำได้
- ไม่ขอสิทธิ์กล้อง ไมโครโฟน หรือตำแหน่ง เว้นแต่ feature ที่มองเห็นได้จะต้องใช้
- pin `postMessage` ไปที่ origin ของ peer ที่แน่นอน และปฏิเสธ event จาก origin อื่นทั้งหมด
- ปฏิบัติต่อ tool arguments, tool results, ข้อความของ resource และ bridge message เป็น input ที่ไม่น่าเชื่อถือ
- ให้การยินยอมของผู้ใช้อยู่ที่ host iframe ไม่สามารถอนุมัติ action ที่มีผลกระทบของตัวเองได้

อย่าคัดลอก attribute `sandbox` ที่กำหนดตายตัวจาก tutorial ไปใส่ในทุก host host ต้องเลือก flag โดยอิงจาก origin model ของ App และการออกแบบการแยกตัวของ host เอง

domain ที่อนุญาตก็ยังเป็นช่องทางส่งข้อมูลออกได้ `connectDomains: ["https://api.example.com"]` หมายความว่า script ใดก็ตามที่รันใน App สามารถส่งข้อมูลที่ได้รับอนุญาตไปยังปลายทางนั้นได้ การจับคู่ origin แบบตรงตัวป้องกันการสับสนปลายทางได้ แต่ไม่ได้ตัดสินว่า payload เหมาะสมหรือไม่ ให้ตั้งค่า connect เป็นว่างเป็นค่าเริ่มต้น หลีกเลี่ยงการวาง bearer token ไว้ใน iframe ส่ง operation ที่จำกัดขอบเขตผ่าน host เป็นตัวกลางเมื่อทำได้ จำกัดขนาดของ response และ request และตรวจสอบว่า user action ใดเป็นต้นเหตุของ outbound request แต่ละรายการ ปฏิบัติต่อ `resourceDomains` แยกจาก `connectDomains` สิทธิ์ในการโหลด font หรือ script ไม่ควรให้สิทธิ์ในการอัปโหลดข้อมูลไปยังที่ใดก็ได้

### bridge ของ Apps มี lifecycle ของตัวเอง

bridge ของ Apps เป็น dialect ของ JSON-RPC ที่วิ่งผ่าน `postMessage` มันแลกเปลี่ยน notification `ui/initialize` และ `ui/*` ได้ และสามารถ proxy method ที่ดูคล้าย core เช่น `tools/call` ได้

View ส่ง `ui/initialize` พร้อม `appInfo` และ object `appCapabilities` host ตอบกลับด้วย capabilities และ host context หลังจาก response นั้นแล้ว View จึงส่ง `ui/notifications/initialized` host ต้องรอ Apps notification นี้ก่อนจะส่งข้อความไปยัง View

การ handshake ภายในเครื่องนี้สร้าง bridge ระหว่าง iframe หนึ่งอันกับ host frame หนึ่งอันเท่านั้น มันไม่ได้เจรจา version ของ MCP protocol, ไม่ได้สร้าง state ของ server และไม่ได้สร้าง transport session ให้สังเกตคำนำหน้าที่แน่นอน: core `notifications/initialized` ถูกตัดออกแล้ว แต่ Apps `ui/notifications/initialized` ยังคงอยู่ core request ที่เกิดจากการเรียก tool ผ่าน bridge เป็น request ใหม่ที่พึ่งตัวเองได้ มี JSON-RPC id ใหม่และ request metadata ครบถ้วน

### บริบทของ host, action และการเพิกถอน

host ยังคงเป็นผู้มีอำนาจหลังจาก bridge ถูก initialize View จะขอ tool action, การนำทาง, การใช้ clipboard หรือ effect พิเศษอื่นได้ก็ต่อเมื่อผ่าน capability ที่ host ประกาศไว้เท่านั้น host จะตรวจสอบคำขอที่มี type, ผู้ใช้ปัจจุบัน, เป้าหมาย และ arguments ใช้นโยบายการอนุมัติ และอาจปฏิเสธได้ การคลิกปุ่มและ bridge message ที่ถูกต้องแสดงเจตนาเท่านั้น ไม่ได้ให้อำนาจใดๆ

ให้มองธีม ขนาด และการเข้าถึง (accessibility) เป็นบริบทของ host ที่เปลี่ยนแปลงได้ ไม่ใช่ input ของการ render ครั้งเดียว:

- ใช้ color และ typography token ที่ host ให้มา แล้วตอบสนองเมื่อธีมหรือการตั้งค่าความคมชัดเปลี่ยน
- ให้ View รายงานขนาดที่ต้องการได้ แต่ให้ host เป็นผู้จำกัดและกำหนดขนาด iframe เพื่อไม่ให้เนื้อหาหลุดออกจาก layout หรือสร้าง overlay ที่หลอกลวงได้
- รักษาลำดับ keyboard, focus ที่มองเห็นได้, accessible name, สถานะสำหรับ screen reader, contrast ที่เพียงพอ, การซูม และพฤติกรรม reduced-motion ภายใน iframe
- ทดสอบการย้าย focus ระหว่าง control ของ host กับ control ของ View อีกครั้งหลังปรับขนาดและ render ใหม่

capability สามารถถูกเพิกถอนได้ขณะที่ App เปิดอยู่ เช่น เมื่อผู้ใช้เปลี่ยนบัญชี นโยบายเปลี่ยน server ถูกกักกัน หรือ host ลดขอบเขตการยินยอมลง ให้ตรวจสอบ capability และการอนุญาตตอนที่ action เกิดขึ้น ไม่ใช่แค่ตอน `ui/initialize` เมื่อถูกเพิกถอน ให้ปฏิเสธ privileged call ที่ค้างอยู่ หยุด network activity ที่ไม่เข้ากับนโยบายแล้ว ล้าง state ที่ละเอียดอ่อนซึ่งถูก render ไว้ และ remount หรือ fallback เป็นข้อความ เมื่อ UI resource เองไม่ได้รับอนุญาตแล้ว View ต้องจัดการการปฏิเสธเป็นผลลัพธ์ปกติ ไม่ใช่พยายามซ้ำจนกว่า host จะยอม

### fallback เป็นส่วนหนึ่งของสัญญา

server ที่รองรับ Apps ยังต้องให้บริการ host ที่ไม่ได้ประกาศ UI extension ได้ด้วย:

- ส่ง tool เดิมกลับโดยไม่มี `_meta.ui` ใน `tools/list`
- เก็บผลลัพธ์เป็นข้อความที่มีประโยชน์สำหรับ `tools/call`
- ปฏิเสธ `resources/read` ของ UI ด้วย error ว่า capability ไม่มี
- อย่าสมมติว่ามี iframe เมื่อต้องตัดสินว่า tool ทำงานเสร็จหรือยัง

```figure
t3-ui-sandbox
```

## สร้างมัน (Build It)

`code/main.py` สร้างโมเดลของ protocol ขนาดเล็กที่ทำงานอยู่ใน process เดียวโดยไม่ใช้ SDK มันตรวจสอบ request envelope ปัจจุบันและค่า routing ของ Streamable HTTP ประกาศ Apps ผ่าน `server/discover` แสดงรายการ tool และ resource รัน tool และให้บริการ HTML resource ที่พึ่งตัวเองได้

โมเดลนี้รับ body ที่ parse แล้วและ routing header มาเลย มันไม่ใช่ HTTP adapter ที่สมบูรณ์ และไม่ได้ parse `Content-Type` หรือ `Accept` ให้ใช้ Lesson 09 สำหรับ Streamable HTTP adapter เต็มรูปแบบ ซึ่งต้องใช้ `Content-Type: application/json` และค่า `Accept` ที่มีทั้ง `application/json` และ `text/event-stream`

รันด้วยคำสั่ง:

```bash
cd phases/13-tools-and-protocols/14-mcp-apps
python3 code/main.py
npx tsx code/main.ts
python3 -m unittest discover code/tests -v
```

ตรวจสอบห้าสิ่งในผลลัพธ์:

1. ทุก call เป็นอิสระต่อกัน
2. ทุก request มี capabilities ของ `_meta`
3. `resources/list` ส่ง descriptor ที่คงที่กลับมาก่อนการอ่าน resource ใดๆ
4. ทุกผลลัพธ์มี `resultType` และ metadata ที่ระบุตัว server
5. ไม่มี core session identifier ปรากฏอยู่
## ลองใช้งาน (Use It)

เริ่มจาก `server/discover` ยืนยันว่า `io.modelcontextprotocol/ui` ปรากฏอยู่ในแผนที่ extension ของเซิร์ฟเวอร์ จากนั้นเรียก `tools/list` สองครั้ง ครั้งแรกใช้ Apps capability และอีกครั้งไม่ใช้ การตอบกลับครั้งแรกประกาศ resource ส่วนครั้งที่สองยังคงเป็นเครื่องมือแบบข้อความที่ใช้งานได้

อ่าน `ui://notes/timeline.html` ค้นหา `hostOrigin` และ guard `event.origin` ใน HTML สองบรรทัดนี้คือหลักฐานขั้นต่ำที่มองเห็นได้ว่า bridge ไม่ได้ใช้ wildcard เป็น target

## นำไปใช้จริง (Ship It)

บทเรียนนี้นำไปใช้กับ `outputs/skill-mcp-apps-spec.md` ใช้มันเพื่อตรวจสอบ contract ของ App ก่อนเขียนโค้ด framework ซึ่งบังคับให้ผู้เขียนระบุ core envelope ปัจจุบัน การเจรจา extension, fallback, UI resource, นโยบาย cache, CSP, permission, เมธอดของ bridge และขอบเขตของการยินยอม

## แบบฝึกหัด (Exercises)

1. เปลี่ยน client capability เป็น extension map ที่ว่างเปล่า ยืนยันว่า `tools/list` ยังคงเครื่องมือไว้ แต่ตัดการผูก UI ออก
2. ส่ง `Mcp-Name: ui://notes/other.html` พร้อม body ที่อ่าน timeline ยืนยัน error `-32020`
3. เปลี่ยน resource เป็น `cacheScope: private` อธิบายเงื่อนไขเฉพาะของผู้ใช้ที่ทำให้ต้องเปลี่ยน
4. ย้ายสคริปต์ไปที่ `https://static.example.com/app.js` เพิ่ม origin นั้นใน `resourceDomains` และอธิบายความเสี่ยงด้าน supply chain ที่เพิ่มขึ้นใหม่
5. เพิ่มเครื่องมือ `notes_open` และส่งการคลิกปุ่มผ่าน host เก็บการอนุมัติของผู้ใช้ไว้ที่ host

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | ความหมาย |
|------|---------|
| MCP Apps | extension แบบเลือกใช้ได้สำหรับ HTML เชิงโต้ตอบที่ MCP host แสดงผล |
| `io.modelcontextprotocol/ui` | ตัวระบุ extension ที่ทั้งสองฝ่ายประกาศไว้ |
| `ui://` | resource scheme สำหรับ UI template ของ App |
| `text/html;profile=mcp-app` | MIME type สำหรับ HTML ของ MCP App |
| `server/discover` | RPC ปัจจุบันสำหรับการค้นหา protocol และ capability |
| `resources/list` | เมธอดการแสดงรายการ resource ที่บังคับใช้เมื่อเซิร์ฟเวอร์ประกาศ resources |
| `resultType` | ตัวแยกประเภทที่จำเป็นสำหรับผลลัพธ์สำเร็จแบบใหม่ |
| `ui/initialize` | คำขอ Apps bridge แรก แยกออกจาก core initialization ที่ถูกลบไปแล้ว |
| `ui/notifications/initialized` | notification ที่ Apps View ส่งเพื่อแจ้งความพร้อม หลังจาก host ตอบกลับ |
| CSP | นโยบายของเบราว์เซอร์ที่จำกัด script, style, image และ network origin |
| Text fallback | พฤติกรรมของเครื่องมือที่คงไว้สำหรับ host ที่ไม่รองรับ Apps |

## อ่านเพิ่มเติม (Further Reading)

- [MCP 2026-07-28 base protocol](https://modelcontextprotocol.io/specification/2026-07-28/basic)
- [MCP Apps overview](https://modelcontextprotocol.io/extensions/apps/overview)
- [MCP Apps build guide](https://modelcontextprotocol.io/extensions/apps/build)
- [Official extension support matrix](https://modelcontextprotocol.io/extensions/client-matrix)
