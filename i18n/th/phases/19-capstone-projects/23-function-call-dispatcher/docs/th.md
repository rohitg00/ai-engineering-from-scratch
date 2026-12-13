# ตัวจัดส่ง Function Call (Function Call Dispatcher)

> ตัวจัดส่งคือจุดที่ harness ชำระทุกคำสัญญาที่ schema ให้ไว้ ทั้ง timeout, retry, dedupe และการแมป error ทั้งหมดอยู่ที่รอยต่อจุดเดียว

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 13 lessons 01-07, Phase 14 lesson 01
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)
- ห่อ tool handler ด้วย timeout ต่อการเรียกแต่ละครั้ง ที่คืน error แบบมีชนิดแทนที่จะทำให้ loop ค้าง
- ใช้ exponential backoff retry พร้อม jitter และจำนวนความพยายามสูงสุด
- ทำ dedupe ของ retry ด้วย idempotency key เพื่อให้ retry ที่แข่งกับการเรียกเดิมที่ช้า ไม่ถูกรันสองครั้ง
- แมป exception ของ handler และ transport fault เข้ากับ error envelope เดียวที่ harness loop เข้าใจอยู่แล้ว
- จำกัด parallel dispatch ด้วย concurrency limit เพื่อให้การ fan-out ของ tool call สี่สิบครั้งไม่ทำให้ event loop หมดแรง

```figure
cf-dispatch-retry
```

## ตัวจัดส่งอยู่ตรงไหน (Where the dispatcher sits)

อยู่ระหว่าง harness loop (บทที่ยี่สิบ) กับ tool registry (บทที่ยี่สิบเอ็ด) transport (บทที่ยี่สิบสอง) ป้อนข้อมูลให้ loop loop ส่ง tool call ให้ตัวจัดส่ง ตัวจัดส่งเรียก registry รัน handler แล้วคืนผลลัพธ์ หรือ error envelope ในรูปแบบ JSON-RPC

```mermaid
flowchart TD
    loop[harness loop]
    disp[dispatcher]
    reg[tool registry]
    handler[handler]
    loop --> disp
    disp -->|get name| reg
    disp -->|validate args| reg
    disp -->|asyncio.wait_for handler args timeout| handler
    handler -->|success| disp
    handler -->|TimeoutError -> retry or fail| disp
    handler -->|Exception -> map to error code| disp
    disp -->|Ok result or DispatchError| loop
```

ตัวจัดส่งเป็นเลเยอร์เดียวที่รู้จัก timer, retry และ idempotency loop ไม่รู้ registry ไม่รู้ handler ไม่รู้ การแยกแบบนี้คือเป้าหมายของการออกแบบ

## Timeout (Timeouts)

แต่ละ tool มี timeout เริ่มต้น registry record เก็บ `timeout_ms` ไว้ ตัวจัดส่งจะ override ค่านี้ด้วย per-call override เมื่อ harness ส่งมาให้ เราใช้ `asyncio.wait_for` เมื่อหมดเวลา handler task จะถูกยกเลิก และตัวจัดส่งคืน `DispatchError(kind="timeout")`

โดยค่าเริ่มต้น timeout ไม่ใช่ error ที่ retry ได้สำหรับ tool ที่ไม่ idempotent `db.write` ที่หมดเวลาอาจ commit ไปแล้วหรือไม่ก็ได้ การ retry จะทำให้การเขียนซ้ำ ตัวจัดส่งจึงเคารพ flag `idempotent` จาก registry record tool ที่ idempotent จะ retry ได้ tool ที่ไม่ idempotent จะไม่ retry

## Retry พร้อม exponential backoff (Retries with exponential backoff)

นโยบาย retry คือสูงสุดสามครั้ง backoff เป็นแบบ exponential พร้อม jitter

```text
attempt 1  -> delay 0
attempt 2  -> delay 0.1s * (1 + random[0..0.5])
attempt 3  -> delay 0.4s * (1 + random[0..0.5])
```

มีเพียง error `timeout` และ `transient` เท่านั้นที่ retry ได้ error `schema`, `not_found` หรือ `internal` จะไม่ retry error ของ schema เป็นแบบ deterministic การ retry ไม่เปลี่ยนผลลัพธ์ และยังกิน budget เปล่า ๆ

retry loop เคารพ budget จาก harness ถ้า budget ของผู้เรียกเหลือ tool call เป็นศูนย์ ตัวจัดส่งจะล้มเหลวทันทีตั้งแต่ความพยายามแรกและคืน `kind="budget_exceeded"`

## Dedupe ด้วย idempotency key (Idempotency key dedupe)

การ retry ที่เกิดขึ้นขณะที่การเรียกเดิมยังค้างอยู่ เป็นบั๊กจริงในโปรดักชัน การเรียกแรกค้างที่ 4.9 วินาที (ต่ำกว่า timeout เล็กน้อย) การ retry ถูกยิงที่ 5 วินาที ตอนนี้มีสอง request แข่งกันเข้า backend เดียวกัน ถ้า tool นั้นคือ `payments.charge` คุณก็เก็บเงินสองครั้งแล้ว

ตัวจัดส่งรับ `idempotency_key` แบบไม่บังคับ ถ้า key เดียวกันยังอยู่ในสถานะ in flight เมื่อมีการเรียกเข้ามา ตัวจัดส่งจะรอ future ที่ค้างอยู่และคืนผลลัพธ์ของมัน cache เก็บ key ไว้หกสิบวินาทีหลังการทำงานเสร็จ เพื่อรองรับ retry ที่มาช้า

