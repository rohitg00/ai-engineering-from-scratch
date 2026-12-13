# Function Calling และการใช้ Tool (Function Calling & Tool Use)

> LLM ไม่สามารถทำอะไรได้ด้วยตัวเอง มันแค่สร้างข้อความ และนั่นคือความสามารถทั้งหมดของมัน มันตรวจสอบสภาพอากาศไม่ได้ query ฐานข้อมูลไม่ได้ ส่งอีเมลไม่ได้ รันโค้ดไม่ได้ หรืออ่านไฟล์ไม่ได้ "AI agent" ทุกตัวที่คุณเคยเห็นคือ LLM ที่สร้าง JSON ซึ่งบอกว่าควรเรียกฟังก์ชันไหน และโค้ดของคุณเป็นตัวที่เรียกฟังก์ชันนั้นจริง ๆ โมเดลคือสมอง tool คือมือ และ function calling คือระบบประสาทที่เชื่อมทั้งสองเข้าด้วยกัน

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 11 Lesson 03 (Structured Outputs)
**Time:** ~75 minutes
**เกี่ยวข้อง:** Phase 11 · 14 (Model Context Protocol) เมื่อ tool ถูกใช้ร่วมกันข้ามหลาย host ให้ย้ายจาก function calling แบบ inline ไปเป็น MCP server บทเรียนนี้ครอบคลุมกรณี inline ส่วน MCP ครอบคลุมกรณีโปรโตคอล

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- เขียน function calling loop: กำหนด schema ของ tool, parse JSON ที่โมเดลส่งมาเพื่อเรียก tool, รันฟังก์ชัน และส่งผลลัพธ์กลับ
- ออกแบบ schema ของ tool ที่มี description ชัดเจนและ parameter ที่มี type ซึ่งโมเดลเรียกใช้ได้อย่างน่าเชื่อถือ
- สร้าง agent loop แบบหลายรอบที่เชื่อมการเรียกฟังก์ชันหลายครั้งเพื่อตอบ query ที่ซับซ้อน
- จัดการ edge case ของ function calling: parallel tool call, การส่งต่อ error และการป้องกัน tool loop ที่ไม่สิ้นสุด

## ปัญหา (The Problem)

คุณสร้าง chatbot ผู้ใช้ถามว่า "ตอนนี้อากาศที่โตเกียวเป็นยังไงบ้าง"

โมเดลตอบว่า "ผมไม่มีสิทธิ์เข้าถึงข้อมูลสภาพอากาศแบบเรียลไทม์ แต่จากฤดูกาลแล้ว โตเกียวน่าจะอยู่ราว 15 องศาเซลเซียส..."

นี่คือ hallucination ที่แต่งตัวมาในรูปคำปฏิเสธ โมเดลไม่รู้สภาพอากาศ และจะไม่มีวันรู้ เพราะสภาพอากาศเปลี่ยนทุกชั่วโมง ส่วนข้อมูลที่ใช้เทรนโมเดลก็เก่าไปหลายเดือนแล้ว

คำตอบที่ถูกต้องต้องเรียก OpenWeatherMap API เพื่อดึงอุณหภูมิปัจจุบันแล้วส่งตัวเลขจริงกลับมา โมเดลเรียก API ไม่ได้ แต่โค้ดของคุณทำได้ สิ่งที่ขาดอยู่คือโปรโตคอลที่มีโครงสร้าง ซึ่งให้โมเดลบอกว่า "ฉันต้องการเรียก weather API ด้วย argument เหล่านี้" และให้โค้ดของคุณรันคำสั่งนั้นแล้วป้อนผลลัพธ์กลับเข้าไปในบทสนทนา

นี่คือ function calling โมเดลส่ง JSON ที่มีโครงสร้างซึ่งอธิบายว่าควรเรียกฟังก์ชันใดพร้อม argument อะไร แอปพลิเคชันของคุณรันฟังก์ชันนั้น ผลลัพธ์ถูกส่งกลับเข้าไปในบทสนทนา และโมเดลใช้ผลลัพธ์นั้นสร้างคำตอบสุดท้าย

หากไม่มี function calling LLM ก็เป็นแค่สารานุกรม แต่เมื่อมี function calling มันจะกลายเป็น agent

## แนวคิด (The Concept)

### Function Calling Loop

การใช้ tool ทุกครั้งเป็นไปตาม loop 5 ขั้นตอนเดียวกัน

```mermaid
sequenceDiagram
    participant U as User
    participant A as Application
    participant M as Model
    participant T as Tool

    U->>A: "What's the weather in Tokyo?"
    A->>M: messages + tool definitions
    M->>A: tool_call: get_weather(city="Tokyo")
    A->>T: Execute get_weather("Tokyo")
    T->>A: {"temp": 18, "condition": "cloudy"}
    A->>M: tool_result + conversation
    M->>A: "It's 18C and cloudy in Tokyo."
    A->>U: Final response
```

ขั้นที่ 1: ผู้ใช้ส่งข้อความ ขั้นที่ 2: โมเดลรับข้อความพร้อมนิยาม tool (JSON Schema ที่อธิบายฟังก์ชันที่ใช้ได้) ขั้นที่ 3: แทนที่จะตอบเป็นข้อความ โมเดลส่ง tool call ซึ่งเป็น JSON object ที่มีชื่อฟังก์ชันและ argument ขั้นที่ 4: โค้ดของคุณรันฟังก์ชันและเก็บผลลัพธ์ ขั้นที่ 5: ผลลัพธ์ถูกส่งกลับไปยังโมเดล ซึ่งตอนนี้มีข้อมูลจริงในมือเพื่อสร้างคำตอบสุดท้าย

โมเดลไม่ได้รันอะไรเลย มันตัดสินใจแค่ว่าจะเรียกอะไรและด้วย argument อะไร โค้ดของคุณคือตัวที่ประมวลผลจริง

### นิยาม Tool: สัญญา JSON Schema

