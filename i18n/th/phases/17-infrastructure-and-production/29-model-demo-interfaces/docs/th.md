# การสาธิตโมเดลผ่านอินเทอร์เฟซ — จากฟังก์ชันสู่แอปที่แชร์ได้ (Model Demo Interfaces — From a Function to a Shareable App)

> การสาธิตโมเดลมีสัญญาเพียงข้อเดียว คือ input, การเรียกโมเดล และ output ก่อนแชร์ลิงก์ ให้กำหนดขีดจำกัดให้แต่ละส่วน

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 11 · 13 (Building a Production LLM Application), Phase 17 · 08 (Inference Metrics), Phase 17 · 19 (AI Gateways)
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- เขียนสัญญาของการสาธิตที่ประกอบด้วย input, การเรียกโมเดล และ output พร้อมขีดจำกัดของแต่ละส่วน
- เขียนแอป HTTP ด้วย standard library ที่มีหน้า HTML หนึ่งหน้า endpoint แบบ JSON หนึ่งตัว และ endpoint แบบ Server-Sent Events หนึ่งตัว
- ตรวจสอบ input ตามลำดับต้นทุน และคืนข้อผิดพลาดในรูปแบบ JSON ที่บอกผู้ใช้ว่าควรทำอะไรต่อ
- ป้องกันการสาธิตแบบสาธารณะด้วย token bucket ต่อไคลเอนต์ โควตาการใช้งานรายวัน และ access token แบบเลือกใช้ได้
- เขียน request log ที่ไม่เก็บข้อความ input และไม่เก็บ address ของไคลเอนต์
- เปรียบเทียบการสาธิตด้วย standard library กับสองเวอร์ชันที่ใช้ framework และระบุสัญญาณที่บอกว่าการสาธิตต้องกลายเป็นผลิตภัณฑ์

## ปัญหา (The Problem)

โมเดลของคุณทำงานได้ดีใน notebook แต่ตอนนี้ผู้ตรวจต้องการลองใส่ input สิบรายการ และลูกค้าต้องการดูผลลัพธ์หนึ่งรายการบนโทรศัพท์ ไม่มีใครในสองกลุ่มนี้จะเปิด notebook ของคุณ

เซลล์ใน notebook ไม่มีขีดจำกัดของ input และไม่มีการแสดงความคืบหน้า ข้อผิดพลาดที่เกิดขึ้นคือ stack trace ที่มีแค่คุณที่อ่านออก นอกจากนี้ มันยังทำงานด้วย credential และงบประมาณของคุณ ถ้าคุณนำเซลล์นี้ไปไว้หลัง URL สาธารณะโดยไม่แก้ไขอะไร คุณควรคาดว่าจะเจอปัญหาดังนี้:

- ผู้ใช้วางเอกสารขนาด 40,000 ตัวอักษร การเรียกโมเดลใช้เวลาหนึ่งนาทีแล้วล้มเหลวพร้อม stack trace
- สคริปต์ตัวหนึ่งส่ง 500 request ในหนึ่งนาที และทุก request คือการเรียกโมเดลที่มีค่าใช้จ่าย
- หน้าเว็บไม่แสดงอะไรเลยเป็นเวลาแปดวินาที ผู้ใช้จึงกดปุ่มซ้ำอีกสี่ครั้ง
- server log เก็บทุก input รวมถึง input ที่มีหมายเลขบัญชีของลูกค้า

อินเทอร์เฟซสำหรับการสาธิตป้องกันปัญหาเหล่านี้ได้ด้วยโค้ดจำนวนไม่มาก บทเรียนนี้สร้างอินเทอร์เฟซด้วย standard library ของ Python เพื่อให้คุณเห็นทุกส่วน จากนั้นจะสร้างการสาธิตเดียวกันด้วย framework ยอดนิยมสองตัว และเปรียบเทียบว่าแต่ละตัวทำอะไรโดยค่าเริ่มต้นบ้าง
## แนวคิด (The Concept)

### เดโมคือสัญญา

เดโมทุกตัวมีสามส่วน อินพุตคือสิ่งที่ผู้ใช้ส่งเข้ามาได้ การเรียกโมเดลคือขั้นที่เปลี่ยนอินพุตให้เป็น output เอาต์พุตคือสิ่งที่ผู้ใช้เห็น และรวมถึงข้อผิดพลาดด้วย

เขียนสัญญานี้ลงไว้ก่อนเขียนหน้าเว็บ:

| ส่วน | คำถามที่ต้องตอบ | คำตอบในบทเรียนนี้ |
|------|--------------------|-----------------------|
| อินพุต | เป็นชนิดอะไร ขนาดเท่าไร มีอักขระอะไรได้บ้าง | สตริงความยาว 1 ถึง 500 อักขระ และไม่มีอักขระควบคุม |
| การเรียกโมเดล | หนึ่งครั้งใช้เวลาเท่าไร และมีค่าใช้จ่ายเท่าไร | โมเดลคีย์เวิร์ดแบบง่ายที่ทำงานเสร็จภายในไม่ถึงหนึ่งมิลลิวินาที และไม่มีค่าใช้จ่าย |
| เอาต์พุต | ผู้ใช้เห็นอะไรเมื่อสำเร็จและเมื่อล้มเหลว | ป้ายกำกับ คะแนน และคำตอบ หรือข้อผิดพลาดในรูปแบบ JSON พร้อมคำแนะนำ |

สมุดโน้ตไม่มีขีดจำกัดให้ทั้งสามส่วนนี้ เดโมต้องกำหนดขีดจำกัดให้แต่ละส่วน และเซิร์ฟเวอร์จะใช้ขีดจำกัดเหล่านี้กับทุกไคลเอนต์

```mermaid
flowchart LR
  Page[HTML form] --> Size[Body size check]
  Size --> Token[Access token check]
  Token --> Bucket[Token bucket per client]
  Bucket --> Valid[Input validation]
  Valid --> Cap[Daily usage cap]
  Cap --> Model[Model call]
  Model --> Reply[JSON reply or token events]
  Size -.->|413| Err[JSON error with a hint]
  Token -.->|401| Err
  Bucket -.->|429| Err
  Valid -.->|422| Err
  Cap -.->|503| Err
```

การตรวจสอบจะทำตามลำดับค่าใช้จ่าย คำขอที่ไม่ถูกต้องจะหยุดที่การตรวจสอบแรกที่ไม่ผ่าน ทำให้เซิร์ฟเวอร์แทบไม่เสียทรัพยากรเลย การเรียกโมเดลอยู่ท้ายสุดเพราะเป็นขั้นตอนเดียวที่มีค่าใช้จ่ายจริง

### ตรวจสอบก่อนที่โมเดลจะทำงาน

