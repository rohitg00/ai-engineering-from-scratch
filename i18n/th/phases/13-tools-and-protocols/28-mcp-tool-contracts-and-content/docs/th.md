# สัญญาของ MCP Tool และ Content (MCP Tool Contracts and Content)

> Tool จะปลอดภัยสำหรับการทำงานอัตโนมัติก็ต่อเมื่อ discovery, arguments, results, pagination และ transport metadata ยึดตาม contract เดียวกัน

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 13, Lessons 07, 09, and 10
**Time:** ~120 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- กำหนด input และ output ของ tool ด้วย JSON Schema 2020-12
- ตรวจสอบ structured result โดยไม่ตั้งสมมติฐานว่าเป็น JSON object เสมอไป
- เลือกใช้ระหว่าง text, image, audio, resource link และ embedded resource
- ปฏิเสธนิยาม `x-mcp-header` ที่ไม่ปลอดภัยก่อนที่ tool จะถึงโมเดล
- เข้ารหัสค่าของ parameter-header และตรวจสอบว่า header กับ body ตรงกันทุกประการ
- ไล่อ่านผลลัพธ์แบบ cursor pagination โดยไม่ตีความค่าของ cursor
- กำหนดขอบเขตและการอนุญาตของคำแนะนำ `completion/complete`

## ปัญหาที่ต้องแก้ (The Problem)

การเรียกฟังก์ชัน Python เป็นเรื่องง่าย แต่การเรียกความสามารถจากระยะไกลผ่าน AI host เป็นปัญหาเรื่อง contract

เซิร์ฟเวอร์เผยแพร่ descriptor ฝั่ง client แปลง descriptor นั้นเป็น model context และ user interface โมเดลสร้าง arguments gateway อาจ route คำขอโดยอ้างอิง header ที่ถูก mirror มา เซิร์ฟเวอร์รัน tool จากนั้น client ตัดสินว่าผลลัพธ์ปลอดภัยและถูกต้องพอที่จะส่งกลับให้โมเดลหรือไม่

ขอบเขตที่อ่อนเพียงจุดเดียวจะทำให้ทั้งห่วงโซ่เสียหาย

ลองพิจารณาความล้มเหลวห้ากรณี:

- descriptor ระบุว่าผลลัพธ์เป็น object แต่เซิร์ฟเวอร์กลับส่ง array มา
- client หยุด pagination เมื่อ `nextCursor` เป็น empty string
- token parameter ถูก mirror เข้า HTTP header จนผู้กลางมองเห็นได้
- ค่า routing แบบ Unicode ถูกส่งเป็น header ดิบ ทำให้ gateway กับ origin ตีความ byte ต่างกัน
- completion endpoint แนะนำ production environment ให้ผู้เรียกที่ไม่มีสิทธิ์เข้าถึง

ไม่มีความล้มเหลวใดในห้ากรณีนี้ที่แก้ได้ด้วยการ prompt ที่ดีขึ้น ต้องใช้ contract ของโปรโตคอลและแอปพลิเคชันที่ระบุไว้อย่างชัดเจน

## Contract Pipeline (The Contract Pipeline)

ให้มองการเรียกใช้ tool แต่ละครั้งเป็นด่านห้าด่าน:

1. **Discover.** อ่านรายการ tool ที่ได้ผลลัพธ์แน่นอนและแบ่งหน้าได้
2. **Admit.** ตรวจสอบ descriptor แต่ละตัวและใช้นโยบายความปลอดภัยฝั่ง local
3. **Invoke.** ตรวจสอบ arguments และสร้าง transport metadata
4. **Execute.** รัน handler และจัดประเภทความล้มเหลวให้ถูกต้อง
5. **Consume.** ตรวจสอบ content block และ structured output ก่อนให้โมเดลใช้งาน

```figure
mcp-contract-pipeline
```

host เป็นเจ้าของด่าน admit และ consume เซิร์ฟเวอร์ไม่สามารถบังคับให้ client เชื่อ annotation, schema หรือ output ของตนได้

## JSON Schema คือขอบเขตตอนรันไทม์ (JSON Schema Is a Runtime Boundary)

ใน MCP `2026-07-28`, `inputSchema` และ `outputSchema` ใช้ JSON Schema เมื่อไม่มี `$schema` dialect เริ่มต้นคือ 2020-12

