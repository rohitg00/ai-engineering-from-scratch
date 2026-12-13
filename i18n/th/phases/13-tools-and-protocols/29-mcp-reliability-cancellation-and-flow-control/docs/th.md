# ความน่าเชื่อถือ การยกเลิก และการควบคุม flow ของ MCP (MCP Reliability, Cancellation, and Flow Control)

> request ID ใช้เชื่อมโยงข้อความเข้าด้วยกัน แต่ไม่ได้ทำให้ side effect ปลอดภัย, ไม่ได้หยุด worker, และไม่ได้ป้องกัน stream จาก consumer ที่ช้า

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 13, Lessons 09 and 13
**Time:** ~120 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- เขียนสัญญาณการยกเลิกที่ถูกต้องสำหรับ stdio และ Streamable HTTP
- จัดการ race ระหว่างการเสร็จสิ้นกับการยกเลิก โดยไม่ส่งข้อความหลังจากการยกเลิกแล้ว
- แยกการยกเลิก request ออกจากความหมายเชิงคงทนของ `tasks/cancel`
- สร้างการตัดสินใจ retry จาก side effect และ idempotency key ที่ระบุชัดเจน
- จำกัดขนาดคิว progress โดยยังคงรักษา final response ไว้
- กู้ stream ด้วยการ reconnect, refetch และ backoff แบบ jitter

## ปัญหา (The Problem)

เส้นทางปกติซ่อนบั๊กระบบกระจายที่แพงที่สุดไว้

client เรียก tool เซิร์ฟเวอร์เริ่มทำงาน มี progress ส่งมา proxy พัก stream ไว้ใน buffer client ถึง timeout แล้วตัดการเชื่อมต่อ เซิร์ฟเวอร์ทำงานเสร็จหนึ่งมิลลิวินาทีต่อมา client retry ด้วย JSON-RPC id ใหม่ ทำให้ mutation ถูกรันสองครั้ง

ทุกส่วนประกอบทำงานถูกต้องในระดับของตัวเอง แต่ระบบล้มเหลวในระดับรวม

MCP กำหนดพฤติกรรมของข้อความและ transport แต่แอปพลิเคชันของคุณยังต้องรับผิดชอบเรื่องต่อไปนี้:

- งบประมาณเวลา;
- idempotency ระดับ business;
- คิวที่มีขอบเขต;
- การจัดประเภทการ retry;
- สถานะ task ที่คงทน;
- นโยบาย reconnect และ refetch

บทเรียนนี้จะเขียนการตัดสินใจเหล่านี้ลงใน simulator แบบ deterministic ไม่มี sleep, socket หรือความล้มเหลวแบบสุ่ม คุณควบคุมลำดับของ cancellation event ได้โดยตรง และมี thread test แบบ synchronized หนึ่งตัวที่บังคับให้ ledger client สองตัวแข่งกันใช้ idempotency key เดียวกัน

## การยกเลิก request ขึ้นอยู่กับ transport (Request Cancellation Is Transport-Specific)

เจตนาเหมือนกันในทุก transport คือ client ไม่ต้องการผลลัพธ์ของ request ที่กำลังทำงานอีกแล้ว แต่สัญญาณบน wire ต่างกัน

### stdio

stdio ใช้ช่องทางสองทิศทางร่วมกันเพียงช่องเดียว client ส่ง notification:

```json
{
  "jsonrpc": "2.0",
  "method": "notifications/cancelled",
  "params": {
    "requestId": 41,
    "reason": "User closed the operation"
  }
}
```

notification นี้เป็นแบบ fire-and-forget เซิร์ฟเวอร์จะไม่ส่ง JSON-RPC response ตอบกลับ

เซิร์ฟเวอร์ควรหยุดงาน คืนทรัพยากร และไม่ส่ง response สำหรับ request ที่ถูกยกเลิก เซิร์ฟเวอร์อาจเพิกเฉยต่อการยกเลิกได้เมื่อไม่รู้จัก request นั้น, เสร็จไปแล้ว, หรือหยุดอย่างปลอดภัยไม่ได้

notification การยกเลิกที่ผิดรูปแบบ ไม่รู้จัก หรือเสร็จสิ้นแล้ว จะถูกเพิกเฉย การเปลี่ยน race เหล่านี้ให้เป็น error ใหม่จะทำให้เกิด race เพิ่มขึ้นอีก

