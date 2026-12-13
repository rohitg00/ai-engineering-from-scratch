# Structured Outputs: JSON, Schema Validation, Constrained Decoding

> LLM ของคุณคืนค่ามาเป็นสตริง แต่แอปพลิเคชันของคุณต้องการ JSON ช่องว่างตรงนี้ทำให้ระบบ production พังมากกว่าการที่โมเดล hallucinate เสียอีก Structured output คือสะพานเชื่อมระหว่างภาษาธรรมชาติกับข้อมูลที่มี type ถ้าทำถูกต้อง LLM ของคุณจะกลายเป็น API ที่เชื่อถือได้ ถ้าทำผิด คุณจะต้องนั่ง parse free-text ด้วย regex ตอนตีสาม

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 10, Lessons 01-05 (LLMs from Scratch)
**Time:** ~90 minutes
**เกี่ยวข้อง:** Phase 5 · 20 (Structured Outputs & Constrained Decoding) ครอบคลุมทฤษฎีระดับ decoder (FSM/CFG logit processors, Outlines, XGrammar) บทเรียนนี้เน้นพื้นผิว SDK สำหรับ production (OpenAI `response_format`, Anthropic tool use, Instructor) หากอยากเข้าใจสิ่งที่เกิดขึ้นเบื้องหลัง API ให้อ่าน Phase 5 · 20 ก่อน

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- เขียน JSON-mode และ schema-constrained outputs โดยใช้ parameter ของ API ของ OpenAI และ Anthropic
- สร้าง validation layer ด้วย Pydantic ที่ปฏิเสธ output ของ LLM ที่ผิดรูปแบบ และ retry พร้อม error feedback
- อธิบายได้ว่า constrained decoding บังคับให้ได้ JSON ที่ถูกต้องในระดับ token อย่างไร โดยไม่ต้อง post-process
- ออกแบบ extraction prompt ที่แปลงข้อความไม่มีโครงสร้างให้เป็นโครงสร้างข้อมูลที่มี type ได้อย่างเชื่อถือได้

## ปัญหา (The Problem)

คุณถาม LLM ว่า "ดึงชื่อสินค้า ราคา และสถานะการมีของจากข้อความนี้" มันตอบว่า:

```
The product is the Sony WH-1000XM5 headphones, which cost $348.00 and are currently in stock.
```

นั่นเป็นคำตอบที่ถูกต้องสมบูรณ์ แต่สำหรับแอปพลิเคชันของคุณแล้วไม่มีประโยชน์เลย ระบบ inventory ของคุณต้องการ `{"product": "Sony WH-1000XM5", "price": 348.00, "in_stock": true}` คุณต้องการ JSON object ที่มี key เฉพาะ type เฉพาะ และข้อจำกัดของค่าเฉพาะ คุณไม่ได้ต้องการประโยค

วิธีง่ายที่สุดคือเพิ่ม "Respond in JSON" ลงใน prompt วิธีนี้ใช้ได้ 90% ของเวลา อีก 10% โมเดลอาจห่อ JSON ด้วย markdown code fence หรือเติมข้อความนำอย่าง "Here's the JSON:" หรือสร้าง JSON ที่ไม่ถูกต้องทาง syntax เพราะปิด bracket ก่อนเวลา JSON parser ของคุณก็พัง pipeline ก็พัง คุณจึงเพิ่ม try/except กับ retry loop แต่ retry บางครั้งให้ข้อมูลที่ต่างออกไป ตอนนี้คุณมีปัญหาเรื่องความสอดคล้องซ้อนอยู่บนปัญหาการ parse

นี่ไม่ใช่ปัญหาของ prompt engineering แต่เป็นปัญหาของ decoding โมเดลสร้าง token จากซ้ายไปขวา ณ แต่ละตำแหน่ง มันเลือก token ถัดไปที่มีความเป็นไปได้สูงสุดจาก vocabulary ที่มีมากกว่า 100K ตัวเลือก ตัวเลือกส่วนใหญ่จะทำให้ JSON ไม่ถูกต้องในตำแหน่งใดก็ตาม ถ้าโมเดลเพิ่งส่ง `{"price":` ออกมา token ถัดไปต้องเป็นตัวเลข เครื่องหมายคำพูด (สำหรับ string) `null` `true` `false` หรือเครื่องหมายลบ สิ่งอื่นทั้งหมดจะทำให้ JSON ไม่ถูกต้อง หากไม่มีข้อจำกัด โมเดลอาจเลือกคำภาษาอังกฤษที่สมเหตุสมผลแต่ผิดอย่างร้ายแรงทางไวยากรณ์ก็ได้

