# การทดสอบความสอดคล้อง MCP: การกำหนดเวอร์ชัน หลักฐาน และการปฏิบัติการ (MCP Conformance Engineering: Versioning, Evidence, and Operations)

> เซิร์ฟเวอร์จะไม่ถือว่าสอดคล้องตามมาตรฐานเพียงเพราะเส้นทางปกติ (happy path) ทำงานผ่าน SDK ตัวเดียว ความสอดคล้องอยู่ที่ระดับ wire ณ ขอบเขตของแต่ละเวอร์ชัน ผ่านตัวกลาง และระหว่างการ rollback

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 13 · 09 (transports), Phase 13 · 17 (gateways), Phase 13 · 30 (registry admission)
**Time:** ~100 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- แปลงกฎ normative ของ MCP ให้เป็น golden และ negative wire transcript
- แยกพฤติกรรม `2026-07-28` แบบเข้มงวดออกจาก legacy fallback ที่มีขอบเขตจำกัด
- แยกฟิลด์ที่ไม่รู้จักแบบเพิ่มเติมออกจาก `resultType` ที่ไม่รู้จักและไม่ถูกต้อง
- เปรียบเทียบหลักฐาน JSON-RPC ดิบกับมุมมองที่ SDK ทำ normalize แล้ว
- พิสูจน์ความสมบูรณ์ของ header และ body ผ่านขอบเขตของ proxy จริง
- ควบคุมการปล่อยเวอร์ชันด้วยหลักฐานจาก transcript ที่ปิดข้อมูลลับแล้ว, health และ rollback

## ปัญหา (The Problem)

ไคลเอนต์ของคุณเรียก `tools/list` ผ่าน SDK แล้วได้ tools กลับมา การทดสอบ integration ผ่าน

ผลลัพธ์นี้ยังไม่ตอบคำถามสำคัญหลายข้อ:

- คำขอนั้นมี protocol metadata แบบ per-request รุ่นใหม่มาด้วยหรือไม่?
- `MCP-Protocol-Version`, `Mcp-Method` และ `Mcp-Name` ตรงกับ body ของ JSON-RPC หรือไม่?
- response มี `resultType` ที่ถูกต้องอยู่บน wire จริงหรือไม่ หรือ SDK สร้างขึ้นมาเอง?
- ไคลเอนต์จะคงฟิลด์แบบเพิ่มเติมในอนาคตไว้หรือไม่?
- error รุ่นใหม่ที่รู้จักจะไปกระตุ้น legacy handshake โดยไม่ตั้งใจหรือไม่?
- proxy คง status ของ origin และ JSON-RPC error ไว้หรือไม่?
- ตัว serialize ของ notification ส่ง response ที่ไม่อนุญาตออกไปหรือไม่?
- ทีมปฏิบัติการสามารถพิสูจน์ได้หรือไม่ว่าทำไมการปล่อยเวอร์ชันจึงถูกเลื่อนขั้นหรือ rollback โดยไม่ต้องเก็บความลับไว้?

ความสอดคล้องคือชุดของ invariant ที่สังเกตได้ ให้สร้าง harness ที่จับ invariant เหล่านั้นไว้ก่อนที่ traffic จริงจะต้องมาค้นพบเอง

```figure
mcp-conformance-operations
```

## เริ่มจากยุคของเวอร์ชัน (Start With Version Eras)

MCP `2026-07-28` ใช้ metadata แบบ per-request ที่ครบในตัวเอง คำขอรุ่นใหม่จะมี `params._meta.io.modelcontextprotocol/protocolVersion` และ `params._meta.io.modelcontextprotocol/clientCapabilities` มาด้วย คีย์ที่มี namespace ต้องตรงตามที่กำหนดเท่านั้น ถ้าใช้ `protocolVersion` หรือ `clientCapabilities` แบบไม่มี prefix เป็น alias จะถือว่าไม่ถูกต้อง เมื่อมี routing header ที่สะท้อนค่ามาที่ขอบเขต HTTP ค่าของมันต้องตรงกับ JSON-RPC body ผลลัพธ์รุ่นใหม่ที่สำเร็จจะมี `resultType` มาด้วย

เวอร์ชันจนถึง `2025-11-25` ใช้ยุค initialization รุ่นก่อนหน้า ผลลัพธ์แบบ legacy ที่ไม่มี `resultType` จะถูกตีความว่าครบถ้วนก็ต่อเมื่อไคลเอนต์เลือกยุคก่อนหน้านั้นแล้วเท่านั้น

อย่าสร้าง validator ตัวเดียวที่ผ่อนปรนจนรับทั้งสองรูปแบบพร้อมกัน ให้ใช้สองสาขาแทน:

| สาขา | หลักฐานตอนเข้า | กรณี `resultType` หายไป | Initialization |
|---|---|---|---|
| Modern | `server/discover` ที่สำเร็จ หรือ response รุ่นใหม่ที่รู้จัก | ไม่ถูกต้อง | ไม่ใช่เส้นทางค่าเริ่มต้น |
| Legacy | allowlist ที่ตั้งค่าไว้ บวกกับผลลัพธ์ `initialize` แบบ legacy ที่ถูกต้อง หลังจาก modern probe ที่ผลยังไม่สรุป | ตีความว่าครบถ้วน | ยุคนั้นต้องใช้ |

การแยกสาขาแบบนี้ป้องกันไม่ให้ peer รุ่นใหม่ที่ผิดรูปแบบได้รับการตรวจสอบที่หย่อนลงเป็นรางวัล

