# ผลลัพธ์แบบมีโครงสร้าง — JSON Schema, Pydantic, Zod, Constrained Decoding (Structured Output — JSON Schema, Pydantic, Zod, Constrained Decoding)

> การขอให้โมเดล "ส่ง JSON กลับมาอย่างสุภาพ" ล้มเหลวราว 5 ถึง 15 เปอร์เซ็นต์ของเวลา แม้แต่กับโมเดลระดับ frontier Structured outputs ปิดช่องว่างนี้ด้วย constrained decoding คือโมเดลถูกป้องกันอย่างตรงตัวไม่ให้ส่งออก token ที่จะละเมิด schema Strict mode ของ OpenAI, schema-typed tool use ของ Anthropic, `responseSchema` ของ Gemini, `output_type` ของ Pydantic AI และ `.parse` ของ Zod คือรูปแบบภายนอกห้าแบบของแนวคิดเดียวกัน บทเรียนนี้สร้าง schema validator และ strict-mode contract ที่ผู้เรียนจะใช้กับทุก extraction pipeline ระดับ production

**Type:** Build
**Languages:** Python, TypeScript (stdlib, JSON Schema 2020-12 subset)
**Prerequisites:** Phase 13 · 02 (function calling deep dive)
**Time:** ~75 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- เขียน JSON Schema 2020-12 สำหรับเป้าหมายการดึงข้อมูล โดยใช้ constraint ที่เหมาะสม (enum, min/max, required, pattern)
- อธิบายว่าเหตุใด strict mode และ constrained decoding จึงให้การรับประกันที่ต่างจาก "validate หลังการสร้าง"
- แยกแยะความล้มเหลวสามรูปแบบ: parse error, schema violation, model refusal
- ส่งมอบ extraction pipeline พร้อมการ repair แบบมี type และการจัดการ refusal แบบมี type

## ปัญหา (The Problem)

Agent ที่อ่านอีเมลใบสั่งซื้อต้องแปลงข้อความอิสระให้เป็น `{customer, line_items, total_usd}` มีสามแนวทาง

**แนวทางที่หนึ่ง: ขอ JSON ใน prompt** "ตอบเป็น JSON โดยมีฟิลด์ customer, line_items, total_usd" ใช้ได้ 85 ถึง 95 เปอร์เซ็นต์ของเวลากับโมเดลระดับ frontier แต่ล้มเหลวได้หกทาง: ขาดวงเล็บปีกกา, มี trailing comma, type ผิด, ฟิลด์ที่โมเดลแต่งขึ้นเอง, ถูกตัดที่ขีดจำกัด token และมีคำอธิบายหลุดมา เช่น "Here is your JSON:"

**แนวทางที่สอง: validate หลังการสร้าง** สร้างผลลัพธ์อย่างอิสระ จากนั้น parse, validate กับ schema และ retry เมื่อล้มเหลว วิธีนี้เชื่อถือได้แต่แพง เพราะคุณต้องจ่ายทุกครั้งที่ retry และบั๊ก truncation ทำให้ต้องเสีย turn เพิ่มหนึ่งครั้งทุกครั้งที่เกิด

**แนวทางที่สาม: constrained decoding** provider บังคับใช้ schema ตอน decode token ที่ไม่ถูกต้องจะถูก mask ออกจาก sampling distribution ผลลัพธ์จึงรับประกันว่า parse ได้และ validate ผ่าน ความล้มเหลวเหลือเพียงโหมดเดียวคือ refusal (โมเดลตัดสินว่า input ไม่เข้ากับ schema)

ผู้ให้บริการ frontier ทุกรายในปี 2026 มีแนวทางที่สามในรูปแบบใดรูปแบบหนึ่ง

- **OpenAI.** `response_format: {type: "json_schema", strict: true}` บวกกับ `refusal` ใน response หากโมเดลปฏิเสธ
- **Anthropic.** การบังคับ schema กับ input ของ `tool_use` ไม่มี `stop_reason: "refusal"` ให้ใช้ แต่ `end_turn` ที่ไม่มี tool call คือสัญญาณ
- **Gemini.** `responseSchema` ระดับ request ในปี 2026 Gemini มี token-level grammar constraint สำหรับ type ที่เลือกไว้
- **Pydantic AI.** `output_type=InvoiceModel` ส่งออก `RunResult` ที่มี type ตาม `InvoiceModel`
- **Zod (TypeScript).** runtime parser ที่ validate output จาก provider ด้วย Zod schema ใช้คู่กับ `beta.chat.completions.parse` ของ OpenAI