input schema ต้องเป็น schema object tool ที่ไม่มี argument ก็ยังควรระบุให้ชัดว่ารับอะไรบ้าง:

```json
{
  "type": "object",
  "additionalProperties": false
}
```

ข้อนี้เข้มกว่า `{ "type": "object" }` ซึ่งยอมรับ property ใดก็ได้

output schema เป็นทางเลือก เมื่อเซิร์ฟเวอร์เผยแพร่แล้ว ทุกผลลัพธ์ tool ที่สมบูรณ์
ต้องรับประกันว่าจะคืน `structuredContent` ที่สอดคล้องกับ schema รวมถึงผลลัพธ์ที่มี
`isError: true` error flag ใช้จำแนกผลของการรัน แต่ไม่ได้ยกเว้น
output contract ที่เผยแพร่ไว้ client ควรตรวจสอบผลลัพธ์
แทนการเชื่อ descriptor

### Structured content คือ JSON value ใดก็ได้

อย่าฮาร์ดโค้ด `structuredContent` ให้เป็น dictionary มันอาจเป็น:

- object;
- array;
- string;
- number;
- boolean;
- `null`.

tool นี้คืนค่าเป็น array:

```json
{
  "name": "tag_catalog",
  "inputSchema": {
    "type": "object",
    "additionalProperties": false
  },
  "outputSchema": {
    "type": "array",
    "items": {"type": "string"}
  }
}
```

ผลลัพธ์ที่สำเร็จของมันถือว่าถูกต้อง:

```json
{
  "resultType": "complete",
  "content": [
    {
      "type": "text",
      "text": "[\"contracts\", \"mcp\", \"stateless\"]"
    }
  ],
  "structuredContent": ["contracts", "mcp", "stateless"],
  "isError": false
}
```

เพื่อความเข้ากันได้ structured result ควรมี JSON ที่ serialize แล้วอยู่ใน text block ด้วย text นั้นไม่ใช่แหล่งอ้างอิงสำหรับการตรวจสอบ `structuredContent` ต่างหากคือแหล่งนั้น

### validator ขนาดเล็กยังสอนเรื่องขอบเขตได้

บทเรียนนี้ใช้ subset ของ JSON Schema ที่เลือกไว้โดยตั้งใจ เพราะทำงานได้ภายใน Python standard library ตัว validator ตรวจกลไกที่ sample tool ใช้:

- ชนิด (type) แบบ object, array, string, integer, number, boolean และ null;
- required properties;
- `additionalProperties: false`;
- array items;
- enum values;
- ความยาวขั้นต่ำของ string

นี่ไม่ได้ใช้แทน validator ระดับ production ที่สมบูรณ์ สิ่งที่นำกลับไปใช้ได้จริงคือตำแหน่งที่ควรทำการตรวจสอบ: หลัง discovery สำหรับ descriptor, ก่อน execution สำหรับ arguments และก่อน consumption สำหรับ structured result

## Content Block แต่ละแบบมีต้นทุนต่างกัน (Content Blocks Carry Different Costs)

array `content` สามารถรวม content type หลายแบบเข้าด้วยกันได้

| ประเภท | ใช้สำหรับ | ขอบเขตหลัก |
|------|------------|---------------|
| `text` | สรุปที่มนุษย์และโมเดลอ่านได้ | ถือว่า text เป็น output ที่ไม่น่าเชื่อถือ |
| `image` | หลักฐานเชิงภาพที่เข้ารหัสเป็น base64 | ตรวจสอบ media type และขนาด |
| `audio` | output เสียงหรือไฟล์บันทึกที่เข้ารหัสเป็น base64 | ตรวจสอบ media type และขีดจำกัดความยาว |
| `resource_link` | URI ที่ client อาจดึงภายหลัง | ตรวจสิทธิ์การอ่าน resource ใหม่ทุกครั้งในภายหลัง |
| `resource` | ข้อมูลที่ฝังอยู่ในผลลัพธ์โดยตรง | บังคับใช้ขีดจำกัด payload และ content ทันที |