### โหมดเข้มงวด

โหมดเข้มงวดต้องการหลักฐานว่าพฤติกรรมเป็นแบบรุ่นใหม่ `server/discover` ที่สำเร็จพิสูจน์สาขารุ่นใหม่ได้ JSON-RPC error รุ่นใหม่ที่รู้จักก็พิสูจน์ได้เช่นกัน ให้แก้ไขคำขอหรือหยุดทำงาน ห้าม downgrade เด็ดขาด เพียงเพราะเซิร์ฟเวอร์ส่ง `-32020`, `-32021` หรือ `-32022` กลับมา

### โหมด fallback

โหมด fallback จะทำ modern probe ที่มีขอบเขตจำกัดหนึ่งครั้ง timeout, การตอบกลับว่าง, การปิดการเชื่อมต่อ หรือ response ที่ไม่รู้จัก ถือว่าผลยังไม่สรุป ซึ่งไม่ได้พิสูจน์ว่า peer เป็น legacy endpoint ที่ถูกตั้งค่าหรืออยู่ใน allowlist เพื่อความเข้ากันได้อย่างชัดเจนเท่านั้นที่จะได้รับ legacy probe ที่มีขอบเขตจำกัด และไคลเอนต์จะเลือกสาขา legacy ก็ต่อเมื่อได้ตรวจสอบผลลัพธ์ `initialize` ของ probe นั้น และ legacy revision ที่ต่อรองกันได้แล้วเท่านั้น

fallback ไม่ได้หมายถึง “ลองใช้ legacy หลังเจอ error ใดก็ตาม” error รุ่นใหม่ที่รู้จักมีข้อมูลสำหรับแก้ไขที่มีประโยชน์ การ downgrade หลังจากนั้นอาจซ่อน header ที่ไม่ตรงกัน การประกาศ capability ที่หายไป หรือเวอร์ชันที่ไม่รองรับได้

วิธีนี้ป้องกันไม่ให้ผู้โจมตี เหตุขัดข้อง หรือ proxy ที่กรองข้อมูล บังคับให้เกิด downgrade ด้วยการทิ้ง response รุ่นใหม่ ให้บันทึกนโยบายของ endpoint, ผลการสังเกต modern ที่ยังไม่สรุป, หลักฐาน legacy เชิงบวกที่ตรงตามจริง และยุคที่เลือกไว้ด้วยกัน

ให้บันทึกยุคที่เลือกไว้คู่กับ transcript ทุกรายการ หากไม่มีข้อมูลนี้ ฟิลด์ที่หายไปอาจดูยอมรับได้ในการรันทดสอบรอบหนึ่ง แต่กลับไม่ถูกต้องในอีกรอบ

## สร้างคลัง Transcript (Build a Transcript Corpus)

fixture ของ transcript บันทึกสิ่งที่ผ่านขอบเขตออกมา ไม่ใช่แค่การเรียก SDK เท่านั้น:

```json
{
  "name": "golden-modern-list",
  "era": "modern",
  "headers": {
    "MCP-Protocol-Version": "2026-07-28",
    "Mcp-Method": "tools/list"
  },
  "request": {
    "jsonrpc": "2.0",
    "id": 1,
    "method": "tools/list",
    "params": {
      "_meta": {
        "io.modelcontextprotocol/protocolVersion": "2026-07-28",
        "io.modelcontextprotocol/clientCapabilities": {}
      }
    }
  },
  "responseStatus": 200,
  "responseBody": {
    "jsonrpc": "2.0",
    "id": 1,
    "result": {
      "resultType": "complete",
      "tools": []
    }
  }
}
```

ให้เก็บ fixture แยกเป็นสองประเภท

### Transcript แบบ Golden

golden transcript ใช้พิสูจน์พฤติกรรมที่ยอมรับได้:

- คำขอ discovery หรือ method แบบรุ่นใหม่ที่มี metadata และ header ตรงกัน
- ผลลัพธ์ที่ครบถ้วนพร้อมฟิลด์ที่จำเป็น
- ผลลัพธ์ `input_required` เมื่อ method สามารถขอ input เพิ่มเติมได้
- ผลลัพธ์ของ extension ก็ต่อเมื่อมีการประกาศ capability ที่สอดคล้องกันแล้วเท่านั้น
- ผลลัพธ์ legacy ที่ไม่มี `resultType` แต่ใช้ได้เฉพาะในยุค legacy ที่เลือกไว้เท่านั้น
- การประมวลผล notification ที่ไม่มี JSON-RPC response

golden transcript ต้องแม่นยำ ไม่ใช่ขนาดใหญ่ ให้ทำให้ ID และ timestamp ที่เปลี่ยนแปลงง่ายมีผลลัพธ์คงที่ หรือ normalize ก่อนนำไปเปรียบเทียบ

### Transcript แบบ Negative

negative transcript ใช้พิสูจน์พฤติกรรมการปฏิเสธ:

- header กับ body ไม่ตรงกัน
- ขาด capability แบบ per-request
- เวอร์ชันโปรโตคอลที่จับคู่ได้แต่ไม่รองรับ
- `resultType` รุ่นใหม่ที่หายไป
- `resultType` ที่ไม่รู้จักหรือไม่ได้ประกาศไว้
- `jsonrpc` ของ response ที่ไม่ใช่ `2.0` หรือ ID ที่ต่างกันในค่าหรือชนิด JSON
- response ที่มีทั้ง `result` และ `error` หรือไม่มีทั้งสองอย่าง
- error ที่ไม่มี `code` เป็นจำนวนเต็มและ `message` เป็นสตริง
- protocol error ที่รู้จักถูกแมปกับ HTTP status ที่ผิด
- มี response ถูกส่งออกสำหรับ notification
- JSON-RPC envelope ที่ผิดรูปแบบ
- proxy ยุบ protocol error ให้เหลือเพียงรูปแบบเดียว