เบราว์เซอร์ตรวจอินพุตได้ก่อนส่งอะไรออกไป แอตทริบิวต์ `maxlength` และ `required` บน text area ให้ผลตอบรับแก่ผู้ใช้โดยไม่ต้องเรียกเครือข่าย การตรวจสอบเหล่านี้ช่วยเฉพาะผู้ใช้ที่ตั้งใจดีเท่านั้น ไคลเอนต์ใดก็ส่งคำขอได้โดยไม่ผ่านหน้าเว็บ ดังนั้นเซิร์ฟเวอร์ต้องตรวจซ้ำทุกข้อ

เรียงการตรวจสอบฝั่งเซิร์ฟเวอร์ตามค่าใช้จ่าย:

1. อ่านส่วนหัว `Content-Length` ปฏิเสธ body ที่ใหญ่เกินขีดจำกัดก่อนอ่าน body
2. แยกวิเคราะห์ JSON body ปฏิเสธ body ที่ไม่ใช่ JSON object
3. ตรวจสอบฟิลด์ ปฏิเสธข้อความว่าง ข้อความที่ยาวเกินขีดจำกัด และอักขระควบคุม
4. เรียกโมเดลเฉพาะคำขอที่ผ่านการตรวจสอบทุกข้อ

| การตรวจสอบที่ไม่ผ่าน | HTTP status | Error code |
|--------------|-------------|------------|
| ไม่มีส่วนหัว `Content-Length` | 411 Length Required | `length_required` |
| `Content-Length` ไม่ใช่ตัวเลข | 400 Bad Request | `bad_length` |
| Body เกิน 4,096 ไบต์ | 413 Content Too Large | `body_too_large` |
| Body ขาดหายไปก่อนที่ไบต์ `Content-Length` จะมาถึงครบ | 408 Request Timeout | `request_timeout` |
| Content type ไม่ใช่ JSON | 415 Unsupported Media Type | `unsupported_media_type` |
| Body ไม่ใช่ JSON object | 400 Bad Request | `bad_json` |
| ข้อความหายไป ว่าง ยาวเกิน หรือมีอักขระควบคุม | 422 Unprocessable Content | `missing_text`, `empty_text`, `text_too_long`, `control_characters` |

RFC 9110 นิยามรหัสสถานะเหล่านี้และชื่อของแต่ละรหัส

ตัวอย่างเป็นส่วนหนึ่งของการออกแบบอินพุต ตัวอย่างแสดงให้ผู้ใช้เห็นว่าอินพุตที่ดีหน้าตาเป็นอย่างไร และยังให้ผู้ตรวจทานมีเทสต์ที่กดเพียงครั้งเดียว เลือกตัวอย่างหนึ่งตัวสำหรับแต่ละคลาสของ output เดโมนี้มีตัวอย่างเชิงบวก เชิงลบ และเป็นกลางอย่างละหนึ่งตัว

### แสดงให้เห็นว่าโมเดลกำลังทำงาน

การเรียกโมเดลอาจใช้เวลาหลายวินาที ถ้าไม่มีผลตอบรับ ผู้ใช้จะแยกไม่ออกว่าโมเดลช้าหรือหน้าเว็บเสีย ผู้ใช้ที่ไม่เห็นการเปลี่ยนแปลงอาจกดซ้ำ ซึ่งทำให้เซิร์ฟเวอร์ต้องรับคำขอที่มีค่าใช้จ่ายครั้งที่สอง

หน้าเว็บในบทเรียนนี้ให้ผลตอบรับสี่แบบ:

- ปิดปุ่มส่งขณะที่คำขอกำลังทำงาน
- แสดงเวลาที่ผ่านไปและอัปเดตทุก 100 มิลลิวินาที
- แสดงเวลาถึงโทเค็นแรก (time to first token) เมื่อโทเค็นแรกมาถึง
- แสดงเวลารวมเมื่อคำขอสิ้นสุด

เมื่อคุณศึกษา [inference metrics](../../08-inference-metrics-goodput/) time to first token (TTFT) เป็นเมตริกฝั่งเซิร์ฟเวอร์ หน้าเดโมแสดงตัวเลขเดียวกันให้ผู้ใช้ดู โดยวัดในเบราว์เซอร์

### ส่ง output เป็นสตรีม

โมเดลภาษาสร้างคำตอบทีละโทเค็น ถ้าเซิร์ฟเวอร์รอจนถึงโทเค็นสุดท้าย ผู้ใช้ต้องรอการสร้างทั้งหมดให้เสร็จ ถ้าเซิร์ฟเวอร์ส่งแต่ละโทเค็นทันทีที่พร้อม ผู้ใช้จะเริ่มอ่านได้หลังโทเค็นแรก

Server-Sent Events (SSE) เป็นรูปแบบมาตรฐานสำหรับเรื่องนี้ response มี content type `text/event-stream` แต่ละ event คือกลุ่มของบรรทัด `event:` และ `data:` และบรรทัดว่างหนึ่งบรรทัดจบ event นั้น มาตรฐาน WHATWG HTML นิยามรูปแบบนี้

```text
event: token
data: {"index":0,"text":"Label:"}

event: token
data: {"index":1,"text":" positive."}

event: done
data: {"label":"positive","score":1.0,"tokens":11}
```

เบราว์เซอร์มีอินเทอร์เฟซ `EventSource` สำหรับ SSE แต่ส่งได้เฉพาะคำขอ GET คำขอ GET ใส่อินพุตไว้ใน URL และเว็บเซิร์ฟเวอร์กับ proxy จะบันทึก URL ลงใน access log เดโมนี้จึงส่งคำขอ POST พร้อม JSON body แทน หน้าเว็บอ่าน response ด้วย `fetch()` และ `response.body.getReader()` และแยกวิเคราะห์รูปแบบ event เอง

สตรีมมีปัญหาอย่างหนึ่งที่การตอบกลับ JSON ก้อนเดียวไม่มี เซิร์ฟเวอร์ส่งสถานะ 200 ก่อนโทเค็นแรก ถ้าโมเดลล้มเหลวหลังจากนั้น เซิร์ฟเวอร์เปลี่ยนสถานะไม่ได้ ดังนั้นเซิร์ฟเวอร์จึงส่ง event `error` ไปในสตรีม และหน้าเว็บแสดง event นั้นเป็นข้อผิดพลาด

เมื่อคุณสร้าง [production LLM application](../../../11-llm-engineering/13-production-app/) เฟรมเวิร์กจะส่งโทเค็นผ่าน SSE ให้คุณ บทเรียนนี้เขียนโปรโตคอลเดียวกันด้วยมือ เพื่อให้คุณเห็นทุกบรรทัดที่เซิร์ฟเวอร์ส่ง