resource link ไม่ได้เป็นหลักฐานว่า resource นั้นปรากฏอยู่ใน `resources/list` มันเป็นเพียงการอ้างอิงที่ tool call นี้คืนกลับมา client ยังต้องใช้นโยบาย resource ของตนเมื่อเปิดตาม URI นั้น

embedded resource ช่วยลดการเรียกไปกลับอีกรอบ แต่เพิ่มขนาด response ในปัจจุบัน ใช้ link สำหรับ artifact ที่ใหญ่หรือเปลี่ยนแปลงได้โดยอิสระ ใช้ embedded resource สำหรับหลักฐานขนาดเล็กที่ต้องส่งไปพร้อมผลลัพธ์แบบ atomic

ผลลัพธ์ `evidence_bundle` ของบทเรียนมีครบทั้งห้าประเภท client ตรวจสอบแต่ละ block ก่อนยอมรับผลลัพธ์

## `x-mcp-header` คือ routing metadata

property ภายใน `inputSchema` อาจประกาศ `x-mcp-header` ได้ เมื่อใช้ Streamable HTTP client จะ mirror argument นั้นเข้าไปใน `Mcp-Param-{name}`

```json
{
  "region": {
    "type": "string",
    "x-mcp-header": "Region"
  }
}
```

เมื่อมี `region: "eu-west"` transport สามารถส่ง:

```http
Mcp-Param-Region: eu-west
```

annotation นี้มีไว้เพื่อให้ load balancer, gateway หรือ policy engine route ได้โดยไม่ต้อง parse JSON body มันไม่ใช่ที่สำหรับเก็บ credential

โปรโตคอลจำกัด annotation ไว้ดังนี้:

- header name ต้องไม่ว่างและเป็นไปตามไวยากรณ์ token ของ HTTP field-name;
- header name ต้องไม่ซ้ำกันโดยไม่สนตัวพิมพ์เล็กใหญ่;
- ชนิดของ property ต้องเป็น string, integer หรือ boolean;
- `number` ไม่ได้รับอนุญาต;
- annotation ปรากฏได้เฉพาะเป็นสมาชิกโดยตรงของ `inputSchema.properties`;
- ค่า integer ต้องอยู่ในช่วง `-9007199254740991` ถึง `9007199254740991`

กฎเรื่องตำแหน่งเป็นแบบ syntactic และ fail-closed ให้ไล่ตรวจทั้ง schema tree
ไม่ใช่เฉพาะ property ที่ validator ของคุณเข้าใจ ให้ปฏิเสธ annotation ที่อยู่ใต้
`properties` ของ nested object, สาขา `oneOf`, `items`, definition ที่เข้าถึงผ่าน `$ref`
หรือ output schema ใดก็ตาม การ resolve reference
ไม่ได้ทำให้ node ที่ถูกอ้างถึงกลายเป็น property ระดับบนสุดโดยตรง

บทเรียนนี้เพิ่มนโยบายการ deploy: ปฏิเสธ descriptor ที่ mirror ชื่อ เช่น `password`, `secret`, `token`, `api_key` หรือ `authorization` specification ทางการแนะนำให้ผู้เขียนเซิร์ฟเวอร์ไม่ mirror parameter ที่อ่อนไหว client สามารถเปลี่ยนคำแนะนำนั้นเป็นกฎการรับเข้า (admission) ที่เข้มงวดได้

ให้ audit ชื่อ header ไม่ใช่ค่าของมัน โค้ดตัวอย่างบันทึก `Mcp-Param-Region` และไม่ใส่ `eu-west` ไว้ใน audit event

### เข้ารหัสค่าก่อนสร้าง HTTP header

ค่าของ parameter จะส่งเป็น plain text ได้ก็ต่อเมื่อเป็น string ที่ไม่ว่าง
ประกอบด้วย ASCII ที่มองเห็นได้ตั้งแต่ `!` ถึง `~` และไม่คล้ายกับ encoding sentinel
ค่าอื่นทั้งหมดใช้รูปแบบนี้เท่านั้น:

```text
=?base64?{Base64UTF8}?=
```

