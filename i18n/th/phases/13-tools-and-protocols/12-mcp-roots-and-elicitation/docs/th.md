# ขอบเขตแบบระบุชัดเจนและ Elicitation แบบไม่มีสถานะ (Explicit Scope and Stateless Elicitation)

> Roots ถูก deprecated ใน MCP 2026-07-28 และไม่เคยเป็น security sandbox มาตั้งแต่แรก ให้ใส่ขอบเขตไว้ใน argument ของ tool ที่มองเห็นได้หรือใน resource URI, ตรวจสิทธิ์ที่ฝั่ง server, และใช้ MRTR เมื่อ tool ต้องการ input จากผู้ใช้จริงๆ ผู้ใช้จะเห็นการตัดสินใจ, model จะเห็น handle, และ server instance ใดก็ได้สามารถประมวลผล retry นั้นได้

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 13 · 07 (MCP server), Phase 13 · 11 (stateless MRTR)
**Time:** ~60 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- แทนที่ Roots ที่ deprecated ด้วย workspace parameter แบบระบุชัด, resource URI, หรือ server configuration
- แยก scope hint ออกจากการ authorize, path containment และ operating-system sandbox
- ส่ง form-mode `elicitation/create` ผ่านผลลัพธ์ MRTR `input_required`
- ประกาศการรองรับ elicitation ใน client capability ต่อ request และปฏิเสธ mode ที่ไม่รองรับ
- ตรวจสอบ `accept`, `decline`, และ `cancel` ในฐานะผลลัพธ์ที่แยกจากกัน
- ผูกการยืนยันการลบเข้ากับ authenticated principal, argument ต้นฉบับ, candidate set และวันหมดอายุ

## สองปัญหาที่ดูคล้ายกัน (Two Problems That Look Similar)

notes tool ได้รับ request นี้: "Delete the old TPS report."

server ต้องตอบคำถามสองข้อที่ต่างกัน

1. workspace ไหนที่ operation นี้แตะได้?
2. ใน note ที่ตรงกันสามรายการ ผู้ใช้หมายถึงอันไหน?

ข้อแรกคือเรื่อง scope และ authorization ข้อที่สองคือการแยกแยะแบบโต้ตอบ การผสมสองอย่างนี้เข้าด้วยกันนำไปสู่ design ที่อันตราย เช่น การถือว่า folder ที่ client ส่งมาเป็นหลักฐานว่าผู้เรียกมีสิทธิ์ลบทุกอย่างข้างใน

## Roots คือพื้นที่ที่ต้องย้ายออก (Roots Are a Migration Surface)

MCP revision รุ่นก่อนๆ ให้ client ประกาศ Roots และแจ้ง server เมื่อรายการเปลี่ยน Roots เป็นเพียงข้อมูลแนะนำ มันไม่ได้จำกัดว่า server process อ่านอะไรได้บ้าง ไม่ได้ authorize ผู้เรียก และไม่ได้สร้าง operating-system sandbox

MCP 2026-07-28 deprecate `roots/list` และ `notifications/roots/list_changed` สำหรับ design ใหม่ ให้เลือกใช้ทางแทนที่แบบระบุชัดทางใดทางหนึ่งต่อไปนี้:

- argument ของ `workspaceUri` หรือ `directory` tool เมื่อ scope เปลี่ยนไปในแต่ละ call
- resource URI เมื่อ operation กำหนดเป้าหมายที่ resource อยู่แล้ว
- server configuration เมื่อ deployment หนึ่งเป็นเจ้าของ workspace ที่คงที่ตัวเดียว
- process sandbox หรือ filesystem ที่ถูกจำกัดขอบเขต เมื่อโค้ดต้องไม่สามารถหลุดออกไปได้ในเชิงเทคนิค

ถ้า integration 2026-07-28 ที่มีอยู่ยังต้องใช้ `roots/list` ระหว่างช่วง deprecation server จะฝังมันไว้ใน MRTR `inputRequests` โดย server ต้องไม่ส่ง reverse request แบบ live นี่คือ migration adapter ส่วน handler ใหม่ควรรับ explicit scope แทน

