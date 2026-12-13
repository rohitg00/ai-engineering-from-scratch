# การเรียกใช้ tool แบบขนานและการสตรีมกับ tools (Parallel Tool Calls and Streaming with Tools)

> การรอ weather lookup สามรายการตามลำดับ หมายถึงการไปกลับระหว่าง LLM สามรอบ แต่ถ้ารันแบบขนาน เวลารวมจะเหลือแค่เวลาของการเรียกที่ช้าที่สุดหนึ่งครั้ง ตอนนี้ผู้ให้บริการ frontier ทุกรายต่างก็ส่ง tool call หลายรายการในหนึ่ง turn แล้ว ประโยชน์นั้นเป็นของจริง แต่ส่วนที่ต้องเขียนเชื่อมต่อนั้นละเอียดอ่อน บทเรียนนี้จะอธิบายทั้งสองส่วน ได้แก่การกระจายงานแบบขนานและการประกอบ argument ที่สตรีมมา โดยเน้นกับดักเรื่องการจับคู่ id

**Type:** Build
**Languages:** Python, TypeScript (stdlib, thread pool + streaming harness)
**Prerequisites:** Phase 13 · 02 (function calling deep dive)
**Time:** ~75 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- อธิบายว่าทำไม `parallel_tool_calls: true` ถึงมีอยู่ และเมื่อใดควรปิดการใช้งาน
- จับคู่ชิ้นส่วน argument ที่สตรีมมากับ tool-call id ที่ถูกต้องระหว่างการกระจายงานแบบขนาน
- ประกอบสตริง `arguments` ที่เป็นส่วนย่อยให้เป็น JSON ที่สมบูรณ์ โดยไม่ parse ก่อนเวลา
- รัน benchmark สภาพอากาศสามเมือง เพื่อแสดงความแตกต่างของ latency ระหว่างการทำตามลำดับกับแบบขนาน

## ปัญหา (The Problem)

ถ้าไม่มี parallel call เอเจนต์ที่ตอบคำถาม "อากาศในเบงกาลูรู โตเกียว และซูริกเป็นอย่างไร" จะทำแบบนี้:

```
user -> LLM
LLM -> call get_weather(Bengaluru)
host -> run executor, reply with result
LLM -> call get_weather(Tokyo)
host -> run executor, reply with result
LLM -> call get_weather(Zurich)
host -> run executor, reply with result
LLM -> final text answer
```

นี่คือการไปกลับกับ LLM สามรอบ โดยแต่ละรอบยังต้องจ่าย latency ของ executor ด้วย ซึ่งช้ากว่าเวลาจริงในอุดมคติประมาณสี่เท่า

เมื่อใช้ parallel call:

```
user -> LLM
LLM -> call get_weather(Bengaluru); call get_weather(Tokyo); call get_weather(Zurich)
host -> run all three executors concurrently, reply with three results
LLM -> final text answer
```

มีการไปกลับกับ LLM เพียงรอบเดียว และเวลาของ executor คือค่าสูงสุดในสามการเรียก ไม่ใช่ผลรวม benchmark จริงบน OpenAI, Anthropic และ Gemini แสดงให้เห็นว่าเวลา wall-clock ลดลง 60 ถึง 70 เปอร์เซ็นต์ในงาน fan-out

ราคาที่ต้องจ่ายคือความซับซ้อนของการจับคู่ เมื่อทั้งสามการเรียกเสร็จไม่ตามลำดับ ผลลัพธ์ของคุณต้องแนบ `tool_call_id` ที่ตรงกันไปด้วย เพื่อให้โมเดลเรียงจับคู่ได้ และเมื่อผลลัพธ์ถูกสตรีม คุณต้องประกอบชิ้นส่วน argument ที่เป็นส่วนย่อยให้เป็น JSON ที่สมบูรณ์ก่อนรัน Gemini 3 เพิ่ม id ที่ไม่ซ้ำกันเข้ามาบางส่วนเพื่อแก้ปัญหาจริงที่ parallel call สองรายการไปยัง tool เดียวกันแยกไม่ออก

## แนวคิด (The Concept)

### การเปิดใช้งาน parallel

- **OpenAI** `parallel_tool_calls: true` เปิดอยู่เป็นค่าเริ่มต้น ตั้งค่า `false` เพื่อบังคับให้ทำตามลำดับ
- **Anthropic** ทำงานแบบขนานผ่าน `disable_parallel_tool_use: false` (เปิดเป็นค่าเริ่มต้นใน Claude 3.5 ขึ้นไป) ตั้งค่า `true` เพื่อให้ทำตามลำดับ
- **Gemini** รองรับการทำงานแบบขนานอยู่แล้วเสมอ `tool_config.function_calling_config.mode = "AUTO"` ให้โมเดลตัดสินใจเอง

