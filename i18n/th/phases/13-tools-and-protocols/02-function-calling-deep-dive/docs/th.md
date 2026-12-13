# การเรียกใช้ฟังก์ชันอย่างเจาะลึก — OpenAI, Anthropic, Gemini (Function Calling Deep Dive — OpenAI, Anthropic, Gemini)

> ผู้ให้บริการโมเดลระดับแนวหน้าทั้งสามราย ลงตัวกับ tool-call loop รูปแบบเดียวกันในปี 2024 แล้วค่อยแยกทางกันในทุกอย่างที่เหลือ OpenAI ใช้ `tools` และ `tool_calls` Anthropic ใช้บล็อก `tool_use` และ `tool_result` Gemini ใช้ `functionDeclarations` และการจับคู่ด้วย unique-id บทเรียนนี้เปรียบเทียบทั้งสามรายควบคู่กัน เพื่อให้โค้ดที่ใช้งานได้กับผู้ให้บริการรายหนึ่งไม่พังเมื่อคุณย้ายไปอีกราย

**Type:** Build
**Languages:** Python, TypeScript (stdlib, schema translators)
**Prerequisites:** Phase 13 · 01 (the tool interface)
**Time:** ~75 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- ระบุความต่างของโครงสร้างสามจุดในเพย์โหลดของ function calling ของ OpenAI, Anthropic และ Gemini (การประกาศ, การเรียก และผลลัพธ์)
- แปลง tool declaration หนึ่งรายการให้เป็นรูปแบบของผู้ให้บริการทั้งสามราย และคาดการณ์ว่าข้อจำกัดของ strict mode จะต่างกันตรงไหน
- ใช้ `tool_choice` ในแต่ละผู้ให้บริการเพื่อบังคับ, ห้าม, หรือให้โมเดลเลือกการเรียก tool เอง
- รู้ขีดจำกัดตายตัวของแต่ละผู้ให้บริการ (จำนวน tool, ความลึกของ schema, ความยาวของ argument) และ error signature ที่แต่ละรายส่งออกมาเมื่อละเมิดขีดจำกัดเหล่านั้น

## ปัญหา (The Problem)

รูปแบบของคำขอ function calling ต่างกันตามผู้ให้บริการ ตัวอย่างรูปธรรมสามรายการจาก production stack ในปี 2026:

**OpenAI Chat Completions / Responses API.** คุณส่ง `tools: [{type: "function", function: {name, description, parameters, strict}}]` response ของโมเดลมี `choices[0].message.tool_calls: [{id, type: "function", function: {name, arguments}}]` โดย `arguments` เป็นสตริง JSON ที่คุณต้อง parse เอง Strict mode (`strict: true`) บังคับให้ตรงตาม schema ผ่าน constrained decoding

**Anthropic Messages API.** คุณส่ง `tools: [{name, description, input_schema}]` response ที่ได้กลับมาเป็น `content: [{type: "text"}, {type: "tool_use", id, name, input}]` `input` ถูก parse มาแล้ว (เป็น object ไม่ใช่สตริง) คุณตอบกลับด้วย `user` message ใหม่ที่มีบล็อก `{type: "tool_result", tool_use_id, content}`

**Google Gemini API.** คุณส่ง `tools: [{functionDeclarations: [{name, description, parameters}]}]` (ซ้อนอยู่ภายใต้ `functionDeclarations`) response มาเป็น `candidates[0].content.parts: [{functionCall: {name, args, id}}]` โดย `id` เป็น unique ตั้งแต่ Gemini 3 ขึ้นไป เพื่อใช้จับคู่การเรียกแบบขนาน คุณตอบกลับด้วย `{functionResponse: {name, id, response}}`

loop เดียวกัน แต่ชื่อ field, การซ้อนของโครงสร้าง, แบบแผนของสตริงกับ object และกลไกการจับคู่ต่างกัน ทีมที่เขียน weather agent บน OpenAI จะเสียเวลาสองวันในการ port ไป Anthropic และอีกหนึ่งวันไป Gemini เพียงเพื่องานเดินสายพื้นฐาน

บทเรียนนี้สร้าง translator ที่รวมทั้งสามรูปแบบให้เป็นการประกาศ tool มาตรฐานเดียว และ route ที่ขอบระบบ Phase 13 · 17 ขยายรูปแบบเดียวกันนี้ไปเป็น LLM gateway

## แนวคิด (The Concept)

### โครงสร้างร่วมกัน

ผู้ให้บริการทุกรายต้องมีห้าสิ่ง:

1. **Tool list.** ชื่อ คำอธิบาย และ input schema ของแต่ละ tool
2. **Tool choice.** บังคับให้เรียก tool ตัวใดตัวหนึ่ง ห้ามเรียก tool หรือให้โมเดลตัดสินใจเอง
3. **Call emission.** structured output ที่ระบุชื่อ tool และ arguments
4. **Call id.** ใช้จับคู่ response เข้ากับ call ที่ถูกต้อง (สำคัญสำหรับการเรียกแบบขนาน)
5. **Result injection.** message หรือบล็อกที่เชื่อมผลลัพธ์กลับเข้ากับ call

### ความต่างของรูปแบบ ทีละ field

| ด้าน | OpenAI | Anthropic | Gemini |
|--------|--------|-----------|--------|
| การห่อหุ้มการประกาศ | `{type: "function", function: {...}}` | `{name, description, input_schema}` | `{functionDeclarations: [{...}]}` |
| field ของ schema | `parameters` | `input_schema` | `parameters` |
| คอนเทนเนอร์ของ response | `tool_calls[]` ใน assistant message | `content[]` ชนิด `tool_use` | `parts[]` ชนิด `functionCall` |
| ชนิดของ arguments | JSON ที่เป็นสตริง | object ที่ parse แล้ว | object ที่ parse แล้ว |
| รูปแบบ id | `call_...` (OpenAI สร้างให้) | `toolu_...` (Anthropic) | UUID (Gemini 3 ขึ้นไป) |
| บล็อกผลลัพธ์ | role `tool`, `tool_call_id` | `user` พร้อม `tool_result`, `tool_use_id` | `functionResponse` พร้อม `id` ที่ตรงกัน |
| บังคับให้เรียก tool | `tool_choice: {type: "function", function: {name}}` | `tool_choice: {type: "tool", name}` | `tool_config: {function_calling_config: {mode: "ANY"}}` |
| ห้ามเรียก tool | `tool_choice: "none"` | `tool_choice: {type: "none"}` | `mode: "NONE"` |
| strict schema | `strict: true` | `strict: true` ต่อ tool (ต้องเปิดใช้เอง) | `responseSchema` ระดับ request |

### ขีดจำกัดที่คุณจะเจอจริง

- **OpenAI.** 128 tools ต่อ request ความลึกของ schema 5 สตริง argument <= 8192 bytes strict mode ต้องไม่มี `$ref` ไม่มี `oneOf`/`anyOf`/`allOf` ที่ซ้อนทับกัน และทุก property ต้องถูกระบุไว้ใน `required`
- **Anthropic.** 64 tools ต่อ request ความลึกของ schema ตามทฤษฎีไม่จำกัด แต่ขีดจำกัดที่ใช้จริงคือ 10 strict tool use ต้องเปิดใช้เองด้วย `strict: true` ในนิยามของ tool หากไม่มีตัวนี้ schema เป็นเพียงสัญญาที่โมเดลมักทำตาม ไม่ใช่การรับประกัน
- **Gemini.** 64 functions ต่อ request ชนิดของ schema เป็นชุดย่อยของ OpenAPI 3.0 (แตกต่างจาก JSON Schema 2020-12 เล็กน้อย) การเรียกแบบขนานใช้ unique-id ตั้งแต่ Gemini 3

### พฤติกรรมของ `tool_choice`

สามโหมดที่ทุกรายรองรับ แต่ตั้งชื่อต่างกัน

- **Auto.** โมเดลเลือกระหว่าง tool หรือข้อความ ค่าเริ่มต้น
- **Required / Any.** โมเดลต้องเรียก tool อย่างน้อยหนึ่งตัว
- **None.** โมเดลต้องไม่เรียก tool

บวกกับหนึ่งโหมดที่เป็นของผู้ให้บริการแต่ละราย:

- **OpenAI.** บังคับให้เรียก tool ตัวใดตัวหนึ่งตามชื่อ
- **Anthropic.** บังคับให้เรียก tool ตัวใดตัวหนึ่งตามชื่อ; flag `disable_parallel_tool_use` ใช้แยกระหว่างการเรียกทีละตัวกับหลายตัว
- **Gemini.** `mode: "VALIDATED"` ส่ง response ทุกตัวผ่าน schema validator โดยไม่สนว่าโมเดลตั้งใจจะทำอะไร

### การเรียกแบบขนาน

`parallel_tool_calls: true` ของ OpenAI (ค่าเริ่มต้น) ส่งการเรียกหลายรายการใน assistant message เดียว คุณรันทุกรายการแล้วตอบกลับด้วย tool-role message แบบ batch ที่มี entry หนึ่งรายการต่อ `tool_call_id` Anthropic ในอดีตรองรับการเรียกทีละตัวเท่านั้น; `disable_parallel_tool_use: false` (ค่าเริ่มต้นตั้งแต่ Claude 3.5) เปิดให้เรียกหลายตัวได้ Gemini 2 อนุญาตให้เรียกแบบขนาน แต่ไม่ให้ id ที่คงที่; Gemini 3 เพิ่ม UUID เพื่อให้ response ที่มาไม่เรียงลำดับจับคู่กันได้อย่างถูกต้อง