ร่วมกันคือ ประกาศ schema ครั้งเดียว แล้วบังคับใช้ตลอดทั้งกระบวนการ

## แนวคิด (The Concept)

### JSON Schema 2020-12 — ภาษากลาง

ทุก provider รองรับ JSON Schema 2020-12 โครงสร้างที่คุณใช้บ่อยที่สุดมีดังนี้

- `type`: เป็นหนึ่งใน `object`, `array`, `string`, `number`, `integer`, `boolean` หรือ `null`
- `properties`: map จากชื่อฟิลด์ไปยัง subschema
- `required`: list ของชื่อฟิลด์ที่ต้องมีอยู่
- `enum`: เซ็ตปิดของค่าที่อนุญาต
- `minimum` / `maximum` (ตัวเลข), `minLength` / `maxLength` / `pattern` (สตริง)
- `items`: subschema ที่ใช้กับทุก element ของ array
- `additionalProperties`: `false` ห้ามฟิลด์เพิ่มเติม (ค่าเริ่มต้นแตกต่างกันไปตามโหมด)

OpenAI strict mode เพิ่มข้อกำหนดสามข้อ: ทุก property ต้องถูกระบุใน `required`, `additionalProperties: false` ต้องตั้งค่าทุกจุด และห้ามมี `$ref` ที่แก้ไม่ได้ หากฝ่าฝืน API จะตอบ 400 ตอนรับ request

### Pydantic — binding ของ Python

Pydantic v2 สร้าง JSON Schema จากโมเดลที่มีรูปร่างแบบ dataclass ผ่าน `model_json_schema()` Pydantic AI ห่อหุ้มสิ่งนี้ ดังนั้นคุณเขียน:

```python
class Invoice(BaseModel):
    customer: str
    line_items: list[LineItem]
    total_usd: Decimal
```

แล้ว agent framework จะแปล schema เป็น OpenAI strict mode, `input_schema` ของ Anthropic หรือ `responseSchema` ของ Gemini ที่ขอบระบบ output ของโมเดลจะกลับมาเป็น instance ของ `Invoice` ที่มี type การ validate ที่ล้มเหลวจะ raise `ValidationError` พร้อม error path ที่มี type

### Zod — binding ของ TypeScript

Zod (`z.object({customer: z.string(), ...})`) คือตัวเทียบเท่าใน TS Node SDK ของ OpenAI มี `zodResponseFormat(Invoice)` ซึ่งแปลเป็น payload JSON Schema ของ API

### Refusal

Strict mode ไม่สามารถบังคับให้โมเดลตอบได้ หาก input ไม่เข้ากับ schema ("อีเมลนี้เป็นบทกวี ไม่ใช่ใบแจ้งหนี้") โมเดลจะส่ง `refusal` ที่มีเหตุผลกลับมา โค้ดของคุณต้องจัดการสิ่งนี้เป็นผลลัพธ์ชั้นหนึ่ง ไม่ใช่ความล้มเหลว Refusal ยังเป็นประโยชน์ในฐานะสัญญาณความปลอดภัย: โมเดลที่ถูกขอให้ดึงหมายเลขบัตรเครดิตจากอีเมลที่มีเนื้อหาป้องกันไว้ จะตอบ refusal พร้อมเหตุผลด้านความปลอดภัยแนบมาด้วย

### Constrained decoding แบบเปิด

Implementation ของ open-weights ใช้สามเทคนิค

1. **Grammar-based decoding** (`outlines`, `guidance`, `lm-format-enforcer`): สร้าง deterministic finite automaton จาก schema ในแต่ละขั้น mask logits ของ token ที่จะละเมิด FSM
2. **Logit masking ด้วย JSON parser**: รัน streaming JSON parser คู่ขนานกับโมเดล ในแต่ละขั้น คำนวณเซ็ตของ token ถัดไปที่ถูกต้อง
3. **Speculative decoding ด้วย verifier**: draft model ที่ถูกกว่าเป็นผู้เสนอ token และ verifier บังคับใช้ schema