### เขียนข้อผิดพลาดที่ผู้ใช้นำไปทำต่อได้

ข้อความแสดงข้อผิดพลาดมีหน้าที่สองอย่าง คือบอกผู้ใช้ว่าเกิดอะไรขึ้น และบอกผู้ใช้ว่าต้องทำอะไรต่อ stack trace ไม่ทำหน้าที่ใดเลยสำหรับคนแปลกหน้า

ข้อผิดพลาดทุกตัวในเดโมนี้มีโครงสร้าง JSON เดียวกัน:

```json
{
  "error": {
    "code": "text_too_long",
    "message": "The text has 812 characters. The limit is 500.",
    "hint": "Shorten the text to 500 characters or fewer.",
    "request_id": "a8f3c2b435e3"
  }
}
```

- `code` คือชื่อที่คงที่ โค้ดฝั่งไคลเอนต์และเทสต์จะเทียบกับค่านี้
- `message` บอกข้อเท็จจริง พร้อมตัวเลขที่ผู้ใช้ต้องการ
- `hint` ให้ผู้ใช้มีการกระทำหนึ่งอย่าง
- `request_id` เชื่อมรายงานของผู้ใช้เข้ากับ log record หนึ่งรายการ

RFC 9457 นิยามรูปแบบข้อผิดพลาดมาตรฐานสำหรับ HTTP API ที่เรียกว่า problem details เดโมนี้ใช้รูปแบบที่เล็กกว่าเพื่อจุดประสงค์เดียวกัน ใช้ RFC 9457 เมื่อทีมอื่นเรียก API ของคุณ

### แชร์เดโมสาธารณะอย่างปลอดภัย

ลิงก์สาธารณะเปลี่ยนว่าใครส่งคำขอได้บ้าง วางการควบคุมหนึ่งอย่างสำหรับความเสี่ยงแต่ละข้อ:

| ความเสี่ยง | การควบคุมในเดโมนี้ | การควบคุมสำหรับผู้ใช้จำนวนมากขึ้น |
|------|----------------------|-------------------------------|
| ไคลเอนต์หนึ่งส่งคำขอมากเกินไป | Token bucket ต่อไคลเอนต์ พร้อม 429 และ `Retry-After` | จำกัดต่อผู้ใช้หลังลงชื่อเข้าใช้ |
| คนแปลกหน้าพบลิงก์ | Access token แบบไม่บังคับในส่วนหัว `Authorization` | Single sign-on ผ่าน identity provider |
| ค่าใช้จ่ายรวมเพิ่มขึ้นโดยไม่มีขีดจำกัด | เพดานการใช้งานรายวัน พร้อม 503 และ `Retry-After` | จำกัดค่าใช้จ่ายและการแจ้งเตือนที่ model provider |
| อินพุตที่ใหญ่มากหรือผิดปกติ | จำกัดขนาด body จำกัดความยาวข้อความ ตรวจอักขระควบคุม | การกลั่นกรองเนื้อหาทั้งอินพุตและเอาต์พุต |
| Log เก็บอินพุตส่วนตัว | Record ที่มีความยาวของอินพุตและ keyed hash ของไคลเอนต์ | ระยะเวลาเก็บรักษาและการควบคุมการเข้าถึง log |

Token bucket ใช้สองตัวเลข ความจุคือการระเบิดคำขอที่ใหญ่ที่สุดที่ไคลเอนต์หนึ่งส่งได้ อัตราการเติมคืออัตราคำขอในระยะยาว แต่ละคำขอใช้หนึ่งโทเค็น และ bucket เติมโทเค็นอย่างต่อเนื่องจนถึงความจุ:

```text
tokens = min(capacity, tokens + refill_rate * seconds_since_last_request)
accept the request if tokens >= 1, then subtract 1
```

เมื่อ bucket ว่าง เซิร์ฟเวอร์ตอบ `429 Too Many Requests` RFC 6585 นิยามสถานะ 429 และอนุญาตให้เซิร์ฟเวอร์เพิ่มส่วนหัว `Retry-After` เดโมนี้ใส่ส่วนหัวนี้เสมอ โดยมีจำนวนวินาทีจนถึงโทเค็นถัดไป หน้าเว็บอ่านส่วนหัวและปิดปุ่มไว้ตลอดช่วงเวลานั้น

เดโมใช้ IP address ของไคลเอนต์เป็นคีย์ของ bucket หลัง reverse proxy คำขอทุกคำขอจะมาจากที่อยู่ของ proxy ทำให้ผู้ใช้ทุกคนใช้ bucket เดียวกัน ในกรณีนั้นให้อ่านที่อยู่ของไคลเอนต์จากส่วนหัวที่ proxy ของคุณเองตั้งค่า อย่าเชื่อส่วนหัวนั้นจากแหล่งอื่น เพราะไคลเอนต์สามารถใส่ค่าอะไรก็ได้ลงในส่วนหัวนั้น

เมื่อคุณศึกษา [AI gateways](../../19-ai-gateways/) gateway ใช้ rate limit ต่อ tenant เดโมต้องการการควบคุมเดียวกันในขนาดที่เล็กกว่า rate limit ควบคุมแต่ละไคลเอนต์ แต่ไม่ได้ควบคุมยอดรวม ไคลเอนต์หนึ่งร้อยรายที่แต่ละรายไม่เกินขีดจำกัดยังสามารถใช้งบประมาณทั้งหมดได้ เพดานการใช้งานนับการเรียกโมเดลทั้งหมดในหนึ่งวัน และปฏิเสธการเรียกเมื่อถึงจำนวนที่กำหนดไว้

Log ต้องการการดูแลเหมือนอินพุต handler `http.server` ค่าเริ่มต้นเขียน IP address ของไคลเอนต์และ request line ไปยัง standard error ถ้าอินพุตอยู่ใน URL อินพุตก็จะไปอยู่ใน log เดโมนี้แทนที่บรรทัด log นั้น แต่ละคำขอเขียน record หนึ่งรายการที่มี route, status, error code, latency และความยาวของอินพุต IP address ของไคลเอนต์จะกลายเป็น keyed hash จึงนับคำขอต่อไคลเอนต์ได้โดยไม่ต้องเก็บ address นั้น

บอกผู้ใช้ว่าคุณเก็บอะไรไว้ หน้าเดโมระบุว่าเซิร์ฟเวอร์เก็บความยาวของข้อความ และไม่เก็บตัวข้อความเอง

### เมื่อเดโมกลายเป็นผลิตภัณฑ์

เดโมให้บริการคนที่รู้จักในเซสชันสั้น ๆ จากโปรเซสเดียว สัญญาณเหล่านี้บอกว่าเดโมได้กลายเป็นผลิตภัณฑ์แล้ว:

- มีคนนอกทีมใช้ทุกสัปดาห์
- มีคนขอเป้าหมาย uptime หรือรายงานว่าระบบล่ม
- ผู้ใช้ขอลงชื่อเข้าใช้ บันทึกผลลัพธ์ หรือดูประวัติ
- ค่าโมเดลรายสัปดาห์กลายเป็นรายการหนึ่งในงบประมาณ
- อินพุตมีข้อมูลที่อยู่ภายใต้สัญญาหรือกฎหมาย

| คุณสมบัติ | เดโม | ผลิตภัณฑ์ |
|----------|------|---------|
| ผู้ใช้ | คนที่รู้จัก เซสชันสั้น | คนที่ไม่รู้จัก ใช้ทุกวัน |
| สถานะ | ไม่มี | บัญชี ประวัติ ผลลัพธ์ที่บันทึกไว้ |
| ความพร้อมใช้งาน | ทำเต็มที่ในโปรเซสเดียว | เป้าหมายที่เขียนไว้ replica และเจ้าของที่อยู่เวรรับผิดชอบ |
| การควบคุมค่าใช้จ่าย | เพดานการใช้งานรายวันหนึ่งค่า | โควตาต่อผู้ใช้และการเรียกเก็บเงิน |
| การสังเกตการณ์ | หนึ่ง log record ต่อคำขอ | Trace เมตริก และการแจ้งเตือน |

เมื่อเห็นสัญญาณเหล่านี้ ให้ย้ายเดโมไปยังสแต็กโปรดักชันจากบทเรียน production LLM application สแต็กนั้นเพิ่มการยืนยันตัวตนจริง โมเดลสำรอง tracing และการติดตามค่าใช้จ่ายต่อผู้ใช้

```figure
demo-token-bucket
```
## สร้างมันขึ้นมา (Build It)

โค้ดทั้งหมดอยู่ในไฟล์เดียว `code/main.py` และไม่มี dependency นอกเหนือจาก standard library รันการทดสอบตัวเองก่อนเป็นอันดับแรก:

```bash
python3 code/main.py
npx tsx code/main.ts
```

การทดสอบตัวเองจะตรวจสอบ validator, token bucket, รูปแบบของ stream และการสื่อสาร HTTP แบบ round trip จริงหนึ่งครั้ง โดยจะเปิดเซิร์ฟเวอร์บนพอร์ตที่ว่าง ส่ง request สามครั้ง แล้วหยุดเซิร์ฟเวอร์และจบการทำงาน เปิดเซิร์ฟเวอร์สำหรับเบราว์เซอร์เฉพาะตอนที่คุณต้องการใช้งานจริงเท่านั้น:

```bash
python3 code/main.py --serve
npx tsx code/main.ts --serve
```

เปิด `http://127.0.0.1:8000` ในเบราว์เซอร์ กด Ctrl+C เพื่อหยุดเซิร์ฟเวอร์

### ขั้นที่ 1: การเรียกโมเดล

โมเดลในที่นี้เป็นตัวนับคำสำคัญแบบง่าย ๆ ใช้จัดป้ายข้อความว่าเป็นเชิงบวก เชิงลบ หรือกลาง และยังสร้างคำตอบสั้น ๆ ทีละ token อีกด้วย

```python
def classify(text):
    words = WORD_RE.findall(text.lower())
    positive = sum(1 for word in words if word in POSITIVE)
    negative = sum(1 for word in words if word in NEGATIVE)
    score = (positive - negative) / max(1, positive + negative)
    if score > 0:
        label = "positive"
    elif score < 0:
        label = "negative"
    else:
        label = "neutral"
    return {"label": label, "score": round(score, 3), "positive_cues": positive,
            "negative_cues": negative, "words": len(words)}


def generate(text):
    result = classify(text)
    reply = (
        f"Label: {result['label']}. Positive cues: {result['positive_cues']}. "
        f"Negative cues: {result['negative_cues']}. Words read: {result['words']}."
    )
    parts = reply.split(" ")
    yield parts[0]
    for part in parts[1:]:
        yield " " + part
```

โมเดลจริงจะมาแทนที่ `generate` เท่านั้น ไม่มีส่วนอื่นต้องเปลี่ยน ให้ใส่การเรียก API หรือโมเดลในเครื่องไว้ในฟังก์ชันนั้น และคงรูปแบบ signature ไว้: รับ string เข้าไป แล้วส่ง token ออกมา validator, ขีดจำกัด และหน้าเว็บจะยังเหมือนเดิม

### ขั้นที่ 2: การตรวจสอบและการตอบกลับเมื่อเกิดข้อผิดพลาด

มี exception class เดียวที่บรรจุข้อผิดพลาดทุกแบบ โดยเก็บ HTTP status, code ที่คงที่, message, hint และ response header ที่เป็นตัวเลือกเพิ่มเติม

```python
class DemoError(Exception):
    def __init__(self, status, code, message, hint, headers=None):
        super().__init__(message)
        self.status = status
        self.code = code
        self.message = message
        self.hint = hint
        self.headers = dict(headers or {})


def validate_text(payload, max_chars=MAX_CHARS):
    if "text" not in payload:
        raise DemoError(422, "missing_text", 'The field "text" is missing.', 'Add a "text" field with your input.')
    text = payload["text"]
    if not isinstance(text, str):
        raise DemoError(422, "text_not_string", 'The field "text" is not a string.', "Send the input as a string.")
    text = text.strip()
    if not text:
        raise DemoError(422, "empty_text", "The text is empty.", "Type a sentence or pick an example.")
    if len(text) > max_chars:
        raise DemoError(422, "text_too_long", f"The text has {len(text)} characters. The limit is {max_chars}.",
                        f"Shorten the text to {max_chars} characters or fewer.")
    if CONTROL_RE.search(text):
        raise DemoError(422, "control_characters", "The text contains control characters.",
                        "Remove the hidden characters, then send the text again.")
    return text
```

validator จะตัดช่องว่างด้านหน้าและด้านหลังออกก่อน ดังนั้นข้อความที่มีแต่ช่องว่างจะถูกนับว่าว่างเปล่า และ hint จะบอกผู้ใช้ว่าต้องพิมพ์อะไร `check_body_size` และ `parse_json_body` ใช้รูปแบบเดียวกันสำหรับกรณี 411, 413, 415 และ 400 `error_body` แปลง `DemoError` ใด ๆ ให้เป็นโครงสร้าง JSON ตามที่อธิบายไว้ในส่วนแนวคิด

### ขั้นที่ 3: Token bucket