### Streamable HTTP

Streamable HTTP รุ่นใหม่ให้แต่ละ request มี HTTP response หรือ SSE response stream ของตัวเอง client ยกเลิกโดยปิด response stream ของ request นั้น

อย่า POST `notifications/cancelled` สำหรับ HTTP request ทั่วไป การปิด stream คือสัญญาณการยกเลิก

เมื่อเซิร์ฟเวอร์ตรวจพบว่าการเชื่อมต่อหลุด ให้หยุดงานและห้ามส่งข้อความเพิ่มสำหรับ request นั้น

### การยกเลิกที่เซิร์ฟเวอร์ส่งมีขอบเขตแคบ

เซิร์ฟเวอร์ไม่ได้ใช้ `notifications/cancelled` เพื่อยกเลิก client call ใดก็ได้ บน stdio การยกเลิกที่เซิร์ฟเวอร์ส่งถูกสงวนไว้สำหรับการจบ request ของ `subscriptions/listen` แยกเส้นทางนี้ออกจากการยกเลิก client request ตามปกติ

## การยกเลิกคือ race (Cancellation Is a Race)

ลำดับเหตุการณ์สองแบบต่อไปนี้ถูกต้องทั้งคู่

### การยกเลิกชนะ

```text
request starts
client sends cancellation signal
server marks request cancelled
worker reaches completion
server suppresses the response
```

### การเสร็จสิ้นชนะ

```text
request starts
worker commits the result
server sends the response
cancellation arrives late
server ignores the late notification
```

client ต้องเพิกเฉย response ที่มาช้าสำหรับ request ที่ตัดทิ้งไปแล้วด้วย เพราะความหน่วงของเครือข่ายทำให้ฝั่งหนึ่งไม่สามารถพิสูจน์ได้ว่าอีกฝั่งเห็นเหตุการณ์ไหนก่อน

```figure
mcp-reliability-race
```

`RequestCoordinator` ของบทเรียนเก็บสถานะสุดท้ายเพียงหนึ่งสถานะ `complete()` จะไม่คืน response หลังการยกเลิก การยกเลิกที่มาช้าจะเปลี่ยน record ที่เสร็จแล้วไม่ได้

## timeout ต้องใช้สองนาฬิกา (Timeouts Need Two Clocks)

timer แบบ inactivity เพียงตัวเดียวไม่พอ

ให้ใช้สองขีดจำกัด:

1. **Idle timeout** request ไม่สร้างกิจกรรมที่มีประโยชน์ได้นานแค่ไหน
2. **Maximum timeout** งบประมาณเวลานาฬิกาจริงนับจากเวลาที่ request เริ่ม

progress รีเซ็ตนาฬิกา idle ได้ แต่ต้องไม่ลบ maximum deadline ออก

```text
start: 0 ms
progress: 400 ms
progress: 800 ms
progress: 1200 ms
idle timeout: 500 ms
maximum timeout: 2000 ms
```

ที่ 1500 ms request ยังทำงานอยู่ เพราะ progress ล่าสุดเพิ่งเกิดเมื่อ 300 ms ก่อน ที่ 2000 ms maximum deadline จะยกเลิก request แม้ว่า progress อีกตัวจะมาถึงที่ 1999 ms ก็ตาม

progress เป็นตัวเลือก เซิร์ฟเวอร์รับ progress token ได้แต่ไม่ส่ง update เลยก็ได้ อย่าทำให้การมีอยู่ของ token กลายเป็น timeout ที่ไม่มีที่สิ้นสุด

ค่า progress ของ MCP ต้องเพิ่มขึ้นเรื่อย ๆ การแจ้งเตือนจะหยุดหลังเสร็จสิ้นหรือถูกยกเลิก จำกัดอัตรา progress เพื่อไม่ให้ worker ที่เร็วทำให้ transport ท่วม

## การยกเลิก request ไม่ใช่ `tasks/cancel`

กลไกเหล่านี้ครอบคลุมอายุการทำงานที่ต่างกัน