`Base64UTF8` คือ base64 มาตรฐานของ UTF-8 byte ที่ตรงทุกประการ อย่า trim,
normalize หรือแทนที่ค่าก่อน ให้เข้ารหัส Unicode, empty string, space,
tab, control character, CR หรือ LF, whitespace ด้านหน้าหรือด้านหลัง
และค่าใดก็ตามที่ขึ้นต้นด้วย `=?base64?` การเข้ารหัสค่าที่หน้าตาเหมือน sentinel ซ้ำอีกครั้ง
คือสิ่งที่ทำให้ผู้รับกู้ข้อความต้นฉบับตามตัวอักษรกลับมาได้ แทนที่จะถอดรหัสมันเป็น transport syntax

boolean ถูกแสดงเป็น `true` หรือ `false` ตัวพิมพ์เล็ก integer แสดงในฐาน 10
และต้องอยู่ในช่วง JavaScript safe integer ค่าที่อยู่นอกช่วงนั้น
จะถูกปฏิเสธ แทนที่จะถูกปัดเศษโดยตัวกลาง

### เซิร์ฟเวอร์ตรวจสอบสำเนาที่ถูก mirror

การสร้าง header เป็นเพียงครึ่งฝั่ง client ที่ขอบเขต Streamable HTTP
เซิร์ฟเวอร์ต้อง:

1. หา ชื่อ `Mcp-Param-*` ที่รู้จักโดยไม่สนตัวพิมพ์เล็กใหญ่ของชื่อ header;
2. ถอดรหัสรูปแบบ base64 sentinel ที่ตรงทุกประการ เมื่อมีอยู่;
3. เทียบ text ที่ถอดรหัสแล้วกับ argument ใน JSON body ที่สอดคล้องกันแบบตรงทุกตัวอักษร;
4. ปฏิเสธ recognized header ที่หายไป ซ้ำกัน ไม่คาดคิด ผิดรูปแบบ หรือไม่ตรงกัน
   ก่อนการ dispatch

การปฏิเสธจะตอบกลับด้วย HTTP `400` พร้อม JSON-RPC error code `-32020` ทั้งค่าใน body
และรูปแบบ header ที่เข้ารหัสแล้ว ต่างไม่ควรอยู่ใน audit record บันทึกเฉพาะ
ชื่อ recognized header และหมวดหมู่ของการปฏิเสธเท่านั้น

`code/main.py` จำลองขอบเขตนี้โดยตรง [Lesson 09](../../09-mcp-transports/)
ครอบคลุมลำดับการตรวจสอบ Streamable HTTP ที่กว้างกว่า รวมถึงความตรงกันของ method
และ protocol-version

## Pagination Cursor เป็นค่าทึบ (Pagination Cursors Are Opaque)

การดำเนินการ list ของ MCP ใช้ cursor pagination เซิร์ฟเวอร์เป็นผู้เลือกขนาดหน้าและรูปแบบ cursor ฝั่ง client มีการตัดสินใจเพียงข้อเดียว:

```python
if result.get("nextCursor") is None:
    break
cursor = result["nextCursor"]
```

อย่าเขียนแบบนี้:

```python
if not result.get("nextCursor"):
    break
```

empty string เป็น cursor ที่ถูกต้อง การเช็กค่า truthy จะหยุดเร็วเกินไป

client ต้องไม่ decode cursor ไม่เพิ่มค่าของมัน ไม่เทียบกับ cursor ก่อนหน้าเพื่อจัดลำดับ และไม่อนุมานหมายเลขหน้า เซิร์ฟเวอร์อาจ sign cursor ผูกกับ catalog version หรือ map ไปยัง state ส่วนตัวก็ได้ นั่นเป็นรายละเอียดการ implement ของเซิร์ฟเวอร์

เซิร์ฟเวอร์ตัวอย่างตั้งใจส่ง `""` กลับมาหลังหน้าแรก client ต้องส่งค่านั้นตรงทุกประการในคำขอที่สอง trace ของมันคือ:

```text
<first request with no cursor>
<second request with cursor "">
```

cursor ที่ไม่ถูกต้องจะให้ JSON-RPC invalid params รหัส `-32602`
## การ completion คือพื้นผิวของการอนุญาตสิทธิ์ (Completion Is an Authorization Surface)

`completion/complete` ให้คำแนะนำสำหรับ argument ของ prompt และ argument ของ resource template มีประโยชน์กับฟอร์มแบบ interactive แต่อาจเปิดเผยชื่อที่ method แบบ list ทั่วไปปกป้องไว้ได้

