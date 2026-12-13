# รีจิสทรีของ Tool พร้อมการตรวจสอบ Schema (Tool Registry with Schema Validation)

> เอเจนต์ที่ validate ไม่ได้ ก็คือ tool ที่เอเจนต์เรียกใช้ไม่ได้ สร้าง registry และ schema checker ก่อนที่จะสร้าง tool

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 13 lessons 01-07, Phase 14 lesson 01
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)
- รักษา typed registry ที่แมป tool name → schema → handler ซึ่ง dispatcher ถามได้ครั้งเดียวแล้วเชื่อถือได้หลังจากนั้น
- เขียน JSON Schema 2020-12 subset ที่ครอบคลุม keyword ที่ tool call ส่วนใหญ่ใช้จริงประมาณเก้าสิบเปอร์เซ็นต์
- คืนค่า error path ที่ระบุตำแหน่งแบบ json-pointer อย่างแม่นยำ เพื่อให้โมเดลแก้ตัวเองได้ในรอบเดียว
- ปฏิเสธการลงทะเบียนซ้ำโดยไม่มีการ override อย่างชัดเจน เพราะการเขียนทับแบบเงียบคือสาเหตุที่ tool catalog ใน production เริ่มเบี่ยงเบน
- ให้ validator เป็น pure (ไม่มี I/O, ไม่มีเวลา, ไม่มี global) เพื่อให้รันซ้ำกับ replay log ได้

```figure
cf-registry-validate
```

## ทำไม registry ต้องมาก่อน tool (Why the registry comes before the tool)

coding agent ในปี 2026 มี tool ที่ลงทะเบียนไว้มากกว่าที่โมเดลจะใส่ได้ในหน้าต่าง context เดียว harness ที่ไม่ใช่เรื่องเล็กจะลงทะเบียน tool สองร้อยตัว และแสดงให้เห็นสิบถึงสี่สิบตัวในแต่ละ turn registry คือแหล่งข้อมูลหลักสำหรับคำถามว่า "มี tool อะไรบ้าง" "arguments ของ tool มีรูปร่างอย่างไร" และ "ต้องเรียก handler ตัวไหน" เมื่อคำตอบทั้งสามข้อนี้ถูกกำหนดแน่นอนแล้ว ส่วนอื่นของ harness ก็หยุดต้องเดาได้

ข้อผิดพลาดที่เราหลีกเลี่ยงคือการส่ง handler โดยไม่มี schema หรือส่ง schema โดยไม่มีการ validate ทั้งสองแบบพบได้บ่อย และทั้งคู่ทำให้ layer ถัดไป (dispatcher ในบทที่ยี่สิบสาม) กลายเป็นการเดา ซึ่งรูปแบบความล้มเหลวเดียวคือ stack trace จาก handler

## หน้าตาของ tool record (What a tool record looks like)

```text
ToolRecord
  name        : str          (unique, lowercase alphanumeric and underscore segments separated by dots, e.g., snake_case.segment.case)
  description : str          (one line, shown to the model)
  schema      : dict         (JSON Schema 2020-12 subset)
  handler     : Callable     (async or sync, returns Any)
  idempotent  : bool         (dispatcher uses this for retry decisions)
  timeout_ms  : int          (override per-tool dispatcher default)
```

schema คือฟิลด์เดียวที่ validator แตะต้อง handler เป็นสิ่งที่ validator มองไม่เห็น เราแยกสองส่วนนี้ออกจากกันโดยตั้งใจ schema คือข้อมูล handler คือโค้ด การผสมรวมกันจะล่อให้คุณใส่ logic การ validate ไว้ใน handler ซึ่งเป็นบั๊กที่เรากำลังป้องกันอยู่

## JSON Schema 2020-12 subset (The JSON Schema 2020-12 subset)

spec เต็มของ 2020-12 ยาวมาก เราต้องการแค่แปด keyword

```text
type           string / number / integer / boolean / object / array / null
properties     map of property name -> schema
required       list of property names
enum           list of allowed primitive values
minLength      integer, applies to strings
maxLength      integer, applies to strings
pattern        ECMA-262-compatible regex, applies to strings
items          schema applied to every array element
```

นั่นเพียงพอสำหรับสิ่งที่ tool API ต้องการจริง keyword ที่เราไม่เพิ่ม (oneOf, anyOf, allOf, $ref, conditionals) ใช้ได้ใน schema ระดับ production แต่จะทำให้ validator กลายเป็น tree walker ที่มี cycle เรากำลังสร้าง registry ไม่ใช่ JSON Schema engine