| กลไก | เป้าหมาย | สัญญาณ | ความหมายของความสำเร็จ |
|-----------|--------|--------|--------------------|
| การยกเลิก request บน stdio | RPC ที่กำลังทำงานหนึ่งรายการ | `notifications/cancelled` | client ตัดทิ้ง request แล้ว; เซิร์ฟเวอร์ควรหยุดถ้าทำได้ในทางปฏิบัติ |
| การยกเลิก request บน HTTP | response stream ที่กำลังทำงานหนึ่งรายการ | ปิด stream | client ตัดทิ้ง request แล้ว; เซิร์ฟเวอร์ควรหยุดถ้าทำได้ในทางปฏิบัติ |
| `tasks/cancel` | Task แบบคงทนหนึ่งรายการ | MCP request ปกติ | เซิร์ฟเวอร์รับทราบเจตนาการยกเลิกแล้ว |

ผลลัพธ์ `tasks/cancel` ที่สำเร็จไม่ได้พิสูจน์ว่า worker หยุดแล้ว task อาจยังอยู่ในสถานะ `working` จนกว่า checkpoint ของ worker จะเห็น flag งานอาจเสร็จก่อนถึง checkpoint นั้นก็ได้

อย่าลบสถานะ task แบบคงทนเมื่อการเชื่อมต่อ HTTP ปิดลง เหตุผลที่ต้องสร้าง Task ก็เพราะ lifecycle ของมันต้องอยู่รอดข้าม request และข้าม connection

## JSON-RPC id ใหม่ไม่ใช่ idempotency (A New JSON-RPC ID Is Not Idempotency)

JSON-RPC id ใช้เชื่อม request กับ response มันไม่ได้ระบุ business operation

สมมติ client ส่ง charge ด้วย id `41` แล้วทำ response หาย จึง retry ด้วย id `42` เซิร์ฟเวอร์จะเห็นข้อความสองข้อความที่ต่างกัน หากไม่มี application key มันจะไม่รู้ว่าทั้งสองเป็น checkout เดียวกัน

idempotency key ระบุเจตนาทาง business:

```json
{
  "name": "charge_account",
  "arguments": {
    "account": "acct-7",
    "cents": 1200,
    "idempotencyKey": "checkout-7"
  }
}
```

เซิร์ฟเวอร์เก็บ:

- key;
- fingerprint ของ argument ของ operation;
- ผลลัพธ์ที่ commit แล้ว

key เดียวกันพร้อม argument เดียวกันจะคืนผลลัพธ์ที่เก็บไว้ key เดียวกันพร้อม argument ต่างกันจะถูกปฏิเสธ วิธีนี้กันไม่ให้การใช้ key ซ้ำโดยไม่ตั้งใจไปแก้ operation อื่นทางธุรกิจ

### ขอบเขต ledger ต้องเป็น atomic และคงทน

ลำดับนี้ไม่ปลอดภัย:

```text
check key
run mutation
store result
```

worker สองตัวอาจเห็นว่าไม่มี key แล้วรัน mutation ทั้งคู่ การ crash หลังเกิด effect แต่ก่อนบันทึกลง store จะสร้างความคลุมเครือแบบเดียวกันเมื่อ retry

บทเรียนนี้ใช้ ledger SQLite ที่เก็บลงไฟล์ `BEGIN IMMEDIATE` ทำให้การตรวจ key, business effect จำลอง, ตัวนับการรัน และผลลัพธ์ที่เก็บไว้ ถูกรวมอยู่ใน transaction เดียวและเรียงลำดับกัน ดังนั้น ledger connection อิสระสองตัวที่แข่งกันด้วย key เดียวกันจะเห็นผลลัพธ์ที่ commit แล้วเพียงหนึ่งผล และการรันเพียงหนึ่งครั้ง การปิดแล้วเปิด ledger ใหม่จะยังคง record นั้นไว้

ค่าที่คืนทุกค่าถูกสร้างใหม่จาก JSON ที่เก็บไว้ caller จะไม่ได้รับ object ที่แก้ไขได้ซึ่ง ledger ถืออยู่ ดังนั้นการแก้ dictionary ที่ได้รับไปจะไม่ทำให้ผลการ replay ในภายหลังเสียหาย