## แนวคิด (The Concept)

### สเปกตรัมของ Structured Output

มีการควบคุม structured output สี่ระดับ โดยแต่ละระดับเชื่อถือได้มากกว่าระดับก่อนหน้า

```mermaid
graph LR
    subgraph Spectrum["Structured Output Spectrum"]
        direction LR
        A["Prompt-based\n'Return JSON'\n~90% valid"] --> B["JSON Mode\nGuaranteed valid JSON\nNo schema guarantee"]
        B --> C["Schema Mode\nJSON + matches schema\nGuaranteed compliance"]
        C --> D["Constrained Decoding\nToken-level enforcement\n100% compliance"]
    end

    style A fill:#1a1a2e,stroke:#ff6b6b,color:#fff
    style B fill:#1a1a2e,stroke:#ffa500,color:#fff
    style C fill:#1a1a2e,stroke:#51cf66,color:#fff
    style D fill:#1a1a2e,stroke:#0f3460,color:#fff
```

**Prompt-based** ("Respond in valid JSON"): ไม่มีการบังคับใช้ โมเดลมักทำตามแต่บางครั้งก็ไม่ทำ ความเชื่อถือได้: ~90% รูปแบบความล้มเหลว: markdown fence, ข้อความนำหน้า, output ที่ถูกตัดทอน, โครงสร้างที่ผิด

**JSON mode**: API รับประกันว่า output เป็น JSON ที่ถูกต้อง โดยฟีเจอร์ของ OpenAI `response_format: { type: "json_object" }` เปิดใช้งานสิ่งนี้ output จะ parse ได้โดยไม่มี error แต่อาจไม่ตรงกับ schema ที่คาดไว้ เช่น มี key เกิน type ผิด หรือขาด field

**Schema mode**: API รับ JSON Schema และรับประกันว่า output ตรงกับ schema ในปี 2026 ทุก provider หลักรองรับสิ่งนี้โดยตรง ได้แก่ `response_format: { type: "json_schema", json_schema: {...} }` ของ OpenAI (และในชื่อ `tool_choice="required"` ด้วย), tool use ของ Anthropic กับ `input_schema` และ `response_schema` + `response_mime_type: "application/json"` ของ Gemini output จะมี key, type และข้อจำกัดตรงตามที่คุณระบุ

**Constrained decoding**: ระหว่างการสร้าง ณ แต่ละตำแหน่ง token decoder จะ mask token ทั้งหมดที่จะทำให้ output ไม่ถูกต้องออก ถ้า schema ต้องการตัวเลขและโมเดลกำลังจะส่งตัวอักษร token นั้นจะถูกตั้งความน่าจะเป็นเป็นศูนย์ โมเดลทำได้เพียงสร้าง token ที่นำไปสู่ output ที่ถูกต้องเท่านั้น นี่คือสิ่งที่ structured output mode ของ OpenAI และไลบรารีอย่าง Outlines และ Guidance ทำงานอยู่เบื้องหลัง

### JSON Schema: ภาษาของสัญญา

JSON Schema คือวิธีที่คุณบอกโมเดล (หรือ validation layer) ว่า output ต้องมีรูปร่างอย่างไร ระบบ structured output หลักทุกระบบใช้มัน

```json
{
  "type": "object",
  "properties": {
    "product": { "type": "string" },
    "price": { "type": "number", "minimum": 0 },
    "in_stock": { "type": "boolean" },
    "categories": {
      "type": "array",
      "items": { "type": "string" }
    }
  },
  "required": ["product", "price", "in_stock"]
}
```

schema นี้ระบุว่า output ต้องเป็น object ที่มี string `product`, ตัวเลขที่ไม่ติดลบ `price`, boolean `in_stock` และ array ของ string ที่เป็น optional `categories` output ใดที่ไม่ตรงจะถูกปฏิเสธ