```python
class TokenBucket:
    def __init__(self, capacity, refill_per_second, now):
        if capacity < 1:
            raise ValueError("capacity must be at least 1")
        if refill_per_second <= 0:
            raise ValueError("refill_per_second must be positive")
        self.capacity = float(capacity)
        self.refill_per_second = float(refill_per_second)
        self.tokens = float(capacity)
        self.updated = now

    def take(self, now, cost=1.0):
        elapsed = max(0.0, now - self.updated)
        self.tokens = min(self.capacity, self.tokens + elapsed * self.refill_per_second)
        self.updated = now
        if self.tokens >= cost:
            self.tokens -= cost
            return 0.0
        return (cost - self.tokens) / self.refill_per_second
```

`take` คืนค่า 0.0 เมื่อยอมรับ request หากไม่ยอมรับ จะคืนจำนวนวินาทีที่ต้องรอจนกว่า bucket จะมี token เพียงพอ เซิร์ฟเวอร์จะปัดค่านั้นขึ้นและส่งไปใน `Retry-After`

`RateLimiter` เก็บ bucket หนึ่งอันต่อหนึ่ง client ไว้ใน `OrderedDict` ใช้ lock ป้องกัน dictionary เพราะ `ThreadingHTTPServer` จัดการแต่ละ request ในเธรดของตัวเอง เมื่อ dictionary มีมากกว่า `max_clients` รายการ limiter จะลบ client ที่มี request เก่าที่สุดออก client ที่ถูกลบจะได้ bucket เต็มในการ request ครั้งถัดไป ตั้งค่า `max_clients` ให้สูงกว่าจำนวน client ที่ใช้งานอยู่ที่คุณคาดไว้

limiter รับอาร์กิวเมนต์ `clock` การทดสอบส่ง `FakeClock` เข้ามา ทำให้เทสต์เลื่อนเวลาไปข้างหน้าสิบวินาทีได้โดยไม่ต้องรอ `UsageCap` ใช้รูปแบบ clock เดียวกันสำหรับยอดรวมรายวัน โดยนับการเรียกในช่วงเวลาคงที่ 86,400 วินาที และคืนจำนวนวินาทีจนถึงช่วงถัดไปเมื่อจำนวนเต็มแล้ว

### ขั้นที่ 4: Stream

```python
def sse_event(event, data):
    payload = json.dumps(data, separators=(",", ":"), ensure_ascii=False)
    return f"event: {event}\ndata: {payload}\n\n".encode("utf-8")


def stream_events(text, generate_fn=generate, delay=0.0, sleep=time.sleep):
    count = 0
    try:
        for token in generate_fn(text):
            yield sse_event("token", {"index": count, "text": token})
            count += 1
            if delay:
                sleep(delay)
    except Exception:
        yield sse_event("error", MODEL_ERROR)
        return
    result = classify(text)
    yield sse_event("done", {"label": result["label"], "score": result["score"], "tokens": count})
```

`json.dumps` เขียนการขึ้นบรรทัดใหม่ภายใน string เป็นอักขระสองตัว `\n` ดังนั้นแต่ละ event จะมีบรรทัด data เพียงบรรทัดเดียวโดยไม่มี newline ดิบอยู่ข้างใน newline ดิบใน data จะทำให้รูปแบบ event เสียหาย

generator จับข้อผิดพลาดจากโมเดลและส่ง event `error` เพราะเซิร์ฟเวอร์ส่ง status line ไปแล้ว อาร์กิวเมนต์ `delay` และ `sleep` ทำให้ stream ช้าลงสำหรับเบราว์เซอร์ และทำให้เทสต์ทำงานเร็วขึ้น

### ขั้นที่ 5: Request handler

`DemoHandler` สืบทอดจาก `BaseHTTPRequestHandler` POST handler รันการตรวจสอบตามลำดับที่กล่าวไว้ในส่วนแนวคิด:

```python
def do_POST(self):
    app = self.server.app
    request_id = uuid.uuid4().hex[:12]
    client_id = self.client_address[0]
    started = time.perf_counter()
    route = self.path if self.path in self.routes else "other"
    status, code, chars = 200, None, 0
    try:
        declared = self.headers.get("Content-Length")
        try:
            if route == "other":
                raise DemoError(404, "not_found", "This endpoint does not exist.",
                                "Send requests to /api/predict or /api/stream.")
            size = check_body_size(declared, app.config.max_body_bytes)
        except DemoError:
            self.drain(int(declared) if declared and declared.isdigit() else 0)
            raise
        try:
            body = self.rfile.read(size)
        except TimeoutError:
            self.close_connection = True
            raise DemoError(408, "request_timeout", "The request body did not arrive in time.",
                            "Send the request again with the full body.") from None
        app.admit(client_id, self.headers.get("Authorization"))
        text = app.read_text(self.headers.get("Content-Type"), body)
        chars = len(text)
        app.charge()
        if route == "/api/predict":
            self.send_json(200, predict(text), request_id)
        else:
            code = self.send_stream(text, request_id)
    except DemoError as err:
        status, code = err.status, err.code
        self.send_error_json(err, request_id)
    except TimeoutError:
        status, code = 408, "request_timeout"
        self.close_connection = True
    except Exception:
        status, code = 500, "internal_error"
        self.send_error_json(DemoError(500, "internal_error", "The server failed on this request.",
                                       "Try again. Quote the request id if you report the problem."), request_id)
    finally:
        latency_ms = (time.perf_counter() - started) * 1000
        app.log.record(request_id, route, client_id, status, chars, latency_ms, code)
```

`admit` ตรวจ access token และ token bucket `charge` ตรวจโควตารายวัน ซึ่งรันเป็นลำดับสุดท้าย เพื่อให้มีเพียง request ที่ถูกต้องเท่านั้นที่นับเข้าโควตา request ทุกครั้งจะเขียน log record หนึ่งรายการในบล็อก `finally` รวมถึง request ที่ถูกปฏิเสธด้วย record จะเก็บ `route` ไว้ ไม่เก็บ path ดิบ เพราะ path อาจมี query string ที่มีข้อความของผู้ใช้อยู่

มีรายละเอียดสี่อย่างที่ช่วยป้องกันความล้มเหลวที่มองข้ามได้ง่าย:

- `timeout = 10` บน handler class จะปิดการเชื่อมต่อเมื่อ client หยุดส่งข้อมูล หากไม่มีสิ่งนี้ client ที่ประกาศ 100 ไบต์แต่ส่งมาแค่ 10 ไบต์จะจับเธรดของเซิร์ฟเวอร์ไว้ตลอดไป handler จะส่ง JSON error 408 พร้อม request id แล้วปิดการเชื่อมต่อ หาก timeout เกิดหลัง stream เริ่มแล้ว จะปิดการเชื่อมต่ออย่างเดียว เพราะ status line ถูกส่งไปแล้ว
- `log_message` คืนค่าโดยไม่มี output วิธีนี้ตัด log บรรทัดเริ่มต้นที่มี client address และ request line ออก
- `drain` อ่านและทิ้งข้อมูล body ที่ถูกปฏิเสธสูงสุด 64 KiB RFC 1122 ระบุว่า TCP จะส่ง reset เมื่อโฮสต์ปิดการเชื่อมต่อขณะมีข้อมูลที่ยังไม่ได้อ่าน client อาจจะสูญเสียคำตอบ 413 ไปได้
- `send_stream` จับ `BrokenPipeError` และปิด generator เมื่อผู้ใช้ปิดแท็บ โมเดลจะหยุดทำงาน และ request นั้นไม่มีค่าใช้จ่ายเพิ่มอีก

`BaseHTTPRequestHandler` ใช้ HTTP/1.0 เป็นค่าเริ่มต้น จุดสิ้นสุดของ body ที่ stream มาจึงเป็นช่วงเวลาที่เซิร์ฟเวอร์ปิดการเชื่อมต่อ เซิร์ฟเวอร์ที่ใช้ HTTP/1.1 จะส่ง body ด้วย chunked transfer coding เพื่อจุดประสงค์เดียวกัน

### ขั้นที่ 6: หน้าเว็บ

`render_page` ส่ง HTML document เดียวที่มี inline style และ inline script หน้าเว็บไม่โหลด script, font หรือ image จากภายนอกเลย script อ่าน stream ดังนี้:

```javascript
const reader = response.body.getReader();
const decoder = new TextDecoder();
let buffer = "";
while (true) {
  const chunk = await reader.read();
  if (chunk.done) { break; }
  buffer += decoder.decode(chunk.value, { stream: true });
  let cut = buffer.indexOf("\n\n");
  while (cut >= 0) {
    const frame = parseFrame(buffer.slice(0, cut));
    buffer = buffer.slice(cut + 2);
    cut = buffer.indexOf("\n\n");
    if (frame.event === "token") { output.textContent += frame.data.text; }
  }
}
```

chunk จากเครือข่ายอาจจบกลางคัน event ได้ reader จะเก็บส่วนที่ไม่สมบูรณ์ไว้ใน `buffer` จนกว่าบรรทัดว่างจะมาถึง

หน้าเว็บเขียน output ของโมเดลด้วย `textContent` และไม่ใช้ `innerHTML` เด็ดขาด output ของโมเดลถือเป็นข้อความที่ไม่น่าเชื่อถือ สมมติว่าหน้าเว็บแทรกคำตอบเป็น HTML และคำตอบมี element ที่มี attribute `onerror` attribute นั้นสามารถรันโค้ดในเบราว์เซอร์ของผู้ใช้ได้

เซิร์ฟเวอร์ยังส่ง header `Content-Security-Policy` พร้อม `default-src 'none'` ด้วย นโยบายนี้อนุญาตให้มี inline script และ inline style ได้อย่างละหนึ่งตัว โดยระบุด้วย SHA-256 hash ของแต่ละตัว เบราว์เซอร์จะปฏิเสธ script อื่นทุกตัว รวมถึง script ที่ผู้โจมตีแทรกเข้ามาในหน้า

```python
def csp_hash(source):
    digest = hashlib.sha256(source.encode("utf-8")).digest()
    return "'sha256-" + base64.b64encode(digest).decode("ascii") + "'"
```

### ขั้นที่ 7: รันและลองทำให้มันพัง

เริ่มเซิร์ฟเวอร์ แล้วใช้ `curl` จากอีกเทอร์มินัลหนึ่ง ส่ง request เจ็ดครั้งติดกันไปยังเซิร์ฟเวอร์ที่เพิ่งเริ่ม bucket มี token ห้าอัน และได้ token ใหม่หนึ่งอันทุก ๆ สองวินาที:

```bash
for i in 1 2 3 4 5 6 7; do
  curl -s -o /dev/null -w '%{http_code} ' -X POST http://127.0.0.1:8000/api/predict \
    -H 'Content-Type: application/json' -d '{"text": "ok"}'
done
```

```text
200 200 200 200 200 429 429
```

รอสิบวินาที แล้วส่งข้อความว่าง:

```bash
curl -s -X POST http://127.0.0.1:8000/api/predict \
  -H 'Content-Type: application/json' -d '{"text": ""}'
```

```json
{"error": {"code": "empty_text", "message": "The text is empty.", "hint": "Type a sentence or pick an example.", "request_id": "e3e3599feaea"}}
```

ดู event stream ด้วย `curl -N` ซึ่งปิดการ buffer ของ output:

```bash
curl -N -X POST http://127.0.0.1:8000/api/stream \
  -H 'Content-Type: application/json' -d '{"text": "The screen is bright."}'
```

หากต้องการให้มีการบังคับใช้ access token ให้ตั้งค่า `DEMO_ACCESS_TOKEN` ก่อนเริ่มเซิร์ฟเวอร์ หน้าเว็บจะแสดงช่องให้กรอก token

```bash
export DEMO_ACCESS_TOKEN="$(python3 -c 'import secrets; print(secrets.token_urlsafe(24))')"
echo "$DEMO_ACCESS_TOKEN"
python3 code/main.py --serve
npx tsx code/main.ts --serve
```

รันเทสต์:

```bash
python3 -m unittest discover -s code/tests -v
```

เทสต์ HTTP เปิดเซิร์ฟเวอร์บนพอร์ต 0 เพื่อให้ระบบปฏิบัติการเลือกพอร์ตที่ว่างให้ `tearDown` หยุดเซิร์ฟเวอร์และตรวจว่าเธรดของมันจบการทำงานแล้ว

## ใช้งานมัน (Use It)

มี Python framework สองตัวที่สร้าง demo ประเภทเดียวกันได้ด้วยโค้ดที่น้อยกว่า ได้แก่ Gradio และ Streamlit ตัวอย่างทั้งสองด้านล่างต่างก็ import contract จาก `main.py` ดังนั้น validator และโมเดลจึงยังเหมือนเดิม คุณไม่จำเป็นต้องใช้ framework ใดเลยเพื่อรัน `main.py` หรือเทสต์

### Component รอบ ๆ หนึ่งฟังก์ชัน

Gradio ห่อหุ้มหนึ่งฟังก์ชัน Python ด้วยหน้าเว็บ component สำหรับ input และ output ใช้อธิบาย contract และ generator function ส่ง output บางส่วนออกมา