key เป็นความรับผิดชอบของผู้เรียก harness สร้างมันจาก planner: `f"{step_id}:{tool_name}:{hash(args)}"` ตัวจัดส่งไม่สร้าง key ขึ้นเอง เพราะถ้าสร้าง key จาก arguments อย่างเดียว การเรียกสองครั้งที่มีความหมายต่างกันจะดูเหมือนกัน

## Error envelope

การจัดส่งที่ล้มเหลวจะคืนรูปแบบเดียว

```text
DispatchError
  kind        : "timeout" | "transient" | "schema" | "not_found" | "internal" | "budget_exceeded"
  message     : str
  attempts    : int
  jsonrpc_code: int   (one of -32601, -32602, -32603)
```

harness loop แมป `kind` ไปยังสถานะถัดไป `schema` และ `not_found` ไปที่ `on_error` และกระตุ้นการ replan `timeout` และ `transient` ไปที่ `on_error` และอาจ replan หรือไม่ก็ได้ ขึ้นอยู่กับจำนวนความพยายาม `budget_exceeded` กระตุ้น `on_budget_exceeded`

## Concurrency limit สำหรับ fan-out (Concurrency limit on fan-out)

`gather(*calls)` รันทุก coroutine พร้อมกัน ถ้ามี tool call สี่สิบครั้ง ก็คือสี่สิบ socket ที่เปิดค้างหรือสี่สิบ pipe ของ subprocess backend ส่วนใหญ่ไม่ชอบให้ client เดียวเปิดการเชื่อมต่อขนานสี่สิบเส้น

ตัวจัดส่งห่อ `gather` ด้วย semaphore ค่า concurrency limit เริ่มต้นคือแปด แต่ละการเรียกจะ acquire semaphore ก่อนส่ง และ release เมื่อเสร็จ ผู้เรียกเห็น output ในรูปแบบ `gather` แต่การจัดตารางงานจริงถูกจำกัดขอบเขตไว้

## ขั้นตอนของการเรียกหนึ่งครั้ง (Flow for one call)

```mermaid
flowchart TD
    start([caller: dispatch name, args, opts])
    validate[registry.validate name, args]
    schema_err[DispatchError kind=schema]
    idem_check{idempotency cache?}
    in_flight[await existing future]
    cached[return cached result]
    attempt[asyncio.wait_for handler args, timeout]
    success[cache + return result]
    timeout_branch{TimeoutError + idempotent?}
    retry[retry with backoff]
    fail[DispatchError]
    transient_branch{TransientError?}
    other[map Exception to kind, no retry]
    exhausted[DispatchError]

    start --> validate
    validate -->|errors| schema_err
    validate -->|ok| idem_check
    idem_check -->|hit in flight| in_flight
    idem_check -->|hit recent| cached
    idem_check -->|miss| attempt
    attempt --> success
    attempt --> timeout_branch
    timeout_branch -->|yes| retry
    timeout_branch -->|no| fail
    attempt --> transient_branch
    transient_branch -->|yes, attempts left| retry
    transient_branch -->|exhausted| exhausted
    attempt --> other
    retry --> attempt
```

## วิธีอ่านโค้ด (How to read the code)

`code/main.py` นิยาม `Dispatcher`, `DispatchError` และ `TransientError` ตัวจัดส่งรับ registry ตอนสร้าง entry point เดียวคือ async `dispatch(name, args, ...)` การ timeout ต่อความพยายามแต่ละครั้งถูกใช้แบบ inline ภายใน `_run_with_retries` โดยใช้ `asyncio.wait_for` `gather_bounded(calls)` รันหลาย dispatch พร้อมกันภายใต้ concurrency limit

`code/tests/test_dispatcher.py` ครอบคลุม timeout ที่ทำงาน, retry กรณี transient, การไม่ retry เมื่อเป็น schema error, idempotency dedupe (การเรียกพร้อมกันสองครั้งที่มี key เดียวกันจะรวมเหลือหนึ่งการเรียก handler) และ concurrency limiting (semaphore ทำงานจริง)

เทสต์ใช้ `asyncio.sleep(0)` และ handler ที่เป็น deterministic ซึ่งอิง `Counter` ผลคือเทสต์จบภายในมิลลิวินาที และไม่ขึ้นกับเวลาจริงของนาฬิกา

## ไปต่อ (Going further)

มีสองส่วนขยายที่ตัวจัดส่งระดับโปรดักชันมักเพิ่มเข้ามา อย่างแรกคือ structured logging ในทุกการเปลี่ยนสถานะ (event stream ของ loop ให้ข้อมูลนี้อยู่แล้ว แต่ตัวจัดส่งควรปล่อย event `dispatch.attempt` และ `dispatch.retry` ด้วย) อย่างที่สองคือ circuit breaker เมื่อล้มเหลวครบ N ครั้งภายในช่วงเวลาหนึ่ง tool จะเข้าสู่ช่วง cool-down ซึ่ง dispatch จะคืน `kind="circuit_open"` ทันที แทนที่จะพยายามเรียก handler ทั้งสองอย่างนี้ใส่เพิ่มเข้าไปบนตัวจัดส่งนี้ได้โดยไม่ต้องเปลี่ยน contract

บทที่ยี่สิบสี่จะเชื่อมตัวจัดส่งเข้ากับ plan-and-execute agent เพื่อให้คุณเห็นชิ้นส่วนทั้งสี่ทำงานร่วมกัน