Commercial provider เลือกหนึ่งในสามวิธีนี้ไว้เบื้องหลัง สถานะล่าสุดในปี 2026 คือเร็วกว่าการ generate แบบปกติสำหรับ structured output สั้น และใกล้เคียงกันสำหรับผลลัพธ์ยาว

### ความล้มเหลวสามรูปแบบ

1. **Parse error.** output ไม่ใช่ JSON ที่ถูกต้อง เกิดไม่ได้ภายใต้ strict mode แต่ยังเกิดได้กับ provider ที่ไม่ใช่ strict
2. **Schema violation.** output parse ได้แต่ละเมิด schema พบบ่อยนอก strict mode
3. **Refusal.** โมเดลปฏิเสธ ต้องจัดการเป็นผลลัพธ์แบบมี type

### กลยุทธ์ Retry

เมื่ออยู่นอก strict mode (Anthropic tool use, OpenAI ที่ไม่ใช่ strict, Gemini รุ่นเก่า) รูปแบบการกู้คืนคือ

```
generate -> parse -> validate -> if fail, inject error and retry, max 3x
```

โดยทั่วไป retry หนึ่งครั้งก็เพียงพอ Retry สามครั้งช่วยจับความผิดพลาดชั่วคราวของโมเดลที่อ่อนแอ หากเกินสามครั้ง นั่นเป็นสัญญาณว่า schema มีปัญหา โมเดลไม่สามารถทำให้เป็นไปตามนั้นได้สำหรับ input บางอย่าง และต้องแก้ prompt หรือ schema

### การรองรับโมเดลขนาดเล็ก

Constrained decoding ใช้ได้กับโมเดลขนาดเล็ก โมเดล open ขนาด 3B พารามิเตอร์ที่มี grammar enforcement ทำงานได้ดีกว่าโมเดล 70B พารามิเตอร์ที่ใช้ raw prompting ในงานที่มีโครงสร้าง นี่คือเหตุผลหลักที่ structured output สำคัญกับ production เพราะมันแยกความน่าเชื่อถือออกจากขนาดของโมเดล

```figure
constrained-decoding
```

## ลองใช้งาน (Use It)

`code/main.py` มาพร้อม JSON Schema 2020-12 validator แบบเรียบง่ายที่เขียนด้วย stdlib (types, required, enum, min/max, pattern, items, additionalProperties) มันห่อ schema ของ `Invoice` และรัน output ของ LLM ปลอมผ่าน validator เพื่อแสดงเส้นทาง parse error, schema violation และ refusal ใน production ให้เปลี่ยน output ปลอมเป็น response จริงจาก provider ที่ใช้

สิ่งที่ควรดู:

- validator คืน list ของ `[ValidationError]` ที่มี path และ message นั่นคือรูปร่างที่คุณควรส่งให้ retry prompt
- branch ของ refusal จะ **ไม่** retry มันบันทึกและคืน refusal แบบมี type Phase 14 · 09 ใช้ refusal เป็นสัญญาณความปลอดภัย
- การตรวจ `additionalProperties: false` ทำงานกับ input ทดสอบเชิงโจมตี แสดงให้เห็นว่าทำไม strict mode จึงปิดกั้นฟิลด์ที่โมเดลแต่งขึ้นเอง

## ส่งมอบ (Ship It)

บทเรียนนี้ผลิต `outputs/skill-structured-output-designer.md` เมื่อได้เป้าหมายการดึงข้อมูลเป็นข้อความอิสระ (ใบแจ้งหนี้, ticket ซัพพอร์ต, เรซูเม่ ฯลฯ) skill จะสร้าง JSON Schema 2020-12 ที่เข้ากันได้กับ strict mode และ Pydantic model ที่สะท้อนกัน พร้อม stub สำหรับการจัดการ refusal และ retry แบบมี type

## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` เพิ่มกรณีทดสอบที่สี่ซึ่ง `total_usd` เป็นจำนวนลบ ยืนยันว่า validator ปฏิเสธมันพร้อมระบุ constraint `minimum` ใน path