Schema รองรับกรณียากได้ เช่น object ซ้อนกัน array ที่มี item มี type, enum (จำกัด string ให้เป็นค่าที่กำหนด), pattern matching (regex บน string) และ combinator (oneOf, anyOf, allOf) สำหรับ output แบบ polymorphic

### รูปแบบ Pydantic

ใน Python คุณไม่ต้องเขียน JSON Schema ด้วยมือ คุณนิยาม Pydantic model แล้วมันจะสร้าง schema ให้

```python
from pydantic import BaseModel

class Product(BaseModel):
    product: str
    price: float
    in_stock: bool
    categories: list[str] = []
```

สิ่งนี้ให้ JSON Schema เดียวกับข้างบน ไลบรารี Instructor (และ SDK ของ OpenAI) รับ Pydantic model โดยตรง คุณส่ง class ของ model เข้าไปและได้ instance ที่ผ่านการ validate กลับมา ถ้า output ของ LLM ไม่ตรง Instructor จะ retry ให้อัตโนมัติ

### Function Calling / Tool Use

อินเทอร์เฟซทางเลือกสำหรับปัญหาเดียวกัน แทนที่จะขอให้โมเดลสร้าง JSON โดยตรง คุณนิยาม "tools" (ฟังก์ชัน) ที่มี parameter มี type โมเดลจะ output การเรียกฟังก์ชันพร้อม argument ที่มีโครงสร้าง OpenAI เรียกสิ่งนี้ว่า "function calling" ส่วน Anthropic เรียกว่า "tool use" ผลลัพธ์เหมือนกัน คือได้ข้อมูลที่มีโครงสร้าง

```mermaid
graph TD
    subgraph ToolUse["Tool Use Flow"]
        U["User: Extract product info\nfrom this review text"] --> M["Model processes input"]
        M --> TC["Tool Call:\nextract_product(\n  product='Sony WH-1000XM5',\n  price=348.00,\n  in_stock=true\n)"]
        TC --> V["Validate against\nfunction schema"]
        V --> R["Structured Result:\n{product, price, in_stock}"]
    end

    style U fill:#1a1a2e,stroke:#0f3460,color:#fff
    style TC fill:#1a1a2e,stroke:#e94560,color:#fff
    style V fill:#1a1a2e,stroke:#ffa500,color:#fff
    style R fill:#1a1a2e,stroke:#51cf66,color:#fff
```

Tool use เหมาะเมื่อโมเดลต้องเลือกว่าจะเรียกฟังก์ชันใด ไม่ใช่แค่กรอก parameter ถ้าคุณมี extraction schema 10 แบบและโมเดลต้องเลือกแบบที่ถูกต้องจาก input tool use ให้ทั้งการเลือก schema และ output ที่มีโครงสร้างในคราวเดียว

### ความล้มเหลวที่พบบ่อย

แม้จะมีการบังคับใช้ schema structured output ก็ยังล้มเหลวได้อย่างแนบเนียน

**ค่าที่ hallucinate**: output ตรงกับ schema แต่มีข้อมูลที่ถูกประดิษฐ์ขึ้น โมเดลอาจให้ `{"price": 299.99}` ทั้งที่ข้อความระบุ $348 Schema validation จับสิ่งนี้ไม่ได้ เพราะ type ถูกต้อง แต่ค่าผิด

**สับสนเรื่อง enum**: คุณจำกัดฟิลด์ให้เป็น `["in_stock", "out_of_stock", "preorder"]` โมเดลส่ง `"available"` ออกมา ซึ่งถูกต้องทางความหมายแต่ไม่อยู่ในชุดที่อนุญาต constrained decoding ที่ดีป้องกันสิ่งนี้ได้ ส่วนวิธีที่อิงกับ prompt ทำไม่ได้

**ความลึกของ object ซ้อนกัน**: schema ที่ซ้อนลึก (4 ระดับขึ้นไป) ให้ error มากขึ้น ทุกระดับของการซ้อนคือจุดที่โมเดลอาจสูญเสียการติดตามโครงสร้าง