tool แต่ละตัวถูกนิยามด้วย JSON Schema ซึ่งบอกโมเดลว่าฟังก์ชันทำอะไร รับ argument อะไรบ้าง และ argument เหล่านั้นต้องเป็น type อะไร

```json
{
  "type": "function",
  "function": {
    "name": "get_weather",
    "description": "Get current weather for a city. Returns temperature in Celsius and conditions.",
    "parameters": {
      "type": "object",
      "properties": {
        "city": {
          "type": "string",
          "description": "City name, e.g. 'Tokyo' or 'San Francisco'"
        },
        "units": {
          "type": "string",
          "enum": ["celsius", "fahrenheit"],
          "description": "Temperature units"
        }
      },
      "required": ["city"]
    }
  }
}
```

field `description` สำคัญมาก โมเดลอ่านมันเพื่อตัดสินใจว่าจะใช้ tool เมื่อไรและอย่างไร description ที่คลุมเครืออย่าง "gets weather" ทำให้การเลือก tool แย่กว่า description อย่าง "Get current weather for a city. Returns temperature in Celsius and conditions." description คือ prompt สำหรับการเลือก tool

### เปรียบเทียบผู้ให้บริการ

ผู้ให้บริการหลักทุกรายรองรับ function calling แต่ API surface แตกต่างกัน

| ผู้ให้บริการ | API Parameter | รูปแบบ Tool Call | Parallel Call | Forced Calling |
|----------|--------------|-----------------|---------------|----------------|
| OpenAI (GPT-5, o4) | `tools` | `tool_calls[].function` | ได้ (หลายตัวต่อ turn) | `tool_choice="required"` |
| Anthropic (Claude 4.6/4.7) | `tools` | `content[].type="tool_use"` | ได้ (หลาย block) | `tool_choice={"type":"any"}` |
| Google (Gemini 3) | `function_declarations` | `functionCall` | ได้ | `function_calling_config` |
| Open-weight (Llama 4, Qwen3, DeepSeek-V3) | Native `tools` บน Llama 4; Hermes หรือ ChatML บรรดาตัวอื่น | ผสม | ขึ้นอยู่กับโมเดล | Prompt-based หรือ `tool_choice` หากรองรับ |

ภายในปี 2026 ผู้ให้บริการแบบปิดทั้งสามรายมีรูปแบบที่อิงกับ JSON Schema เหมือนกันเกือบทั้งหมด Llama 4 มาพร้อม field `tools` แบบ native ที่มีโครงสร้างเหมือนของ OpenAI ส่วน open-weight fine-tune ยังคงแตกต่างกัน โดยรูปแบบ Hermes (NousResearch) เป็นที่นิยมที่สุดสำหรับ fine-tune จากบุคคลที่สาม สำหรับ tool ที่ใช้ร่วมกันข้าม host ควรเลือก MCP (Phase 11 · 14) แทน inline function calling เพราะ server เดียวกันใช้ได้กับทุก host

### Tool Choice: Auto, Required, Specific

คุณควบคุมได้ว่าโมเดลจะใช้ tool เมื่อไร

**Auto** (ค่าเริ่มต้น): โมเดลตัดสินใจเองว่าจะเรียก tool หรือตอบโดยตรง "2+2 เท่ากับเท่าไร" จะตอบโดยตรง "อากาศเป็นยังไง" จะเรียก tool

**Required**: โมเดลต้องเรียก tool อย่างน้อยหนึ่งตัว ใช้เมื่อคุณรู้ว่าเจตนาของผู้ใช้ต้องการ tool วิธีนี้ป้องกันไม่ให้โมเดลเดาแทนที่จะค้นหาข้อมูลจริง

**Specific function**: บังคับให้โมเดลเรียกฟังก์ชันที่ระบุ `tool_choice={"type":"function", "function": {"name": "get_weather"}}` รับประกันว่า weather tool จะถูกเรียกไม่ว่า query จะเป็นอะไร ใช้สำหรับ routing เมื่อ logic ก่อนหน้าได้ตัดสินแล้วว่าต้องใช้ tool ตัวไหน

### Parallel Function Calling

GPT-4o และ Claude เรียกหลายฟังก์ชันในหนึ่ง turn ได้ ผู้ใช้ถามว่า "อากาศที่โตเกียวและนิวยอร์กเป็นยังไงบ้าง" โมเดลส่ง tool call สองรายการพร้อมกัน

```json
[
  {"name": "get_weather", "arguments": {"city": "Tokyo"}},
  {"name": "get_weather", "arguments": {"city": "New York"}}
]
```

โค้ดของคุณรันทั้งสองรายการ (ควรทำพร้อมกันหากเป็นไปได้) แล้วส่งผลลัพธ์ทั้งสองกลับไป จากนั้นโมเดลรวมเป็นคำตอบเดียว วิธีนี้ลดจำนวนรอบการเรียกจาก 2 เหลือ 1 สำหรับ agent ที่ทำ tool call 5-10 ครั้งต่อ query การเรียกแบบ parallel ช่วยลด latency ได้ 60-80%

### Structured Outputs กับ Function Calling

บทที่ 03 ครอบคลุม structured outputs function calling ใช้กลไก JSON Schema เดียวกัน แต่เพื่อจุดประสงค์ที่ต่างกัน

**Structured outputs**: บังคับให้โมเดลสร้างข้อมูลในรูปแบบที่กำหนด output คือผลงานสุดท้าย ตัวอย่างเช่น ดึงข้อมูลสินค้าจากข้อความออกมาเป็น `{name, price, in_stock}`

**Function calling**: โมเดลประกาศเจตนาที่จะรันการกระทำบางอย่าง output เป็นขั้นตอนระหว่างทาง ตัวอย่างเช่น `get_weather(city="Tokyo")` โมเดลกำลังขอให้ทำการกระทำ ไม่ได้สร้างคำตอบสุดท้าย

ใช้ structured outputs เมื่อต้องการดึงข้อมูล ใช้ function calling เมื่อต้องการให้โมเดลโต้ตอบกับระบบภายนอก