2. ขยาย validator ให้รองรับ `oneOf` ที่มี discriminator กรณีทั่วไปคือ `line_item` ที่เป็นได้ทั้ง product หรือ service โดยแยกด้วย `kind` Strict mode มีกฎที่ละเอียดอ่อนในเรื่องนี้ ให้ตรวจสอบ structured outputs guide ของ OpenAI

3. เขียน schema Invoice เดียวกันเป็น Pydantic BaseModel แล้วเปรียบเทียบ `model_json_schema()` ของมันกับ schema ที่คุณเขียนเอง ระบุฟิลด์หนึ่งที่ Pydantic ตั้งค่าเริ่มต้นให้ แต่ schema ที่เขียนเองไม่มี

4. วัดอัตรา refusal สร้าง input สิบรายการที่ไม่ควรดึงข้อมูลได้ (เนื้อเพลง, การพิสูจน์ทางคณิตศาสตร์, อีเมลว่างเปล่า) แล้วรันผ่าน provider จริงด้วย strict mode นับจำนวน refusal เทียบกับ output ที่ถูกแต่งขึ้น นี่คือ ground truth สำหรับ retry ที่รับรู้ refusal

5. อ่าน structured outputs guide ของ OpenAI ตั้งแต่ต้นจนจบ ระบุ construct เดียวที่มันห้ามอย่างชัดเจนใน strict mode ซึ่ง JSON Schema ธรรมดาอนุญาต จากนั้นออกแบบ schema ที่ใช้ construct ต้องห้ามนั้นโดยไม่จำเป็น และปรับโครงสร้างให้เข้ากันได้กับ strict mode
## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริง |
|------|----------------|------------------------|
| JSON Schema 2020-12 | "สเปก schema" | dialect ของ schema ที่ IETF draft ไว้ ซึ่ง provider สมัยใหม่ทุกเจ้ารองรับ |
| Strict mode | "Schema ที่รับประกันได้" | flag ของ OpenAI ที่บังคับใช้ schema ด้วย constrained decoding |
| Constrained decoding | "Logit masking" | การบังคับใช้ตอน decode ที่ mask token ถัดไปที่ไม่ถูกต้อง |
| Refusal | "โมเดลปฏิเสธ" | ผลลัพธ์แบบมี type เมื่อ input ไม่สามารถเข้ากับ schema ได้ |
| Parse error | "JSON ไม่ถูกต้อง" | output ไม่สามารถ parse เป็น JSON ได้; เกิดขึ้นไม่ได้ภายใต้ strict |
| Schema violation | "รูปร่างผิด" | parse ได้แต่ละเมิด type / required / enum / range |
| `additionalProperties: false` | "ห้ามมีฟิลด์เกิน" | ห้ามมีฟิลด์ที่ไม่รู้จัก; จำเป็นใน OpenAI strict |
| Pydantic BaseModel | "Output ที่มี type" | คลาส Python ที่ emit และ validate JSON Schema |
| Zod schema | "Output type ของ TypeScript" | TS runtime schema สำหรับ validate output ของ provider |
| Grammar enforcement | "Constrained decode ของ open-weights" | logit masking แบบ FSM เช่นใน outlines / guidance |

## อ่านเพิ่มเติม (Further Reading)

- [OpenAI — Structured outputs](https://platform.openai.com/docs/guides/structured-outputs) — strict mode, refusals และข้อกำหนดของ schema
- [OpenAI — Introducing structured outputs](https://openai.com/index/introducing-structured-outputs-in-the-api/) — โพสต์เปิดตัวเดือนสิงหาคม 2024 ที่อธิบายการรับประกันตอน decode
- [Pydantic AI — Output](https://ai.pydantic.dev/output/) — การผูก output_type ที่มี type ซึ่ง serialize ไปยังแต่ละ provider
- [JSON Schema — 2020-12 release notes](https://json-schema.org/draft/2020-12/release-notes) — สเปกต้นฉบับ
- [Microsoft — Structured outputs in Azure OpenAI](https://learn.microsoft.com/en-us/azure/foundry/openai/how-to/structured-outputs) — หมายเหตุการใช้งานระดับองค์กรและข้อควรระวังของ strict mode