คำขอ completion ระบุ reference และ argument ที่กำลังถูก complete:

```json
{
  "method": "completion/complete",
  "params": {
    "ref": {
      "type": "ref/prompt",
      "name": "deployment_review"
    },
    "argument": {
      "name": "environment",
      "value": "st"
    }
  }
}
```

ผลลัพธ์จะคืนค่าไม่เกิน 100 ค่า และอาจรายงาน `total` พร้อม `hasMore`

ใช้ขอบเขตการอนุญาตสิทธิ์เดียวกับที่ prompt หรือ resource ที่ถูกอ้างถึงใช้ ตัวอย่างนี้ analyst จะได้รับ `development` และ `staging` มีเพียง operator เท่านั้นที่จะได้รับ `production`

การ completion ในระบบ production ยังต้องมี:

- การตรวจสอบ input;
- การกรองตาม caller;
- การ debounce คำขอในฝั่ง client;
- การ rate limit ในฝั่ง server;
- การจำกัดจำนวนผลลัพธ์;
- log ที่ไม่เปิดเผยค่าคำแนะนำที่อ่อนไหว

Completion คือการช่วยเหลือ ไม่ใช่ช่องทางข้ามการควบคุมการค้นพบ

## ข้อผิดพลาดสองชั้น (Two Error Layers)

แยก protocol error ออกจาก tool execution error

ใช้ JSON-RPC error เมื่อไม่สามารถส่ง MCP request ไปยังปลายทางได้อย่างถูกต้อง:

- ชื่อ tool ที่ไม่รู้จัก;
- รูปแบบ request ที่ผิด;
- ไม่มี metadata ของ request;
- cursor ที่ไม่ถูกต้อง

ใช้ผลลัพธ์ tool ที่สมบูรณ์พร้อม `isError: true` เมื่อการเรียกไปถึง tool แล้ว และ tool รายงานความล้มเหลวที่นำไปแก้ไขได้:

- แหล่งรายงานใช้งานไม่ได้;
- วันที่อยู่นอกช่วงที่รองรับ;
- กฎทางธุรกิจปฏิเสธการดำเนินการที่ร้องขอ

โมเดลมักแก้ไขข้อผิดพลาดจาก tool execution ได้ แต่ไม่สามารถแก้ server ที่ละเมิด output schema ของตัวเองได้

หาก tool ประกาศ output schema ให้จำลองความล้มเหลวที่นำไปแก้ไขได้ภายใน schema นั้น ความล้มเหลว `route_report` ในตัวอย่างจะคืน region ที่ร้องขอพร้อม `accepted: false` คู่กับข้อความ error ที่มนุษย์อ่านได้และ `isError: true`

## สร้างมันขึ้นมา (Build It)

`code/main.py` สร้างทั้งสองฝั่งของขอบเขตนี้ด้วย Python standard library

server เขียน:

- การตรวจสอบ MCP metadata ของแต่ละ request;
- `server/discover` ที่มี capability ของ tools และ completions;
- การ pagination `tools/list` ที่คาดการณ์ผลลัพธ์ได้;
- tool descriptor สี่ตัว รวมถึงตัวที่ต้องถูกปฏิเสธ;
- structured output แบบ array;
- content block ทุกประเภทที่มีในปัจจุบัน;
- ด่าน parity ของ Streamable HTTP ที่ decode parameter header ที่รู้จักและคืน HTTP `400` พร้อม JSON-RPC `-32020` เมื่อค่าไม่ตรงกัน;
- completion ที่ผ่านการอนุญาตสิทธิ์และถูก rate limit

client เขียน:

- การคัดกรอง descriptor;
- การตรวจสอบตำแหน่ง `x-mcp-header` ทั้ง tree และนโยบายของฟิลด์ที่อ่อนไหว;
- การเข้ารหัสค่าเป็น plain visible ASCII ตรงตัว หรือ base64 UTF-8;
- loop ของ opaque cursor ที่ไปต่อเมื่อพบสตริงว่าง;
- การตรวจสอบ argument และผลลัพธ์;
- การตรวจสอบ content block;
- event การ audit header ที่บันทึกชื่อแต่ไม่บันทึกค่า