สำหรับ negative case แต่ละกรณี ให้ยืนยันขอบเขตการปฏิเสธและ error code ที่คงที่ “การเรียกล้มเหลว” ไม่เพียงพอ 500 ที่ proxy สร้างขึ้นและ `-32020` จาก origin อาจดูเหมือนความล้มเหลวเหมือนกัน แต่บอกเล่าเรื่องราวที่แตกต่างกันโดยสิ้นเชิงให้ทีมปฏิบัติการ

fixture ของกรณี header ไม่ตรงกันต้องมี HTTP 400 JSON-RPC response จริงจากเซิร์ฟเวอร์ที่มี request ID และ error code `-32020` ที่ตรงกัน ให้บังคับใช้การตรวจสอบนี้โดยอัตโนมัติทุกครั้งที่ local validator พบ `HeaderMismatch` อย่าทำให้การตรวจสอบ response เป็น flag ของ fixture ที่เลือกเปิดได้ กรณีที่ได้ HTTP 500 และไม่มี body จะล้มเหลวแม้ local rejection code จะถูกต้องก็ตาม harness ที่หยุดหลังจาก request validator ของตัวเองโยน error ได้ทดสอบแค่ตัวเอง ไม่ได้ทดสอบพฤติกรรม wire ของเซิร์ฟเวอร์

โปรเจกต์ MCP conformance อย่างเป็นทางการเป็นประโยชน์ในฐานะชุดทดสอบภายนอกและเอกสารอ้างอิงที่มีเวอร์ชัน แต่ก็ควรเก็บ transcript ภายในของคุณไว้ด้วย เพราะมันบันทึก proxy, SDK, การยืนยันตัวตน, extension และเส้นทางการปล่อยเวอร์ชันของคุณ ซึ่งชุดทดสอบทั่วไปไม่สามารถรู้ได้

## ค่าของ Header ต้องตรงกับ RPC Body (Header Values Must Match the RPC Body)

ใน Streamable HTTP รุ่นใหม่ ตัวกลางสามารถ route หรือบังคับใช้นโยบายโดยใช้ header ที่สะท้อนค่ามาได้ JSON-RPC body ยังคงเป็นแหล่งความจริงของโปรโตคอล การไม่ตรงกันคือความล้มเหลวด้านความสมบูรณ์ ไม่ใช่คำใบ้ให้เลือกค่าใดค่าหนึ่ง

ให้ตรวจสอบตามลำดับนี้:

1. แยกวิเคราะห์และตรวจสอบ JSON-RPC envelope และชนิดของ metadata
2. เปรียบเทียบ `MCP-Protocol-Version` กับ `params._meta.io.modelcontextprotocol/protocolVersion`
3. เปรียบเทียบ `Mcp-Method` กับ `method`
4. เมื่อ method มีชื่อสำหรับ routing ให้เปรียบเทียบ `Mcp-Name` กับค่า body ที่สอดคล้องกัน
5. หลังจากยืนยันว่าค่าตรงกันแล้ว จึงตัดสินว่าเวอร์ชันและชุด capability ที่จับคู่ได้นั้นรองรับหรือไม่

ลำดับนี้แยกความไม่ตรงกัน `-32020` ออกจาก เวอร์ชันที่ไม่รองรับ `-32022` และยังป้องกันไม่ให้ gateway อนุมัติชื่อใน header ขณะที่ origin ทำงานกับชื่อใน body ที่ต่างออกไป

ชื่อฟิลด์ของ HTTP ไม่คำนึงถึงตัวพิมพ์ใหญ่-เล็ก แต่ค่าของมันยังคงคำนึงถึงตัวพิมพ์ใหญ่-เล็ก ให้ normalize ชื่อ header ก่อนค้นหา และปฏิเสธ header ที่ซ้ำกันแต่ค่าขัดแย้งกัน สำหรับ `Mcp-Name` ที่ไม่ปลอดภัย ไม่ใช่ ASCII หรือมีช่องว่างนำหน้าหรือต่อท้าย ให้ถอดรหัส sentinel UTF-8 `=?base64?{Base64EncodedValue}?=` ที่ตรงตามที่กำหนดก่อนนำไปเปรียบเทียบกับ body ปฏิเสธ sentinel ที่ไม่สมบูรณ์, Base64 ที่ไม่ถูกต้อง, UTF-8 ที่ไม่ถูกต้อง หรือค่าดิบที่ไม่ปลอดภัยด้วย `-32020` ช่องว่างดิบรอบค่าถือว่าไม่ถูกต้อง แม้ body จะมีตัวอักษรเดียวกัน เพราะค่านั้นต้องถูกเข้ารหัสด้วย sentinel ก่อนส่งผ่าน transport

ตัวกลางสามารถปฏิเสธ HTTP ที่ผิดรูปแบบก่อนที่คำขอจะถึงเซิร์ฟเวอร์ MCP ความล้มเหลวของมันจึงอาจเป็น HTTP error โดยไม่มี JSON-RPC ให้บันทึกไว้ว่าการปฏิเสธมาจากตัวกลางหรือจาก origin เซิร์ฟเวอร์ MCP ของ origin ควรใช้สัญญา protocol error เมื่อมันจัดการคำขอ JSON-RPC ที่ถูกต้องแล้ว
## ฟิลด์ที่ไม่รู้จักไม่ได้หมายถึงผลลัพธ์ที่ไม่รู้จัก (Unknown Fields Are Not Unknown Results)

