# การส่ง Input ของโมเดลใน MCP: การย้ายจาก Sampling และ MRTR แบบ Stateless (MCP Model Input: Sampling Migration and Stateless MRTR)

> MCP 2026-07-28 ประกาศยกเลิก (deprecate) Sampling สำหรับการออกแบบใหม่ และลบช่องทางที่ server ส่ง request กลับไปยัง client ออก หาก workflow เดิมยังต้องใช้โมเดลของ client server จะส่งผลลัพธ์ `input_required` กลับมา และ client จะ retry request เดิมพร้อม output ของโมเดล ลูปการให้เหตุผลจะกลายเป็นสิ่งที่ระบุชัดเจน มีขอบเขตจำกัด และเป็น stateless ที่ระดับ protocol

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 13 · 07 (MCP server), Phase 13 · 10 (resources and prompts)
**Time:** ~75 minutes

## เป้าหมายการเรียนรู้ (Learning Objectives)

- อธิบายว่าทำไม Sampling ถูก deprecate ใน MCP 2026-07-28 และเลือกการเชื่อมต่อโมเดลโดยตรงเป็นค่าเริ่มต้นสำหรับ server ใหม่
- เขียน workflow เพื่อความเข้ากันได้ที่ส่งต่อ `sampling/createMessage` ผ่าน Multi Round-Trip Requests (MRTR)
- ใส่ protocol revision และ client capabilities ไว้ในทุก `_meta` object ของ request
- ส่งคืน `resultType: "input_required"` และ retry method เดิมด้วย JSON-RPC id ใหม่
- ป้องกันความสมบูรณ์ (integrity) ของ `requestState` และผูกมันเข้ากับ principal, method, arguments และ expiry
- จำกัดลูปที่มีโมเดลช่วยด้วยการตรวจ capability, การอนุมัติ, การ validate response และ round limit

## การตัดสินใจก่อนถึงระดับ Protocol (The Decision Before the Protocol)

เครื่องมืออย่าง `summarize_repo` ต้องใช้งานสองประเภท:

1. งานแบบ deterministic: แสดงรายการไฟล์ อ่านไฟล์ที่อนุญาต validate path และประกอบเนื้อหา
2. งานที่ต้องใช้โมเดล: เลือกไฟล์ตัวแทนและสังเคราะห์สรุป

ตอนนี้คุณมีสถาปัตยกรรมที่ใช้ได้สองแบบ

### Server ใหม่: เชื่อมต่อกับ model provider โดยตรง

นี่คือค่าเริ่มต้นในปัจจุบัน server เป็นเจ้าของการเลือกโมเดล credentials งบประมาณ การ retry และ observability โดยส่งผลลัพธ์ `tools/call` ธรรมดาหนึ่งรายการกลับไปยัง MCP client

เลือกแบบนี้เมื่อ server เป็น hosted service อยู่แล้ว หรือเมื่อพฤติกรรมของโมเดลที่คาดเดาได้สำคัญกว่าการใช้โมเดลของ host

### Workflow Sampling เดิม: ย้ายไปใช้ MRTR

Sampling ยังคงใช้งานได้ในช่วงที่ประกาศ deprecate server ที่ตั้งเป้าไปที่ 2026-07-28 จะส่ง request `sampling/createMessage` แบบ live กลับไปยัง client ไม่ได้ แต่จะฝัง request นั้นไว้ใน `InputRequiredResult` แทน

เลือกเส้นทางความเข้ากันได้นี้เฉพาะเมื่อการใช้โมเดลและ credentials ของ client เป็นความต้องการจริงของผลิตภัณฑ์ ควรบันทึกแผนการลบออกไว้ด้วย เพราะการพัฒนาใหม่ไม่ควรนำ Sampling ที่ deprecate แล้วมาใช้

## สัญญาแบบ Stateless (The Stateless Contract)