### การสตรีม

ทั้งสามรายรองรับการสตรีม tool call รูปแบบข้อมูลที่ส่งผ่านสายต่างกัน:

- **OpenAI.** delta chunk ของ `tool_calls[i].function.arguments` ทยอยมาทีละส่วน คุณต้องสะสมจนกว่าจะถึง `finish_reason: "tool_calls"`
- **Anthropic.** เหตุการณ์ block-start / block-delta / block-stop chunk ของ `input_json_delta` มี arguments ที่ยังไม่ครบ
- **Gemini.** `streamFunctionCallArguments` (ใหม่ใน Gemini 3) ส่ง chunk ที่มี `functionCallId` เพื่อให้การเรียกแบบขนานหลายรายการสลับกันได้

Phase 13 · 03 เจาะลึกเรื่องการ reassemble แบบขนานและแบบสตรีม บทเรียนนี้เน้นการประกาศและรูปแบบการเรียกทีละตัว

### ข้อผิดพลาดและการแก้ไข

error เรื่อง argument ไม่ถูกต้องก็มีหน้าตาต่างกันเช่นกัน

- **OpenAI (non-strict).** โมเดลคืน `arguments: "{bad json}"` การ parse JSON ของคุณล้มเหลว คุณจึงใส่ error message กลับเข้าไปแล้วเรียกใหม่
- **OpenAI (strict).** การตรวจสอบเกิดขึ้นระหว่าง decoding; JSON ที่ไม่ถูกต้องจึงเกิดขึ้นไม่ได้ แต่ `refusal` ยังอาจปรากฏได้
- **Anthropic (non-strict).** `input` อาจมี field ที่ไม่คาดคิด; schema เป็นเพียงคำแนะนำ ให้ validate ฝั่ง server เมื่อใช้ `strict: true` sampling จะถูกจำกัดให้ตรงกับ schema
- **Gemini.** ข้อแปลกของ OpenAPI 3.0: `enum` บน field ที่เป็น object จะถูกละเลยอย่างเงียบ ๆ ให้ validate เอง

### รูปแบบของ translator

การประกาศ tool มาตรฐานในโค้ดของคุณจะมีหน้าตาแบบนี้ (คุณเลือกรูปแบบเองได้):

```python
Tool(
    name="get_weather",
    description="Use when ...",
    input_schema={"type": "object", "properties": {...}, "required": [...]},
    strict=True,
)
```

ฟังก์ชันขนาดเล็กสามตัวแปลงมันไปเป็นรูปแบบของผู้ให้บริการทั้งสามราย harness ใน `code/main.py` ทำสิ่งนี้พอดี แล้วส่ง tool call จำลองผ่าน response shape ของแต่ละราย ไม่ต้องใช้เครือข่าย บทเรียนนี้สอนเรื่องรูปแบบข้อมูล ไม่ได้สอนเรื่อง HTTP

ทีมที่ใช้งานจริงจะห่อ translator นี้ไว้ใน `AbstractToolset` (Pydantic AI), `UniversalToolNode` (LangGraph) หรือ `BaseTool` (LlamaIndex) Phase 13 · 17 มี gateway ที่เปิด API รูปแบบ OpenAI ไว้หน้าผู้ให้บริการทั้งสามราย

```figure
function-call-args
```

## วิธีใช้งาน (Use It)

`code/main.py` กำหนด dataclass `Tool` มาตรฐานหนึ่งตัว และ translator สามตัวที่สร้าง JSON การประกาศของ OpenAI, Anthropic และ Gemini จากนั้นมันจะ parse response ที่เขียนขึ้นเองของผู้ให้บริการแต่ละรายให้เป็น call object มาตรฐานตัวเดียวกัน เพื่อแสดงว่าความหมายเหมือนกันทั้งหมดเบื้องหลังรูปแบบที่ต่างกัน รันมันแล้วเทียบการประกาศทั้งสามแบบเคียงข้างกัน

สิ่งที่ควรสังเกต:

- การประกาศทั้งสามบล็อกต่างกันเฉพาะส่วนห่อหุ้มและชื่อ field
- บล็อก response ทั้งสามต่างกันตรงที่ call อยู่ตรงไหน (`tool_calls` ระดับบนสุด, บล็อก `content[]` หรือ entry ใน `parts[]`)
- ฟังก์ชัน `canonical_call()` เพียงตัวเดียวดึง `{id, name, args}` ออกจาก response ทั้งสามรูปแบบได้

## นำไปใช้งาน (Ship It)