business effect ของ simulator คือ receipt และตัวนับการรันที่อยู่ใน SQLite transaction เดียวกัน การเขียนตารางในเครื่องไม่ได้ทำให้ payment, deployment หรือการเรียก API ภายนอกจริงกลายเป็น atomic ระบบจริงต้องมี shared database transaction ที่คงทน, transactional outbox หรือ upstream provider ที่บังคับใช้ idempotency key เดียวกัน process lock อย่างเดียวไม่คุ้มครองหลาย replica และไม่รอดจากการ restart

### ตาราง retry

จัดประเภท retry ก่อนที่จะเขียนมัน

| ประเภท | ตัวอย่าง | กฎการ retry |
|------|---------|------------|
| Safe | การอ่านแบบ deterministic ที่ไม่มี side effect | retry ด้วย JSON-RPC id ใหม่หลังจากเข้าใจขอบเขตของความล้มเหลวแล้ว |
| Conditional | mutation ที่มี idempotency key คงทน | retry ด้วย key เดิมและ argument ที่เหมือนกัน |
| Unsafe | mutation ที่ไม่มีการกันซ้ำระดับ business | อย่า retry อัตโนมัติ ให้ตรวจสอบและปรับให้ตรงกันก่อน |

annotation ของ tool เช่น `readOnlyHint` และ `idempotentHint` ยังคงเป็น hint ที่ไม่น่าเชื่อถือ สัญญาของแอปพลิเคชันและการเขียนของเซิร์ฟเวอร์เป็นตัวตัดสินว่าการ retry ปลอดภัยหรือไม่

## Backpressure เป็นส่วนหนึ่งของความถูกต้อง (Backpressure Is Part of Correctness)

SSE producer สามารถสร้าง progress ได้เร็วกว่าที่ client, proxy หรือเครือข่ายจะรับได้ คิวที่ไม่มีขีดจำกัดจะเปลี่ยนความช้าให้กลายเป็นหน่วยความจำที่หมด

ใช้คิวที่มีขอบเขต และกำหนดให้ชัดว่าอะไรหายได้

progress แทนที่กันได้ ค่า progress ที่มาทีหลังจะแทนค่าก่อนหน้าสำหรับ token เดียวกัน แต่ final JSON-RPC response แทนที่กันไม่ได้

buffer ของบทเรียนใช้นโยบายนี้:

1. รวม progress ที่อยู่ติดกันของ token เดียวกัน
2. ทิ้ง progress ที่เก่าที่สุดเมื่อความจุเต็ม
3. ทำเครื่องหมายว่า stream ต้องการ refetch ที่เป็น authoritative
4. เก็บ final response ไว้
5. ปฏิเสธสถานะที่การเก็บ final response จะต้องทำให้ final response อีกตัวหายไป

นี่คือการสูญเสียที่มีขอบเขตพร้อมการกู้คืนที่ชัดเจน การสูญเสียแบบเงียบไม่ใช่กลยุทธ์

### การ buffer ของ proxy

เซิร์ฟเวอร์อาจ stream ได้ถูกต้อง แต่ reverse proxy ยังพักเหตุการณ์ไว้ใน buffer ได้

สำหรับ SSE response ให้ส่ง:

```http
Content-Type: text/event-stream
Cache-Control: no-cache
X-Accel-Buffering: no
```

ข้อกำหนด Streamable HTTP ปี 2026 แนะนำให้ใช้ `X-Accel-Buffering: no` เพื่อให้ proxy ที่เข้ากันได้ส่งเหตุการณ์ทันที

สำหรับ stream ที่ยาวและเงียบ ให้ส่ง SSE comment เป็นระยะ:

```text
:
```

client จะเพิกเฉยต่อบรรทัด comment ตัวกลางจะเห็นว่ามีทราฟฟิก และมีโอกาสน้อยลงที่จะปิด connection ที่ไม่มีการใช้งาน

keepalive ไม่ใช่ progress อย่ารีเซ็ต semantic idle timeout ของ operation เพียงเพราะมี transport comment เข้ามา
## รีคอนเนกต์ก็คือการดึงข้อมูลใหม่ (Reconnect Means Refetch)

Streamable HTTP รุ่นปัจจุบันไม่รองรับ resumable SSE ผ่าน `Last-Event-ID`

เมื่อ stream ของ `subscriptions/listen` หลุด:

1. เปิด listen request ใหม่ด้วย JSON-RPC id ใหม่
2. คืนค่า subscription filter ที่ต้องการ
3. ดึง tools, resources, prompts หรือ Tasks ที่ได้รับผลกระทบใหม่จาก method ที่เป็นแหล่งข้อมูลอ้างอิง
4. ลบข้อมูลซ้ำในสถานะของแอปพลิเคชันด้วย identifier ที่คงที่
5. อย่า replay การ mutation ที่ไม่ปลอดภัยเพียงเพราะ response ของมันหายไป

แผนการกู้คืนตัวอย่างกำหนด `sendLastEventId` เป็น false อย่างชัดเจน และแสดงรายการ resources ที่ต้องดึงใหม่

### ป้องกันการรีคอนเนกต์พร้อมกันจำนวนมาก

ถ้า client 10,000 ตัวรีคอนเนกต์พร้อมกันในวินาทีที่ 1 เซิร์ฟเวอร์ที่กำลังกู้คืนจะล้มอีกครั้ง

ใช้ exponential backoff พร้อม jitter และกำหนดเพดานเวลาไว้ บทเรียนนี้คำนวณ jitter แบบกำหนดผลได้แน่นอนจาก client id และหมายเลขการลองซ้ำ เพื่อให้การทดสอบทำซ้ำได้

```text
attempt 0: up to 250 ms
attempt 1: up to 500 ms
attempt 2: up to 1000 ms
...
cap: 8000 ms
```

ใน production สามารถใช้ random ที่ปลอดภัยทางการเข้ารหัส หรือ random ตอนรันไทม์ได้ สิ่งที่ต้องคงไว้คือการกระจายตัว ไม่ใช่สูตรใดสูตรหนึ่ง

## ลงมือสร้าง (Build It)

`code/main.py` สร้างคอมโพเนนต์ด้านความน่าเชื่อถือขนาดเล็กห้าตัว

### `RequestCoordinator`

- เริ่ม request ที่กำลังดำเนินอยู่พร้อม deadline ทั้งแบบ idle และแบบสูงสุด;
- ส่ง progress notification ที่เพิ่มขึ้นอย่างต่อเนื่องเท่านั้น;
- สร้างสัญญาณ cancellation ที่ถูกต้องสำหรับ stdio หรือ HTTP;
- ละเว้น cancellation notification ที่ไม่ถูกต้อง;
- ทำให้การแข่งขันระหว่าง cancellation กับ completion ไปสู่สถานะสิ้นสุดชัดเจน;
- สงวน server-sent cancellation ไว้สำหรับ stdio subscription

### `MutationLedger`

- พิสูจน์ว่าถ้าไม่มี business key สอง JSON-RPC id จะทำให้การทำงานเกิดขึ้นสองครั้ง;
- ใช้ transaction ของ SQLite แบบไฟล์สำหรับการตรวจ key, effect จำลอง,
  ตัวนับการทำงาน และการ commit ผลลัพธ์;
- ลบรายการซ้ำเมื่ออาร์กิวเมนต์ตรงกันภายใต้ idempotency key เดียว ข้าม ledger connection
  ที่เป็นอิสระต่อกัน;
- ปฏิเสธ key เดิมที่ถูกนำมาใช้ซ้ำกับอาร์กิวเมนต์ที่ต่างออกไป;
- คืนค่าเป็นสำเนาเชิงป้องกัน และรักษา record ที่ commit แล้วไว้หลังเปิดใหม่

### `DurableTaskService`

- รับทราบ cancellation request;
- คง task ให้อยู่ใน `working` จนกว่า worker จะถึง checkpoint;
- แสดงให้เห็นว่าทำไมการรับทราบจึงไม่ใช่สถานะสุดท้าย

### `BoundedSseBuffer`

- รวมหรือทิ้ง progress เมื่อระบบอยู่ภายใต้แรงกดดัน;
- บันทึกว่าต้องดึงข้อมูลใหม่จากแหล่งอ้างอิง;
- ไม่ทิ้ง final response เด็ดขาด

### ตัวช่วยการกู้คืน

- คืนค่า SSE header ที่ปลอดภัยต่อ proxy และ keepalive comment;
- สร้างแผนการรีคอนเนกต์และดึงข้อมูลใหม่;
- กระจายการลองซ้ำด้วย exponential backoff และ jitter ที่กำหนดผลได้แน่นอน