protocol เวอร์ชันกรกฎาคม 2026 ไม่มีการแลกเปลี่ยน `initialize` ไม่มี `notifications/initialized` และไม่มี `Mcp-Session-Id` ทุก request จะพกข้อมูลที่เคยอยู่ใน handshake ไปด้วย:

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "summarize_repo",
    "arguments": {"audience": "developer"},
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientCapabilities": {"sampling": {}},
      "io.modelcontextprotocol/clientInfo": {
        "name": "lesson-client",
        "version": "1.0.0"
      }
    }
  }
}
```

server จะ validate revision ในทุก request version ที่ขาดหายหรือไม่ใช่ string คือ invalid params `-32602` string ที่ไม่รองรับจะส่งคืน `-32022` พร้อม data ที่ตรงทุกตัวอักษร `{"supported":["2026-07-28"],"requested":"<client version>"}` หากไม่มี Sampling capability จะส่งคืน `-32021` โดยกำหนด `data.requiredCapabilities` เป็น `{"sampling":{}}`

envelope ที่ไม่มี `id` ของ JSON-RPC ถือเป็น notification ฝั่งผู้รับอาจประมวลผลได้ แต่จะไม่ส่ง response แบบสำเร็จหรือ error ออกมา adapter ของ Streamable HTTP จะส่งคืน `202 Accepted` โดยไม่มี body สำหรับ notification ที่รับแล้ว

server ยังต้อง implement `server/discover` ที่มี key `supportedVersions` ตรงตามที่กำหนด capabilities `ttlMs` และ `cacheScope` เพื่อให้ client เรียนรู้และ cache สัญญาของ server ได้ก่อนเรียก tool เนื่องจาก discovery ประกาศ `tools` server จึงต้อง implement `tools/list` ด้วย descriptor `summarize_repo` ที่เป็น deterministic ประกอบด้วย object `inputSchema` ที่ถูกต้อง `resultType: "complete"` metadata ระบุตัวตนของ server และ public cache hints

ผลลัพธ์ที่สำเร็จแบบใหม่ทุกรายการจะมี discriminator:

- `resultType: "complete"` หมายความว่าการดำเนินการเสร็จสิ้นแล้ว
- `resultType: "input_required"` หมายความว่า client ต้องตอบ request ที่ฝังไว้และ retry
- extension อาจกำหนดชนิดผลลัพธ์เพิ่มเติมได้ extension Tasks เพิ่ม `"task"` ในบทที่ 13

## MRTR หนึ่งรอบ (One MRTR Round)

ขณะจัดการ request server ไม่สามารถเรียก client ได้ จึงส่งผลลัพธ์นี้กลับมาแทน:

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "result": {
    "resultType": "input_required",
    "inputRequests": {
      "pick_files": {
        "method": "sampling/createMessage",
        "params": {
          "messages": [
            {
              "role": "user",
              "content": {
                "type": "text",
                "text": "Choose three representative files and return a JSON array."
              }
            }
          ],
          "systemPrompt": "Return only the requested value.",
          "modelPreferences": {
            "costPriority": 0.8,
            "intelligencePriority": 0.2
          },
          "maxTokens": 400
        }
      }
    },
    "requestState": "opaque-integrity-protected-value"
  }
}
```

client ตรวจสอบว่ารองรับ Sampling ใช้นโยบายการอนุมัติและนโยบายโมเดลของตัวเอง แล้วได้ response จากโมเดล จากนั้นส่ง request ใหม่ที่มี JSON-RPC id ต่างออกไป:

```json
{
  "jsonrpc": "2.0",
  "id": 2,
  "method": "tools/call",
  "params": {
    "name": "summarize_repo",
    "arguments": {"audience": "developer"},
    "inputResponses": {
      "pick_files": {
        "role": "assistant",
        "content": {
          "type": "text",
          "text": "[\"README.md\", \"server.py\", \"docs/intro.md\"]"
        },
        "model": "host-model",
        "stopReason": "endTurn"
      }
    },
    "requestState": "opaque-integrity-protected-value",
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientCapabilities": {"sampling": {}}
    }
  }
}
```