**ความยาวของ array**: โมเดลอาจสร้าง item ใน array มากหรือน้อยเกินไป Schema รองรับ `minItems` และ `maxItems` แต่ไม่ใช่ทุก provider บังคับใช้ที่ระดับ decoding

**การละ optional field**: โมเดลละ field ที่ทางเทคนิคเป็น optional แต่มีความสำคัญทางความหมายสำหรับ use case ของคุณ ให้ตั้งเป็น required ใน schema แม้ข้อมูลบางครั้งจะไม่มี เพื่อบังคับให้โมเดลส่ง `null` ออกมาอย่างชัดเจน

```figure
mx-schema-funnel
```

## สร้างเอง (Build It)

### ขั้นที่ 1: JSON Schema Validator

สร้าง validator ตั้งแต่ศูนย์ที่ตรวจว่า Python object ตรงกับ JSON Schema หรือไม่ นี่คือสิ่งที่ทำงานฝั่ง output เพื่อตรวจการปฏิบัติตาม schema

```python
import json

def validate_schema(data, schema):
    errors = []
    _validate(data, schema, "", errors)
    return errors

def _validate(data, schema, path, errors):
    schema_type = schema.get("type")

    if schema_type == "object":
        if not isinstance(data, dict):
            errors.append(f"{path}: expected object, got {type(data).__name__}")
            return
        for key in schema.get("required", []):
            if key not in data:
                errors.append(f"{path}.{key}: required field missing")
        properties = schema.get("properties", {})
        for key, value in data.items():
            if key in properties:
                _validate(value, properties[key], f"{path}.{key}", errors)

    elif schema_type == "array":
        if not isinstance(data, list):
            errors.append(f"{path}: expected array, got {type(data).__name__}")
            return
        min_items = schema.get("minItems", 0)
        max_items = schema.get("maxItems", float("inf"))
        if len(data) < min_items:
            errors.append(f"{path}: array has {len(data)} items, minimum is {min_items}")
        if len(data) > max_items:
            errors.append(f"{path}: array has {len(data)} items, maximum is {max_items}")
        items_schema = schema.get("items", {})
        for i, item in enumerate(data):
            _validate(item, items_schema, f"{path}[{i}]", errors)

    elif schema_type == "string":
        if not isinstance(data, str):
            errors.append(f"{path}: expected string, got {type(data).__name__}")
            return
        enum_values = schema.get("enum")
        if enum_values and data not in enum_values:
            errors.append(f"{path}: '{data}' not in allowed values {enum_values}")

    elif schema_type == "number":
        if not isinstance(data, (int, float)):
            errors.append(f"{path}: expected number, got {type(data).__name__}")
            return
        minimum = schema.get("minimum")
        maximum = schema.get("maximum")
        if minimum is not None and data < minimum:
            errors.append(f"{path}: {data} is less than minimum {minimum}")
        if maximum is not None and data > maximum:
            errors.append(f"{path}: {data} is greater than maximum {maximum}")

    elif schema_type == "boolean":
        if not isinstance(data, bool):
            errors.append(f"{path}: expected boolean, got {type(data).__name__}")

    elif schema_type == "integer":
        if not isinstance(data, int) or isinstance(data, bool):
            errors.append(f"{path}: expected integer, got {type(data).__name__}")
```

### ขั้นที่ 2: แปลง Pydantic-style Model เป็น Schema

สร้างตัวแปลง class เป็น schema ขั้นต่ำ นิยาม Python class แล้วสร้าง JSON Schema ของมันโดยอัตโนมัติ

```python
class SchemaField:
    def __init__(self, field_type, required=True, default=None, enum=None, minimum=None, maximum=None):
        self.field_type = field_type
        self.required = required
        self.default = default
        self.enum = enum
        self.minimum = minimum
        self.maximum = maximum

def python_type_to_schema(field):
    type_map = {
        str: "string",
        int: "integer",
        float: "number",
        bool: "boolean",
    }

    schema = {}

    if field.field_type in type_map:
        schema["type"] = type_map[field.field_type]
    elif field.field_type == list:
        schema["type"] = "array"
        schema["items"] = {"type": "string"}
    elif isinstance(field.field_type, dict):
        schema = field.field_type

    if field.enum:
        schema["enum"] = field.enum
    if field.minimum is not None:
        schema["minimum"] = field.minimum
    if field.maximum is not None:
        schema["maximum"] = field.maximum

    return schema

def model_to_schema(name, fields):
    properties = {}
    required = []

    for field_name, field in fields.items():
        properties[field_name] = python_type_to_schema(field)
        if field.required:
            required.append(field_name)

    return {
        "type": "object",
        "properties": properties,
        "required": required,
    }
```