descriptor ที่ไม่ปลอดภัยโดยตั้งใจนี้เป็นข้อมูลสำหรับการสอน มันพิสูจน์ว่า tool ที่ถูกปฏิเสธหนึ่งตัวไม่ได้ขัดขวาง tool ที่ถูกต้องตัวอื่นไม่ให้โหลด

## ใช้งานมัน (Use It)

จาก root ของ repository:

```bash
cd phases/13-tools-and-protocols/28-mcp-tool-contracts-and-content/code
python3 main.py
npx tsx main.ts
python3 -m unittest discover tests -v
```

demo จะแสดง tool ที่ผ่านการคัดกรอง descriptor ที่ถูกปฏิเสธ คำขอ pagination ทั้งสองครั้ง structured content แบบ array ประเภทของ content block ชื่อ header ที่ถูก mirror ว่าค่านั้นจำเป็นต้องเข้ารหัสหรือไม่ สถานะ parity ของ HTTP และค่า completion ที่ถูกกรองตาม caller

## แล็บแบบ interactive (Interactive Lab)

เปิด `code/main.py` แล้วหา `TOOLS`

1. เปลี่ยน `tag_catalog.outputSchema.type` จาก `array` เป็น `object`
2. รัน demo client ควรปฏิเสธ array ที่ถูกส่งคืน
3. คืนค่า schema เดิม
4. คง `nextCursor` ของหน้าแรกไว้เป็น `""` จากนั้นทำให้หน้าสุดท้ายคืน `nextCursor: None` แทนการละฟิลด์นั้น
5. รันเทสต์และเปรียบเทียบ cursor trace
6. เพิ่ม `x-mcp-header: "Authorization"` ให้กับ string property
7. ยืนยันว่าการคัดกรอง descriptor ปฏิเสธมันก่อนการเรียกใช้
8. ลองค่า `region` ที่มี Unicode, newline, ช่องว่างหัวท้าย และข้อความตรงตัว `=?base64?SGVsbG8=?=` decode header ที่ถูกส่งออกแต่ละตัวและพิสูจน์ว่าค่าต้นฉบับยังคงเดิมทุกประการ
9. ย้าย annotation ไปไว้ใต้ `oneOf`, `items` หรือ definition ของ `$ref` ยืนยันว่าแต่ละ descriptor ถูกปฏิเสธ แม้ demo จะไม่เคยใช้สาขานั้น
10. ลบ header ที่รู้จักออก หรือเปลี่ยนค่าที่ decode แล้ว ยืนยันว่าขอบเขต HTTP คืนสถานะ `400` และ JSON-RPC code `-32020`

ประเด็นไม่ได้อยู่ที่การท่องจำรูปแบบ JSON แต่อยู่ที่การดูว่าแต่ละด่านล้มเหลวที่ขอบเขตที่เป็นเจ้าของมัน

## แล็บแบบฝึกปฏิบัติ (Practice Lab)

ขยายแล็บ contract ด้วย tool `search_evidence`

ข้อกำหนด:

1. input schema ของมันรับ `query`, `limit` และฟิลด์ routing `region` ที่ปลอดภัย
2. output schema เป็น array ของ object ที่มี `uri`, `title` และ `score`
3. ผลลัพธ์มีข้อความ compatibility และ resource link ต่อหนึ่งรายการ
4. argument ต้องปฏิเสธ property ที่ไม่รู้จัก
5. `limit` ถูกจำกัดขอบเขตด้วยการตรวจสอบของแอปพลิเคชัน
6. caller ที่ไม่มีสิทธิ์เข้าถึง URI หนึ่ง จะไม่เห็น URI นั้นผ่าน completion หรือผลลัพธ์ของ tool เลย
7. เทสต์ต้องครอบคลุม score ที่ไม่ตรงตาม schema, annotation ของ header ที่ไม่ถูกต้อง และรายการสองหน้า
8. เทสต์ค่า header ต้องครอบคลุม visible ASCII, Unicode, control character, ช่องว่าง, ข้อความที่หน้าตาเหมือน sentinel และขอบเขตจำนวนเต็มที่ปลอดภัยของ JavaScript ทั้งสองด้าน
9. HTTP fixture ยอมรับชื่อ header ที่ไม่สนใจตัวพิมพ์เล็กใหญ่ แต่ปฏิเสธค่าที่รู้จักที่หายไปหรือไม่ตรงกัน ด้วยสถานะ `400` และ code `-32020`