การ retry ไม่ใช่การต่อจาก protocol session มันคือ request ใหม่ที่ทำซ้ำ method และ arguments เดิม เพิ่มเฉพาะ `inputResponses` ของรอบปัจจุบัน และส่ง `requestState` กลับมาแบบตรงทุก byte

MRTR ใช้ได้เฉพาะกับ `tools/call` `prompts/get` และ `resources/read` เท่านั้น server ต้องไม่ส่ง `input_required` จาก method ที่ไม่เกี่ยวข้อง

## State แบบหลายรอบ (Multi-Round State)

บทเรียนนี้ต้องใช้การเรียกโมเดลสองครั้ง:

1. `pick_files` ส่งคืน JSON array
2. `summary` ส่งคืนข้อความสรุปสุดท้าย

แต่ละ retry จะพกเฉพาะ response ของรอบนั้น ดังนั้น server จึงใส่ phase และข้อมูลระดับกลางที่ผ่านการ validate แล้วลงใน `requestState` ของรอบถัดไป

ให้ถือว่าค่านี้ผู้โจมตีควบคุมได้ การเซ็นชื่อ phase แบบดิบไม่เพียงพอ ให้ผูก state เข้ากับ:

- principal ที่ยืนยันตัวตนแล้ว ไม่ใช่ `clientInfo` ที่ระบุเอง;
- method ต้นทาง;
- digest ของ arguments เดิม;
- expiry ที่สั้น;
- phase ปัจจุบันและค่ากลางที่ผ่านการ validate แล้ว.

ใช้ HMAC เมื่อไม่ต้องการความลับ ใช้ authenticated encryption เมื่อ client ต้องไม่อ่าน state ได้ ปฏิเสธลายเซ็นที่ไม่ถูกต้อง ค่าที่หมดอายุ principal ที่เปลี่ยน หรือ arguments ที่เปลี่ยน ด้วย `-32602`

client ต้องไม่ parse หรือแก้ไข `requestState` หน้าที่เดียวของมันคือส่ง string เดิมกลับมาตอนทำ retry

## Model Preferences คือคำแนะนำ (Model Preferences Are Hints)

`costPriority` `speedPriority` และ `intelligencePriority` เป็นค่าความต้องการที่เป็นอิสระต่อกัน ไม่ใช่การกระจายความน่าจะเป็น และไม่จำเป็นต้องรวมกันได้หนึ่ง client อาจไม่สนใจค่าเหล่านี้ก็ได้ เพราะ client เป็นเจ้าของนโยบายโมเดล

หากคุณยังดูแล flow Sampling แบบเดิมอยู่ ให้ตั้ง `includeContext` เป็น `"none"` โหมด context อื่นจะเพิ่มความเสี่ยงการรั่วไหล และตัวมันเองก็ถูก deprecate แล้ว ส่ง context แบบชัดเจนขั้นต่ำที่จำเป็นไปใน request

## ข้อกำหนดด้านความปลอดภัย (Safety Invariants)

สำหรับ request Sampling ที่ฝังไว้ client คือขอบเขตความเชื่อถือ

- แสดงให้ผู้ใช้เห็นว่า server ขอให้โมเดลทำอะไรเมื่อนโยบายกำหนดให้ต้องอนุมัติ
- จำกัดจำนวนรอบ MRTR ไม่เช่นนั้น server ที่เป็นอันตรายอาจสร้างลูปที่ใช้งบโมเดลไม่หยุด
- validate response ของ sampling ทุกรายการก่อนนำไปใช้เป็นชื่อไฟล์ URL หรือ input ของ tool
- จำกัดจำนวน byte และ token ต่อรอบ
- ปฏิเสธ input request ที่ไม่ได้ประกาศไว้ใน client capabilities ปัจจุบัน
- ห้ามใช้ผลลัพธ์จากโมเดลในการตัดสินใจเรื่องการอนุญาต (authorization)
- บันทึก method ต้นทางและ key ของ input request โดยไม่บันทึกเนื้อหา prompt ที่ละเอียดอ่อน