### ความปลอดภัย: กฎที่ต่อรองไม่ได้

function calling เป็นความสามารถที่อันตรายที่สุดที่คุณจะมอบให้ LLM ได้ โมเดลเป็นคนเลือกว่าจะรันอะไร หาก tool set ของคุณมีการ query ฐานข้อมูล โมเดลจะเป็นคนสร้าง query และหากมีคำสั่ง shell โมเดลก็เป็นคนเขียนมัน

**กฎข้อที่ 1: อย่าส่ง SQL ที่โมเดลสร้างเข้าฐานข้อมูลโดยตรง** โมเดลทำให้เกิด DROP TABLE, UNION injection หรือ query ที่คืนทุกแถวได้ และมันจะทำแน่นอน ให้ parameterize เสมอ validate เสมอ และใช้ allowlist ของการกระทำเสมอ

**กฎข้อที่ 2: ทำ allowlist ของฟังก์ชัน** โมเดลเรียกได้เฉพาะฟังก์ชันที่คุณนิยามไว้อย่างชัดเจน อย่าสร้าง tool ทั่วไปที่ "รันฟังก์ชันใดก็ได้ด้วยชื่อ" หากคุณมีฟังก์ชันภายใน 50 ตัว ให้เปิดเผยเฉพาะ 5 ตัวที่ผู้ใช้ต้องการ

**กฎข้อที่ 3: validate argument** โมเดลอาจส่งชื่อเมืองเป็น `"; DROP TABLE users; --"` ให้ validate ทุก argument ด้วย type ช่วงค่า และรูปแบบที่คาดหวังก่อนรัน

**กฎข้อที่ 4: sanitize ผลลัพธ์ของ tool** หาก tool คืนข้อมูลอ่อนไหว (API key, PII, error ภายใน) ให้กรองออกก่อนส่งกลับไปยังโมเดล เพราะโมเดลจะนำผลลัพธ์ของ tool ไปใส่ในคำตอบแบบคำต่อคำ

**กฎข้อที่ 5: จำกัดอัตราการเรียก tool** โมเดลที่อยู่ใน loop อาจเรียก tool หลายร้อยครั้ง ให้ตั้งค่าสูงสุด (10-20 ครั้งต่อบทสนทนาถือว่าเหมาะสม) และตัด infinite loop ทิ้ง

### การจัดการ Error

tool ล้มเหลวได้ API หมดเวลาได้ ฐานข้อมูลล่มได้ ไฟล์ไม่มีอยู่จริงก็ได้ โมเดลต้องรู้ว่า tool ล้มเหลวเมื่อไรและเพราะอะไร

ให้ส่ง error กลับมาเป็นผลลัพธ์ของ tool ที่มีโครงสร้าง ไม่ใช่โยน exception:

```json
{
  "error": true,
  "message": "City 'Toky' not found. Did you mean 'Tokyo'?",
  "code": "CITY_NOT_FOUND"
}
```

โมเดลอ่านสิ่งนี้ ปรับ argument และลองใหม่ โมเดลทำได้ดีในการแก้ตัวเองจาก error message ที่มีโครงสร้าง แต่ทำได้ไม่ดีเมื่อต้องกู้คืนจากการตอบกลับที่ว่างเปล่าหรือ error ทั่วไปอย่าง "something went wrong"

### MCP: Model Context Protocol

MCP คือมาตรฐานเปิดของ Anthropic สำหรับการทำงานร่วมกันของ tool แทนที่แต่ละแอปพลิเคชันจะนิยาม tool ของตัวเอง MCP ให้โปรโตคอลกลางที่ใช้ได้ทั่วไป tool ถูกให้บริการโดย MCP server และถูกใช้โดย MCP client (เช่น Claude Code, Cursor หรือแอปพลิเคชันของคุณ)

MCP server เพียงตัวเดียวเปิดเผย tool ให้ client ที่เข้ากันได้ทุกตัวใช้ได้ MCP server สำหรับ Postgres ให้ agent ที่เข้ากันได้กับ MCP ทุกตัวเข้าถึงฐานข้อมูลได้ และ MCP server สำหรับ GitHub ให้ agent ทุกตัวเข้าถึง repository ได้ tool ถูกนิยามครั้งเดียวและใช้ได้ทุกที่

MCP มีความสัมพันธ์กับ function calling เหมือนกับที่ HTTP มีความสัมพันธ์กับ networking มันกำหนดมาตรฐานของ transport layer เพื่อให้ tool พกพาไปใช้ได้

```figure
mx-tool-call-loop
```
## สร้างมันขึ้นมา (Build It)

### ขั้นที่ 1: กำหนด tool registry

เขียน registry ที่เก็บนิยามของเครื่องมือและ implementation ของแต่ละตัว เครื่องมือแต่ละตัวมี JSON Schema definition (สิ่งที่โมเดลเห็น) และ Python function (สิ่งที่โค้ดของคุณรัน)

```python
import ast
import json
import math
import time
import hashlib


TOOL_REGISTRY = {}


def register_tool(name, description, parameters, function):
    TOOL_REGISTRY[name] = {
        "definition": {
            "type": "function",
            "function": {
                "name": name,
                "description": description,
                "parameters": parameters,
            },
        },
        "function": function,
    }
```

### ขั้นที่ 2: เขียนเครื่องมือ 5 ตัว

สร้าง calculator, weather lookup, web search simulator, file reader และ code runner