## artifact ที่ส่งมอบ (Shipped Artifact)

`outputs/skill-mcp-contract-reviewer.md` คือ review skill แบบ flat ที่นำกลับมาใช้ใหม่ได้ ให้ป้อน tool descriptor, ตัวอย่างผลลัพธ์, พฤติกรรม pagination และนโยบาย completion มันจะคืนการตัดสินใจ admission, แผนการตรวจสอบผลลัพธ์, นโยบาย header และเทสต์ความล้มเหลวที่เป็นรูปธรรม

## ตรวจสอบมัน (Verify It)

บทเรียนนี้สมบูรณ์เมื่อข้อความเหล่านี้เป็นจริง:

- `tools/list` คืนลำดับเชิงตรรกะเดิมทุกครั้งที่เรียกซ้ำ
- client ส่ง request ที่สองเมื่อ `nextCursor` เป็น `""`
- descriptor ของ sensitive header ที่ไม่ปลอดภัยถูกตัดออก ขณะที่ tool อื่นยังใช้งานได้
- array ผ่าน array output schema ของมัน
- object ไม่ผ่าน array schema เดียวกันนั้น
- ผลลัพธ์ความผิดพลาดต้องไม่ละเว้นหรือฝ่าฝืน output schema ที่เผยแพร่
- content block ประเภท text, image, audio, resource link และ embedded resource ผ่านการตรวจสอบ
- event การ audit header มีชื่อและไม่มีค่า
- plain visible ASCII ยังคงเป็น plain; ค่าที่เป็น Unicode, control, มีช่องว่างเติม, ว่าง และหน้าตาเหมือน sentinel ผ่านการ round-trip ด้วยการเข้ารหัส base64 UTF-8 ที่ตรงตัว
- จำนวนเต็มที่ mirror ออกนอกช่วง safe integer ของ JavaScript ถูกปฏิเสธ
- annotation ใต้ `oneOf`, `items`, object ซ้อน, definition ของ `$ref` หรือ output schema ถูกปฏิเสธระหว่าง admission
- ชื่อ header ที่รู้จักและไม่สนใจตัวพิมพ์จะผ่านก็ต่อเมื่อค่าที่ decode แล้วตรงกับ body เท่านั้น ส่วนสำเนาที่หายไปหรือไม่ตรงกันจะให้ HTTP `400` และ JSON-RPC `-32020`
- completion ของ analyst ไม่เคยคืน `production`
- ความล้มเหลวของ tool ใช้ `isError: true`; การเรียก protocol ที่ผิดรูปแบบใช้ JSON-RPC `error`

## รูปแบบความล้มเหลวในระบบ production (Production Failure Modes)