## การใช้งาน (Use It)

จากรากของ repository:

```bash
cd phases/13-tools-and-protocols/29-mcp-reliability-cancellation-and-flow-control/code
python3 main.py
npx tsx main.ts
python3 -m unittest discover tests -v
```

เดโมจะรันทั้งสองฝั่งของการแข่งขันหลัก รัน mutation ที่ลบรายการซ้ำแบบ transaction
ใน ledger แบบไฟล์ชั่วคราว ทำให้ progress buffer ที่มีขอบเขตล้น
และแสดง durable Task ที่เปลี่ยนจากการรับทราบ cancellation
ไปเป็น cancellation ที่ worker สังเกตเห็น

## แล็บแบบโต้ตอบ (Interactive Lab)

รันลำดับเหตุการณ์สี่แบบโดยไม่ใส่ sleep เพิ่ม

1. เริ่ม request `A` ยกเลิกมัน แล้วเรียก `complete()`
2. เริ่ม request `B` ทำให้เสร็จ แล้วส่ง cancellation
3. เริ่ม request `C` ส่ง progress ก่อนทุก idle deadline แล้วข้าม maximum deadline
4. เริ่ม request `D` ผ่าน Streamable HTTP แล้วปิด response stream ของมัน

บันทึกสิ่งต่อไปนี้สำหรับแต่ละสถานการณ์:

- สถานะสุดท้ายของ request;
- มี final response หรือไม่;
- สัญญาณ cancellation ที่ส่งออกไปบนสาย;
- เหตุการณ์ใดที่ client ควรละเว้น

จากนั้นเปลี่ยน `D` เป็น stdio การทำงานยังเหมือนเดิม แต่สัญญาณ cancellation ต้องเปลี่ยนไป

## แล็บฝึกปฏิบัติ (Practice Lab)

เพิ่ม mutation `reserve_inventory` ลงใน `MutationLedger`

ข้อกำหนด:

1. key ผูกกับ SKU, จำนวน, tenant และชื่อ operation
2. การลองซ้ำที่ใช้ key และอาร์กิวเมนต์เดิม จะคืนการจองแรก
3. การลองซ้ำที่จำนวนเปลี่ยนไปจะล้มเหลว โดยไม่สร้างการจองเพิ่ม
4. การทำงานที่ commit แล้วแต่ response หายไป สามารถกระทบยอดด้วย key ได้
5. ผลลัพธ์ไม่บันทึกข้อมูลลับหรือข้อมูลการชำระเงิน
6. ปิดการลองซ้ำอัตโนมัติเมื่อ client ไม่ได้ให้ key
7. เพิ่มการจำลองการหลุดของ subscription และดึง inventory record ใหม่ก่อนตัดสินใจว่าจะทำอะไรต่อ
8. เริ่ม ledger connection สองตัวที่จุด barrier แล้วส่ง key เดียวกัน
   พร้อมกัน ยืนยันว่ามีการจองหนึ่งรายการที่ถูก commit
9. แก้ไข reservation object แรกที่ถูกคืนค่า เล่น key ซ้ำ
   และพิสูจน์ว่าผลลัพธ์ที่เก็บไว้ไม่เปลี่ยน
10. ปิดแล้วเปิดไฟล์ ledger ใหม่ จากนั้นกระทบยอดการจองด้วย key

รักษาความซื่อตรงของแล็บ: ถ้า inventory อยู่ในอีกบริการหนึ่ง ให้อธิบาย
ว่าบริการนั้นรับ idempotency key เดียวกันหรือไม่ หรือ transactional outbox
เชื่อมการ commit ในเครื่องเข้ากับ effect ระยะไกลหรือไม่

## ผลงานที่ส่งมอบ (Shipped Artifact)

`outputs/skill-mcp-reliability-reviewer.md` คือ skill สำหรับรีวิวความน่าเชื่อถือแบบเรียบง่าย ป้อน MCP operation, transport, นโยบาย timeout, พฤติกรรมการลองซ้ำ, นโยบายคิว และแผนการกู้คืนให้มัน มันจะคืนตารางการแข่งขัน, การจัดประเภทการลองซ้ำ, ขอบเขตของ idempotency, การตรวจ flow control และ failure fixture