```python
def calculator(expression, precision=2):
    allowed = set("0123456789+-*/.() ")
    if not all(c in allowed for c in expression):
        return {"error": True, "message": f"Invalid characters in expression: {expression}"}
    try:
        result = eval(expression, {"__builtins__": {}}, {"math": math})
        return {"result": round(float(result), precision), "expression": expression}
    except Exception as e:
        return {"error": True, "message": str(e)}


WEATHER_DB = {
    "tokyo": {"temp_c": 18, "condition": "cloudy", "humidity": 72, "wind_kph": 14},
    "new york": {"temp_c": 22, "condition": "sunny", "humidity": 45, "wind_kph": 8},
    "london": {"temp_c": 12, "condition": "rainy", "humidity": 88, "wind_kph": 22},
    "san francisco": {"temp_c": 16, "condition": "foggy", "humidity": 80, "wind_kph": 18},
    "sydney": {"temp_c": 25, "condition": "sunny", "humidity": 55, "wind_kph": 10},
}


def get_weather(city, units="celsius"):
    key = city.lower().strip()
    if key not in WEATHER_DB:
        suggestions = [c for c in WEATHER_DB if c.startswith(key[:3])]
        return {
            "error": True,
            "message": f"City '{city}' not found.",
            "suggestions": suggestions,
            "code": "CITY_NOT_FOUND",
        }
    data = WEATHER_DB[key].copy()
    if units == "fahrenheit":
        data["temp_f"] = round(data["temp_c"] * 9 / 5 + 32, 1)
        del data["temp_c"]
    data["city"] = city
    return data


SEARCH_DB = {
    "python function calling": [
        {"title": "OpenAI Function Calling Guide", "url": "https://platform.openai.com/docs/guides/function-calling", "snippet": "Learn how to connect LLMs to external tools."},
        {"title": "Anthropic Tool Use", "url": "https://docs.anthropic.com/en/docs/tool-use", "snippet": "Claude can interact with external tools and APIs."},
    ],
    "MCP protocol": [
        {"title": "Model Context Protocol", "url": "https://modelcontextprotocol.io", "snippet": "An open standard for connecting AI models to data sources."},
    ],
    "weather API": [
        {"title": "OpenWeatherMap API", "url": "https://openweathermap.org/api", "snippet": "Free weather API with current, forecast, and historical data."},
    ],
}


def web_search(query, max_results=3):
    key = query.lower().strip()
    for db_key, results in SEARCH_DB.items():
        if db_key in key or key in db_key:
            return {"query": query, "results": results[:max_results], "total": len(results)}
    return {"query": query, "results": [], "total": 0}


FILE_SYSTEM = {
    "data/config.json": '{"model": "gpt-4o", "temperature": 0.7, "max_tokens": 4096}',
    "data/users.csv": "name,email,role\nAlice,alice@example.com,admin\nBob,bob@example.com,user",
    "README.md": "# My Project\nA tool-use agent built from scratch.",
}


def read_file(path):
    if ".." in path or path.startswith("/"):
        return {"error": True, "message": "Path traversal not allowed.", "code": "FORBIDDEN"}
    if path not in FILE_SYSTEM:
        available = list(FILE_SYSTEM.keys())
        return {"error": True, "message": f"File '{path}' not found.", "available_files": available, "code": "NOT_FOUND"}
    content = FILE_SYSTEM[path]
    return {"path": path, "content": content, "size_bytes": len(content), "lines": content.count("\n") + 1}


def run_code(code, language="python"):
    if language != "python":
        return {"error": True, "message": f"Language '{language}' not supported. Only 'python' is available."}
    try:
        tree = ast.parse(code)
    except SyntaxError as e:
        return {"error": True, "message": f"SyntaxError: {e}", "code": "SYNTAX_ERROR"}
    unsafe_names = {"exec", "eval", "compile", "__import__", "open", "globals", "locals", "vars", "getattr", "setattr", "delattr"}
    for node in ast.walk(tree):
        if isinstance(node, (ast.Import, ast.ImportFrom)):
            return {"error": True, "message": "Forbidden operation: import is not allowed", "code": "SECURITY_VIOLATION"}
        if isinstance(node, ast.Attribute) and node.attr.startswith("__") and node.attr.endswith("__"):
            return {"error": True, "message": "Forbidden operation: dunder attribute access is not allowed", "code": "SECURITY_VIOLATION"}
        if isinstance(node, ast.Name) and node.id in unsafe_names:
            return {"error": True, "message": f"Forbidden operation: {node.id} is not allowed", "code": "SECURITY_VIOLATION"}
    try:
        local_vars = {}
        exec(code, {"__builtins__": {"print": print, "range": range, "len": len, "str": str, "int": int, "float": float, "list": list, "dict": dict, "sum": sum, "min": min, "max": max, "abs": abs, "round": round, "sorted": sorted, "enumerate": enumerate, "zip": zip, "map": map, "filter": filter, "math": math}}, local_vars)
        result = local_vars.get("result", None)
        return {"success": True, "result": result, "variables": {k: str(v) for k, v in local_vars.items() if not k.startswith("_")}}
    except Exception as e:
        return {"error": True, "message": f"{type(e).__name__}: {e}"}
```

ตัวกรองแบบ substring blocklist อ่านโค้ดเป็นข้อความ จึงพลาดคำสั่งที่การจับคู่สตริงไม่ได้สะกดออกมาตรงตัว การ parse โค้ดเป็น syntax tree แล้วไล่ดูโครงสร้างจะทำให้ guard ปฏิเสธ `import` statements, การเข้าถึง dunder attribute (โซ่ `__class__` และ `__globals__` ที่ย้อนกลับไปยัง interpreter จริง) และชื่อ builtin ที่อันตราย โดยดูจากโครงสร้างแทนการสะกดชื่อ อย่างไรก็ตาม ให้ถือว่านี่เป็นตัวกรองเพื่อการสอน ไม่ใช่ขอบเขตความปลอดภัยจริง guard ใดๆ ที่รันใน process เดียวกันย่อมใช้ interpreter ร่วมกับโค้ดที่มันรัน และผู้เรียกที่ตั้งใจจะเจาะยังหา object ที่เข้าถึงได้ได้อยู่ ระบบ production จึงรันโค้ดที่ไม่น่าเชื่อถือใน process แยกหรือ container แยก (subprocess ที่ลดสิทธิ์ลง, gVisor, Firecracker หรือ hosted code runner) ซึ่งถ้ามีการหลุดออกไป ผู้โจมตีจะไปติดอยู่ในกล่องที่ใช้แล้วทิ้ง ไม่ใช่ในบริการของคุณ