```python
import os

import gradio as gr

from main import EXAMPLES, MAX_CHARS, DemoError, classify, generate, validate_text


def label_text(text):
    try:
        clean = validate_text({"text": text})
    except DemoError as err:
        raise gr.Error(f"{err.message} {err.hint}")
    label = classify(clean)["label"]
    reply = ""
    for token in generate(clean):
        reply += token
        yield reply, label


demo = gr.Interface(
    fn=label_text,
    inputs=gr.Textbox(label="Text to label", lines=5, max_length=MAX_CHARS),
    outputs=[gr.Textbox(label="Reply"), gr.Textbox(label="Label")],
    examples=list(EXAMPLES),
    flagging_mode="never",
)

if __name__ == "__main__":
    demo.queue(max_size=20).launch(auth=("demo", os.environ["DEMO_PASSWORD"]))
```

แต่ละ `yield` จะแทนที่ค่า output ทั้งหมด ฟังก์ชันจึง yield คำตอบเต็มที่มีอยู่ ณ ขณะนั้นในแต่ละขั้น

ตั้งค่า `flagging_mode` ให้ชัดเจนก่อนแชร์ลิงก์ โหมดค่าเริ่มต้นจะแสดงปุ่ม flag เมื่อผู้ใช้กดปุ่มนี้ Gradio จะเขียน input และ output ลงไฟล์ CSV บนเซิร์ฟเวอร์ ค่า `"never"` จะลบปุ่มนี้ออก

`queue(max_size=20)` จำกัดจำนวน request ที่รออยู่ ค่า concurrency limit เริ่มต้นคือหนึ่ง call ที่รันอยู่ต่อหนึ่ง event โมเดลที่ช้าจะให้บริการผู้ใช้ทีละคนจนกว่าคุณจะเพิ่มค่าขีดจำกัด นอกจากนี้ Gradio ยังสร้าง API endpoint เมื่อแอปเริ่มทำงาน ทำให้สคริปต์เรียก demo ได้โดยไม่ต้องผ่านหน้าเว็บ rate limit ของคุณต้องใช้กับ endpoint เหล่านั้นด้วย

### สคริปต์ที่รันใหม่ทุกครั้งที่มี input

Streamlit รันสคริปต์ทั้งหมดตั้งแต่บนลงล่างทุกครั้งที่ผู้ใช้เปลี่ยน widget form จะเก็บค่าของ widget และส่งทั้งชุดในครั้งเดียวเมื่อผู้ใช้กดปุ่ม submit

```python
import streamlit as st

from main import EXAMPLES, MAX_CHARS, DemoError, classify, generate, validate_text

st.title("Toy sentiment demo")
st.caption("Do not paste private data.")

example = st.selectbox("Start from an example", ["", *EXAMPLES])
with st.form("demo"):
    text = st.text_area("Text to label", value=example, max_chars=MAX_CHARS)
    submitted = st.form_submit_button("Run model")

if submitted:
    try:
        clean = validate_text({"text": text})
    except DemoError as err:
        st.error(f"{err.message} {err.hint}")
    else:
        st.write_stream(generate(clean))
        st.write(f"Label: {classify(clean)['label']}")
```

`st.write_stream` รับ generator โดยตรงและเขียนแต่ละ chunk ทันทีที่มาถึง โหลดโมเดลจริงด้วย `@st.cache_resource` เพราะสคริปต์จะรันใหม่ทุกครั้งที่ submit decorator นี้ทำให้มีสำเนาของโมเดลเพียงชุดเดียวสำหรับทุก session

### ค่าเริ่มต้นของแต่ละตัวเลือก

| ความต้องการ | Standard library (บทเรียนนี้) | Gradio | Streamlit |
|------|--------------------------------|--------|-----------|
| Form, ตัวอย่าง, พื้นที่แสดงผลลัพธ์ | คุณเขียน HTML เอง | `Interface` สร้างจาก component และ `examples` | Widget เช่น `st.text_area` และ `st.selectbox` |
| ขีดจำกัดความยาว input | `maxlength` บนหน้าเว็บ และการตรวจสอบฝั่งเซิร์ฟเวอร์ | `max_length` บน `Textbox` | `max_chars` บน `st.text_area` |
| Output บางส่วน | คุณเขียน SSE และ stream reader เอง | ฟังก์ชัน generator โดยแต่ละ `yield` จะแทนที่ output | `st.write_stream` ที่รับ generator ของ chunk |
| การแสดงความคืบหน้า | คุณเขียน timer เอง | การแสดงความคืบหน้าบนพื้นที่ output ตั้งค่าด้วย `show_progress` | `st.write_stream` แสดงแต่ละ chunk เมื่อมาถึง |
| ข้อผิดพลาดที่แสดงให้ผู้ใช้ | JSON พร้อม `code`, `message`, `hint`, `request_id` | `raise gr.Error(...)` แสดงข้อความ | `st.error(...)` แสดงข้อความ |
| Concurrency | หนึ่งเธรดต่อหนึ่ง request ไม่จำกัด | Queue โดยค่าเริ่มต้นมีหนึ่ง call ที่รันอยู่ต่อหนึ่ง event | ทุก interaction รันสคริปต์ซ้ำสำหรับ session นั้น |
| ลิงก์สาธารณะ | คุณรันเซิร์ฟเวอร์และโดเมนเอง | `launch(share=True)` ให้ลิงก์ที่หมดอายุภายในหนึ่งสัปดาห์ | คุณ deploy แอปไปยังเซิร์ฟเวอร์ |
| การยืนยันตัวตน | การตรวจ bearer token | `launch(auth=...)` พร้อมชื่อผู้ใช้และรหัสผ่าน | `st.login()` พร้อม OpenID Connect provider |
| Rate limit และเพดานค่าใช้จ่าย | Token bucket และโควตารายวัน | โค้ดของคุณ โดยใช้ client address จาก request | โค้ดของคุณ |
| Input ที่เครื่องมือเขียนลงดิสก์ | เฉพาะความยาวของ input ใน log | ตัวอย่างที่ถูก flag ในไฟล์ CSV เว้นแต่ `flagging_mode="never"` | โค้ดของคุณเป็นผู้กำหนด |

framework ช่วยประหยัดงานมากที่สุดในส่วนหน้าเว็บ ได้แก่ form, ตัวอย่าง, การแสดงความคืบหน้า และ output บางส่วน แต่ช่วยประหยัดงานได้น้อยกว่าในส่วนความเสี่ยงของลิงก์สาธารณะ ทั้งสามเวอร์ชัน rate limit, เพดานค่าใช้จ่าย และความเป็นส่วนตัวของ log เป็นหน้าที่ของคุณ เวอร์ชัน standard library แสดงให้เห็นแต่ละส่วนเหล่านี้ ทำให้คุณรู้ว่าต้องตรวจอะไรเมื่อใช้ framework
## ส่งขึ้นใช้งานจริง (Ship It)