## การตรวจสอบ (Verify It)

บทเรียนนี้ถือว่าสมบูรณ์เมื่อข้อความต่อไปนี้เป็นจริง:

- stdio cancellation ส่ง `notifications/cancelled` และไม่ได้รับ response
- Streamable HTTP cancellation ปิด request stream และไม่ส่ง cancellation POST
- ถ้ายกเลิกก่อนเสร็จ จะระงับ final response
- ถ้าเสร็จก่อนยกเลิก จะเก็บ response ไว้และละเว้น cancellation ที่มาช้า
- Progress รีเซ็ต idle timeout ได้ แต่รีเซ็ต maximum timeout ไม่ได้เด็ดขาด
- JSON-RPC id ใหม่เพียงอย่างเดียวทำให้ mutation ถูกรันอีกครั้ง
- idempotency key เดียวกันและอาร์กิวเมนต์เดียวกันจะรันเพียงครั้งเดียว
  ภายใต้การแข่งขันแบบ concurrent สองการเชื่อมต่อ
- record ที่ commit แล้วยังอยู่หลังเปิดใหม่ และการ replay คืนสำเนาเชิงป้องกัน
- การแก้ไขผลลัพธ์ที่ถูกคืนค่าหนึ่งรายการ จะไม่เปลี่ยนผลลัพธ์ที่เก็บไว้
- buffer ที่มีขอบเขตจะอยู่ภายในความจุ และรักษา final response ไว้
- การรีคอนเนกต์ใช้ request ใหม่ ไม่ส่ง `Last-Event-ID` และดึงสถานะที่ได้รับผลกระทบใหม่
- การรับทราบของ `tasks/cancel` ทำให้ task ยังไม่อยู่ในสถานะสิ้นสุด จนกว่า worker จะสังเกตเห็น

## รูปแบบความล้มเหลวใน production (Production Failure Modes)

| ความล้มเหลว | อาการที่สังเกตได้ | การตอบสนองที่ถูกต้อง |
|---------|--------------------|------------------|
| HTTP client ส่ง POST cancellation notification | เซิร์ฟเวอร์และ client ไม่ตรงกันเรื่องอายุของ request | ปิด SSE response stream ของ request นั้น |
| เซิร์ฟเวอร์ตอบกลับหลังรับ cancellation แล้ว | client ได้ผลลัพธ์ที่มาช้าและใช้งานไม่ได้ | หยุดงานและระงับข้อความที่ตามมาเมื่อ cancellation ชนะ |
| Progress รีเซ็ตทุก deadline | งานที่ค้างยังคงอยู่ตลอดไป | คง maximum timeout แบบสัมบูรณ์แยกต่างหาก |
| ใช้ RPC id ใหม่เป็นการลบรายการซ้ำ | การเรียกเก็บเงิน, การ deploy หรือการลบทำงานสองครั้ง | เพิ่ม application idempotency key แบบถาวร |
| การตรวจ key กับ effect แยกจากกัน | worker ที่ทำงานพร้อมกันทั้งคู่เห็นว่าไม่มี key | commit การจอง key, effect record และผลลัพธ์แบบ atomic |
| ใช้ ledger ในหน่วยความจำข้าม replica | การรีสตาร์ทหรือ worker อื่นลืม commit ก่อนหน้า | ใช้ storage ร่วมแบบถาวรหรือ idempotency ฝั่งต้นทาง |
| คืนผลลัพธ์ที่เก็บไว้และแก้ไขได้โดยตรง | การแก้ไขของผู้เรียกทำให้การ replay ภายหลังเสียหาย | serialize ผลลัพธ์ที่ commit แล้วและคืนสำเนาเชิงป้องกัน |
| นำ key เดิมมาใช้กับอาร์กิวเมนต์ที่เปลี่ยน | key เดียวอ้างถึงเจตนาทางธุรกิจสองอย่าง | เก็บและเปรียบเทียบ argument fingerprint |
| คิว progress ที่ไม่มีขอบเขต | หน่วยความจำเพิ่มขึ้นเมื่อ consumer ช้า | รวมและทิ้ง progress ที่แทนที่ได้ภายในขอบเขตที่กำหนด |
| ทิ้ง final response ภายใต้แรงกดดัน | client ไม่สามารถรู้ผลของ request ได้ | สงวนความจุหรือนำ progress ออก ห้ามนำ final response ออกเด็ดขาด |
| Proxy พัก buffer SSE | Progress มาเป็นชุดหรือมาหลัง timeout | ปิด buffering และตั้งค่า timeout ของ proxy ให้เข้ากัน |
| สมมติว่า `Last-Event-ID` | client เริ่มต่อจากสถานะที่เซิร์ฟเวอร์ไม่รองรับ | รีคอนเนกต์ด้วย request ใหม่และดึงข้อมูลใหม่ |
| client ทุกตัวรีคอนเนกต์ทันที | การกู้คืนก่อให้เกิดการล่มอีกรอบ | ใช้ exponential backoff ที่มีเพดานพร้อม jitter |
| ถือว่าการรับทราบ Task เป็นการยกเลิกขั้นสุดท้าย | worker ยังทำงานต่อหลัง UI แสดงว่าหยุดแล้ว | poll Task จนกว่าจะได้สถานะสิ้นสุด |