บทเรียนนี้สร้าง `outputs/skill-provider-portability-audit.md` เมื่อได้ integration ของ function calling กับผู้ให้บริการรายหนึ่ง skill นี้จะสร้างการตรวจสอบความพกพา (portability audit): ขีดจำกัดของผู้ให้บริการที่มันพึ่งพา, field ที่ต้องเปลี่ยนชื่อ และสิ่งที่จะพังเมื่อย้ายไปยังผู้ให้บริการรายอื่น

## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` และตรวจว่า JSON การประกาศของผู้ให้บริการทั้งสามรายถูก serialize จากอ็อบเจกต์ `Tool` พื้นฐานเดียวกัน แก้ canonical tool ให้เพิ่มพารามิเตอร์ชนิด enum และยืนยันว่ามีเพียง Gemini translator เท่านั้นที่ต้องจัดการกับข้อแปลกของ OpenAPI
2. เพิ่ม parser `ListToolsResponse` สำหรับผู้ให้บริการแต่ละราย ที่ดึงรายการ tool ที่โมเดลคืนมาหลังจากการเรียก `list_tools` หรือการค้นหา OpenAI ไม่มีความสามารถนี้โดยกำเนิด ให้จดบันทึกความไม่สมมาตรนี้ไว้
3. ทำการแปลง `tool_choice`: แมป `ToolChoice(mode="force", tool_name="x")` มาตรฐานไปเป็นรูปแบบของผู้ให้บริการทั้งสามราย จากนั้นแมป `mode="any"` และ `mode="none"` ตรวจสอบกับตาราง diff ของบทเรียน
4. เลือกผู้ให้บริการหนึ่งรายแล้วอ่านคู่มือ function calling ของเขาตั้งแต่ต้นจนจบ หา field หนึ่งในสเปก schema ที่อีกสองรายไม่รองรับ ตัวเลือก: OpenAI `strict`, Anthropic `disable_parallel_tool_use`, Gemini `function_calling_config.allowed_function_names`
5. เขียน test vector: tool call ที่ arguments ละเมิด schema ที่ประกาศไว้ รันผ่าน validator ของแต่ละผู้ให้บริการ (stdlib validator ใน Lesson 01 ใช้เป็นตัวแทนได้) และบันทึกว่า error ใดเกิดขึ้น ระบุว่าคุณจะเลือกใช้ผู้ให้บริการรายใดใน production เมื่อต้องการความเข้มงวด
## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริง |
|------|----------------|------------------------|
| Function calling | "Tool use" | API ระดับผู้ให้บริการสำหรับส่งออก tool call ในรูปแบบที่มีโครงสร้าง |
| Tool declaration | "Tool spec" | ชื่อ + คำอธิบาย + payload input ในรูปแบบ JSON Schema |
| `tool_choice` | "Force / forbid" | โหมด auto / required / none / ระบุชื่อ function เฉพาะ |
| Strict mode | "Schema enforcement" | flag ของ OpenAI ที่บังคับให้ decoding ตรงกับ schema |
| `tool_use` block | "Anthropic's call shape" | content block แบบ inline ที่มี id, name, input |
| `functionCall` part | "Gemini's call shape" | entry `parts[]` ที่มี name, args และ id |
| Arguments-as-string | "Stringified JSON" | OpenAI ส่ง args กลับมาเป็น JSON string ไม่ใช่ object |
| Parallel tool calls | "Fan-out in one turn" | หลาย tool call อยู่ใน assistant message เดียวกัน |
| Refusal | "Model declines" | refusal block ที่มีเฉพาะใน strict mode ใช้แทนการเรียก tool |
| OpenAPI 3.0 subset | "Gemini schema quirk" | Gemini ใช้ dialect คล้าย JSON Schema ที่มีความต่างเล็กน้อย |

## อ่านเพิ่มเติม (Further Reading)

- [OpenAI — คู่มือ Function calling](https://platform.openai.com/docs/guides/function-calling) — เอกสารอ้างอิงหลักที่ครอบคลุม strict mode และ parallel calls
- [Anthropic — ภาพรวม Tool use](https://docs.anthropic.com/en/docs/agents-and-tools/tool-use/overview) — ความหมายของ block `tool_use` และ `tool_result`
- [Google — Gemini function calling](https://ai.google.dev/gemini-api/docs/function-calling) — parallel calls, unique ids และ OpenAPI subset
- [Vertex AI — เอกสารอ้างอิง Function calling](https://docs.cloud.google.com/vertex-ai/generative-ai/docs/multimodal/function-calling) — พื้นผิวการใช้งาน Gemini สำหรับองค์กร
- [OpenAI — Structured outputs](https://platform.openai.com/docs/guides/structured-outputs) — รายละเอียดการบังคับใช้ schema ใน strict mode