Forward compatibility ต้องใช้กฎสองข้อที่แตกต่างกัน

### ฟิลด์ที่ไม่รู้จักแบบเพิ่มเติม

อ็อบเจกต์ของผลลัพธ์และ `_meta` map สามารถมีฟิลด์เพิ่มขึ้นได้ validator ควรเก็บไว้หรือเพิกเฉยต่อฟิลด์แบบเพิ่มเติมตามบทบาทของมัน เว้นแต่ฟิลด์นั้นจะละเมิด reserved contract ตัวอย่างนี้เก็บผลลัพธ์ดิบทั้งหมดไว้เป็นหลักฐาน และยอมรับ `futureHint` ควบคู่ไปกับผลลัพธ์ที่รู้จัก

หากคุณเป็น transparent proxy การเก็บฟิลด์ที่ไม่รู้จักไว้มักปลอดภัยกว่าการตัดทิ้ง หากคุณเป็น application client การเพิกเฉยต่อฟิลด์นั้นก็อาจถูกต้อง แต่ differential test ของคุณยังควรแสดงให้เห็นว่า SDK ละฟิลด์นั้นไป เพื่อให้พฤติกรรมนี้เป็นไปโดยตั้งใจ

### `resultType` ที่ไม่รู้จัก

`resultType` เป็น discriminator ผลลัพธ์แบบ core สมัยใหม่ใช้ `complete` หรือ `input_required` extension จะเพิ่มค่าอื่นได้ก็ต่อเมื่อ capability นั้นถูกประกาศไว้ ตัวอย่างเช่น Tasks extension สามารถเพิ่ม `task` ได้ในบริบท capability ที่ตกลงกันไว้นั้น

discriminator ที่ไม่รู้จักหรือไม่ได้ถูกประกาศไว้ไม่สามารถถือว่าสมบูรณ์ได้อย่างปลอดภัย client ไม่รู้ว่า lifecycle ที่กำลังจะทิ้งไปนั้นคืออะไร ให้ปฏิเสธมัน

ดังนั้น raw response เดียวกันอาจมีทั้งฟิลด์ที่ไม่รู้จักซึ่งยอมรับได้ และ result type ที่ไม่รู้จักซึ่งยอมรับไม่ได้ ให้ทดสอบทั้งสองกรณี

discriminator เป็นเพียงชั้นแรกเท่านั้น ให้ตรวจสอบ payload ที่เฉพาะเจาะจงกับ method หลังจากนั้น ผลลัพธ์ `tools/list` ที่สมบูรณ์ต้องมี array `tools` ที่ descriptor แต่ละตัวมีชื่อที่ไม่ซ้ำและไม่ว่าง มีคำอธิบายที่มีประโยชน์ และมีค่า `inputSchema` ที่ root เป็น object ผลลัพธ์ `task` จะถูกต้องก็ต่อเมื่อเป็นสำหรับ `tools/call` ที่มีสิทธิ์ โดยมี Tasks capability และต้องมี `taskId` สถานะที่รู้จัก timestamp ของการสร้างและการอัปเดต และ `ttlMs` รวมถึง polling interval แบบ optional ที่ถูกต้อง ผลลัพธ์ `completion/complete` ที่สมบูรณ์ต้องมีอ็อบเจกต์ `completion` ที่มีค่า string ไม่เกิน 100 ค่า `total` แบบ optional เป็นจำนวนเต็มที่ไม่ติดลบ และต้องไม่น้อยกว่าจำนวนค่าที่ส่งกลับมา และ `hasMore` แบบ optional เป็น Boolean การสะกดชื่อ `resultType` ให้ถูกต้องไม่ได้ทำให้ payload ที่ผิดรูปแบบกลายเป็น conformant

## ค่าคงที่ของ Notification (The Notification Invariant)

JSON-RPC notification ไม่มี `id` ผู้รับต้องไม่ส่ง JSON-RPC success หรือ error response กลับไป

สำหรับรูปแบบ HTTP notification ที่ยอมรับแล้ว harness คาดหวัง HTTP `202` พร้อม body ที่ว่างเปล่า MCP `2026-07-28` ไม่ได้กำหนด notification แบบ core จาก client ไปยัง server ผ่าน Streamable HTTP ตัวอย่างนี้ใช้ notification extension ของคอร์สที่มี namespace เพียงเพื่อทดสอบค่าคงที่ของ serializer แบบทางเดียว อย่านำเสนอมันว่าเป็น core method ใหม่

ทดสอบ serializer ไม่ใช่แค่ handler เท่านั้น handler อาจคืนค่า `None` ในขณะที่ middleware ห่อมันด้วย JSON success object ให้เก็บ egress bytes สุดท้ายไว้

## เพิ่ม SDK Differential (Add an SDK Differential)

SDK มักแปลง wire object ให้เป็นชนิดข้อมูลของภาษาที่ใช้งานสะดวก ซึ่งมีประโยชน์ แต่ normalized object ไม่สามารถพิสูจน์ได้ว่าได้รับอะไรมาจริง

สำหรับทุก fixture ที่มีความเสี่ยงสูง ให้เก็บ:

1. status, headers และ response body แบบดิบก่อนที่ SDK จะ decode
2. ค่าที่ SDK normalize แล้วซึ่งถูกส่งกลับ หรือ exception
3. semantic projection ที่คาดหวังสำหรับยุคที่เลือก
4. ฟิลด์ที่ SDK ยกขึ้น สร้างขึ้น ตัดทิ้ง หรือเปลี่ยนแปลง

ตัวอย่างนี้อนุญาตให้ SDK ลบ wire bookkeeping ที่รู้จักอยู่แล้ว เช่น `resultType`, `_meta`, `ttlMs` และ `cacheScope` ได้ ในขณะที่เปรียบเทียบ application payload มันจะรายงาน `futureHint` ที่ถูกทิ้งไป เพราะ semantic field ที่ไม่รู้จักนั้นหายไป

อย่าสมมติว่าความต่างทุกอย่างคือ bug ของ SDK จุดประสงค์คือทำให้การแปลงข้อมูลมองเห็นได้ ให้ตัดสินใจว่าคอมโพเนนต์ของคุณเป็น application endpoint ซึ่งอาจเพิกเฉยต่อฟิลด์แบบเพิ่มเติม หรือเป็น transparent intermediary ซึ่งควรเก็บฟิลด์นั้นไว้

รัน differential กับทุก SDK และทุกเวอร์ชันที่คุณส่งมอบ ถ้าสอง SDK normalize transcript เดียวกันต่างกัน release policy ควรระบุว่าพฤติกรรมใดยอมรับได้ แทนที่จะเลือกผลลัพธ์ที่สะดวกที่สุดหลังจากเกิดเหตุการณ์แล้ว

## เก็บหลักฐานจาก Proxy (Capture Proxy Evidence)

ความล้มเหลวของ MCP ในระบบจริงส่วนใหญ่เกิดขึ้นข้ามมากกว่าหนึ่ง process บันทึกมุมมองสามแบบ:

| มุมมอง | หลักฐานขั้นต่ำ |
|---|---|
| ขาเข้า | request headers, JSON-RPC body, content type, authenticated route และเวลาที่รับ |
| ต้นทาง | forwarded headers และ body digest, origin status, response headers และ body |
| ขาออก | status, headers, body ที่ client มองเห็น และเวลาที่ส่ง |

ตัวอย่างนี้ตรวจจับการเปลี่ยนแปลงที่พบบ่อยสองแบบ:

- JSON-RPC error ของ HTTP 400 หรือ 404 จากต้นทางกลายเป็น proxy 500 แบบทั่วไป
- JSON-RPC body ขาออกต่างจาก body ของต้นทาง

เพิ่ม assertion ที่เฉพาะกับ deployment สำหรับ content type, `Accept`, compression, request-scoped SSE, cache headers และ trace correlation เก็บข้อมูลทั้งสองฝั่งของ TLS termination เมื่อนโยบายอนุญาต อย่า log credentials เพียงเพื่อพิสูจน์เส้นทาง

## ปิดบังข้อมูลก่อนที่หลักฐานจะออกจากหน่วยความจำ (Redact Before Evidence Leaves Memory)

การปิดบังข้อมูลเป็นส่วนหนึ่งของการดำเนินงานด้าน conformance ไม่ใช่งานทำความสะอาดที่ทำทีหลัง ให้ใช้ก่อน serialization, hashing, logs, test artifacts หรือการอัปโหลดตอนล้มเหลว

ตัวอย่างนี้แปลงชื่อ key ให้เป็นตัวพิมพ์เดียวกันและลบ separator ก่อนจับคู่ จากนั้นแทนที่ค่าภายใต้ key ต่าง ๆ แบบ recursive เช่น `Authorization`, `Cookie`, `Set-Cookie`, `X-Api-Key`, `accessToken`, `clientSecret`, `registrationAccessToken`, `token`, `password`, `secret` และ `api_key` Canonicalization และ denylist ต้องใช้รูปแบบเดียวกัน เพื่อให้ camelCase, hyphenated, underscored และ dotted ไม่สามารถหลีกเลี่ยง policy ของกันและกันได้ production collector ควรเพิ่ม argument policy ที่เฉพาะกับ method เพราะ key ที่ดูไม่เป็นอันตราย เช่น `query` ก็ยังอาจมีข้อมูลส่วนบุคคลหรือข้อมูลที่อยู่ภายใต้กฎระเบียบได้

ทำ hash ให้กับ evidence bundle ที่ผ่านการปิดบังแล้ว เก็บ raw capture ไว้เฉพาะในระบบที่ได้รับอนุมัติและมีอายุสั้น เมื่อการสืบสวนเฉพาะเรื่องต้องการเท่านั้น digest พิสูจน์ได้ว่า redacted bundle ใดเป็นตัวขับเคลื่อนการตัดสินใจ แต่ไม่เปิดเผยค่าที่ถูกลบออก

## ทำให้ health และ rollback เป็นส่วนหนึ่งของ gate (Make Health and Rollback Part of the Gate)

protocol conformance จำเป็นต่อการปล่อยเวอร์ชัน แต่ยังไม่เพียงพอ candidate ที่ conformant ยังอาจ timeout, memory leak หรือทำให้ dependency โอเวอร์โหลดได้

กำหนด health window ก่อนการ rollout:

- จำนวนตัวอย่างขั้นต่ำ
- อัตราข้อผิดพลาดสูงสุด
- percentile ของ latency สูงสุด
- ขีดจำกัดของ saturation หรือทรัพยากร
- ระยะเวลาการสังเกต
- การเปรียบเทียบกับ baseline ที่ได้รับการยอมรับแล้ว

