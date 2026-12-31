یک عامل، طرح‌واره‌های ابزارها را برای مدل ارسال می‌کند و فراخوانی‌های ابزار را از آن دریافت می‌کند. آرگومان‌های پاسخ ممکن است نوع نادرستی داشته باشند، فیلدهایی از آن‌ها حذف شده باشد یا شامل کلیدهای اضافی باشند. پیش از اجرای ابزار، عامل باید هر فراخوانی را تجزیه و آرگومان‌های آن را اعتبارسنجی کند. خطاهایی که مسیر دقیق را مشخص می‌کنند، به مدل اجازه می‌دهند فراخوانی را در یک نوبت دیگر اصلاح کند.

## وظیفه

سه تابع بنویسید. فقط از ماژول استاندارد کتابخانهٔ `json` استفاده کنید.

1. `parse_tool_calls(reply_text)` بدنهٔ خام JSON پاسخ یک تکمیل چت را تجزیه می‌کند. فراخوانی‌ها در `body["choices"][0]["message"]["tool_calls"]` قرار دارند. هر فراخوانی دارای یک `id` و یک `function` است که شامل فیلدهای `name` و `arguments` است. فیلد `arguments` یک رشتهٔ JSON است، نه یک شیء. برای هر فراخوانی، یک دیکشنری `{"id": ..., "name": ..., "arguments": ...}` به ترتیب پاسخ برگردانید که در آن `arguments` دیکشنری رمزگشایی‌شده باشد.
   - اگر `tool_calls` وجود نداشته باشد یا `null` باشد، مقدار `[]` را برگردانید.
   - اگر `arguments` رشته‌ای خالی یا فقط شامل فاصله باشد، آرگومان‌ها برابر با `{}` هستند.
   - اگر `arguments` یک JSON معتبر نباشد یا به یک شیء JSON رمزگشایی نشود، خطای `ValueError` ایجاد کنید.
2. `validate_args(schema, args)` یک مقدار را با زیرمجموعه‌ای از JSON Schema تطبیق می‌دهد و فهرستی از رشته‌های خطا را برمی‌گرداند. فهرست خالی به معنای معتبر بودن مقدار است.
3. `check_reply(reply_text, schemas)` پاسخ را تجزیه می‌کند و برای هر فراخوانی، یک جفت `(id, errors)` به ترتیب پاسخ برمی‌گرداند. `schemas` نام هر ابزار را به طرح‌وارهٔ آن نگاشت می‌کند. برای نامی که در `schemas` وجود ندارد، خطاها برابر با `["/: unknown tool <name>"]` هستند.

زیرمجموعهٔ طرح‌واره شامل این کلیدواژه‌هاست: `type`، `properties`، `required`، `enum`، `additionalProperties` و `items`. نوع می‌تواند یکی از `object`، `array`، `string`، `integer`، `number`، `boolean` و `null` باشد. نوع JSON یک مقدار Python به شکل زیر است:

| مقدار Python | نوع JSON |
|---|---|
| `None` | `null` |
| `True`, `False` | `boolean` |
| `int` | `integer` |
| `float` | `number` |
| `str` | `string` |
| `list` | `array` |
| `dict` | `object` |

نوع `integer` فقط با نوع JSONِ `integer` مطابقت دارد؛ بنابراین `1.0` با آن مطابقت ندارد. نوع `number` با `integer` و `number` مطابقت دارد. مقدار بولی هرگز با `integer` یا `number` مطابقت نمی‌کند.

یک مقدار را در یک مسیر، با انجام مراحل زیر و به همین ترتیب بررسی کنید:

1. اگر طرح‌واره دارای `type` باشد و مقدار با آن مطابقت نداشته باشد، `<path>: expected <type>, got <json type>` را اضافه کنید. بررسی را متوقف کنید. مقادیر فرزند را بررسی نکنید.
2. اگر طرح‌واره دارای `enum` باشد و مقدار در فهرست (از نوع Python `==`) وجود نداشته باشد، `<path>: value <json.dumps(value)> is not in <json.dumps(enum)>` را اضافه کنید. بررسی را متوقف کنید.
3. اگر نوع برابر با `object` باشد:
   1. برای هر نام در `required`، به ترتیب فهرست، که کلید مقدار نیست، `<path>/<name>: missing required property` را اضافه کنید.
   2. سپس برای هر کلید مقدار، به ترتیب ورودی: اگر کلید در `properties` باشد، مقدار فرزند را در مسیر `<path>/<key>` بررسی کنید. در غیر این صورت، اگر `additionalProperties` برابر با `false` باشد، `<path>/<key>: unexpected property` را اضافه کنید. در نبود `additionalProperties: false`، کلیدهای اضافی مجاز هستند.