`clientInfo` และ `serverInfo` เป็น metadata สำหรับการแสดงผลและการวินิจฉัยเท่านั้น ห้ามใช้ค่าใดค่าหนึ่งเป็นตัวตนที่ยืนยันแล้วเด็ดขาด

```figure
t3-sampling-flip
```

## ลงมือสร้าง (Build It)

`code/main.py` เขียน flow สองรอบแบบเต็มโดยไม่ใช้ third-party package:

- `server/discover` ส่งคืน `supportedVersions` ประกาศการรองรับ tool และส่งคืน cache hints
- `tools/list` ส่งคืน descriptor `summarize_repo` แบบ deterministic และ cache ได้ พร้อม input schema เป็น object
- `tools/call` validate metadata ของแต่ละ request
- ผลลัพธ์แรกฝัง `sampling/createMessage` สำหรับการเลือกไฟล์
- retry แรกจะ validate ผลลัพธ์จากโมเดลและฝัง request ที่สองไว้
- `requestState` ที่ป้องกันด้วย HMAC จะพา phase ไประหว่าง request ที่เป็นอิสระต่อกัน
- ผลลัพธ์สุดท้ายใช้ `resultType: "complete"`

host model ปลอมทำให้ตัวอย่างเป็น deterministic เปลี่ยนเฉพาะ `fake_host_model` เมื่อต่อกับ host จริง state machine ฝั่ง server ควรคงความเป็น deterministic และทดสอบได้

## ลองใช้งาน (Use It)

จาก root ของ repository:

```bash
cd phases/13-tools-and-protocols/11-mcp-sampling/code
python3 main.py
npx tsx main.ts
python3 -m unittest discover tests -v
```

จุดตรวจที่คาดหวัง:

- discovery ส่งคืนผลลัพธ์ที่สมบูรณ์พร้อม `ttlMs` และ `cacheScope`
- tool discovery ส่งคืน descriptor ที่เรียงลำดับแบบเดียวกันพร้อม `resultType` ข้อมูลระบุตัวตนของ server และ cache hints
- capabilities ที่หายไปและ version ที่ไม่รองรับ ใช้ error data `-32021` และ `-32022` ที่ตรงทุกตัวอักษร
- notification ที่ไม่มี id จะไม่สร้าง JSON-RPC response
- request id คือ `[1, 2, 3]` ซึ่งแสดงว่าแต่ละรอบ MRTR เป็นอิสระต่อกัน
- ผลลัพธ์สองรายการแรกคือ `input_required`
- ผลลัพธ์สุดท้ายคือ `complete` และมีไฟล์ที่เลือกพร้อมสรุป
- หากเปลี่ยน arguments เดิมตอน retry การตรวจ request-state จะไม่ผ่าน

## นำขึ้นใช้งานจริง (Ship It)

`outputs/skill-sampling-loop-designer.md` ตอนนี้เป็นตัววางแผนการย้ายระบบ ก่อนอื่นมันตัดสินว่าควรลบ Sampling แล้วหันไปใช้การเชื่อมต่อโมเดลโดยตรงหรือไม่ หากต้องรองรับความเข้ากันได้ มันจะสร้างรอบ MRTR การผูก state ด่าน capability งบประมาณ การ validate และแผนการลบออก

## แบบฝึกหัด (Exercises)