บทเรียนนี้จะสร้าง `outputs/skill-demo-interface-checklist.md` ป้อนคำอธิบายของเดโมโมเดลหรือโค้ดของเดโมให้มัน แล้วมันจะคืนผลการรีวิวแบบผ่านหรือไม่ผ่านสำหรับ contract, feedback, error และการควบคุมสำหรับลิงก์สาธารณะ โดยแต่ละข้อที่ไม่ผ่านจะมาพร้อมวิธีแก้หนึ่งวิธี

## แบบฝึกหัด (Exercises)

1. ตั้งค่า `BUCKET_CAPACITY` เป็น 2 และ `REFILL_PER_SECOND` เป็น 1 ทำนาย output ของลูปเจ็ดคำขอ จากนั้นรันและเปรียบเทียบผล
2. เพิ่มฟิลด์ `language` ลงในเนื้อหา request รับเฉพาะ `"en"` เท่านั้น สำหรับค่าอื่นให้คืน error 422 พร้อม hint และเพิ่มเทสต์สองตัว
3. หาประโยคที่โมเดลของเล่นจัดป้ายผิด เช่น "The screen is not good." แล้วเพิ่มเป็นตัวอย่างที่สี่ พร้อมโน้ตในหน้าที่อธิบายข้อจำกัดนั้น
4. นำเดโมไปอยู่หลัง reverse proxy บนเครื่องของคุณ เพิ่มตัวเลือก `trust_proxy` ที่อ่าน `X-Forwarded-For` จากที่อยู่ของ proxy เท่านั้น เขียนเทสต์ที่พิสูจน์ว่า client เลือก bucket key ของตัวเองไม่ได้
5. แทนที่ `generate` ด้วยการเรียก model API ที่คืน token เป็น stream คงตัว validator, limit และรูปแบบ event ไว้ แล้วเปรียบเทียบ time to first token ในหน้าเว็บกับ latency ใน server log

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริง |
|------|-----------------|------------------------|
| Demo contract | "หน้า UI" | ขีดจำกัด input, การเรียกโมเดล และรูปแบบ output รวมถึง error |
| Token bucket | "ตัวจำกัดอัตรา" | ตัวนับต่อ client ที่เติมกลับด้วยอัตราคงที่จนถึงความจุสูงสุด แต่ละ request ใช้ token หนึ่งตัว |
| Retry-After | "ลองใหม่ทีหลัง" | header ของ response ที่บอกจำนวนวินาที หรือวันที่ ที่ client ลองใหม่ได้ |
| Server-Sent Events | "สตรีมมิง" | response ประเภท `text/event-stream` ที่มีบรรทัด `event:` และ `data:` โดยมีบรรทัดว่างคั่นหลังแต่ละ event |
| Time to first token | "ความหน่วง" | เวลาตั้งแต่ request จนถึง token แรกที่ปรากฏบนหน้าจอผู้ใช้ |
| Usage cap | "งบประมาณ" | ขีดจำกัดจำนวนการเรียกโมเดลทั้งหมดในช่วงเวลาหนึ่ง สำหรับทุก client รวมกัน |
| Keyed hash | "ID ที่ไม่ระบุตัวตน" | HMAC ของ client address ที่ใส่ secret salt มันเป็นนามแฝง: ใครก็ตามที่มี salt สามารถทดสอบว่าที่อยู่ที่รู้จักตรงกันหรือไม่ |
| Content Security Policy | "CSP" | header ของ response ที่บอกเบราว์เซอร์ว่าหน้าเว็บใช้ script, style และ connection อะไรได้บ้าง |

## อ่านเพิ่มเติม (Further Reading)

- [เอกสาร Python `http.server`](https://docs.python.org/3/library/http.server.html): คลาสของ server, ค่าเริ่มต้น HTTP/1.0, บรรทัด log เริ่มต้น และคำเตือนว่าโมดูลนี้ไม่ได้ออกแบบมาสำหรับ production
- [WHATWG HTML Standard, server-sent events](https://html.spec.whatwg.org/multipage/server-sent-events.html): รูปแบบ event stream และ interface `EventSource`
- [MDN, Using server-sent events](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events): ตัวอย่างรูปแบบ event และ browser API
- [MDN, Using readable streams](https://developer.mozilla.org/en-US/docs/Web/API/Streams_API/Using_readable_streams): วิธีอ่าน body ของ response `fetch()` ทีละ chunk
- [MDN, Using the Fetch API](https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API/Using_Fetch): การส่ง request ที่มี JSON body และการจัดการ response
- [MDN, 429 Too Many Requests](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status/429) และ [MDN, Retry-After](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Retry-After): สถานะ rate limit และ header ของมัน
- [MDN, Content Security Policy](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CSP): hash สำหรับ inline script และ directive `default-src`
- [RFC 6585](https://www.rfc-editor.org/rfc/rfc6585.html): HTTP status code เพิ่มเติม รวมถึง 429
- [RFC 9110](https://www.rfc-editor.org/rfc/rfc9110.html): ความหมายของ HTTP รวมถึง 413, 415 และ 422
- [RFC 9457](https://www.rfc-editor.org/rfc/rfc9457.html): problem details รูปแบบ error JSON มาตรฐานสำหรับ HTTP API
- [RFC 1122](https://www.rfc-editor.org/rfc/rfc1122.html): ข้อกำหนดของ host รวมถึง TCP reset เมื่อปิดการเชื่อมต่อที่ยังมีข้อมูลค้างอ่าน (section 4.2.2.13)
- [Gradio, Sharing your app](https://gradio.app/guides/sharing-your-app): ลิงก์แชร์, การยืนยันตัวตน, หน้า API และ rate limit
- [Gradio, Streaming outputs](https://gradio.app/guides/streaming-outputs): generator function ในฐานะ output แบบทยอยส่ง
- [Gradio, Interface](https://gradio.app/docs/gradio/interface): `examples`, `flagging_mode` และ `concurrency_limit`
- [Gradio, Using flagging](https://gradio.app/guides/using-flagging): ตัวอย่างที่ถูก flag จะถูกเก็บลงดิสก์ที่ไหน
- [Streamlit, Basic concepts](https://docs.streamlit.io/get-started/fundamentals/main-concepts): data flow แบบ rerun
- [Streamlit, st.write_stream](https://docs.streamlit.io/develop/api-reference/write-magic/st.write_stream) และ [Streamlit, Caching](https://docs.streamlit.io/develop/concepts/architecture/caching): output แบบทยอยส่ง และโมเดลที่โหลดครั้งเดียว
- [Streamlit, st.login](https://docs.streamlit.io/develop/api-reference/user/st.login): การลงชื่อเข้าใช้ด้วย OpenID Connect provider