4. اگر نوع برابر با `array` باشد و طرح‌واره دارای `items` باشد، هر عنصر را در مسیر `<path>/<index>` و به ترتیب اندیس بررسی کنید.

یک مسیر، یک JSON Pointer است. مسیر مقدار ریشه برابر با `/` است. مسیر یک فرزند از مسیر والد، یک اسلش و بخش مربوطه تشکیل می‌شود. مسیر فرزند ریشهٔ `/` با کلید `city` برابر با `/city` است. در هر بخش، ابتدا `~` را با `~0` و سپس `/` را با `~1` جایگزین کنید.

## ورودی و خروجی

| نام | نوع | معنا |
|---|---|---|
| `reply_text` | `str` | بدنهٔ خام JSON یک پاسخ |
| `schema` | `dict` | یک طرح‌واره از زیرمجموعهٔ بالا |
| `args` | هر مقدار JSON | مقداری که باید بررسی شود، معمولاً یک دیکشنری |
| `schemas` | `dict` | نگاشتی از نام ابزارها به طرح‌واره‌های آن‌ها |

- `parse_tool_calls` یک `list` از `dict` برمی‌گرداند.
- `validate_args` یک `list` از `str` برمی‌گرداند.
- `check_reply` یک `list` شامل `(str, list of str)` تاپل برمی‌گرداند.

## محدودیت‌ها

- عمق تو‌در‌تویی طرح‌واره‌ها حداکثر ۵ سطح است.
- طرح‌واره یا آرگومان‌ها را تغییر ندهید.
- فقط از کتابخانهٔ استاندارد استفاده کنید.

## مثال‌ها

```python
REPLY = '{"choices": [{"message": {"role": "assistant", "content": null, "tool_calls": [{"id": "call_abc123", "type": "function", "function": {"name": "get_weather", "arguments": "{\\"city\\":\\"Bengaluru\\",\\"units\\":\\"celsius\\"}"}}, {"id": "call_def456", "type": "function", "function": {"name": "get_weather", "arguments": "{\\"city\\":42,\\"units\\":\\"kelvin\\",\\"days\\":3}"}}]}, "finish_reason": "tool_calls"}]}'
WEATHER = {
    "type": "object",
    "properties": {
        "city": {"type": "string"},
        "units": {"type": "string", "enum": ["celsius", "fahrenheit"]},
    },
    "required": ["city", "units"],
    "additionalProperties": False,
}
parse_tool_calls(REPLY)
```

```text
[{'id': 'call_abc123', 'name': 'get_weather', 'arguments': {'city': 'Bengaluru', 'units': 'celsius'}}, {'id': 'call_def456', 'name': 'get_weather', 'arguments': {'city': 42, 'units': 'kelvin', 'days': 3}}]
```

```python
check_reply(REPLY, {"get_weather": WEATHER})
```

```text
[('call_abc123', []), ('call_def456', ['/city: expected string, got integer', '/units: value "kelvin" is not in ["celsius", "fahrenheit"]', '/days: unexpected property'])]
```

```python
USER = {
    "type": "object",
    "required": ["id", "tags"],
    "properties": {
        "id": {"type": "integer"},
        "tags": {"type": "array", "items": {"type": "string", "enum": ["a", "b"]}},
        "score": {"type": "number"},
        "active": {"type": "boolean"},
    },
    "additionalProperties": False,
}
validate_args(USER, {"id": True, "tags": ["a", "c", 3], "score": 1, "extra/x": 1, "active": 1})
```

```text
['/id: expected integer, got boolean', '/tags/1: value "c" is not in ["a", "b"]', '/tags/2: expected string, got integer', '/extra~1x: unexpected property', '/active: expected boolean, got integer']
```