model มองเห็นและทำซ้ำ handle ที่ระบุชัดได้ ส่วน scope ที่ซ่อนอยู่ใน transport session นั้นตรวจสอบ, replay, audit และ route ได้ยากกว่ามาก

### กฎสามชั้น

URI ที่ระบุชัดไม่ได้ authorize ตัวเองโดยอัตโนมัติ ต้องบังคับใช้ทั้งสามชั้น:

1. **Authorization:** authenticated principal นี้มีสิทธิ์ใช้ workspace นี้หรือไม่?
2. **Containment:** เป้าหมาย URI ที่ normalize แล้วอยู่ภายใน workspace boundary ที่ได้รับอนุญาตหรือไม่?
3. **Sandbox:** operating system หยุด server ที่ถูกเจาะไม่ให้หลุดออกไปได้หรือไม่?

server ที่รันได้จริงจะเก็บ allowlist ของ workspace URI ที่ได้รับอนุญาต, normalize path ที่เป็น percent-encoded, ตรวจ boundary ระดับ path component จริง และตรวจ containment ซ้ำทันทีก่อนการลบ

การตรวจแบบ string-prefix แบบไร้เดียงสาเป็นการทำผิด:

```text
allowed:   file:///work/notes
attacker:  file:///work/notes-evil/secret.md
traversal: file:///work/notes/%2e%2e/private.md
```

path อันตรายทั้งสองนี้ขึ้นต้นด้วยสตริงที่ทำให้เข้าใจผิด ให้ normalize ก่อน แล้วค่อยเทียบทีละ path component filesystem server ระดับ production ต้องป้องกัน symbolic-link race และความหมายของ path ที่ขึ้นกับ platform ด้วย

## Elicitation ยังอยู่ แต่วิธีส่งเปลี่ยนไป (Elicitation Still Exists, but Delivery Changed)

Elicitation คือ client feature ปัจจุบันที่ใช้เก็บ input จากผู้ใช้ระหว่าง `tools/call`, `prompts/get`, หรือ `resources/read` ชื่อ method ยังคงเป็น `elicitation/create` สิ่งที่เปลี่ยนคือทิศทางของ wire flow

