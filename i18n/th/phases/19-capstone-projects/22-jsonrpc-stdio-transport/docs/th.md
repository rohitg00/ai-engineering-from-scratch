# JSON-RPC 2.0 ผ่าน Newline-Delimited Stdio (JSON-RPC 2.0 Over Newline-Delimited Stdio)

> การสื่อสารระหว่าง model client กับ tool server ใช้ JSON-RPC ผ่าน stdio การเขียนมันขึ้นมาเองสักครั้งจะทำให้คุณเข้าใจว่าทุกชั้นของ framing กำลังแลกอะไรอยู่

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 13 lessons 01-07, Phase 14 lesson 01
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)
- เขียนโปรแกรมสื่อสารด้วย JSON-RPC 2.0 ที่ถูก frame เป็น newline-delimited JSON ผ่าน stdin และ stdout
- จับคู่รหัสข้อผิดพลาดมาตรฐานทั้งห้า (-32700, -32600, -32601, -32602, -32603) และแสดงผลให้ถูกความหมาย
- แยกแยะ request, response, notification และ batch ได้โดยไม่ต้องคิด envelope key ใหม่ขึ้นมา
- จัดการ parse error หนึ่งครั้งต่อหนึ่งบรรทัดโดยไม่ทำให้ stream ที่เหลือเสียไป
- สร้าง demo ที่จบการทำงานด้วยตัวเองโดยใช้ io.BytesIO เพื่อให้บทเรียนรันได้โดยไม่ต้อง spawn child process

```figure
cf-jsonrpc-frames
```

## ทำไม JSON-RPC ยังคงเป็นภาษากลาง (Why JSON-RPC stays the lingua franca)

coding agent ในปี 2026 อาจคุยกับ tool server ประมาณสิบสองตัวในหนึ่ง session แต่ละ server เป็น process แยกหรือ remote endpoint รูปแบบ wire นี้ไม่เปลี่ยนมาตั้งแต่ปี 2013 JSON-RPC 2.0 เป็นสเปกที่มีสองหน้า และมันยังอยู่ได้เพราะทางเลือกอื่น (gRPC, HTTP ต่อการเรียกแต่ละครั้ง, binary แบบกำหนดเอง) ล้วนบังคับให้ต้องแลกกับข้อจำกัดที่ JSON-RPC ไม่มี คือต้องเลือกระหว่าง streaming, batching หรือการผูกติดกับ transport JSON-RPC มีความสมมาตรข้าม stdio, socket, websocket และ HTTP และ client สามารถควบคุม server ที่ไม่เคยเห็นมาก่อนได้ หากทั้งสองฝ่ายทำตามสเปก

บทเรียนนี้สร้างเวอร์ชัน stdio Newline-delimited JSON คือแต่ละ request เป็นหนึ่งบรรทัด และแต่ละ response ก็เป็นหนึ่งบรรทัด ขอบเขตของ transport คือ `\n`

## รูปร่างของ wire (The wire shape)

มี envelope อยู่สี่รูปแบบ client ส่งสองแบบ และ server ส่งอีกสองแบบ

```mermaid
sequenceDiagram
    participant Client
    participant Server
    Client->>Server: request {jsonrpc:"2.0", id:7, method:"foo", params:{...}}
    Server-->>Client: success {jsonrpc:"2.0", id:7, result:{...}}
    Client->>Server: notification {jsonrpc:"2.0", method:"bar", params:{...}} (no id)
    Note over Server: no response for notifications
    Client->>Server: request that fails
    Server-->>Client: error {jsonrpc:"2.0", id:7 or null, error:{code, message, data?}}
```

notification ไม่มี `id` และ server ต้องไม่ตอบกลับ หาก server ส่ง response กลับมาให้ notification client ก็ไม่มีทางผูกมันเข้ากับจุดที่เรียกได้ กฎข้อเดียวนี้ทำให้การคำนวณ framing เรียบง่าย

batch คือ JSON array ของ request หรือ notification server จะตอบกลับเป็น array ของ response ตามลำดับใดก็ได้ โดยหนึ่งรายการต่อหนึ่ง entry ที่ไม่ใช่ notification หาก entry ทุกตัวใน batch เป็น notification server จะไม่ส่งอะไรกลับเลย

## รหัสข้อผิดพลาดทั้งห้า (The five error codes)

```text
-32700  Parse error      JSON could not be parsed
-32600  Invalid Request  Envelope shape is wrong
-32601  Method not found
-32602  Invalid params
-32603  Internal error
```

รหัสระหว่าง -32000 ถึง -32099 สงวนไว้สำหรับข้อผิดพลาดที่ server กำหนดเอง ส่วนที่เหลือเป็นของ application บทเรียนนี้ยึดอยู่กับห้ารหัสหลัก หาก handler ของคุณ raise exception transport จะห่อมันด้วย -32603 และใส่ชื่อ exception class ไว้ใน `data.exception`

parse error มีกฎพิเศษ `id` ในการตอบกลับจะเป็น `null` เพราะ request ยังไม่ถูก parse มากพอที่จะดึง id ออกมาได้