| ความล้มเหลว | สิ่งที่ผู้เรียนเห็น | การตอบสนองที่ถูกต้อง |
|---------|-----------------------|------------------|
| client สมมติว่า output เป็น object | array ที่ถูกต้องล้มเหลวหรือถูกห่อโดยไม่ตั้งใจ | ตรวจสอบกับ schema ที่เผยแพร่ โดยไม่ใช้ type ที่รองรับเฉพาะ object |
| ถือว่า cursor ว่างเป็น false | หน้าสุดท้ายหายไป | ไปต่อทุกครั้งที่มี `nextCursor` และไม่เป็น null |
| ค่าที่อ่อนไหวถูก mirror | ความลับปรากฏใน proxy, WAF หรือ trace data | ปฏิเสธ descriptor และเก็บความลับไว้ในข้อมูล request ที่ได้รับการป้องกัน |
| Unicode ดิบหรือช่องว่างถูก mirror | gateway และ origin ไม่ตรงกัน หรือค่าถูก normalize | ใช้การเข้ารหัส sentinel แบบ base64 UTF-8 ที่ตรงตัว และเปรียบเทียบหลัง decode |
| annotation ซ่อนอยู่ใน schema branch | client พลาด routing metadata ระหว่าง admission | ไล่ทั้ง schema tree และอนุญาตเฉพาะ top-level property โดยตรง |
| จำนวนเต็มขนาดใหญ่ถูก mirror | ตัวกลางที่เป็น JavaScript ปัดค่า routing ให้คลาดเคลื่อน | ปฏิเสธค่าที่อยู่นอกช่วง safe integer ของ JavaScript |
| header และ body ไม่ตรงกัน | gateway route ไปเป้าหมายหนึ่ง แต่ origin ทำงานอีกเป้าหมายหนึ่ง | ปฏิเสธก่อน dispatch ด้วย HTTP `400` และ JSON-RPC `-32020` |
| ไม่สนใจ output schema | โค้ดปลายทางใช้โครงสร้างที่เสียหาย | ตรวจสอบก่อนนำไปใช้กับโมเดลหรือแอปพลิเคชัน |
| เชื่อ resource link โดยอัตโนมัติ | caller ตามไปยัง URI ที่ไม่ได้รับอนุญาต | อนุญาตสิทธิ์ใหม่ทุกครั้งที่อ่าน resource |
| completion ใช้คำแนะนำรวมร่วมกัน | ชื่อ tenant ที่ซ่อนอยู่รั่วไหล | กรองตาม caller, reference และการอนุญาตสิทธิ์ |
| ถือ tool annotation เป็นนโยบาย | การดำเนินการที่ทำลายข้อมูลข้ามการยืนยัน | บังคับใช้การอนุญาตสิทธิ์และการอนุมัติจากภายนอก annotation |
| tool ที่ผิดรูปแบบหนึ่งตัวทำให้การค้นพบพัง | server ทั้งตัวใช้งานไม่ได้ | ปฏิเสธ descriptor ที่ไม่ดี และ admit tool ที่ถูกต้องแยกกัน |

## การเชื่อมโยงกับ capstone (Capstone Connection)

capstone ของ Phase 13 ต้องการ gateway ที่รวม tool จากหลาย server ได้ บทเรียนนี้ให้แกนหลักของการ admission

ใช้ artifact เพื่อประเมินหลักฐานสี่ส่วนของ capstone:

- การค้นพบแบบแบ่งหน้าที่คาดการณ์ได้และครบถ้วน;
- การตรวจสอบ descriptor ก่อนที่โมเดลจะเห็น;
- structured output ที่ผ่านการตรวจสอบพร้อม content block ที่มีขอบเขต;
- metadata ของ completion และ routing ที่รักษาขอบเขตการอนุญาตสิทธิ์

อย่าอ้างความเข้ากันได้ของ gateway จากการผ่าน `tools/call` เพียงอย่างเดียว ให้บันทึก descriptor, page trace, ชุด tool ที่ admit แล้ว ชุด tool ที่ถูกปฏิเสธ และผลลัพธ์ที่ผ่านการตรวจสอบหนึ่งรายการ
## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | ความหมาย |
|------|---------|
| `inputSchema` | JSON Schema object ที่กำหนดอาร์กิวเมนต์ของ tool ที่ยอมรับ |
| `outputSchema` | JSON Schema แบบไม่บังคับ ที่กำหนด `structuredContent` |
| `structuredContent` | JSON value ใดก็ได้ที่สร้างจากผลลัพธ์ของ tool |
| Content block | บล็อกเนื้อหาที่มีชนิดกำกับ ได้แก่ ข้อความ, รูปภาพ, เสียง, resource link หรือ embedded resource |
| `x-mcp-header` | annotation ของ schema ที่ทำให้อาร์กิวเมนต์ primitive สะท้อนไปยัง metadata ของ Streamable HTTP |
| Opaque cursor | pagination token ที่เซิร์ฟเวอร์ออกให้ โดย client จะไม่แปลความหมายของค่านี้ |
| Completion reference | ชื่อ prompt หรือ URI/template ของ resource ที่กำลังถูกเติมค่าอาร์กิวเมนต์ |
| Admission | การตัดสินใจของ client ที่จะเปิดเผยหรือปฏิเสธ descriptor ที่ค้นพบ |

## อ่านเพิ่มเติม (Further Reading)

- [MCP Tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools)
- [MCP Completion](https://modelcontextprotocol.io/specification/2026-07-28/server/utilities/completion)
- [MCP Pagination](https://modelcontextprotocol.io/specification/2026-07-28/server/utilities/pagination)
- [MCP Streamable HTTP Parameter Headers](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http#custom-headers-from-tool-parameters)