ควรปิด parallel เมื่อ tool มีการพึ่งพาลำดับ (`create_file` แล้วตามด้วย `write_file`) เมื่อ output ของการเรียกหนึ่งส่งผลต่อ input ของอีกการเรียกหนึ่ง หรือเมื่อ rate limiter รับ fan-out ไม่ไหว

### การจับคู่ id

ทุกการเรียกที่โมเดลส่งออกมามี `id` ทุกผลลัพธ์ที่ host ส่งกลับต้องมี id เดียวกัน ถ้าไม่มี ผลลัพธ์จะกำกวม

- **OpenAI** `tool_call_id` อยู่บนทุกข้อความที่มี tool role
- **Anthropic** `tool_use_id` อยู่บนทุกบล็อก `tool_result`
- **Gemini** `id` อยู่บนทุก `functionResponse` (Gemini 3 ขึ้นไป ส่วน Gemini 2 จับคู่ด้วยชื่อ ซึ่งพังเมื่อเป็นการเรียกชื่อเดียวกันแบบขนาน)

### การรัน call พร้อมกัน

host รันแต่ละ executor ของการเรียกบน thread, coroutine หรือ remote worker ของตัวเอง harness ง่ายๆ ใช้ thread pool ส่วนระบบ production ใช้ asyncio กับ `asyncio.gather` หรือ structured concurrency ลำดับการเสร็จสิ้นคาดเดาไม่ได้ id คือตัวระบุที่ใช้อ้างอิง

บั๊กที่พบบ่อยคือการตอบกลับด้วยผลลัพธ์ตามลำดับของรายการ call แทนลำดับการเสร็จสิ้น วิธีนี้มักใช้ได้ เพราะโมเดลสนใจแค่ `tool_call_id` แต่ถ้าผลลัพธ์หายหรือซ้ำ การส่งลิสต์ตอบกลับที่สลับลำดับไปจากลำดับที่ผลลัพธ์มาถึง จะทำให้หาช่องว่างในล็อกได้ยากขึ้น ควรตอบกลับตามลำดับการเสร็จสิ้นพร้อม id ที่ชัดเจน

### การสตรีม tool call

เมื่อโมเดลสตรีม `arguments` จะมาเป็นชิ้นส่วน การสตรีมชิ้นส่วนสามชุดสำหรับการเรียกแบบขนานสามรายการจะสลับกันบนสาย คุณต้องมี accumulator หนึ่งตัวต่อ id หนึ่งตัว

แยกตามผู้ให้บริการ:

- **OpenAI** แต่ละ chunk คือ `choices[0].delta.tool_calls[i].function.arguments` (สตริงส่วนย่อย) chunk มี `index` (ตำแหน่งในลิสต์การเรียก) คุณสะสมค่าตาม index อ่าน `id` เมื่อปรากฏครั้งแรก และ parse JSON เมื่อ `finish_reason = "tool_calls"`
- **Anthropic** event ของการสตรีมคือ `message_start` จากนั้นมี `content_block_start` หนึ่งรายการต่อบล็อก ที่มี type `tool_use` (ซึ่งมี id, name และ input ที่ว่างเปล่า) event `content_block_delta` มาพร้อม chunk `input_json_delta` และ `content_block_stop` ปิดแต่ละบล็อก
- **Gemini** `streamFunctionCallArguments` (Gemini 3 ขึ้นไป) ส่ง chunk ที่มี `functionCallId` เพื่อให้การเรียกสลับกันได้อย่างเรียบร้อย ก่อน Gemini 3 การสตรีมจะคืนค่าการเรียกที่สมบูรณ์เพียงหนึ่งรายการในแต่ละครั้ง

### JSON ที่เป็นส่วนย่อยและกับดัก parse-early

คุณจะ parse `arguments` ไม่ได้จนกว่ามันจะสมบูรณ์ JSON ที่เป็นส่วนย่อยอย่าง `{"city": "Beng` ไม่ถูกต้องและจะเกิด error วิธีตรวจที่ถูกต้องคือสัญญาณสิ้นสุดการเรียกของผู้ให้บริการ ได้แก่ `finish_reason = "tool_calls"` ของ OpenAI, `content_block_stop` ของ Anthropic หรือ stream-end event ของ Gemini เมื่อถึงตอนนั้นจึงค่อยลอง `json.loads` แนวทางที่แข็งแรงกว่าคือใช้ incremental JSON parser ที่ส่ง event ออกมาเมื่อโครงสร้างแต่ละส่วนสมบูรณ์ คู่มือการสตรีมของ OpenAI แนะนำวิธีนี้สำหรับ UX ที่แสดงตัวบ่งชี้ "กำลังคิด" แบบสด การนับวงเล็บปีกกาไม่น่าเชื่อถือในการตรวจความสมบูรณ์ เพราะวงเล็บปีกกาที่อยู่ในสตริงที่มีเครื่องหมายคำพูดหรือเนื้อหาที่ escape แล้วจะทำให้ตรวจผิดได้ จึงควรใช้เป็นวิธีช่วย debug แบบไม่เป็นทางการเท่านั้น

