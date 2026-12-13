# บทเรียนแคปสโตนที่ 28: การสังเกตการณ์ด้วย OTel GenAI Spans และ Prometheus Metrics (Capstone Lesson 28: Observability with OTel GenAI Spans and Prometheus Metrics)

> เอเจนต์ที่ไม่มีการสังเกตการณ์ก็เหมือนกล่องดำที่กินเงินไปเรื่อย ๆ บทเรียนนี้เขียน span builder ขึ้นเองตั้งแต่ศูนย์ ซึ่งสร้างระเบียนที่สอดคล้องกับ OpenTelemetry GenAI semantic conventions แล้วเขียนลงไฟล์ JSON-Lines โดยหนึ่ง span ต่อหนึ่งบรรทัด และเปิดเผย counter กับ histogram ในรูปแบบ Prometheus text ทั้งหมดเป็น Python ของ stdlib และรันแบบออฟไลน์ได้

**Type:** Build
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 19 · 25 (verification gates), Phase 19 · 26 (sandbox), Phase 19 · 27 (eval harness), Phase 13 · 20 (OpenTelemetry GenAI), Phase 14 · 23 (OTel GenAI conventions)
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- สร้าง data class ของ span ที่มีโครงสร้างตาม OpenTelemetry GenAI semantic conventions
- เขียน JSONL exporter ที่เขียน span ที่สมบูรณ์ในตัวเองหนึ่งรายการต่อหนึ่งบรรทัด
- สร้าง counter และ histogram ที่มี label และแสดงผลในรูปแบบ Prometheus text
- ครอบ callable ใด ๆ ด้วย span context manager ที่บันทึก duration, status และ exception
- ตรวจสอบว่า span ที่ส่งออกไปสามารถ roundtrip ผ่าน `json.loads` และตรงกับโครงสร้างของ spec

## ปัญหา (The Problem)

เอเจนต์เขียนโค้ดที่ใช้งานจริงจะสร้างผลลัพธ์สามประเภทในทุกเทิร์น ได้แก่ การเรียกโมเดล การรันเครื่องมือ และการตัดสินใจของ verification gate ถ้าไม่มี telemetry ที่มีโครงสร้าง ทั้งสามอย่างนี้แทบไม่มีประโยชน์เลย

ความล้มเหลวรูปแบบแรกคือไม่มี trace วันอังคารมีบางอย่างผิดพลาด แต่สิ่งที่มีบันทึกไว้คือ chat log ยาว 500 บรรทัด ไม่มีข้อมูลว่าเครื่องมือตัวไหนทำงาน ใช้เวลานานแค่ไหน prompt ใช้ token ไปเท่าไร หรือ gate ปฏิเสธอะไรไปบ้าง ผู้เขียนเอเจนต์ต้องเดาเอา

ความล้มเหลวรูปแบบที่สองคือ trace ที่อ่านไม่ได้ harness เขียน span ออกมาแต่ใช้ชื่อ field แบบเฉพาะกิจของตัวเอง ไม่มีเครื่องมือใดใน Grafana, Honeycomb, Jaeger หรือ CLI ในเครื่องที่อ่านมันได้ เครื่องมือทั้งหมดที่ทีมมีในสแตกจึงสูญเปล่า เพราะ span ไม่เป็นมาตรฐาน

ความล้มเหลวรูปแบบที่สามคือ metric ที่ไม่ได้รวมผล คุณเห็นการเรียกเครื่องมือที่ช้าหนึ่งครั้งใน trace ได้ แต่ตอบคำถามว่า "p95 latency ของการเรียก read_file ในชั่วโมงที่ผ่านมาคือเท่าไร" ไม่ได้ เพราะไม่มี metric มีแต่ trace

OpenTelemetry GenAI semantic conventions มีไว้เพื่อแก้ปัญหานี้โดยตรง มันนิยามชุด attribute มาตรฐานชุดเล็ก ๆ ที่ตัวสร้าง span ของ LLM framework ต่าง ๆ ใช้ร่วมกัน ถ้า harness ของคุณเขียน attribute เหล่านั้น เครื่องมือ backend ที่รองรับ OTel ทุกตัวก็อ่านได้