### ขั้นที่ 3: Constrained Token Filter

จำลอง constrained decoding ให้ JSON string บางส่วนและ schema แล้วระบุว่าหมวด token ใดใช้ได้ ณ ตำแหน่งปัจจุบัน

```python
def next_valid_tokens(partial_json, schema):
    stripped = partial_json.strip()

    if not stripped:
        return ["{"]

    try:
        json.loads(stripped)
        return ["<EOS>"]
    except json.JSONDecodeError:
        pass

    last_char = stripped[-1] if stripped else ""

    if last_char == "{":
        return ['"', "}"]
    elif last_char == '"':
        if stripped.endswith('":'):
            return ['"', "0-9", "true", "false", "null", "[", "{"]
        return ["a-z", '"']
    elif last_char == ":":
        return [" ", '"', "0-9", "true", "false", "null", "[", "{"]
    elif last_char == ",":
        return [" ", '"', "{", "["]
    elif last_char in "0123456789":
        return ["0-9", ".", ",", "}", "]"]
    elif last_char == "}":
        return [",", "}", "]", "<EOS>"]
    elif last_char == "]":
        return [",", "}", "<EOS>"]
    elif last_char == "[":
        return ['"', "0-9", "true", "false", "null", "{", "[", "]"]
    else:
        return ["any"]

def demonstrate_constrained_decoding():
    partial_states = [
        '',
        '{',
        '{"product"',
        '{"product":',
        '{"product": "Sony"',
        '{"product": "Sony",',
        '{"product": "Sony", "price":',
        '{"product": "Sony", "price": 348',
        '{"product": "Sony", "price": 348}',
    ]

    print(f"{'Partial JSON':<45} {'Valid Next Tokens'}")
    print("-" * 80)
    for state in partial_states:
        valid = next_valid_tokens(state, {})
        display = state if state else "(empty)"
        print(f"{display:<45} {valid}")
```

### ขั้นที่ 4: Extraction Pipeline

รวมทุกอย่างเข้าเป็น extraction pipeline: นิยาม schema จำลอง LLM ที่สร้าง structured output ตรวจสอบ output และจัดการการ retry

```python
def simulate_llm_extraction(text, schema, attempt=0):
    if "headphones" in text.lower() or "sony" in text.lower():
        if attempt == 0:
            return '{"product": "Sony WH-1000XM5", "price": 348.00, "in_stock": true, "categories": ["audio", "headphones"]}'
        return '{"product": "Sony WH-1000XM5", "price": 348.00, "in_stock": true}'

    if "laptop" in text.lower():
        return '{"product": "MacBook Pro 16", "price": 2499.00, "in_stock": false, "categories": ["computers"]}'

    return '{"product": "Unknown", "price": 0, "in_stock": false}'

def extract_with_retry(text, schema, max_retries=3):
    for attempt in range(max_retries):
        raw = simulate_llm_extraction(text, schema, attempt)

        try:
            data = json.loads(raw)
        except json.JSONDecodeError as e:
            print(f"  Attempt {attempt + 1}: JSON parse error -- {e}")
            continue

        errors = validate_schema(data, schema)
        if not errors:
            return data

        print(f"  Attempt {attempt + 1}: Schema validation errors -- {errors}")

    return None

product_schema = {
    "type": "object",
    "properties": {
        "product": {"type": "string"},
        "price": {"type": "number", "minimum": 0},
        "in_stock": {"type": "boolean"},
        "categories": {"type": "array", "items": {"type": "string"}},
    },
    "required": ["product", "price", "in_stock"],
}
```

### ขั้นที่ 5: รัน Pipeline ทั้งหมด