server 2026-07-28 จะไม่ส่ง reverse JSON-RPC request แต่จะคืน `InputRequiredResult`:

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "result": {
    "resultType": "input_required",
    "inputRequests": {
      "delete_choice": {
        "method": "elicitation/create",
        "params": {
          "mode": "form",
          "message": "Choose one matching note and confirm deletion.",
          "requestedSchema": {
            "type": "object",
            "properties": {
              "note_id": {
                "type": "string",
                "enum": ["note-3", "note-7", "note-14"]
              },
              "confirm": {"type": "boolean"}
            },
            "required": ["note_id", "confirm"]
          }
        }
      }
    },
    "requestState": "integrity-protected-delete-state"
  }
}
```

host จะ render form ผู้ใช้สามารถ accept, decline อย่างชัดเจน หรือ dismiss ได้ จากนั้น client จะ retry `tools/call` เดิมพร้อม id ใหม่:

```json
{
  "jsonrpc": "2.0",
  "id": 2,
  "method": "tools/call",
  "params": {
    "name": "notes_delete",
    "arguments": {
      "workspaceUri": "file:///Users/alice/Documents/Notes",
      "title": "TPS report"
    },
    "inputResponses": {
      "delete_choice": {
        "action": "accept",
        "content": {"note_id": "note-14", "confirm": true}
      }
    },
    "requestState": "integrity-protected-delete-state",
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientCapabilities": {
        "elicitation": {"form": {}}
      }
    }
  }
}
```

ไม่มี protocol session ระหว่างสอง call นี้ server จะตรวจ state ที่ส่งกลับมา, validate response เทียบกับ schema ที่คาดไว้, ตรวจว่า note ที่เลือกอยู่ใน candidate set ที่ลงนามไว้, authorize workspace ใหม่, ตรวจ containment ซ้ำ แล้วจึงลบ

## Capability Negotiation เป็นรายต่อ Request (Capability Negotiation Is Per Request)

client ที่รองรับ elicitation แบบ form ประกาศดังนี้:

```json
{
  "io.modelcontextprotocol/clientCapabilities": {
    "elicitation": {"form": {}}
  }
}
```

elicitation capability ที่ว่างเปล่า `"elicitation": {}` ยังเทียบเท่ากับการรองรับ form อย่างเดียวเพื่อความเข้ากันได้ ส่วน `"elicitation": {"form": {}}` ที่ระบุชัดก็รองรับ form mode เช่นกัน ส่วนการประกาศที่มีเฉพาะ URL อย่าง `"elicitation": {"url": {}}` ไม่รองรับ form server ต้องไม่ฝัง mode ที่ไม่มีอยู่ใน capability ของ request ปัจจุบัน แม้ request ก่อนหน้าจะประกาศไว้ก็ตาม

ทุก request ยังมาพร้อม `io.modelcontextprotocol/protocolVersion` ถ้าไม่มีหรือไม่ใช่ string จะคืน `-32602` ถ้าเป็น string ที่ไม่รองรับ จะคืน `-32022` พร้อม `supported` และ `requested` ที่ตรงกันเป๊ะ ถ้า elicitation support หายไปหรือเป็น URL-only จะคืน `-32021` โดยตั้ง `data.requiredCapabilities` เป็น `{"elicitation":{"form":{}}}`

envelope ที่ไม่มี JSON-RPC `id` คือ notification ให้ประมวลผลโดยไม่ส่ง JSON-RPC success หรือ error response บน Streamable HTTP notification ที่ได้รับการยอมรับจะได้รับ `202 Accepted` โดยไม่มี body

`clientInfo` ควรใส่ไว้สำหรับการวินิจฉัย แต่เป็นค่าที่ผู้ส่งรายงานเอง จึงใช้ระบุตัวผู้ใช้เพื่อการ authorize ไม่ได้

server implement `server/discover` และคืน `supportedVersions`, capabilities, `ttlMs`, และ `cacheScope` พร้อม `resultType: "complete"` สำหรับ design ยุคใหม่นี้ server จะไม่ประกาศ Roots เนื่องจากประกาศ tools อยู่ จึงต้องimplement `tools/list` ที่บังคับไว้ด้วย ผลลัพธ์นั้นคืน `notes_delete` descriptor ที่กำหนดผลได้แน่นอน, object `inputSchema` ที่ถูกต้อง, metadata ระบุตัว server และ cache hint แบบสาธารณะ

## โหมดฟอร์ม (Form Mode)

form mode ใช้ JSON Schema ที่จำกัดขอบเขต ออกแบบมาเพื่อ dialog ที่ใช้งานได้จริง root เป็น object และ property เป็น primitive field แบบแบนหรือ enum array ที่รองรับ object ที่ซ้อนลึกและ document schema แบบอเนกประสงค์ไม่เหมาะกับ confirmation dialog

ใช้ form mode สำหรับ:

- เลือกหนึ่งใน candidate หลายรายการ;
- ยืนยัน operation ที่ทำลายข้อมูล;
- เก็บ preference ที่ไม่ใช่ข้อมูลอ่อนไหว;
- รวบรวมค่าจำนวนน้อยที่ผู้ใช้ต้องเป็นคนตัดสินใจ ไม่ใช่ model

อย่าใช้ form mode กับ password, API key, access token หรือ payment credential ข้อมูลลับเหล่านี้จะผ่าน MCP client และอาจไปถึง log หรือ model context ได้

server ต้อง validate เนื้อหาที่ส่งกลับมาอีกครั้ง การ validate form ฝั่ง client ช่วยเรื่อง UX แต่ไม่ได้สร้างความไว้วางใจ

## โหมด URL (URL Mode)

URL mode ส่ง secure web URL สำหรับการโต้ตอบนอกแบนด์:

```json
{
  "method": "elicitation/create",
  "params": {
    "mode": "url",
    "message": "Connect the report service to continue.",
    "url": "https://mcp.example.com/connect/report-service"
  }
}
```

ใช้เมื่อข้อมูลอ่อนไหวต้องไปถึง web flow ที่ server ควบคุมโดยตรง เช่น third-party authorization client ต้องแสดงปลายทางเต็มและขอความยินยอมก่อนเปิด URL ห้าม prefetch URL

response `accept` หมายความว่าผู้ใช้ตกลงจะเปิด URL ไม่ได้พิสูจน์ว่า external flow เสร็จสมบูรณ์ เมื่อ retry server จะตรวจ state ของตัวเองและจะทำให้เสร็จ หรือคืนผลลัพธ์ `input_required` อีกครั้ง

URL elicitation ไม่ได้ใช้แทน authorization ระหว่าง MCP client กับ MCP server มันมีไว้สำหรับ external interaction ที่ MCP server ต้องทำแทนผู้ใช้ server ต้องผูก browser user เข้ากับ authenticated principal เดียวกับที่เริ่ม MCP operation

## Response Branch (Response Branches)

ให้มองแต่ละ action เป็นการตัดสินใจเชิงผลิตภัณฑ์ ไม่ใช่ชื่อเรียกแทนกัน:

| Action | Meaning | Safe server behavior |
|--------|---------|----------------------|
| `accept` | ผู้ใช้ส่ง interaction แล้ว | Validate เนื้อหาและดำเนินการต่อ |
| `decline` | ผู้ใช้ปฏิเสธอย่างชัดเจน | คืนผลลัพธ์การปฏิเสธที่สมบูรณ์และไม่ใช่ error |
| `cancel` | ผู้ใช้ dismiss หรือทำไม่เสร็จ | หยุดอย่างปลอดภัยและอนุญาตให้ retry ภายหลัง |

อย่าตีความว่าเนื้อหาที่หายไปคือการยินยอม และอย่าเปลี่ยนการปฏิเสธให้กลายเป็นวงวนการถามซ้ำ

## การป้องกัน State ของ MRTR สำหรับ Destructive Operation (Protecting Destructive MRTR State)

candidate list ต้องไม่ได้อยู่แค่ใน prompt หรือค่า Base64 ที่ไม่ได้ลงนาม client ควบคุมทุกอย่างที่มันส่งกลับมา

บทเรียนนี้ลงนาม state payload ที่ประกอบด้วย:

- authenticated principal;
- originating method;
- digest ของ `workspaceUri` และ `title`;
- note id ที่อนุญาตซึ่งแสดงอยู่ใน form;
- operation phase;
- วันหมดอายุระยะสั้น

ก่อนการ mutate server ยังตรวจ note record ปัจจุบันด้วย ขั้นตอนนี้จับ deletion race และเป้าหมายที่ย้ายออกนอก workspace หลังจาก form ถูกแสดงไปแล้ว

สำหรับ action ทางการเงินหรือ action ที่ย้อนกลับไม่ได้ซึ่งทำครั้งเดียว HMAC เพียงอย่างเดียวไม่สามารถป้องกัน state ที่ถูกต้องไม่ให้ถูก replay ภายในช่วงที่ยังไม่หมดอายุได้ ต้องเก็บและ consume nonce เพียงครั้งเดียวใน replay store ที่ handler instance ทุกตัวใช้ร่วมกัน บทเรียนนี้ inject store ที่มีขอบเขตและ prune ด้วย TTL และถือ atomic claim ไว้ระหว่างการลบแบบ in-memory ฐานข้อมูลระดับ production ควรเชื่อม nonce claim กับ mutation ไว้ใน transaction เดียว หรือ conditional-write boundary ที่เทียบเท่า

validate interaction ก่อนจะ claim nonce malformed response หรือ `cancel` จะไม่ทำ mutation ใดๆ และทำให้ state ยัง retry ได้จนกว่าจะหมดอายุ ส่วน `decline` ที่ระบุชัดเจนเป็นสถานะสิ้นสุด บทเรียนจึง consume nonce โดยไม่ลบอะไรเลย

```figure
t3-roots-boundary
```
## สร้างระบบ (Build It)

`code/main.py` แสดงเครื่องมือ `notes_delete` รูปแบบใหม่:

- `tools/list` คืนค่า descriptor ที่คาดผลได้แน่นอนและแคชได้ พร้อม schema ของ workspace และ title ที่จำเป็น
- ขอบเขต (scope) ถูกกำหนดเป็นอาร์กิวเมนต์ `workspaceUri` ที่ชัดเจน
- การตั้งค่าเซิร์ฟเวอร์อนุญาต workspace นั้นให้กับ lesson principal
- การ normalize URI ปฏิเสธการสับสน prefix และการ traversal แบบ encode
- การลบที่ทำลายข้อมูลทุกครั้งต้องใช้ form-mode elicitation
- elicitation ถูกส่งผ่านภายใน `resultType: "input_required"`
- `requestState` ที่ลงลายมือชื่อ (signed) ผูกรายการตัวเลือกและอาร์กิวเมนต์เดิมให้ตรงกันทุกประการ
- replay store ที่ถูก inject เข้ามาจะปฏิเสธสถานะที่ accepted หรือ declined ซ้ำกันข้ามอินสแตนซ์ของเซิร์ฟเวอร์
- การ retry ใช้ request id ใหม่และคืนค่า `resultType: "complete"`

data store อยู่ในหน่วยความจำ เพื่อให้ดูพฤติกรรมของ protocol ได้ง่าย กฎความปลอดภัยยังคงเดิมเมื่อใช้ฐานข้อมูล

## การใช้งาน (Use It)

จาก root ของ repository:

```bash
cd phases/13-tools-and-protocols/12-mcp-roots-and-elicitation/code
python3 main.py
npx tsx main.ts
python3 -m unittest discover tests -v
```

จุดตรวจที่คาดหวัง:

- Discovery แสดงรายการ tools โดยไม่มี Roots
- Tool discovery คืนค่า `notes_delete` พร้อม `resultType` ข้อมูลระบุตัวตนของเซิร์ฟเวอร์ และ cache hints
- request id `1` คืนฟอร์มใน `inputRequests.delete_choice`
- request id `2` ส่งสถานะที่ลงลายมือชื่อกลับมา และทำการลบให้เสร็จ
- ทั้ง path แบบ prefix และ path ที่ traversal แบบ encode ไม่ผ่านการตรวจ containment
- เมื่อเปลี่ยน title แล้ว จะนำสถานะการยืนยันเดิมมาใช้ซ้ำไม่ได้
- เมื่อกด decline โน้ตจะไม่เปลี่ยนแปลง
- เซิร์ฟเวอร์สองอ็อบเจกต์ที่ใช้ note และ replay state ร่วมกัน จะรัน confirmation เดียวกันพร้อมกันไม่ได้
- การประกาศ form แบบว่างและแบบระบุชัดเจนใช้งานได้ ส่วนการรองรับเฉพาะ URL จะคืนค่า `-32021` ข้อกำหนดของฟอร์มตรงตามที่ระบุ
- ความล้มเหลวจากเวอร์ชันที่ไม่รองรับใช้รูปแบบข้อมูล `-32022` ที่ตรงตามที่กำหนด
- notification ที่ไม่มี id จะไม่ส่ง JSON-RPC response กลับ

## การส่งมอบ (Ship It)

`outputs/skill-elicitation-form-designer.md` ออกแบบขอบเขตแบบชัดเจน การตรวจสอบสิทธิ์ MRTR form การแยกการตอบสนอง และการผูกสถานะ มันปฏิเสธที่จะถือว่า Roots ที่เลิกใช้แล้วเป็น sandbox หรือเก็บความลับผ่าน form mode

## แบบฝึกหัด (Exercises)

1. แทนที่ replay store ที่อยู่ในหน่วยความจำด้วย SQLite ใช้ transaction เดียวในการจอง nonce และลบโน้ต จากนั้นพิสูจน์ว่าสอง process ไม่สามารถ commit พร้อมกันได้
2. เพิ่มการเจรจา capability `url` และ setup flow แบบ out-of-band เก็บ credential ของบุคคลที่สามให้พ้นจาก `inputResponses`
3. แทนที่ note map ที่อยู่ในหน่วยความจำด้วยฐานข้อมูล SQLite ชั่วคราว ตรวจสอบสิทธิ์และ containment ใหม่ภายใน mutation transaction
4. เพิ่มนโยบาย symbolic link สำหรับการ implement บนระบบไฟล์จริง อธิบายว่าทำไม lexical containment ของ URI เพียงอย่างเดียวจึงหยุดการหลุดออกผ่าน symlink ไม่ได้
5. ออกแบบ adapter สำหรับเวอร์ชัน 2025-11-25 ที่แมปผลลัพธ์ของ handler MRTR สมัยใหม่ไปเป็น legacy server-initiated elicitation แยก adapter นี้ออกจาก handler ปัจจุบัน

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | ความหมายใน 2026-07-28 |
|------|------------------------|
| Roots | คำแนะนำ workspace เชิงข้อมูลที่เลิกใช้แล้ว ไม่ใช่การอนุญาตหรือ sandbox |
| Explicit scope | workspace, directory หรือ resource handle ที่มองเห็นได้ในอาร์กิวเมนต์ของ request |
| Containment | การตรวจส่วนประกอบ path ที่ normalize แล้ว เพื่อให้เป้าหมายอยู่ภายในขอบเขต |
| Elicitation | ฟีเจอร์ฝั่ง client สำหรับขอ input จากผู้ใช้ระหว่างการทำงาน MCP |
| Form mode | input แบบมีโครงสร้างจากผู้ใช้ผ่านช่องทางเดียวกัน โดยใช้ schema แบบ flat ที่จำกัด |
| URL mode | การโต้ตอบแบบ out-of-band สำหรับ workflow ที่อ่อนไหวหรือภายนอก |
| MRTR | ผลลัพธ์แบบ input-required ที่ไม่มีสถานะ ตามด้วยการ retry ใหม่ |
| `requestState` | สถานะแบบ opaque ที่ส่งกลับตรงตามเดิม และเซิร์ฟเวอร์ตรวจความสมบูรณ์ |
| Decline | ผู้ใช้ปฏิเสธอย่างชัดเจน |
| Cancel | ปิดหรือยกเลิกการโต้ตอบที่ไม่สมบูรณ์โดยไม่ได้รับการอนุมัติ |

## ความเข้ากันได้กับเวอร์ชันเก่า (Legacy Compatibility)

สำหรับ peer ที่ pin ไว้ที่ 2025-11-25 `roots/list` `notifications/roots/list_changed` และ live server-initiated `elicitation/create` อาจยังมีอยู่ ให้ระบุ adapter นั้นว่าเป็น legacy อย่าให้รายการ Root แบบ legacy ข้าม server authorization ได้ และอย่านำสมมติฐานของ protocol session ไปใช้กับ handler สมัยใหม่

## อ่านเพิ่มเติม (Further Reading)

- [MCP 2026-07-28 การ Elicitation](https://modelcontextprotocol.io/specification/2026-07-28/client/elicitation)
- [MCP 2026-07-28 Multi Round-Trip Requests](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr)
- [MCP 2026-07-28 การเลิกใช้ Roots](https://modelcontextprotocol.io/specification/2026-07-28/client/roots)
- [MCP 2026-07-28 การค้นหาเซิร์ฟเวอร์ (server discovery)](https://modelcontextprotocol.io/specification/2026-07-28/server/discover)