### ขั้นที่ 3: ลงทะเบียนเครื่องมือทั้งหมด

```python
def register_all_tools():
    register_tool(
        "calculator", "Evaluate a mathematical expression. Supports +, -, *, /, parentheses, and decimals. Returns the numeric result.",
        {"type": "object", "properties": {"expression": {"type": "string", "description": "Math expression, e.g. '(10 + 5) * 3'"}, "precision": {"type": "integer", "description": "Decimal places in result", "default": 2}}, "required": ["expression"]},
        calculator,
    )
    register_tool(
        "get_weather", "Get current weather for a city. Returns temperature, condition, humidity, and wind speed.",
        {"type": "object", "properties": {"city": {"type": "string", "description": "City name, e.g. 'Tokyo' or 'San Francisco'"}, "units": {"type": "string", "enum": ["celsius", "fahrenheit"], "description": "Temperature units, defaults to celsius"}}, "required": ["city"]},
        get_weather,
    )
    register_tool(
        "web_search", "Search the web for information. Returns a list of results with title, URL, and snippet.",
        {"type": "object", "properties": {"query": {"type": "string", "description": "Search query"}, "max_results": {"type": "integer", "description": "Maximum results to return", "default": 3}}, "required": ["query"]},
        web_search,
    )
    register_tool(
        "read_file", "Read the contents of a file. Returns the file content, size, and line count.",
        {"type": "object", "properties": {"path": {"type": "string", "description": "Relative file path, e.g. 'data/config.json'"}}, "required": ["path"]},
        read_file,
    )
    register_tool(
        "run_code", "Run a small Python snippet behind a static-analysis guard and a restricted interpreter. This is a teaching filter, not real isolation. Set a 'result' variable to return output.",
        {"type": "object", "properties": {"code": {"type": "string", "description": "Python code to execute"}, "language": {"type": "string", "enum": ["python"], "description": "Programming language"}}, "required": ["code"]},
        run_code,
    )
```

### ขั้นที่ 4: สร้าง function calling loop

นี่คือแกนหลักของระบบ มันจำลองการที่โมเดลตัดสินใจว่าจะเรียกเครื่องมือตัวไหน รันเครื่องมือนั้น และส่งผลลัพธ์กลับเข้าไป

```python
def simulate_model_decision(user_message, tools, conversation_history):
    msg = user_message.lower()

    if any(word in msg for word in ["weather", "temperature", "forecast"]):
        cities = []
        for city in WEATHER_DB:
            if city in msg:
                cities.append(city)
        if not cities:
            for word in msg.split():
                if word.capitalize() in [c.title() for c in WEATHER_DB]:
                    cities.append(word)
        if not cities:
            cities = ["tokyo"]
        calls = []
        for city in cities:
            calls.append({"name": "get_weather", "arguments": {"city": city.title()}})
        return calls

    if any(word in msg for word in ["calculate", "compute", "math", "what is", "how much"]):
        for token in msg.split():
            if any(c in token for c in "+-*/"):
                return [{"name": "calculator", "arguments": {"expression": token}}]
        if "+" in msg or "-" in msg or "*" in msg or "/" in msg:
            expr = "".join(c for c in msg if c in "0123456789+-*/.() ")
            if expr.strip():
                return [{"name": "calculator", "arguments": {"expression": expr.strip()}}]
        return [{"name": "calculator", "arguments": {"expression": "0"}}]

    if any(word in msg for word in ["search", "find", "look up", "google"]):
        query = msg.replace("search for", "").replace("look up", "").replace("find", "").strip()
        return [{"name": "web_search", "arguments": {"query": query}}]

    if any(word in msg for word in ["read", "file", "open", "cat", "show"]):
        for path in FILE_SYSTEM:
            if path.split("/")[-1].split(".")[0] in msg:
                return [{"name": "read_file", "arguments": {"path": path}}]
        return [{"name": "read_file", "arguments": {"path": "README.md"}}]

    if any(word in msg for word in ["run", "execute", "code", "python"]):
        return [{"name": "run_code", "arguments": {"code": "result = 'Hello from the sandbox!'", "language": "python"}}]

    return []


def execute_tool_call(tool_call):
    name = tool_call["name"]
    args = tool_call["arguments"]

    if name not in TOOL_REGISTRY:
        return {"error": True, "message": f"Unknown tool: {name}", "code": "UNKNOWN_TOOL"}

    tool = TOOL_REGISTRY[name]
    func = tool["function"]
    start = time.time()

    try:
        result = func(**args)
    except TypeError as e:
        result = {"error": True, "message": f"Invalid arguments: {e}"}

    elapsed_ms = round((time.time() - start) * 1000, 2)
    return {"tool": name, "result": result, "execution_time_ms": elapsed_ms}


def run_function_calling_loop(user_message, max_iterations=5):
    conversation = [{"role": "user", "content": user_message}]
    tool_definitions = [t["definition"] for t in TOOL_REGISTRY.values()]
    all_tool_results = []

    for iteration in range(max_iterations):
        tool_calls = simulate_model_decision(user_message, tool_definitions, conversation)

        if not tool_calls:
            break

        results = []
        for call in tool_calls:
            result = execute_tool_call(call)
            results.append(result)

        conversation.append({"role": "assistant", "content": None, "tool_calls": tool_calls})

        for result in results:
            conversation.append({"role": "tool", "content": json.dumps(result["result"]), "tool_name": result["tool"]})

        all_tool_results.extend(results)
        break

    return {"conversation": conversation, "tool_results": all_tool_results, "iterations": iteration + 1 if tool_calls else 0}
```

### ขั้นที่ 5: การตรวจสอบ argument

สร้าง validator ที่ตรวจ argument ของการเรียกเครื่องมือเทียบกับ JSON Schema ก่อนการรันทุกครั้ง