```python
def run_demo():
    print("=" * 60)
    print("  Structured Output Pipeline Demo")
    print("=" * 60)

    print("\n--- Schema Definition ---")
    product_fields = {
        "product": SchemaField(str),
        "price": SchemaField(float, minimum=0),
        "in_stock": SchemaField(bool),
        "categories": SchemaField(list, required=False),
    }
    generated_schema = model_to_schema("Product", product_fields)
    print(json.dumps(generated_schema, indent=2))

    print("\n--- Schema Validation ---")
    test_cases = [
        ({"product": "Test", "price": 10.0, "in_stock": True}, "Valid object"),
        ({"product": "Test", "price": -5.0, "in_stock": True}, "Negative price"),
        ({"product": "Test", "in_stock": True}, "Missing price"),
        ({"product": "Test", "price": "ten", "in_stock": True}, "String as price"),
        ("not an object", "String instead of object"),
    ]

    for data, label in test_cases:
        errors = validate_schema(data, product_schema)
        status = "PASS" if not errors else f"FAIL: {errors}"
        print(f"  {label}: {status}")

    print("\n--- Constrained Decoding Simulation ---")
    demonstrate_constrained_decoding()

    print("\n--- Extraction Pipeline ---")
    texts = [
        "The Sony WH-1000XM5 headphones are priced at $348 and currently available.",
        "The new MacBook Pro 16-inch laptop costs $2499 but is sold out.",
        "This is a random sentence with no product info.",
    ]

    for text in texts:
        print(f"\n  Input: {text[:60]}...")
        result = extract_with_retry(text, product_schema)
        if result:
            print(f"  Output: {json.dumps(result)}")
        else:
            print(f"  Output: FAILED after retries")
```

## ใช้งานจริง (Use It)

### OpenAI Structured Outputs

```python
# from openai import OpenAI
# from pydantic import BaseModel
#
# client = OpenAI()
#
# class Product(BaseModel):
#     product: str
#     price: float
#     in_stock: bool
#
# response = client.beta.chat.completions.parse(
#     model="gpt-5-mini",
#     messages=[
#         {"role": "system", "content": "Extract product information."},
#         {"role": "user", "content": "Sony WH-1000XM5, $348, in stock"},
#     ],
#     response_format=Product,
# )
#
# product = response.choices[0].message.parsed
# print(product.product, product.price, product.in_stock)
```

structured output mode ของ OpenAI ใช้ constrained decoding ภายใน ทุก token ที่โมเดลสร้างถูกรับประกันว่าจะให้ output ที่ตรงกับ Pydantic schema ไม่ต้อง retry ไม่ต้อง validate เพิ่ม ข้อจำกัดถูกฝังอยู่ในกระบวนการ decoding แล้ว

### Anthropic Tool Use

```python
# import anthropic
#
# client = anthropic.Anthropic()
#
# response = client.messages.create(
#     model="claude-opus-4-7",
#     max_tokens=1024,
#     tools=[{
#         "name": "extract_product",
#         "description": "Extract product information from text",
#         "input_schema": {
#             "type": "object",
#             "properties": {
#                 "product": {"type": "string"},
#                 "price": {"type": "number"},
#                 "in_stock": {"type": "boolean"},
#             },
#             "required": ["product", "price", "in_stock"],
#         },
#     }],
#     messages=[{"role": "user", "content": "Extract: Sony WH-1000XM5, $348, in stock"}],
# )
```

Anthropic ได้ structured output ผ่าน tool use โมเดลส่ง tool call ที่มี argument มีโครงสร้างซึ่งตรงกับ input_schema ผลลัพธ์เหมือนกัน แต่พื้นผิว API ต่างกัน

### ไลบรารี Instructor

```python
# pip install instructor
# import instructor
# from openai import OpenAI
# from pydantic import BaseModel
#
# client = instructor.from_openai(OpenAI())
#
# class Product(BaseModel):
#     product: str
#     price: float
#     in_stock: bool
#
# product = client.chat.completions.create(
#     model="gpt-5-mini",
#     response_model=Product,
#     messages=[{"role": "user", "content": "Sony WH-1000XM5, $348, in stock"}],
# )
```