## Error path แบบ JSON pointer (Json pointer error paths)

เมื่อ validation ล้มเหลว validator จะคืนรายการ error แต่ละ error มี json-pointer path ที่ชี้เข้าไปในข้อมูล input pointer คือลำดับของชื่อ property และ array index ที่ขึ้นต้นด้วย slash

```text
{"a": {"b": [1, 2, "x"]}}
                    ^
                    /a/b/2
```

โมเดลอ่าน error path ได้ดีกว่าอ่านประโยค ถ้า schema กำหนดให้ `args.user.email` และโมเดลส่งค่าที่เป็น integer มา error ควรเป็น `/user/email` พร้อม `expected_type: string` โมเดลจะแก้ในการเรียกครั้งถัดไปโดยไม่ต้องมีการสนทนาเป็นภาษาธรรมชาติอีกรอบ

## การลงทะเบียนและการ override (Registration and override)

`register(name, schema, handler, **opts)` ปฏิเสธการลงทะเบียนซ้ำโดยค่าเริ่มต้น caller ต้องส่ง `override=True` เพื่อแทนที่ นี่คือการรักษาความเป็นระเบียบในการปฏิบัติงาน สองส่วนของ codebase ที่ลงทะเบียนชื่อ tool เดียวกันแบบเงียบๆ เป็นบั๊กประเภทที่ใช้เวลาเป็นสัปดาห์กว่าจะหาเจอใน production

registry เปิดเผยเมธอดสำหรับการอ่านสามตัว `get(name)` คืนค่า record หรือ raise error `validate(name, args)` คืน `Ok` หรือรายการ error `names()` คืนชื่อ tool ตามลำดับการลงทะเบียน

## Validator คืออะไรและไม่ใช่อะไร (What the validator is and is not)

มันคือการไล่ผ่าน schema tree หนึ่งรอบแบบ recursive มันเป็น pure ไม่เรียก handler และไม่ทำ type coercion (string `"42"` ไม่ผ่าน schema ประเภท number) และไม่ตัดข้อมูลทิ้งแบบเงียบๆ

มันไม่ใช่ security boundary handler ที่เป็นอันตรายยังคงทำงานผิดปกติได้หลังจาก validation ผ่าน dispatcher ในบทที่ยี่สิบสามเพิ่ม layer ของ timeout และ sandbox ส่วน registry เพิ่มเรื่องรูปร่างเท่านั้น

## รูปร่าง (Shape)

```mermaid
flowchart TD
    code[your code]
    reg[ToolRegistry<br/>name<br/>schema<br/>handler<br/>timeout]
    out[Ok or list of errors]
    code -->|register name, schema, handler| reg
    reg -->|validate args| out
```

## วิธีอ่านโค้ด (How to read the code)

`code/main.py` นิยาม `ToolRegistry`, `ToolRecord`, `ValidationError` และ validator function แปดตัว validator แยกการทำงานตาม `schema["type"]` (หรือถือว่า schema ที่มี `enum` เป็นการตรวจ enum แบบ untyped) validator ของแต่ละ type คืนรายการว่างหรือรายการของ `ValidationError` ตัว walker ระดับบนสุดจะรวม error เข้าด้วยกันและเติม path segment ไว้ข้างหน้าขณะที่ไล่ลงไป

`code/tests/test_registry.py` ครอบคลุมการลงทะเบียน การ override การ validate ที่สำเร็จ การ validate ที่ล้มเหลวพร้อม path และทุก keyword ใน subset

## ไปต่อ (Going further)

สองส่วนขยายที่คุณน่าจะอยากเพิ่มเมื่อบทนี้เสร็จคือการ resolve `$ref` กับ definitions block ภายในเครื่อง และ `additionalProperties: false` สำหรับ strict shape ทั้งสองอย่างเล็ก และเป็นสิ่งที่มักเพิ่มเมื่อ tool catalog เกินห้าสิบตัว เราไม่ได้ใส่ไว้ในบทเรียนเพื่อให้ไฟล์อ่านจบได้ในครั้งเดียว

บทถัดไป (ยี่สิบสอง) สร้าง JSON-RPC stdio transport ที่เปิดเผย registry นี้ให้ model client ใช้งาน บทถัดจากนั้น (ยี่สิบสาม) ห่อทั้งสองส่วนไว้หลัง dispatcher ที่มี timeout และ retry