```python
def validate_tool_arguments(tool_name, arguments):
    if tool_name not in TOOL_REGISTRY:
        return [f"Unknown tool: {tool_name}"]

    schema = TOOL_REGISTRY[tool_name]["definition"]["function"]["parameters"]
    errors = []

    if not isinstance(arguments, dict):
        return [f"Arguments must be an object, got {type(arguments).__name__}"]

    for required_field in schema.get("required", []):
        if required_field not in arguments:
            errors.append(f"Missing required argument: {required_field}")

    properties = schema.get("properties", {})
    for arg_name, arg_value in arguments.items():
        if arg_name not in properties:
            errors.append(f"Unknown argument: {arg_name}")
            continue

        prop_schema = properties[arg_name]
        expected_type = prop_schema.get("type")

        type_checks = {"string": str, "integer": int, "number": (int, float), "boolean": bool, "array": list, "object": dict}
        if expected_type in type_checks:
            if not isinstance(arg_value, type_checks[expected_type]):
                errors.append(f"Argument '{arg_name}': expected {expected_type}, got {type(arg_value).__name__}")

        if "enum" in prop_schema and arg_value not in prop_schema["enum"]:
            errors.append(f"Argument '{arg_name}': '{arg_value}' not in {prop_schema['enum']}")

    return errors
```

### ขั้นที่ 6: รันเดโม

```python
def run_demo():
    register_all_tools()

    print("=" * 60)
    print("  Function Calling & Tool Use Demo")
    print("=" * 60)

    print("\n--- Registered Tools ---")
    for name, tool in TOOL_REGISTRY.items():
        desc = tool["definition"]["function"]["description"][:60]
        params = list(tool["definition"]["function"]["parameters"].get("properties", {}).keys())
        print(f"  {name}: {desc}...")
        print(f"    params: {params}")

    print(f"\n--- Argument Validation ---")
    validation_tests = [
        ("get_weather", {"city": "Tokyo"}, "Valid call"),
        ("get_weather", {}, "Missing required arg"),
        ("get_weather", {"city": "Tokyo", "units": "kelvin"}, "Invalid enum value"),
        ("calculator", {"expression": 123}, "Wrong type (int for string)"),
        ("unknown_tool", {"x": 1}, "Unknown tool"),
    ]
    for tool_name, args, label in validation_tests:
        errors = validate_tool_arguments(tool_name, args)
        status = "VALID" if not errors else f"ERRORS: {errors}"
        print(f"  {label}: {status}")

    print(f"\n--- Tool Execution ---")
    direct_tests = [
        {"name": "calculator", "arguments": {"expression": "(10 + 5) * 3 / 2"}},
        {"name": "get_weather", "arguments": {"city": "Tokyo"}},
        {"name": "get_weather", "arguments": {"city": "Mars"}},
        {"name": "web_search", "arguments": {"query": "python function calling"}},
        {"name": "read_file", "arguments": {"path": "data/config.json"}},
        {"name": "read_file", "arguments": {"path": "../etc/passwd"}},
        {"name": "run_code", "arguments": {"code": "result = sum(range(1, 101))"}},
        {"name": "run_code", "arguments": {"code": "import os; os.system('rm -rf /')"}},
    ]
    for call in direct_tests:
        result = execute_tool_call(call)
        print(f"\n  {call['name']}({json.dumps(call['arguments'])})")
        print(f"    -> {json.dumps(result['result'], indent=None)[:100]}")
        print(f"    time: {result['execution_time_ms']}ms")

    print(f"\n--- Full Function Calling Loop ---")
    test_queries = [
        "What's the weather in Tokyo?",
        "Calculate (100 + 250) * 0.15",
        "Search for MCP protocol",
        "Read the config file",
        "Run some Python code",
        "Tell me a joke",
    ]
    for query in test_queries:
        print(f"\n  User: {query}")
        result = run_function_calling_loop(query)
        if result["tool_results"]:
            for tr in result["tool_results"]:
                print(f"    Tool: {tr['tool']} ({tr['execution_time_ms']}ms)")
                print(f"    Result: {json.dumps(tr['result'], indent=None)[:90]}")
        else:
            print(f"    [No tool called -- direct response]")
        print(f"    Iterations: {result['iterations']}")

    print(f"\n--- Parallel Tool Calls ---")
    multi_city_query = "What's the weather in tokyo and london?"
    print(f"  User: {multi_city_query}")
    result = run_function_calling_loop(multi_city_query)
    print(f"  Tool calls made: {len(result['tool_results'])}")
    for tr in result["tool_results"]:
        city = tr["result"].get("city", "unknown")
        temp = tr["result"].get("temp_c", "N/A")
        print(f"    {city}: {temp}C, {tr['result'].get('condition', 'N/A')}")

    print(f"\n--- Security Checks ---")
    security_tests = [
        ("read_file", {"path": "../../etc/passwd"}),
        ("run_code", {"code": "import subprocess; subprocess.run(['ls'])"}),
        ("calculator", {"expression": "__import__('os').system('ls')"}),
    ]
    for tool_name, args in security_tests:
        result = execute_tool_call({"name": tool_name, "arguments": args})
        blocked = result["result"].get("error", False)
        print(f"  {tool_name}({list(args.values())[0][:40]}): {'BLOCKED' if blocked else 'ALLOWED'}")
```

## นำไปใช้งาน (Use It)

### OpenAI Function Calling

```python
# from openai import OpenAI
#
# client = OpenAI()
#
# tools = [{
#     "type": "function",
#     "function": {
#         "name": "get_weather",
#         "description": "Get current weather for a city",
#         "parameters": {
#             "type": "object",
#             "properties": {
#                 "city": {"type": "string"},
#                 "units": {"type": "string", "enum": ["celsius", "fahrenheit"]}
#             },
#             "required": ["city"]
#         }
#     }
# }]
#
# response = client.chat.completions.create(
#     model="gpt-4o",
#     messages=[{"role": "user", "content": "Weather in Tokyo?"}],
#     tools=tools,
#     tool_choice="auto",
# )
#
# tool_call = response.choices[0].message.tool_calls[0]
# args = json.loads(tool_call.function.arguments)
# result = get_weather(**args)
#
# final = client.chat.completions.create(
#     model="gpt-4o",
#     messages=[
#         {"role": "user", "content": "Weather in Tokyo?"},
#         response.choices[0].message,
#         {"role": "tool", "tool_call_id": tool_call.id, "content": json.dumps(result)},
#     ],
# )
# print(final.choices[0].message.content)
```