Instructor ห่อ LLM client ใดก็ได้และเพิ่มการ retry พร้อม validation อัตโนมัติ หากความพยายามแรกไม่ผ่าน validation มันจะส่ง error กลับไปให้โมเดลเป็นบริบทและขอให้แก้ output ใช้ได้กับทุก provider ไม่ใช่แค่ OpenAI

## นำไปใช้ (Ship It)

บทเรียนนี้สร้าง `outputs/prompt-structured-extractor.md` ซึ่งเป็น prompt template ที่ใช้ซ้ำได้ เพื่อดึงข้อมูลที่มีโครงสร้างจากข้อความใดก็ได้ตามนิยาม schema ป้อน JSON Schema และข้อความที่ไม่มีโครงสร้าง มันจะคืน JSON ที่ผ่านการ validate แล้ว

นอกจากนี้ยังสร้าง `outputs/skill-structured-outputs.md` ซึ่งเป็นกรอบการตัดสินใจสำหรับเลือกกลยุทธ์ structured output ที่เหมาะสม โดยพิจารณาจาก provider, ความต้องการด้านความเชื่อถือได้ และความซับซ้อนของ schema
## แบบฝึกหัด (Exercises)

1. ขยาย schema validator ให้รองรับ `oneOf` (ข้อมูลต้องตรงกับ schema เพียงหนึ่งตัวจากหลาย schema) วิธีนี้รองรับ output แบบ polymorphic เช่น ฟิลด์ที่เป็นได้ทั้ง `Product` หรือ `Service` ซึ่งมีโครงสร้างต่างกัน

2. เขียนเครื่องมือ "schema diff" ที่เปรียบเทียบ schema สองตัวและระบุการเปลี่ยนแปลงแบบ breaking (เช่น ลบฟิลด์ที่จำเป็น หรือเปลี่ยนชนิดข้อมูล) เทียบกับแบบ non-breaking (เช่น เพิ่มฟิลด์แบบ optional หรือผ่อนเงื่อนไข constraint) เครื่องมือนี้จำเป็นมากสำหรับการทำ versioning ของ extraction schema ใน production

3. เขียน constrained decoding simulator ที่สมจริงกว่าเดิม จาก JSON Schema และ vocabulary 100 tokens (ตัวอักษร ตัวเลข เครื่องหมายวรรคตอน และคีย์เวิร์ด) ให้ไล่ดูการ generate ทีละขั้น โดย mask tokens ที่ไม่ถูกต้องในแต่ละตำแหน่ง วัดว่า vocabulary มีสัดส่วนที่ใช้ได้เท่าไรในแต่ละขั้น

4. สร้าง eval suite สำหรับ extraction สร้าง product description 50 รายการพร้อม JSON output ที่ติดป้ายด้วยมือ รัน extraction pipeline กับทั้ง 50 รายการ แล้ววัด exact match, field-level accuracy และ type compliance ระบุว่าฟิลด์ไหนดึงข้อมูลได้ยากที่สุด