## การเชื่อมโยงกับ capstone (Capstone Connection)

capstone ด้าน tool ecosystem ควรมองความน่าเชื่อถือเป็นหลักฐานที่รันได้จริง ไม่ใช่แค่ย่อหน้าหนึ่งในแผนภาพสถาปัตยกรรม

กำหนดให้มีผลงานต่อไปนี้:

- transcript การแข่งขันของ cancellation หนึ่งรายการสำหรับแต่ละ transport;
- ตารางการลองซ้ำสำหรับทุก mutation ที่เปิดให้ใช้งาน;
- บันทึก idempotency key และ fixture สำหรับกรณี mismatch;
- transcript ของ key เดียวกันแบบ concurrent, การตรวจการเปิดใหม่ และการตรวจ mutation alias;
- ผลลัพธ์การล้นของ buffer ที่มีขอบเขต;
- SSE header ของ reverse proxy และนโยบาย idle;
- แผนการรีคอนเนกต์ที่ระบุ method การดึงข้อมูลใหม่จากแหล่งอ้างอิง;
- trace การยกเลิก Task แบบถาวร เมื่อ capstone ใช้ Tasks

request ที่ผ่านในโปรเซสในเครื่องพิสูจน์ได้เพียงเส้นทางปกติ capstone จะพร้อมใช้งานใน production เมื่อ response ที่หาย, cancellation ที่มาช้า, consumer ที่ช้า และการรีคอนเนกต์พร้อมกันจำนวนมาก ให้ผลลัพธ์ที่กำหนดได้แน่นอน
## คำศัพท์สำคัญ (Key Terms)

| Term | Meaning |
|------|---------|
| Request cancellation | การยกเลิก MCP request ที่กำลังทำงานอยู่ |
| Cancellation race | การแข่งขันระหว่างเหตุการณ์ terminal completion กับ cancellation |
| Idle timeout | ขีดจำกัดนับจากกิจกรรม request ที่มีประโยชน์ครั้งล่าสุด |
| Maximum timeout | ขีดจำกัดสัมบูรณ์นับจากเริ่ม request ไม่ขึ้นกับความคืบหน้า |
| Idempotency key | ตัวระบุระดับแอปพลิเคชันที่กำจัดการซ้ำของ business intent หนึ่งรายการ |
| Atomic ledger | ขอบเขตที่คงทนซึ่ง commit การจอง key, บันทึก effect และ result เป็นหน่วยเดียว |
| Backpressure | การควบคุมที่ใช้เมื่อ producer ผลิตเร็วกว่า consumer รับ |
| Progress coalescing | การแทนที่ progress เก่าด้วยค่าล่าสุดที่เป็นค่าอ้างอิง |
| Refetch | การอ่านสถานะปัจจุบันใหม่หลังเกิดช่องว่างใน stream |
| Jitter | การสุ่มเพิ่มความแปรผันโดยตั้งใจ เพื่อกระจาย retry ออกไปตามเวลา |

## อ่านเพิ่มเติม (Further Reading)

- [MCP Cancellation](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/cancellation)
- [MCP Progress](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/progress)
- [MCP Streamable HTTP](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http)
- [MCP Tasks Extension](https://tasks.extensions.modelcontextprotocol.io/specification/draft/tasks)