OpenAI ส่ง tool call กลับมาเป็น `response.choices[0].message.tool_calls` แต่ละ call มี `id` ที่คุณต้องใส่กลับไปพร้อมผลลัพธ์ โมเดลใช้ ID นี้จับคู่ผลลัพธ์กับ call GPT-4o สามารถส่ง tool call หลายรายการในการตอบกลับครั้งเดียว ให้วนลูปและรันทุกรายการ

### Anthropic Tool Use

```python
# import anthropic
#
# client = anthropic.Anthropic()
#
# response = client.messages.create(
#     model="claude-sonnet-5",
#     max_tokens=1024,
#     tools=[{
#         "name": "get_weather",
#         "description": "Get current weather for a city",
#         "input_schema": {
#             "type": "object",
#             "properties": {
#                 "city": {"type": "string"},
#                 "units": {"type": "string", "enum": ["celsius", "fahrenheit"]}
#             },
#             "required": ["city"]
#         }
#     }],
#     messages=[{"role": "user", "content": "Weather in Tokyo?"}],
# )
#
# tool_block = next(b for b in response.content if b.type == "tool_use")
# result = get_weather(**tool_block.input)
#
# final = client.messages.create(
#     model="claude-sonnet-5",
#     max_tokens=1024,
#     tools=[...],
#     messages=[
#         {"role": "user", "content": "Weather in Tokyo?"},
#         {"role": "assistant", "content": response.content},
#         {"role": "user", "content": [{"type": "tool_result", "tool_use_id": tool_block.id, "content": json.dumps(result)}]},
#     ],
# )
```

Anthropic ส่ง tool call กลับมาเป็น content block ที่มี `type: "tool_use"` ผลลัพธ์ของเครื่องมือจะอยู่ในข้อความ user ที่มี `type: "tool_result"` ข้อแตกต่างสำคัญคือ Anthropic ใช้ `input_schema` สำหรับนิยาม parameter ของเครื่องมือ ส่วน OpenAI ใช้ `parameters`

### การเชื่อมต่อ MCP

```python
# MCP servers expose tools over a standardized protocol.
# Any MCP-compatible client can discover and call these tools.
#
# Example: connecting to a Postgres MCP server
#
# from mcp import ClientSession, StdioServerParameters
# from mcp.client.stdio import stdio_client
#
# server_params = StdioServerParameters(
#     command="npx",
#     args=["-y", "@modelcontextprotocol/server-postgres", "postgresql://localhost/mydb"],
# )
#
# async with stdio_client(server_params) as (read, write):
#     async with ClientSession(read, write) as session:
#         await session.initialize()
#         tools = await session.list_tools()
#         result = await session.call_tool("query", {"sql": "SELECT count(*) FROM users"})
```

MCP แยกการ implement เครื่องมือออกจากการใช้งานเครื่องมือ Postgres server รู้เรื่อง SQL GitHub server รู้เรื่อง API ส่วน agent ของคุณแค่ค้นหาและเรียกเครื่องมือ โดยไม่ต้องมีโค้ดเฉพาะ provider สำหรับแต่ละการเชื่อมต่อ

## ส่งมอบผลงาน (Ship It)

บทเรียนนี้ได้ผลลัพธ์เป็น `outputs/prompt-tool-designer.md` -- prompt template ที่นำกลับมาใช้ใหม่ได้สำหรับออกแบบนิยามเครื่องมือ ใส่คำอธิบายว่าคุณต้องการให้เครื่องมือทำอะไร แล้วมันจะสร้าง JSON Schema definition ที่สมบูรณ์พร้อม description, type และ constraint

นอกจากนี้ยังได้ `outputs/skill-function-calling-patterns.md` -- กรอบการตัดสินใจสำหรับการนำ function calling ไปใช้ใน production ครอบคลุมการออกแบบเครื่องมือ การจัดการ error ความปลอดภัย และ pattern เฉพาะของแต่ละ provider

## แบบฝึกหัด (Exercises)

1. **เพิ่มเครื่องมือตัวที่ 6: database query.** เขียนเครื่องมือ SQL จำลองที่มีตารางในหน่วยความจำ เครื่องมือรับชื่อตารางและเงื่อนไข filter (ไม่ใช่ raw SQL) ตรวจว่าชื่อตารางอยู่ใน allowlist และ filter operator ถูกจำกัดให้ใช้ได้เฉพาะ `=`, `>`, `<`, `>=`, `<=` คืนแถวที่ตรงเงื่อนไขเป็น JSON

2. **เขียนระบบ retry พร้อม error feedback.** เมื่อการเรียกเครื่องมือล้มเหลว (เช่น ไม่พบเมือง) ให้ส่งข้อความ error กลับไปยังฟังก์ชันตัดสินใจของโมเดล แล้วให้โมเดลแก้ argument ของตัวเอง ติดตามว่าแต่ละ call ใช้ retry กี่ครั้ง กำหนดให้ retry ได้สูงสุด 3 ครั้งต่อการเรียกเครื่องมือหนึ่งครั้ง

3. **สร้าง multi-step agent.** บาง query ต้องเรียกเครื่องมือต่อกันเป็นลูกโซ่ เช่น "อ่านไฟล์ config แล้วบอกฉันว่าตั้งค่าโมเดลอะไรไว้ จากนั้นค้นหาราคาของโมเดลนั้นบนเว็บ" เขียนลูปที่รันไปจนโมเดลตัดสินใจว่าไม่ต้องใช้เครื่องมืออีกแล้ว โดยส่งผลลัพธ์ที่สะสมไว้เข้าไปในทุกขั้นของการตัดสินใจ จำกัดไว้ที่ 10 รอบเพื่อป้องกัน infinite loop