1. เปลี่ยน response การเลือกไฟล์ให้เป็น JSON ที่ไม่ถูกต้อง ยืนยันว่า server ส่งคืน `-32602` แทนที่จะเชื่อ output ของโมเดล
2. เปลี่ยน `audience` ระหว่างการเรียกครั้งแรกกับการ retry อธิบายว่าทำไม state ที่ถูกปิดผนึกจึงป้องกันการนำไปใช้ข้าม request ได้
3. เพิ่มรอบที่สามที่ให้ host วิจารณ์สรุป นำสรุปก่อนหน้าไว้ใน state ที่เซ็นแล้ว และจำกัด flow ทั้งหมดไว้ที่สามรอบ
4. ลบ Sampling โดยแทนที่ callback ของ host ปลอมด้วย model adapter ที่ server เป็นเจ้าของ ระบุว่าความรับผิดชอบด้านการอนุมัติ การเรียกเก็บเงิน และ observability ใดบ้างที่ย้ายไปอยู่ฝั่ง server
5. เพิ่มการทดสอบ expiry โดยใช้ค่า state ที่เลยกำหนดไปหนึ่งวินาที

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | ความหมายใน 2026-07-28 |
|------|------------------------|
| Sampling | ฟีเจอร์ที่ถูก deprecate แล้ว ซึ่งขอให้โมเดลของ client สร้างการเติมข้อความ (completion) |
| MRTR | รูปแบบการ retry แบบ stateless สำหรับกรณีที่ต้องใช้ input จาก client ระหว่างการทำ request |
| `InputRequiredResult` | ผลลัพธ์ที่มี `resultType: "input_required"` |
| `inputRequests` | map ที่ server กำหนดให้ สำหรับ request ของ elicitation, sampling หรือ roots ที่ฝังไว้ |
| `inputResponses` | ผลลัพธ์จาก client ของรอบปัจจุบัน โดยมี key ในรูปแบบเดียวกับ `inputRequests` |
| `requestState` | state ของ server ที่ไม่โปร่งใส client ส่งกลับมาตรงทุกตัวอักษร และ server เป็นผู้ตรวจสอบ |
| `resultType` | discriminator ที่จำเป็นสำหรับผลลัพธ์ MCP รูปแบบใหม่ |
| การเชื่อมต่อโมเดลโดยตรง | ทางเลือกที่แนะนำสำหรับ server ใหม่ที่ต้องใช้การ inference ของโมเดล |
| ด่าน capability | กฎที่ป้องกันการส่ง request ที่ฝังไว้ซึ่ง client ไม่ได้ประกาศ capability |
| งบประมาณของลูป | ขีดจำกัดสูงสุดของรอบ token byte เวลา และค่าใช้จ่ายที่อนุญาตให้ใช้กับการดำเนินการ |
## ความเข้ากันได้กับเวอร์ชันเดิม (Legacy Compatibility)

ไคลเอนต์ที่ผูกกับเวอร์ชัน 2025-11-25 ยังอาจใช้โฟลว์ `sampling/createMessage` แบบเดิมที่เซิร์ฟเวอร์เป็นฝ่ายเริ่มต้นบนการเชื่อมต่อที่เปิดอยู่ได้ ให้เก็บพฤติกรรมนั้นไว้ใน adapter ที่เฉพาะเจาะจงกับเวอร์ชันเท่านั้น อย่าทำให้เส้นทางที่ต้องพึ่งเซสชันกลายเป็นสถาปัตยกรรมของเซิร์ฟเวอร์ 2026-07-28

SDK อย่างเป็นทางการสามารถแปลง `input_required` handler รุ่นใหม่ให้ peer รุ่นเก่าใช้งานได้ shim นั้นคือขอบเขตของความเข้ากันได้ ไม่ใช่ใบอนุญาตให้เพิ่มลอจิกใหม่ที่ขึ้นกับเซสชัน

## อ่านเพิ่มเติม (Further Reading)

- [MCP 2026-07-28 Multi Round-Trip Requests](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr)
- [MCP 2026-07-28 changelog](https://modelcontextprotocol.io/specification/2026-07-28/changelog)
- [MCP Sampling deprecation](https://modelcontextprotocol.io/seps/2577-deprecate-roots-sampling-and-logging)
- [MCP 2026-07-28 server discovery](https://modelcontextprotocol.io/specification/2026-07-28/server/discover)