กำหนดหลักฐานสำหรับ rollback ก่อนการ rollout ด้วยเช่นกัน:

- เวอร์ชันก่อนหน้าที่ตรงกันทุกประการ
- digest ของหลักฐานการยอมรับ
- การ pin SHA-256 ของ artifact และ descriptor
- สถานะ Registry ปัจจุบัน
- ผลการตรวจ health ปัจจุบัน
- ขั้นตอนการคืนค่า route
- attestation ของฟิลด์เหล่านั้นทั้งหมด จากตัวตนของ release-controller ที่เชื่อถือได้

กำหนดให้ rollback target ต้องผ่านการตรวจสอบและมีสุขภาพดีก่อนการ promote ไม่ใช่แค่หลังจาก candidate ล้มเหลวเท่านั้น การปล่อยเวอร์ชันที่สำเร็จโดยไม่มีเส้นทางกู้คืนที่ใช้งานได้ ยังไม่พร้อมสำหรับ production

ถ้า candidate ล้มเหลวและ rollback target ขาดหลักฐานดังกล่าว ให้ระงับ traffic แทนการเดา “rollback กลับไปยังสิ่งที่เคยอยู่ตรงนั้น” ไม่ใช่การควบคุมการดำเนินงาน

อย่าลดการตรวจความพร้อมให้เหลือเพียงการเช็ค truthiness เช่น version ที่ไม่ว่าง, `healthy: "yes"` หรือ evidence string ใดก็ได้ ตัวอย่างนี้ต้องการชนิดข้อมูลที่ตรงกันทุกประการ สถานะ active, SHA-256 digest สามค่า, ผู้ลงนามที่เชื่อถือได้ และ HMAC-SHA-256 attestation ที่ถูกต้องครอบคลุม rollback payload ทั้งหมด key สาธิตแบบ deterministic เป็น fixture ที่ไม่ใช่ความลับ ใน production ให้ inject protected key, ผลการตรวจ KMS หรือ public-key attestation verifier ที่ release boundary

release gate ยังปฏิเสธ transcript, SDK differential หรือ proxy evidence ที่ว่างเปล่า แต่ละแหล่งต้องมี evidence digest ที่ถูกต้อง health window ที่เป็นสีเขียวไม่สามารถเติมช่องว่างของ boundary ที่ไม่เคยถูกสังเกตได้

## สร้างมัน (Build It)

รัน harness ที่ใช้เฉพาะ standard library:

```bash
cd phases/13-tools-and-protocols/31-mcp-conformance-versioning-and-operations
python3 code/main.py
npx tsx code/main.ts
```

demo รัน golden และ negative transcript จำนวนสิบห้ารายการพอดี รวมถึงผลลัพธ์ completion ที่ถูกต้องและผิดรูปแบบ เปรียบเทียบผลลัพธ์ดิบกับมุมมองของ SDK ตรวจ proxy ที่ยุบ origin error ประเมิน health ยืนยันตัวตนของหลักฐาน rollback และเลือก target นั้น

รูปแบบผลลัพธ์ที่คาดหวัง:

```json
{
  "transcriptsPassed": 15,
  "transcriptsTotal": 15,
  "sdkDroppedFields": ["futureHint"],
  "proxyIssues": [
    "proxy collapsed a protocol error into HTTP 500",
    "proxy changed the origin JSON-RPC body"
  ],
  "releaseAction": "rollback",
  "evidenceDigest": "..."
}
```

อ่าน `code/main.py` ตามลำดับนี้:

1. `validate_request()` บังคับใช้กฎของ request และ header ที่เฉพาะกับยุค
2. `validate_result()` แยก legacy discriminator ที่หายไป ค่าสมัยใหม่ที่ถูกต้อง extension และค่าที่ไม่รู้จัก
3. `select_era()` ใช้ fallback policy แบบเข้มงวดและมีขอบเขต
4. `run_transcript()` ประเมิน golden และ negative fixture
5. `compare_sdk_view()` เปิดเผยความแตกต่างของ normalization
6. `inspect_proxy()` เปรียบเทียบหลักฐานขาเข้า ต้นทาง และขาออก
7. `redact()` ลบความลับที่เห็นได้ชัดก่อนการ hash หลักฐาน
8. `rollback_evidence_ready()` ตรวจสอบฟิลด์ pin ที่ตรงกันทุกประการและ attestation ของ release ที่เชื่อถือได้
9. `ReleaseGate.evaluate()` รวมหลักฐาน conformance, SDK, proxy, health และ rollback ที่ไม่ว่างเข้าด้วยกัน

## ใช้งานมัน (Use It)

รัน harness ที่สี่จุดดังนี้:

1. ทุกครั้งที่มีการเปลี่ยนแปลงการ implement โดยใช้ in-process test adapter
2. กับ client และ server binary ที่ build แล้ว ผ่าน transport จริง
3. ผ่าน proxy หรือ gateway ที่ deploy แล้วในสภาพแวดล้อม staging
4. ระหว่าง canary rollout โดยใช้ health สด และหลักฐาน rollback

ใช้ชื่อ case ที่คงที่และเหมือนกันทุก layer `negative-header-body-mismatch` ควรหมายถึงค่าคงที่เดียวกันในรายงานของ unit, end-to-end, proxy และ canary evidence digest จะต่างกันเพราะ boundary เปลี่ยนไป แต่ requirement ไม่ควรเปลี่ยน