4. **วัดความแม่นยำในการเลือกเครื่องมือ.** สร้าง test query 30 รายการพร้อมชื่อเครื่องมือที่คาดหวัง รันฟังก์ชันตัดสินใจของคุณกับทั้ง 30 รายการ แล้ววัดว่าเลือกเครื่องมือที่ถูกต้องคิดเป็นกี่เปอร์เซ็นต์ ระบุว่า query ไหนทำให้สับสนระหว่างเครื่องมือมากที่สุด

5. **เขียน tool call caching.** ถ้าเครื่องมือเดียวกันถูกเรียกด้วย argument เหมือนกันภายใน 60 วินาที ให้คืนผลลัพธ์จาก cache แทนการรันใหม่ ใช้ dictionary ที่มี key เป็น `(tool_name, frozenset(args.items()))` วัด cache hit rate ตลอดบทสนทนาที่มี 20 query

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|----------------|----------------------|
| Function calling | "Tool use" | โมเดลส่ง output เป็น JSON ที่มีโครงสร้างซึ่งอธิบายฟังก์ชันที่ต้องเรียก พร้อม argument ที่ระบุ โค้ดของคุณเป็นฝ่ายรัน ไม่ใช่โมเดล |
| Tool definition | "Function schema" | JSON Schema object ที่อธิบายชื่อ, วัตถุประสงค์, parameter และ type ของเครื่องมือ โมเดลอ่านส่วนนี้เพื่อตัดสินใจว่าจะใช้เครื่องมือเมื่อไรและอย่างไร |
| Tool choice | "Calling mode" | ควบคุมว่าโมเดลต้องเรียกเครื่องมือ (required), เรียกได้หรือไม่ก็ได้ (auto) หรือต้องเรียกเครื่องมือที่ระบุชื่อ (named) |
| Parallel calling | "Multi-tool" | โมเดลส่ง tool call หลายรายการในหนึ่ง turn ช่วยลดจำนวน round trip -- GPT-4o และ Claude รองรับทั้งคู่ |
| Tool result | "Function output" | ค่าที่คืนจากการรันเครื่องมือ ส่งกลับไปให้โมเดลเป็นข้อความ เพื่อให้โมเดลใช้ข้อมูลจริงในคำตอบได้ |
| Argument validation | "Input checking" | การตรวจว่า argument ที่โมเดลสร้างขึ้นตรงกับ type, ช่วงค่า และ constraint ที่คาดหวังหรือไม่ ก่อนรันเครื่องมือ |
| MCP | "Tool protocol" | Model Context Protocol -- มาตรฐานเปิดของ Anthropic สำหรับเปิดเผยเครื่องมือผ่าน server ที่ client ใดก็ได้ที่รองรับสามารถค้นหาและเรียกใช้ได้ |
| Agent loop | "ReAct loop" | วงรอบซ้ำของ โมเดลตัดสินใจเลือกเครื่องมือ, โค้ดรันเครื่องมือ, ผลลัพธ์ป้อนกลับ จนกว่าโมเดลจะมีข้อมูลเพียงพอที่จะตอบ |
| Tool poisoning | "Prompt injection via tools" | การโจมตีที่ผลลัพธ์ของเครื่องมือมี instruction ที่ชักจูงพฤติกรรมของโมเดล ต้อง sanitize output ของเครื่องมือทุกตัว |
| Rate limiting | "Call budget" | การกำหนดจำนวน tool call สูงสุดต่อบทสนทนา เพื่อป้องกัน infinite loop และค่าใช้จ่าย API ที่ควบคุมไม่ได้ |

## อ่านเพิ่มเติม (Further Reading)

- [OpenAI Function Calling Guide](https://platform.openai.com/docs/guides/function-calling) -- คู่มืออ้างอิงฉบับสมบูรณ์สำหรับการใช้ tool กับ GPT-4o รวมถึง parallel call, forced calling และ structured argument
- [Anthropic Tool Use Guide](https://docs.anthropic.com/en/docs/tool-use) -- การ implement tool use ของ Claude พร้อม input_schema, การตอบกลับหลายเครื่องมือ และการตั้งค่า tool_choice
- [Model Context Protocol Specification](https://modelcontextprotocol.io) -- มาตรฐานเปิดเพื่อให้เครื่องมือทำงานร่วมกันได้ข้าม AI application พร้อมสถาปัตยกรรม server/client
- [Schick et al., 2023 -- "Toolformer: Language Models Can Teach Themselves to Use Tools"](https://arxiv.org/abs/2302.04761) -- เปเปอร์ต้นแบบเรื่องการเทรน LLM ให้ตัดสินใจว่าเมื่อไรและอย่างไรจะเรียกเครื่องมือภายนอก
- [Patil et al., 2023 -- "Gorilla: Large Language Model Connected with Massive APIs"](https://arxiv.org/abs/2305.15334) -- การ fine-tune LLM ให้เรียก API ได้แม่นยำข้าม 1,645 API พร้อมลดการ hallucination
- [Berkeley Function Calling Leaderboard](https://gorilla.cs.berkeley.edu/leaderboard.html) -- benchmark แบบเรียลไทม์เปรียบเทียบความแม่นยำของ function calling ระหว่าง GPT-4o, Claude, Gemini และโมเดล open
- [Yao et al., "ReAct: Synergizing Reasoning and Acting in Language Models" (ICLR 2023)](https://arxiv.org/abs/2210.03629) -- วงรอบ Thought-Action-Observation ที่เป็น agent loop ชั้นนอกครอบทุก tool call; บทเรียนนี้จบตรงนี้ และ Phase 14 จะเริ่มต่อจากจุดนี้
- [Anthropic — Building effective agents (Dec 2024)](https://www.anthropic.com/research/building-effective-agents) -- ห้า pattern ที่ประกอบกันได้ (prompt chaining, routing, parallelization, orchestrator-workers, evaluator-optimizer) ที่สร้างจาก primitive ของ tool use เพียงอย่างเดียว