## แนวคิด (The Concept)

```mermaid
flowchart TD
  Call[tool call / model call / gate decision] --> Span["SpanBuilder.span()<br/>context manager"]
  Span --> GenAI[GenAISpan<br/>trace_id / span_id / name<br/>attributes:<br/>gen_ai.system<br/>gen_ai.request.*<br/>gen_ai.usage.*<br/>start, end, status]
  GenAI --> Writer[JSONLWriter]
  GenAI --> Metrics[MetricsRegistry]
  Writer --> Traces[traces.jsonl]
  Metrics --> Prom[/metrics text/]
```

ทุกการทำงานใน harness จะสร้าง span หนึ่ง span มี trace id (ทั้ง invocation ของเอเจนต์), span id (การทำงานหนึ่งครั้งนี้), ชื่อ (เช่น `gen_ai.chat`, `gen_ai.tool.execution`), attribute ที่เป็นไปตาม GenAI conventions, เวลาเริ่มและเวลาสิ้นสุด และ status

GenAI conventions กำหนด key ของ attribute ให้เป็นมาตรฐาน ได้แก่ `gen_ai.system` (provider เช่น `anthropic`, `openai`), `gen_ai.request.model` (model id), `gen_ai.request.max_tokens`, `gen_ai.usage.input_tokens`, `gen_ai.usage.output_tokens`, `gen_ai.response.model`, `gen_ai.response.id`, `gen_ai.operation.name` และ key เฉพาะของเครื่องมือ `gen_ai.tool.name` กับ `gen_ai.tool.call.id`

exporter เขียนเป็น JSONL คือหนึ่ง JSON object ต่อหนึ่งบรรทัด นี่คือรูปแบบที่ง่ายที่สุดเท่าที่เครื่องมือปลายทางจะ stream, grep และ import ได้ OTel exporter จริงจะใช้ OTLP gRPC ส่วน JSONL exporter ของบทเรียนนี้เป็นเวอร์ชันออฟไลน์ที่เทียบเท่า และจบการทำงานด้วยค่า exit zero บนเครื่องของคุณทุกเครื่อง

Metric อยู่คู่กับ trace counter จะเพิ่มค่าทุกครั้งที่มีการเรียกเครื่องมือ: `tools_called_total{tool="read_file"}` histogram จะบันทึก latency ที่สังเกตได้: `tool_latency_ms{tool="read_file"}` ทั้งสองแบบจะถูกแปลงเป็น Prometheus text exposition format ซึ่งเป็นมาตรฐานโดยพฤตินัยสำหรับ metric แบบ pull

```figure
trace-spans
```

## สถาปัตยกรรม (Architecture)

```mermaid
flowchart LR
  Harness[AgentHarness<br/>lessons 25-27] --> Span[SpanBuilder<br/>context mgr / attrs / status]
  Span --> Exporter[JSONLExporter<br/>traces.jsonl]
  Span --> Metrics[MetricsRegistry<br/>counters / histograms]
  Metrics --> Prom[Prometheus text<br/>exposition]
```

span builder เป็นคลาสเล็ก ๆ ที่มีเมธอด `span(name, attrs)` ซึ่งคืนค่า context manager context manager จะบันทึกเวลาเริ่มตอนเข้า บันทึกเวลาสิ้นสุดตอนออก แนบ exception หากมีการ raise และส่ง span ที่เสร็จสมบูรณ์ไปยัง exporter

metrics registry ประกอบด้วยสอง dict counter เก็บเป็น `{(name, frozen_labels): int}` ส่วน histogram เก็บ sample ดิบไว้ในลิสต์ แล้วแปลงเป็น bucket ของ Prometheus histogram ตอนแสดงผล

## สิ่งที่คุณจะสร้าง (What you will build)

`main.py` ประกอบด้วย:

1. data class `GenAISpan`: trace_id, span_id, parent_span_id, name, attributes, start_unix_nano, end_unix_nano, status, status_message, events
2. คลาส `SpanBuilder` ที่มี context manager `span(name, attrs, parent=None)`
3. คลาส `JSONLExporter` ที่มีเมธอด `export(span)` ซึ่งเพิ่มหนึ่งบรรทัด
4. คลาส `Counter` และ `Histogram` พร้อม `MetricsRegistry`
5. `prometheus_exposition(registry)` ที่สร้างผลลัพธ์ในรูปแบบ text
6. decorator `wrap_tool_call(name)` ที่สร้าง span และอัปเดต metric
7. เดโม: จำลองการ invocation ของเอเจนต์ที่สมบูรณ์ (span gen_ai.chat ครอบ span ของเครื่องมือ) เขียน traces.jsonl แสดงผล Prometheus exposition และจบด้วยค่า exit zero

trace id เป็นค่า 16 ไบต์ (32 ตัวอักษร hex) และ span id เป็นค่า 8 ไบต์ (16 ตัวอักษร hex) ทั้งสองสร้างจาก hex แบบสุ่มของ `uuid4` ขนาดนี้ตรงกับ W3C Trace Context ที่ OTel ใช้ exporter จะไม่ throw exception เลย ข้อผิดพลาดด้าน IO จะถูกแสดงออกมา แต่ harness ยังทำงานต่อ

histogram มีชุด bucket คงที่สำหรับ latency หน่วยมิลลิวินาที ได้แก่ 5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10000, +Inf เป็นเวอร์ชันที่ตัดทอนจากค่า default boundary ของ OTel SDK ซึ่งยังมี 0, 75, 750 และ 7500 ด้วย sample จะถูกเก็บเป็นลิสต์ และ exposition จะคำนวณจำนวนของแต่ละ bucket ตอนที่ต้องการแสดงผล

## ทำไมต้องเขียนเองแทนที่จะใช้ opentelemetry-sdk (Why hand-rolled instead of opentelemetry-sdk)

OTel Python SDK เป็น dependency จริง แต่มีโค้ดหลายพันบรรทัด มี background thread สำหรับ OTLP exporter และมีต้นทุนด้าน runtime ที่กินงบของบทเรียนไปมาก เวอร์ชันที่เขียนเองช่วยให้เข้าใจ wire format ในงานจริง คุณจะเชื่อม attribute ชุดเดียวกันนี้เข้ากับ SDK ตัวจริง และได้ OTLP exporter, batching และ resource detection มาให้โดยไม่ต้องเขียนเอง

GenAI conventions ยังติดป้าย Development ใน spec และเคยเปลี่ยนชื่อ attribute มาแล้ว: `gen_ai.usage.prompt_tokens` กลายเป็น `gen_ai.usage.input_tokens` ให้ pin เวอร์ชันของ semantic-conventions ที่คุณ emit และตรวจสอบเมื่อคุณอัปเกรด SDK

## บทเรียนนี้เชื่อมกับส่วนอื่นของ Track A อย่างไร (How this composes with the rest of Track A)

บทเรียนที่ 25 สร้าง gate chain บทเรียนที่ 26 สร้าง sandbox บทเรียนที่ 27 สร้าง eval harness บทเรียนที่ 28 ทำให้ทั้งสามส่วนสังเกตได้ บทเรียนที่ 29 ครอบทุกขั้นตอนของเดโม end-to-end ด้วย span และพิมพ์ Prometheus text ออกมาตอนท้าย

## วิธีรัน (Running it)

```bash
cd phases/19-capstone-projects/28-observability-otel-traces
python3 code/main.py
npx tsx code/main.ts
python3 -m pytest code/tests/ -v
```

เดโมจะสร้าง `traces.jsonl` ในไดเรกทอรีทำงานของบทเรียน (ลบออกเมื่อจบ) จากนั้นพิมพ์ตัวอย่าง span สามรายการ และพิมพ์ Prometheus exposition สำหรับ counter และ histogram เทสต์จะตรวจสอบว่า span serialize แบบ round-trip ได้ มี attribute GenAI มาตรฐานครบ counter เพิ่มค่าถูกต้อง และ histogram exposition มีจำนวนของแต่ละ bucket ตามที่คาดไว้