## Newline framing และ demo ด้วย BytesIO (Newline framing and the BytesIO demo)

transport อ่านทีละหนึ่งบรรทัด บรรทัดคือไบต์ทั้งหมดจนถึงและรวม `\n` หากบรรทัดใด parse ไม่ได้ transport จะเขียน response -32700 พร้อม `id: null` แล้วทำงานต่อ stream ไม่ได้เสียหาย และบรรทัดถัดไปจะถูก parse ใหม่ทั้งหมด

สำหรับบทเรียนนี้ เราห่อคู่ `io.BytesIO` ให้เป็น stdin และ stdout server จะอ่าน request ไปจนถึง EOF เขียน response ให้แต่ละรายการ แล้วก็จบ client จะอ่าน response กลับมา ไม่มีการ spawn process ไม่มี timeout พฤติกรรมของ transport เหมือนกับ subprocess pipe จริงทุกประการ เพราะอินเทอร์เฟซ `io` ของ Python นำเสนอสัญญา `.readline()` และ `.write()` แบบเดียวกัน

## การส่งต่อเมธอด (Method Dispatch)

transport ไม่รู้ว่ามี method อะไรบ้าง มันส่งต่องานให้ callable `handler(method, params)` ที่ harness จัดหาให้ handler จะคืนค่า result หรือ raise exception ก็ได้ มี exception class สามตัวที่แสดงรหัสเฉพาะออกมา

```text
MethodNotFound -> -32601
InvalidParams  -> -32602
Anything else  -> -32603 with exception name in data
```

transport ไม่เคยเห็น tool registry เลย registry อยู่หลัง handler นี่คือการแบ่งชั้นที่เราต้องการ transport พูดภาษา JSON-RPC ส่วน registry พูดภาษารูปร่างของ tool และ dispatcher (บทเรียนที่ยี่สิบสาม) เป็นตัวเชื่อมทั้งสองเข้าด้วยกัน

## พฤติกรรมของ stream เมื่อเกิด error (Stream behavior on errors)

```text
client writes              server reads             server writes
---------------            -----------              -------------
{...valid request...}      parses ok                {...response, id matches...}
{...broken json...         parse fails              {id:null, error: -32700}
{...valid request...}      parses ok                {...response, id matches...}
{...missing method...}     invalid envelope         {id:X, error: -32600}
```

บรรทัด JSON ที่เสียไม่ทำให้ loop หยุด field `method` ที่หายไปก็ไม่ทำให้ loop หยุด exception จาก handler ก็เช่นกัน transport จะอ่านต่อไปจนถึง EOF

## Notification และ flow ที่ไม่สมมาตร (Notifications and asymmetric flows)

notification คือการส่งแบบ fire-and-forget harness ใช้ notification สำหรับ event ความคืบหน้า สัญญาณยกเลิก และบรรทัด log นี่คือวิธีที่ tool ที่ใช้เวลานานสามารถส่งสถานะอัปเดตแบบ stream ได้โดยไม่ต้องทำ round-trip ให้ทุกการอัปเดต

บทเรียนนี้ implement helper สำหรับ outbound notification หนึ่งตัวคือ `write_notification` server ใช้มันเพื่อส่งความคืบหน้าระหว่างที่ request ยังทำงานอยู่ demo แสดง pattern นี้: request เข้ามา handler ส่ง progress notification สองครั้ง แล้วจึงเขียน response สุดท้าย

## วิธีอ่านโค้ด (How to read the code)

`code/main.py` กำหนด `StdioTransport` ซึ่งเป็น parse helper (`parse_request`) ตัว write helper สามตัว (`write_response`, `write_error`, `write_notification`) และ dispatch loop `serve` ค่าคงที่ของรหัสข้อผิดพลาดอยู่ที่ระดับ module

`code/tests/test_transport.py` ครอบคลุมรหัสข้อผิดพลาดทั้งห้า notification (ไม่มีการเขียน response) batch (array เข้า array ออก โดย notification ถูกข้าม) JSON ที่เสีย (parse error แล้วทำงานต่อ) และ flow ที่ไม่สมมาตร ซึ่ง handler เขียน notification ระหว่างที่ call ยังทำงานอยู่

## อ่านต่อ (Going further)

transport นี้เพียงพอสำหรับบทเรียนถัดไป ระบบ transport ใน production เพิ่มอีกสามอย่าง อย่างแรกคือ correlation id field ที่คงอยู่ผ่านการ forward (`id` ของคุณทำหน้าที่นี้อยู่แล้ว แต่ใน mesh คุณต้องมี trace id ชั้นนอกด้วย) อย่างที่สองคือช่องทางยกเลิก (notification อย่าง `$/cancelRequest` ที่มี id ของ call ที่กำลังทำงานอยู่) และอย่างสุดท้ายคือ content-type negotiation handshake เพื่อให้ socket เดียวกันพูดได้ทั้ง JSON-RPC และ Streamable HTTP สิ่งเหล่านี้ไม่ได้เปลี่ยน wire เพียงแต่เพิ่ม metadata เข้ามา