### การเสร็จสิ้นที่ไม่ตามลำดับ

```
call_A: fast API, returns first
call_B: slow API, returns second
call_C: median API, returns third
```

การตอบกลับของ host ยังต้องอ้าง id:

```
[{role: "tool", tool_call_id: "call_A", content: ...},
 {role: "tool", tool_call_id: "call_B", content: ...},
 {role: "tool", tool_call_id: "call_C", content: ...}]
```

ลำดับในการตอบกลับไม่มีผลต่อความถูกต้องบน OpenAI หรือ Anthropic ส่วน Gemini รับลำดับใดก็ได้ ขอแค่ id ตรงกัน

### Benchmark: ตามลำดับกับแบบขนาน

harness ใน `code/main.py` จำลอง executor สามตัวที่มี latency 400, 600 และ 800 ms แบบตามลำดับใช้เวลารวม 1800 ms ส่วนแบบขนานใช้ max(400, 600, 800) = 800 ms ความต่างนี้เป็นค่าคงที่ ไม่ได้แปรตามสัดส่วน ดังนั้นการประหยัดเวลาจะเพิ่มขึ้นตามจำนวน tool

ข้อควรระวังในโลกจริง: parallel call สร้างแรงกดดันให้ API ปลายทาง fan-out 10 ทางไปยังบริการที่มี rate limit จะล้มเหลว Phase 13 · 17 ครอบคลุม backpressure ระดับ gateway ส่วน semantics ของการ retry วางแผนไว้สำหรับ phase ในอนาคต

### เวลา wall-clock ของการกระจายงานแบบสตรีม

ถ้าโมเดลสตรีมเอง คุณสามารถเริ่มรัน executor ได้ทันทีที่ argument ของการเรียกหนึ่งสมบูรณ์ แทนที่จะรอให้ทุกการเรียกเสร็จ นี่เป็นการปรับปรุงที่ OpenAI ระบุไว้ในเอกสาร แต่ SDK ไม่ได้เปิดให้ใช้ทุกตัว harness ในบทเรียนนี้ทำแบบนี้: ทันทีที่การสตรีมจำลองให้ object argument ที่สมบูรณ์ host จะเริ่มการเรียกนั้น

```figure
tp-parallel-fanout
```

## การใช้งาน (Use It)

`code/main.py` มีสองส่วน ส่วนแรกรันการเรียกสภาพอากาศจำลองสามรายการทั้งแบบตามลำดับและแบบขนานโดยใช้ `concurrent.futures.ThreadPoolExecutor` แล้วพิมพ์เวลา wall-clock ส่วนที่สองเล่นซ้ำการตอบกลับแบบสตรีมปลอม ซึ่งเป็น chunk ของ `arguments` สามการเรียกที่สลับกันอยู่บนสตรีมเดียว แล้วประกอบกลับตาม id ด้วย `StreamAccumulator` ไม่มี LLM ไม่มี network มีแค่ตรรกะการประกอบเท่านั้น

สิ่งที่ควรสังเกต:

- ตัวจับเวลาแบบตามลำดับแสดง 1.8 วินาที ส่วนแบบขนานแสดง 0.8 วินาที ด้วย latency จำลองชุดเดียวกัน
- accumulator จัดการ chunk ที่มาไม่ตามลำดับได้ โดยบัฟเฟอร์ตาม id และ parse เฉพาะเมื่อ JSON ของแต่ละการเรียกสมบูรณ์
- executor เริ่มทำงานทันทีที่ argument ของ id หนึ่งสมบูรณ์ ไม่ได้รอให้ทุกสตรีมจบ

## นำไปใช้จริง (Ship It)

บทเรียนนี้สร้าง `outputs/skill-parallel-call-safety-check.md` เมื่อได้ tool registry skill จะตรวจว่า tool ใดปลอดภัยที่จะรันแบบขนาน ตัวใดมีการพึ่งพาลำดับ และตัวใดจะทำให้ rate limit ของปลายทางรับไม่ไหว แล้วคืน registry ฉบับปรับปรุงพร้อมแฟล็ก `parallel_safe` ของแต่ละ tool

## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` แล้วปรับ latency จำลอง ยืนยันว่าอัตราส่วนระหว่างแบบขนานกับแบบตามลำดับประมาณ `max/sum` (การรันจริงจะคลาดเคลื่อนเล็กน้อยจากการจัดตารางของ thread, การทำ serialization และ overhead ของ harness) latency แบบไหนที่ทำให้การทำแบบขนานไม่มีความหมายอีกต่อไป?

2. ขยาย accumulator ให้จัดการกรณี "การเรียกถูกยกเลิกกลางการสตรีม" โดยทิ้งบัฟเฟอร์และส่ง event `cancelled` ผู้ให้บริการรายใดระบุกรณีนี้ไว้อย่างชัดเจนในเอกสาร? ตรวจความหมายของ `content_block_stop` ของ Anthropic และพฤติกรรมของ `finish_reason: "length"` ของ OpenAI

3. แทนที่ thread pool ด้วย `asyncio.gather` แล้ว benchmark ทั้งสองแบบ คุณควรเห็นการปรับปรุงเล็กน้อยในแบบ async เพราะต้นทุนการสลับ context ต่ำกว่า แต่จะเห็นก็ต่อเมื่อ executor ทำ I/O จริงเท่านั้น

4. เลือก tool สองตัวที่ไม่ควรทำแบบขนาน (เช่น `create_file` แล้วตามด้วย `write_file`) เพิ่มกราฟ `ordering_dependency` เข้าไปใน registry แล้วควบคุมการ fan-out แบบขนานด้วยกราฟนั้น นี่คือกลไกขั้นต่ำสำหรับการจัดตารางที่รับรู้การพึ่งพา ซึ่ง phase ด้าน agent engineering ในอนาคตจะทำให้เป็นทางการ

5. อ่านส่วน parallel function calling ของ OpenAI และเอกสาร `disable_parallel_tool_use` ของ Anthropic ระบุ tool ประเภทจริงหนึ่งประเภทที่ Anthropic แนะนำให้ปิด parallelism (คำใบ้: การเปลี่ยนแปลงที่มีผลกระทบต่อทรัพยากรเดียวกัน)

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|----------------|------------------------|
| Parallel tool calls | "Fan-out ใน turn เดียว" | โมเดลส่ง tool call หลายรายการใน assistant message เดียว |
| `parallel_tool_calls` | "แฟล็กของ OpenAI" | เปิดหรือปิดการส่ง call หลายรายการ |
| `disable_parallel_tool_use` | "ตัวตรงข้ามของ Anthropic" | แฟล็กแบบ opt-out ค่าเริ่มต้นคือเปิด parallel |
| Tool call id | "ตัวจับคู่" | ตัวระบุของแต่ละการเรียก ที่ข้อความผลลัพธ์ต้องส่งกลับมา |
| Accumulator | "บัฟเฟอร์การสตรีม" | บัฟเฟอร์สตริงต่อ id สำหรับ chunk `arguments` ที่เป็นส่วนย่อย |
| Out-of-order completion | "ตัวไหนเสร็จก่อนก็ได้" | การเรียกแบบขนานเสร็จในลำดับที่คาดเดาไม่ได้ id คือตัวเชื่อม |
| Dependency graph | "ข้อจำกัดด้านลำดับ" | tool ที่ output ป้อนเป็น input ของ tool อื่น ทำแบบขนานไม่ได้ |
| Parse-early trap | "JSON.parse พัง" | การพยายาม parse สตริง `arguments` ที่ยังไม่สมบูรณ์ |
| `streamFunctionCallArguments` | "ฟีเจอร์ของ Gemini 3" | chunk ของ argument ที่สตรีมมา โดยแต่ละการเรียกมี id ที่ไม่ซ้ำกัน |
| Completion-order reply | "ไม่ต้องรอทุกตัว" | ตอบผลลัพธ์ตามที่มาถึง โดยใช้ id เป็นตัวอ้างอิง |
## แหล่งอ่านเพิ่มเติม (Further Reading)

- [OpenAI — Parallel function calling](https://platform.openai.com/docs/guides/function-calling#parallel-function-calling) — พฤติกรรมเริ่มต้นและ flag สำหรับปิดการทำงานนี้
- [Anthropic — Parallel tool use](https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use) — `disable_parallel_tool_use` และการรวมผลลัพธ์เป็นชุด
- [Google — Gemini function calling parallel section](https://ai.google.dev/gemini-api/docs/function-calling) — การเรียกแบบขนานที่ผูกด้วย id ตั้งแต่ Gemini 3
- [OpenAI — Streaming responses with tools](https://platform.openai.com/docs/api-reference/responses-streaming) — การประกอบ argument ที่ทยอยมาเป็นชิ้นจาก stream ของ OpenAI
- [Anthropic — Streaming messages](https://docs.anthropic.com/en/api/messages-streaming) — `content_block_delta` พร้อม `input_json_delta`