5. เพิ่ม "confidence score" ให้ extraction pipeline สำหรับแต่ละฟิลด์ที่ดึงออกมา ประมาณว่าโมเดลมั่นใจแค่ไหน (จาก token probabilities หรือจากการรัน extraction สามครั้งแล้ววัดความสอดคล้องกัน) และทำเครื่องหมายฟิลด์ที่มั่นใจต่ำเพื่อให้คนตรวจสอบ

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|----------------|----------------------|
| JSON mode | "ส่ง JSON กลับมา" | API flag ที่รับประกันว่า output เป็น JSON ที่ถูกต้องทาง syntax แต่ไม่บังคับ schema ใดๆ |
| Structured output | "JSON ที่มี type" | Output ที่ตรงกับ JSON Schema เฉพาะ โดยมี key, type และ constraint ถูกต้อง |
| Constrained decoding | "Guided generation" | ในแต่ละตำแหน่ง token จะ mask tokens ที่อาจทำให้ output ไม่ถูกต้องออก ทำให้รับประกันการปฏิบัติตาม schema 100% |
| JSON Schema | "แม่แบบ JSON" | ภาษาแบบ declarative สำหรับอธิบายโครงสร้าง ชนิดข้อมูล และ constraint ของข้อมูล JSON (ใช้โดย OpenAPI, JSON Forms และอื่นๆ) |
| Pydantic | "dataclass ของ Python แต่ดีกว่า" | Python library ที่กำหนด data model พร้อมการตรวจสอบชนิดข้อมูล ใช้โดย FastAPI และ Instructor เพื่อสร้าง JSON Schema |
| Function calling | "Tool use" | LLM ส่ง output เป็นการเรียกฟังก์ชันที่มีโครงสร้าง (ชื่อ + arguments ที่มีชนิดข้อมูล) แทนข้อความอิสระ ทั้ง OpenAI และ Anthropic รองรับ |
| Instructor | "Pydantic สำหรับ LLM" | Python library ที่ห่อ LLM client เพื่อคืนค่าเป็น Pydantic instance ที่ผ่านการตรวจสอบแล้ว พร้อม retry อัตโนมัติเมื่อการตรวจสอบล้มเหลว |
| Token masking | "กรอง vocabulary" | การตั้งความน่าจะเป็นของ token บางตัวให้เป็นศูนย์ระหว่าง generate เพื่อไม่ให้โมเดลสร้าง token เหล่านั้นได้ |
| Schema compliance | "ตรงกับรูปร่าง" | Output มีทุกฟิลด์ที่จำเป็น ชนิดข้อมูลถูกต้อง ค่าอยู่ในช่วง constraint และไม่มีฟิลด์ที่ไม่อนุญาตเพิ่มเข้ามา |
| Retry loop | "ลองใหม่จนกว่าจะได้" | ส่ง validation error กลับไปให้โมเดลและขอให้แก้ output Instructor ทำอัตโนมัติ โดยกำหนดจำนวนครั้งสูงสุดได้ |

## อ่านเพิ่มเติม (Further Reading)

- [OpenAI Structured Outputs Guide](https://platform.openai.com/docs/guides/structured-outputs) -- เอกสารทางการสำหรับ constrained decoding ที่อิง JSON Schema ใน OpenAI API
- [Willard & Louf, 2023 -- "Efficient Guided Generation for Large Language Models"](https://arxiv.org/abs/2307.09702) -- งานวิจัย Outlines ที่อธิบายวิธีคอมไพล์ JSON Schema ให้เป็น finite state machine สำหรับ constraint ระดับ token
- [Instructor documentation](https://python.useinstructor.com/) -- library มาตรฐานสำหรับได้ structured output จาก LLM ใดก็ได้ พร้อมการตรวจสอบด้วย Pydantic และ retry
- [Anthropic Tool Use Guide](https://docs.anthropic.com/en/docs/tool-use) -- วิธีที่ Claude สร้าง structured output ผ่าน tool use ด้วย input_schema ที่เป็น JSON Schema
- [JSON Schema specification](https://json-schema.org/) -- สเปกฉบับเต็มของภาษา schema ที่ระบบ structured output หลักทุกระบบใช้
- [Outlines library](https://github.com/outlines-dev/outlines) -- constrained generation แบบ open-source ที่คอมไพล์ regex และ JSON Schema ให้เป็น finite state machine
- [Dong et al., "XGrammar: Flexible and Efficient Structured Generation Engine for Large Language Models" (MLSys 2025)](https://arxiv.org/abs/2411.15100) -- grammar engine ระดับ state-of-the-art ปัจจุบัน ใช้การคอมไพล์ด้วย pushdown automaton ที่ mask tokens ในราว ~100 ns ต่อ token
- [Beurer-Kellner et al., "Prompting Is Programming: A Query Language for Large Language Models" (LMQL)](https://arxiv.org/abs/2212.06094) -- งาน LMQL ที่มองว่า constrained decoding เป็นภาษาสำหรับ query ที่มี constraint ด้านชนิดและค่าข้อมูล
- [Microsoft Guidance (framework docs)](https://github.com/guidance-ai/guidance) -- constrained generation แบบ template-driven เป็นตัวเสริมที่ไม่ผูกกับผู้ให้บริการใด ใช้คู่กับ Outlines และ XGrammar ได้