เก็บ schema ของ fixture ไว้ใน version control เก็บหลักฐานการรันที่ปิดบังแล้วไว้ในระบบ release ของคุณ เก็บ raw capture ที่มีอายุสั้นไว้ภายใต้การควบคุมการเข้าถึงของ incident เท่านั้น
## แล็บเชิงโต้ตอบ (Interactive Lab)

### แล็บ A: พิสูจน์ขอบเขตของยุค

จากไดเรกทอรี `code` เปิด Python:

```bash
cd phases/13-tools-and-protocols/31-mcp-conformance-versioning-and-operations/code
python3 -q
```

รัน:

```python
from main import *
validate_result({"tools": []}, "legacy")
validate_result({"tools": []}, "modern")
```

การเรียกแบบ legacy อนุมาน `complete` ส่วนการเรียกแบบ modern จะโยน `ProtocolViolation` ทีนี้ทดสอบ fallback:

```python
select_era({"kind": "timeout"}, "fallback")
select_era(
    {"kind": "timeout"},
    "fallback",
    legacy_allowed=True,
    legacy_evidence={"kind": "initialize_success", "protocolVersion": LEGACY_VERSION},
)
select_era({"kind": "jsonrpc_error", "code": -32021}, "fallback")
```

การเรียกแรกที่ timeout จะ fail closed เพราะความเงียบไม่ใช่หลักฐานของ legacy การเรียกที่สองจะเลือก legacy ได้ก็ต่อเมื่อ configuration อนุญาตและมีการสังเกตผลลัพธ์ initialization แบบ legacy ที่ถูกต้อง ส่วน error ความสามารถที่หายไปซึ่งระบุได้แล้วก็พิสูจน์ว่า branch แบบ modern ทำงานถูกต้อง

### แล็บ B: additive field เทียบกับ discriminator

```python
validate_result({"resultType": "complete", "tools": [], "futureHint": True}, "modern")
validate_result({"resultType": "future_mode", "tools": []}, "modern")
```

ผลลัพธ์แรกคง `futureHint` ไว้ ส่วนผลลัพธ์ที่สองถูกปฏิเสธเพราะ lifecycle discriminator ไม่รู้จัก

### แล็บ C: ตรวจการแปลงของ SDK

```python
compare_sdk_view(
    {"resultType": "complete", "tools": [], "futureHint": {"mode": "new"}},
    {"tools": []},
)
```

ตัดสินใจว่าคอมโพเนนต์ของคุณอาจละเว้น `futureHint` ได้หรือต้อง forward มันไปต่อ แล้วเขียนทางเลือกนั้นลงใน release policy อย่าลบ differential ออกโดยเงียบ ๆ

### แล็บ D: ซ่อมแซม proxy

แก้ไข demo exchange ให้ egress คง origin status และ body ไว้ รัน `python3 main.py` อีกครั้ง ปัญหาของ proxy ควรหายไป แต่ SDK differential ยังคงบล็อกการ promote จากนั้นใส่ `futureHint` ลงในมุมมองของ SDK แล้วสังเกตว่า action เปลี่ยนเป็น `promote` เมื่อทุกแหล่งหลักฐานผ่าน

## แล็บฝึกปฏิบัติ (Practice Lab)

เพิ่ม SSE transcript ที่ผูกกับ request เข้าไปใน harness

ข้อกำหนด:

- บันทึก response status, content type, ลำดับของ SSE event และการสิ้นสุดของ stream
- พิสูจน์ว่าทุก JSON-RPC event มี result หรือ error ที่ถูกต้องตามยุค
- เพิ่มกรณี negative สำหรับ proxy ที่ buffer stream ทั้งหมดก่อนจะ forward
- เพิ่มกรณี negative สำหรับ SSE event ที่ JSON-RPC id ไม่ตรงกับ request
- redact ข้อมูลของ event ก่อนเขียน evidence
- รวม stream duration, first-event latency และจำนวน event ไว้ใน health window
- ให้ release gate เลือกเฉพาะ rollback target ที่มีหลักฐานรองรับเมื่อ stream ล้มเหลว

ความสำเร็จคือกรณีเดียวกันรันได้ทั้งโดยตรงและผ่าน proxy พร้อมรายงานที่ระบุขอบเขตที่แน่นอนซึ่งเปลี่ยนพฤติกรรม

## Shipped Artifact

บทเรียนนี้ส่งมอบ `outputs/skill-mcp-conformance-release-gate.md` ใช้มันเพื่อเปลี่ยนการเปลี่ยนแปลงของ server, client, gateway หรือ SDK ให้เป็น conformance matrix ที่มีเวอร์ชันและการตัดสินใจ release artifact นี้ต้องมี raw wire evidence, กรณี negative, การเลือกยุคอย่างชัดเจน, SDK differential, หลักฐานของ proxy, การ redact, เกณฑ์ health และหลักฐานของ rollback

## ตรวจสอบผล (Verify It)

รัน demo และชุดทดสอบที่ให้ผลแน่นอน:

```bash
cd phases/13-tools-and-protocols/31-mcp-conformance-versioning-and-operations
python3 code/main.py
npx tsx code/main.ts
python3 -m unittest discover -s code/tests -v
```

การตรวจสอบควรพิสูจน์ว่า:

- ทุก golden และ negative transcript ที่รวมไว้ไปถึงผลลัพธ์ที่คาดไว้
- modern request ต้องมี metadata key ที่มี namespace ตรงทุกตัว
- ชื่อ HTTP header ถูกจับคู่แบบไม่สนตัวพิมพ์เล็กใหญ่ และค่าที่ encode ด้วย `Mcp-Name` ถูก decode ได้อย่างแม่นยำ
- header และ body ที่ไม่ตรงกันจะคืน modern mismatch code
- response version, ID, ความเป็นเอกเทศของ result หรือ error, รูปแบบของ error และการแมป HTTP ถูกตรวจสอบ
- บังคับใช้ข้อกำหนด payload ของ tool-list, task และ completion ที่เฉพาะกับแต่ละ method
- ทุก `HeaderMismatch` ที่สังเกตได้ต้องมี HTTP 400 และ JSON-RPC `-32020` response จริง
- whitespace ดิบใน `Mcp-Name` ถูกปฏิเสธ ส่วน whitespace ที่ encode ด้วย sentinel แบบตรงตัวจะผ่านการ round-trip ได้
- การไม่มี `resultType` ใช้ได้เฉพาะในยุค legacy ที่ถูกเลือกเท่านั้น
- additive field ผ่านการตรวจ raw validation ได้ ส่วน result type ที่ไม่รู้จักจะล้มเหลว
- extension result type ต้องมี capability ที่ประกาศไว้
- modern error ที่รู้จักจะไม่ทำให้เกิด legacy fallback เด็ดขาด
- notification ต้องไม่ให้ JSON-RPC response
- แยกความต่างระหว่างการลบ bookkeeping ของ SDK กับการสูญเสีย semantic field ได้
- ตรวจจับการที่ proxy ยุบ error ให้เป็นอันเดียวได้ และ credential ถูก redact แบบ recursive ทั้งรูปแบบ camelCase และรูปแบบที่ใช้ separator
- การ promote ต้องมีหลักฐาน transcript, SDK, proxy และ operational ที่ healthy และไม่ว่างเปล่า
- ทั้ง promotion และ rollback ต้องมี rollback target ที่ผ่านการยืนยันตัวตน ถูก pin ไว้ active และ healthy

## Production Failure Modes

| ความล้มเหลว | สิ่งที่ weak test รายงาน | สิ่งที่ harness ต้องพิสูจน์ |
|---|---|---|
| SDK สร้าง discriminator ที่หายไปขึ้นมาเอง | “tools/list ผ่าน” | raw modern result ไม่มี `resultType` จึงไม่ถูกต้อง |
| Client ดาวน์เกรดหลังจาก `-32021` | “legacy retry ทำงาน” | modern error ที่รู้จักห้าม fallback |
| ประเภทผลลัพธ์ที่ไม่รู้จักถูกมองว่าสมบูรณ์ | “parse response สำเร็จ” | lifecycle discriminator ที่ไม่ได้ประกาศไว้ต้องถูกปฏิเสธ |
| Proxy อนุญาต tool หนึ่งแต่ origin รันอีกตัว | “request ไปถึง server แล้ว” | `Mcp-Name` ต้องตรงกับชื่อ routing ใน body ในทุก hop |
| Harness throw ก่อนอ่าน response ของ server | “การทดสอบ header mismatch ผ่าน” | ต้องจับและตรวจ HTTP 400 และ JSON-RPC `-32020` response |
| Proxy เปลี่ยน origin 400 ให้เป็น 500 ทั่วไป | “upstream error” | ต้องคง status ของ origin และ egress และ JSON-RPC body ไว้ |
| Notification middleware ส่ง `{result: null}` ออกไป | “handler คืนค่า none” | final egress body ต้องว่าง และไม่มี JSON-RPC response |
| SDK ตัด additive field ทิ้ง | “typed object ตรงกัน” | มุมมองทั้ง raw และ normalized ต้องแสดง field ที่หายไปอย่างแม่นยำ |
| ไฟล์ artifact ของความล้มเหลวรั่วไหล bearer token | “อัปโหลด debug bundle แล้ว” | การ redact ต้องเกิดก่อนการ hash, logging หรือการอัปโหลด |
| รูปแบบชื่อ credential key หลบ redaction ได้ | “denylist มี api_key” | รูปแบบ camelCase และแบบใช้ separator ต้องใช้ canonical denylist form เดียวกัน |
| Canary ไม่มี sample แต่ดูเหมือนปกติ | “error เป็นศูนย์” | ต้องบังคับใช้จำนวน sample ขั้นต่ำ |
| Rollback เลือก build ที่ไม่รู้จัก | “restore deployment ก่อนหน้าแล้ว” | ต้องมี target version, admission digest, pins, status และ health |

## Operational Rule

ทดสอบ bytes ที่คุณส่ง, bytes ที่ตัวกลางทุกตัว forward ต่อ, ความหมายที่แต่ละ SDK เปิดเผย และหลักฐานที่ทีม operations จะใช้ภายใต้แรงกดดัน ความเข้ากันได้ต้องเป็น branch ที่ระบุชัดเจน ส่วน rollback ต้องเป็นการดำเนินการ release ที่มีหลักฐานรองรับ ทั้งสองอย่างไม่ควรเกิดขึ้นเป็นผลข้างเคียงโดยบังเอิญจาก parser ที่ผ่อนปรนเกินไป

## Further Reading

- [MCP 2026-07-28 base protocol](https://modelcontextprotocol.io/specification/2026-07-28/basic)
- [MCP version negotiation](https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning)
- [MCP Streamable HTTP](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http)
- [Official MCP conformance project](https://github.com/modelcontextprotocol/conformance)
